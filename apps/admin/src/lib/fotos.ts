/**
 * La biblioteca del panel, con fotos y videos: lo que hay guardado, cuánto ocupa y cada cambio del
 * dueño. Subir un video es distinto y va en videos.ts; editarlo y borrarlo es igual que una foto.
 * Las fotos llegan ya achicadas desde el navegador (comprimir.ts). Aquí se revisa que cada archivo
 * sea la foto que dice ser y que quepa en los topes, y se guarda: archivos en R2 y datos en D1.
 */
import {
  MEDIA_WIDTHS,
  eventsSettingsSchema,
  mediaSchema,
  menuSettingsSchema,
  variantKey,
} from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1, SentenciaD1 } from './d1.ts';
import { NoEncontrado, Rechazo } from './errores.ts';
import { medirImagen, type TipoImagen } from './imagen.ts';
import { pesoLegible } from './peso.ts';
import { LADO_MAXIMO } from './topes.ts';

/** La quinta parte de los 10 GB gratis de R2: así el espacio nunca se paga. Cuenta fotos y videos. */
export const TOPE_ESPACIO = 2_000_000_000;
/** Subidas por día. Cada una son hasta 4 escrituras en R2, lejos del millón gratis al mes. */
export const TOPE_DIARIO = 200;
/** Lo más que puede pesar un archivo ya achicado (el navegador los deja en unos 250 KB). */
export const TOPE_ARCHIVO = 3_000_000;

/** Lo que se usa de R2. El binding real cumple con esta forma, y el de las pruebas también. */
export interface CubetaR2 {
  put(key: string, value: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  delete(keys: string[]): Promise<unknown>;
}

export interface FotoGuardada {
  readonly id: number;
  readonly kind: 'photo' | 'video';
  readonly key: string;
  /** La miniatura, si es un video. */
  readonly posterKey: string | null;
  readonly width: number;
  readonly height: number;
  /** Lo que ocupa en R2, con todos sus tamaños. */
  readonly bytes: number;
  readonly alt: string;
  readonly caption: string | null;
  readonly credit: string | null;
  /** Dónde sale en la página: "Carrusel del inicio", "Pestaña Boneless"… Vacío: todavía no sale. */
  readonly usos: readonly string[];
}

export interface UsoDeEspacio {
  readonly bytes: number;
  readonly tope: number;
  readonly subidasHoy: number;
  readonly topeDiario: number;
}

export interface Biblioteca {
  /** De la más nueva a la más vieja. */
  readonly fotos: readonly FotoGuardada[];
  readonly uso: UsoDeEspacio;
}

/** Lo que el dueño escribe de cada foto. */
const datosSchema = mediaSchema.pick({ alt: true, caption: true, credit: true });

/** Cuántas fotos se subieron en el día; se guarda en `settings` como un ajuste más. */
const subidasSchema = z.object({ day: z.string(), count: z.number().int().min(0) });

interface FotoFila {
  id: number;
  kind: 'photo' | 'video';
  r2_key: string;
  poster_key: string | null;
  width: number;
  height: number;
  bytes: number;
  alt: string;
  caption: string | null;
  credit: string | null;
  in_carousel: number;
}

const json = (valor: string | undefined): unknown => (valor === undefined ? undefined : JSON.parse(valor));

async function leerAjustes(db: BaseD1) {
  const { results } = await db
    .prepare("SELECT key, value FROM settings WHERE key IN ('menu', 'events', 'uploads')")
    .all<{ key: string; value: string }>();
  const crudo = new Map(results.map((fila) => [fila.key, fila.value]));
  return {
    menu: crudo.has('menu') ? menuSettingsSchema.parse(json(crudo.get('menu'))) : null,
    eventos: crudo.has('events') ? eventsSettingsSchema.parse(json(crudo.get('events'))) : null,
    subidas: subidasSchema.safeParse(json(crudo.get('uploads'))).data ?? null,
  };
}

async function espacioUsado(db: BaseD1): Promise<number> {
  const fila = await db
    .prepare('SELECT COALESCE(SUM(bytes), 0) AS bytes FROM media')
    .first<{ bytes: number }>();
  return fila?.bytes ?? 0;
}

export async function leerBiblioteca(db: BaseD1, hoy: string): Promise<Biblioteca> {
  const [fotos, categorias, ajustes, bytes] = await Promise.all([
    db
      .prepare(
        `SELECT id, kind, r2_key, poster_key, width, height, bytes, alt, caption, credit, in_carousel
         FROM media ORDER BY created_at DESC, id DESC`,
      )
      .all<FotoFila>(),
    db
      .prepare('SELECT slug, name FROM menu_categories ORDER BY sort_order, id')
      .all<{ slug: string; name: string }>(),
    leerAjustes(db),
    espacioUsado(db),
  ]);

  const usosDe = (fila: FotoFila): string[] => {
    const usos: string[] = [];
    if (fila.in_carousel === 1) usos.push('Carrusel del inicio');
    for (const { slug, name } of categorias.results) {
      if (ajustes.menu?.photos[slug]?.key === fila.r2_key) usos.push(`Pestaña ${name}`);
    }
    if (ajustes.eventos?.photoKey === fila.r2_key) usos.push('Eventos: “Cada dogo incluye”');
    return usos;
  };

  return {
    fotos: fotos.results.map((fila) => ({
      id: fila.id,
      kind: fila.kind,
      key: fila.r2_key,
      posterKey: fila.poster_key,
      width: fila.width,
      height: fila.height,
      bytes: fila.bytes,
      alt: fila.alt,
      caption: fila.caption,
      credit: fila.credit,
      usos: usosDe(fila),
    })),
    uso: {
      bytes,
      tope: TOPE_ESPACIO,
      subidasHoy: ajustes.subidas?.day === hoy ? ajustes.subidas.count : 0,
      topeDiario: TOPE_DIARIO,
    },
  };
}

const incompleta = () =>
  new Rechazo(400, { error: 'foto-incompleta', mensaje: 'La foto llegó incompleta. Intenta otra vez.' });

/** Un archivo del formulario de subida; null si no viene. Nunca más de 3 MB. */
export async function leerArchivo(formulario: FormData, nombre: string): Promise<Uint8Array | null> {
  const valor = formulario.get(nombre);
  if (!(valor instanceof Blob)) return null;
  if (valor.size > TOPE_ARCHIVO) {
    throw new Rechazo(413, {
      error: 'muy-pesada',
      mensaje: 'La foto pesa demasiado aun achicada. Prueba con otra o tómale captura de pantalla.',
    });
  }
  return new Uint8Array(await valor.arrayBuffer());
}

/** El JSON que va junto a los archivos: lo que el dueño escribió. */
export function leerDatos(formulario: FormData): unknown {
  const texto = formulario.get('datos');
  try {
    if (typeof texto !== 'string') throw new Error('sin datos');
    return JSON.parse(texto);
  } catch {
    throw incompleta();
  }
}

/** Nombre nuevo en R2: el día y algo al azar, para que nunca choque con otra foto ni con la caché. */
export function claveNueva(hoy: string, carpeta: 'fotos' | 'videos' | 'logos' = 'fotos'): string {
  const azar = crypto.getRandomValues(new Uint8Array(6));
  return `${carpeta}/${hoy}-${Array.from(azar, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Suma una subida al contador del día (o lo reinicia si ya cambió el día). Va en el mismo batch que la subida. */
export const contarSubida = (db: BaseD1, hoy: string) =>
  db
    .prepare(
      `INSERT INTO settings (key, value) VALUES ('uploads', json_object('day', ?, 'count', 1))
       ON CONFLICT (key) DO UPDATE SET value = CASE
         WHEN json_extract(settings.value, '$.day') = json_extract(excluded.value, '$.day')
         THEN json_set(settings.value, '$.count', json_extract(settings.value, '$.count') + 1)
         ELSE excluded.value END`,
    )
    .bind(hoy);

/** Si ya se llegó al tope de subidas del día, lo dice en español. */
export async function revisarTopeDiario(db: BaseD1, hoy: string): Promise<void> {
  const { subidas } = await leerAjustes(db);
  if (subidas?.day === hoy && subidas.count >= TOPE_DIARIO) {
    throw new Rechazo(429, {
      error: 'tope-diario',
      mensaje: `Ya subiste ${TOPE_DIARIO} archivos hoy. Mañana puedes subir más.`,
    });
  }
}

/** Si lo nuevo ya no cabe en los 2 GB, lo dice en español. */
export async function revisarEspacio(db: BaseD1, bytes: number): Promise<void> {
  const usado = await espacioUsado(db);
  if (usado + bytes > TOPE_ESPACIO) {
    throw new Rechazo(413, {
      error: 'sin-espacio',
      mensaje: `Ya no cabe: usas ${pesoLegible(usado)} de ${pesoLegible(TOPE_ESPACIO)}. Borra fotos o videos que ya no uses.`,
    });
  }
}

/** Una foto en todos sus tamaños, ya revisada. */
export interface FotoRevisada {
  readonly tipo: TipoImagen;
  readonly ancho: number;
  readonly alto: number;
  readonly archivos: readonly { readonly ancho: number; readonly bytes: Uint8Array }[];
  /** Lo que pesan todos juntos. */
  readonly total: number;
}

/**
 * La foto de un formulario: `original` y un archivo por cada ancho de MEDIA_WIDTHS menor al
 * original, con el ancho por nombre. La miniatura de un video llega igual.
 */
export async function leerFoto(formulario: FormData): Promise<FotoRevisada> {
  const original = await leerArchivo(formulario, 'original');
  const medidas = original && medirImagen(original);
  if (!original || !medidas) {
    throw new Rechazo(415, {
      error: 'no-es-foto',
      mensaje: 'Ese archivo no es una foto. Sube una foto JPG, PNG o WebP.',
    });
  }
  const { tipo, ancho, alto } = medidas;
  if (ancho > LADO_MAXIMO || alto > LADO_MAXIMO) {
    throw new Rechazo(400, {
      error: 'sin-achicar',
      mensaje: 'La foto llegó sin achicar. Recarga la página e intenta otra vez.',
    });
  }

  const archivos = [{ ancho, bytes: original }];
  for (const anchoChico of MEDIA_WIDTHS.filter((w) => w < ancho)) {
    const bytes = await leerArchivo(formulario, String(anchoChico));
    const chica = bytes && medirImagen(bytes);
    const altoEsperado = Math.round((alto * anchoChico) / ancho);
    if (
      !bytes ||
      chica?.tipo !== tipo ||
      chica.ancho !== anchoChico ||
      Math.abs(chica.alto - altoEsperado) > 2
    ) {
      throw incompleta();
    }
    archivos.push({ ancho: anchoChico, bytes });
  }
  return { tipo, ancho, alto, archivos, total: archivos.reduce((suma, a) => suma + a.bytes.length, 0) };
}

/** Las claves de R2 de una foto, en el orden de sus archivos. */
export const clavesDe = (key: string, foto: FotoRevisada) =>
  foto.archivos.map((a) => (a.ancho === foto.ancho ? key : variantKey(key, a.ancho)));

export async function guardarArchivos(cubeta: CubetaR2, key: string, foto: FotoRevisada): Promise<void> {
  const claves = clavesDe(key, foto);
  await Promise.all(
    foto.archivos.map((a, i) =>
      cubeta.put(claves[i] ?? key, a.bytes, { httpMetadata: { contentType: foto.tipo } }),
    ),
  );
}

/** Si algo falló a medias: que no queden archivos en R2 ocupando espacio sin que el panel los vea. */
export async function limpiar(cubeta: CubetaR2, claves: string[]): Promise<void> {
  await cubeta.delete(claves).catch((e: unknown) => console.error('No se pudieron limpiar los archivos', e));
}

/** Guarda una foto que llega del panel: `datos` (JSON con alt, caption y credit) y sus archivos. */
export async function subirFoto(
  db: BaseD1,
  cubeta: CubetaR2,
  formulario: FormData,
  hoy: string,
): Promise<Biblioteca> {
  const datos = datosSchema.parse(leerDatos(formulario));
  const foto = await leerFoto(formulario);
  await revisarEspacio(db, foto.total);
  await revisarTopeDiario(db, hoy);

  const key = claveNueva(hoy);
  try {
    await guardarArchivos(cubeta, key, foto);
    await db.batch([
      db
        .prepare(
          `INSERT INTO media (kind, r2_key, content_type, width, height, bytes, alt, caption, credit, sort_order)
           VALUES ('photo', ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM media))`,
        )
        .bind(key, foto.tipo, foto.ancho, foto.alto, foto.total, datos.alt, datos.caption, datos.credit),
      contarSubida(db, hoy),
    ]);
  } catch (error) {
    await limpiar(cubeta, clavesDe(key, foto));
    throw error;
  }
  return leerBiblioteca(db, hoy);
}

async function filaDeFoto(db: BaseD1, id: number) {
  const fila = await db
    .prepare('SELECT r2_key, poster_key FROM media WHERE id = ?')
    .bind(id)
    .first<{ r2_key: string; poster_key: string | null }>();
  if (!fila) throw new NoEncontrado('Esa foto o video');
  return fila;
}

export async function editarFoto(db: BaseD1, id: number, entrada: unknown, hoy: string): Promise<Biblioteca> {
  const datos = datosSchema.parse(entrada);
  await filaDeFoto(db, id);
  await db
    .prepare('UPDATE media SET alt = ?, caption = ?, credit = ? WHERE id = ?')
    .bind(datos.alt, datos.caption, datos.credit, id)
    .run();
  return leerBiblioteca(db, hoy);
}

/** Borra la foto o el video, lo quita de donde salía en la página y luego borra sus archivos de R2. */
export async function borrarFoto(db: BaseD1, cubeta: CubetaR2, id: number, hoy: string): Promise<Biblioteca> {
  const { r2_key: key, poster_key: poster } = await filaDeFoto(db, id);
  const { menu, eventos } = await leerAjustes(db);

  const sentencias: SentenciaD1[] = [db.prepare('DELETE FROM media WHERE id = ?').bind(id)];
  if (menu && Object.values(menu.photos).some((foto) => foto.key === key)) {
    const photos = Object.fromEntries(Object.entries(menu.photos).filter(([, foto]) => foto.key !== key));
    sentencias.push(
      db
        .prepare("UPDATE settings SET value = ? WHERE key = 'menu'")
        .bind(JSON.stringify({ ...menu, photos })),
    );
  }
  if (eventos?.photoKey === key) {
    sentencias.push(
      db
        .prepare("UPDATE settings SET value = ? WHERE key = 'events'")
        .bind(JSON.stringify({ ...eventos, photoKey: null })),
    );
  }
  await db.batch(sentencias);

  // Primero D1 y luego R2: si R2 fallara, la página ya no pide esos archivos.
  const claves = [key, ...(poster ? [poster] : [])].flatMap((clave) => [
    clave,
    ...MEDIA_WIDTHS.map((w) => variantKey(clave, w)),
  ]);
  await cubeta.delete(claves).catch((e: unknown) => console.error('No se pudieron borrar los archivos', e));
  return leerBiblioteca(db, hoy);
}
