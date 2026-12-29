/**
 * Subir un video. Llega ya preparado desde el navegador (convertir-video.ts): MP4 en H.264, sin
 * sonido ni ubicación, con su miniatura en los mismos tamaños que una foto. Pesa mucho para caber
 * en la memoria del Worker, así que va directo de la petición a R2 y se revisa ya guardado, leyendo
 * solo su principio. Si no es lo que dice ser, se borra.
 */
import { mediaSchema } from '@gustito/shared';
import { z } from 'zod';
import { TOPE_CARRUSEL } from './carrusel.ts';
import type { BaseD1 } from './d1.ts';
import { Rechazo } from './errores.ts';
import {
  claveNueva,
  clavesDe,
  contarSubida,
  guardarArchivos,
  leerBiblioteca,
  leerDatos,
  leerFoto,
  limpiar,
  revisarEspacio,
  revisarTopeDiario,
  type Biblioteca,
  type CubetaR2,
} from './fotos.ts';
import { PRINCIPIO_MP4, medirMp4, type MedidasVideo } from './mp4.ts';
import { pesoLegible } from './peso.ts';
import { LADO_MAXIMO, MAXIMO_SEGUNDOS, PESO_VIDEO, duraDeMas } from './topes.ts';

/** La cubeta, además, recibe un archivo mientras va llegando y deja leer un pedazo. */
export interface CubetaDeVideo extends CubetaR2 {
  put(
    key: string,
    value: Uint8Array | ReadableStream<Uint8Array>,
    options: { httpMetadata: { contentType: string } },
  ): Promise<unknown>;
  get(
    key: string,
    options: { range: { offset: number; length: number } },
  ): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
}

/** Lo que trae la petición (ver `leerSubidaDeVideo` en api.ts). */
export interface SubidaDeVideo {
  /** `datos` y la miniatura en todos sus tamaños. */
  readonly formulario: FormData;
  /** Lo que pesa el video. */
  readonly bytes: number;
  /** Pasa el video a `destino` mientras va llegando, sin juntarlo en memoria. */
  readonly pasar: (destino: (video: ReadableStream<Uint8Array>) => Promise<unknown>) => Promise<void>;
}

const datosSchema = mediaSchema.pick({ alt: true, caption: true, credit: true, inCarousel: true });

function revisarPeso(bytes: number): void {
  if (bytes > PESO_VIDEO) {
    throw new Rechazo(413, {
      error: 'muy-pesado',
      mensaje: `El video pesa ${pesoLegible(bytes)} y el máximo es ${pesoLegible(PESO_VIDEO)}. Recórtalo en la galería de tu cel.`,
    });
  }
}

const porSubirSchema = datosSchema.extend({
  /** Lo que pesan el video y su miniatura con todos sus tamaños. */
  video: z.number().int().positive(),
  miniatura: z.number().int().positive(),
});

/**
 * Lo mismo que se revisa al subir, pero antes de mandar nada: si algo no se puede (ya no cabe, falta
 * un texto, se venció la sesión), el dueño lo sabe al momento y no gasta sus datos en subirlo.
 */
export async function revisarSubida(db: BaseD1, entrada: unknown, hoy: string): Promise<{ sePuede: true }> {
  const { video, miniatura } = porSubirSchema.parse(entrada);
  revisarPeso(video);
  await revisarEspacio(db, video + miniatura);
  await revisarTopeDiario(db, hoy);
  return { sePuede: true };
}

async function revisarGuardado(cubeta: CubetaDeVideo, key: string, bytes: number): Promise<MedidasVideo> {
  const objeto = await cubeta.get(key, { range: { offset: 0, length: Math.min(bytes, PRINCIPIO_MP4) } });
  const medidas = objeto && medirMp4(new Uint8Array(await objeto.arrayBuffer()));
  if (!medidas) {
    throw new Rechazo(415, {
      error: 'no-es-video',
      mensaje: 'Ese archivo no es un video que tu página pueda mostrar. Prueba con otro.',
    });
  }
  if (duraDeMas(medidas.segundos)) {
    throw new Rechazo(400, {
      error: 'muy-largo',
      mensaje: `El video dura más de ${MAXIMO_SEGUNDOS} segundos. Recórtalo en la galería de tu cel y súbelo otra vez.`,
    });
  }
  if (medidas.ancho > LADO_MAXIMO || medidas.alto > LADO_MAXIMO) {
    throw new Rechazo(400, {
      error: 'sin-achicar',
      mensaje: 'El video llegó sin achicar. Recarga la página e intenta otra vez.',
    });
  }
  return medidas;
}

export async function subirVideo(
  db: BaseD1,
  cubeta: CubetaDeVideo,
  subida: SubidaDeVideo,
  hoy: string,
): Promise<Biblioteca> {
  const datos = datosSchema.parse(leerDatos(subida.formulario));
  revisarPeso(subida.bytes);
  const miniatura = await leerFoto(subida.formulario);
  const total = subida.bytes + miniatura.total;
  await revisarEspacio(db, total);
  await revisarTopeDiario(db, hoy);

  const key = claveNueva(hoy, 'videos');
  const poster = `${key}-miniatura`;
  try {
    await subida.pasar((video) => cubeta.put(key, video, { httpMetadata: { contentType: 'video/mp4' } }));
    const { ancho, alto } = await revisarGuardado(cubeta, key, subida.bytes);
    await guardarArchivos(cubeta, poster, miniatura);
    await db.batch([
      db
        .prepare(
          // Si el carrusel ya está lleno se guarda igual, solo que sin ponerlo ahí.
          `INSERT INTO media (kind, r2_key, poster_key, content_type, width, height, bytes, alt, caption, credit,
                              in_carousel, sort_order)
           SELECT 'video', ?, ?, 'video/mp4', ?, ?, ?, ?, ?, ?,
                  CASE WHEN COALESCE(SUM(in_carousel), 0) < ? THEN ? ELSE 0 END,
                  COALESCE(MAX(sort_order), 0) + 1 FROM media`,
        )
        .bind(
          key,
          poster,
          ancho,
          alto,
          total,
          datos.alt,
          datos.caption,
          datos.credit,
          TOPE_CARRUSEL,
          datos.inCarousel ? 1 : 0,
        ),
      contarSubida(db, hoy),
    ]);
  } catch (error) {
    await limpiar(cubeta, [key, ...clavesDe(poster, miniatura)]);
    throw error;
  }
  return leerBiblioteca(db, hoy);
}
