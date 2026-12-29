/**
 * Subir un video de principio a fin sin red: la petición como la manda el panel, `leerSubidaDeVideo`
 * y `subirVideo` contra un SQLite con la migración y el seed reales y una cubeta de R2 de mentira.
 */
import { MEDIA_WIDTHS, getSiteContent } from '@gustito/shared';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { cubetaEnMemoria } from '../../test/cubeta-memoria.ts';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { mp4 } from '../../test/mp4-de-prueba.ts';
import { leerSubidaDeVideo } from './api.ts';
import { TOPE_CARRUSEL, leerCarrusel, ponerFotos } from './carrusel.ts';
import type { BaseD1 } from './d1.ts';
import { Rechazo } from './errores.ts';
import { borrarFoto, editarFoto, leerBiblioteca } from './fotos.ts';
import { PESO_VIDEO } from './topes.ts';
import { revisarSubida, subirVideo } from './videos.ts';

const HOY = '2026-12-28';

/** El FixedLengthStream de Workers: falla si llegan más o menos bytes de los prometidos. */
class FlujoConLargo extends TransformStream<Uint8Array, Uint8Array> {
  constructor(largo: number) {
    let van = 0;
    super({
      transform(trozo, control) {
        van += trozo.length;
        if (van > largo) throw new TypeError('Llegaron más bytes de los prometidos');
        control.enqueue(trozo);
      },
      flush() {
        if (van < largo) throw new TypeError('Llegaron menos bytes de los prometidos');
      },
    });
  }
}

const foto = async (ancho: number, alto: number) =>
  new Blob([
    new Uint8Array(
      await sharp({ create: { width: ancho, height: alto, channels: 3, background: '#f88f21' } })
        .webp()
        .toBuffer(),
    ),
  ]);

interface Cambios {
  datos?: Record<string, unknown>;
  sinMiniatura?: boolean;
  cabeceras?: Record<string, string>;
  /** Cuántos bytes trae cada trozo de la petición. */
  trozo?: number;
  /** Corta la petición antes de terminar, como cuando se va la señal. */
  cortar?: number;
}

/** La petición como la arma el panel (comun/api.ts): el formulario y, pegado, el video. */
async function peticion(video: Uint8Array<ArrayBuffer>, cambios: Cambios = {}): Promise<Request> {
  const f = new FormData();
  f.set('datos', JSON.stringify(cambios.datos ?? { alt: 'Sirviendo un dogo', inCarousel: true }));
  if (!cambios.sinMiniatura) {
    f.set('original', await foto(720, 1280), 'original');
    for (const w of MEDIA_WIDTHS.filter((w) => w < 720)) {
      f.set(String(w), await foto(w, Math.round((1280 * w) / 720)), String(w));
    }
  }
  const armado = new Response(f);
  const tipo = armado.headers.get('content-type') ?? '';
  const cabeza = await armado.arrayBuffer();
  const todo = new Uint8Array(await new Blob([cabeza, video]).arrayBuffer());
  const fin = todo.length - (cambios.cortar ?? 0);
  const trozo = cambios.trozo ?? 4096;
  let i = 0;
  const cuerpo = new ReadableStream<Uint8Array>({
    pull(control) {
      if (i >= fin) return control.close();
      control.enqueue(todo.slice(i, Math.min(fin, i + trozo)));
      i += trozo;
    },
  });
  return new Request('https://panel.dev/api/videos', {
    method: 'POST',
    headers: {
      'content-type': 'application/octet-stream',
      'content-length': String(todo.length),
      'x-formulario': String(cabeza.byteLength),
      'x-formulario-tipo': tipo,
      ...cambios.cabeceras,
    },
    body: cuerpo,
    duplex: 'half',
  } as RequestInit);
}

const rechazo = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (!(error instanceof Rechazo)) throw new Error(`Se esperaba un Rechazo y llegó ${String(error)}`);
  return error;
};

let sqlite: ReturnType<typeof d1EnMemoria>['sqlite'];
let db: ReturnType<typeof d1EnMemoria>['d1'];
let r2: ReturnType<typeof cubetaEnMemoria>;

const subir = async (video: Uint8Array<ArrayBuffer>, cambios?: Cambios, base: BaseD1 = db) =>
  subirVideo(base, r2.cubeta, await leerSubidaDeVideo(await peticion(video, cambios)), HOY);

beforeEach(() => {
  vi.stubGlobal('FixedLengthStream', FlujoConLargo);
  ({ sqlite, d1: db } = d1EnMemoria());
  r2 = cubetaEnMemoria();
});
afterEach(() => vi.unstubAllGlobals());

describe('subirVideo', () => {
  it('guarda el video y su miniatura, lo pone al final del carrusel y lo cuenta', async () => {
    const antes = await leerBiblioteca(db, HOY);
    const video = mp4({ relleno: 20_000 });
    const despues = await subir(video, {
      datos: { alt: 'Sirviendo un dogo', caption: 'Recién hecho', credit: 'byFelixJR', inCarousel: true },
    });

    const nuevo = despues.fotos[0];
    expect(nuevo).toMatchObject({
      kind: 'video',
      width: 720,
      height: 1280,
      alt: 'Sirviendo un dogo',
      caption: 'Recién hecho',
      credit: 'byFelixJR',
      usos: ['Carrusel del inicio'],
    });
    const key = nuevo?.key ?? '';
    expect(key).toMatch(/^videos\/2026-12-28-[0-9a-f]{12}$/);
    expect(nuevo?.posterKey).toBe(`${key}-miniatura`);
    expect([...r2.objetos.keys()].sort()).toEqual(
      [key, `${key}-miniatura`, `${key}-miniatura@360`, `${key}-miniatura@540`].sort(),
    );
    // Llegó entero, byte por byte, y con su tipo.
    expect(r2.objetos.get(key)?.tipo).toBe('video/mp4');
    expect(r2.objetos.get(key)?.contenido).toEqual(video);

    const total = [...r2.objetos.values()].reduce((s, o) => s + o.bytes, 0);
    expect(nuevo?.bytes).toBe(total);
    expect(despues.uso.bytes).toBe(antes.uso.bytes + total);
    expect(despues.uso.subidasHoy).toBe(1);

    const enElInicio = (await getSiteContent(db, HOY)).media.filter((m) => m.inCarousel);
    expect(enElInicio).toHaveLength(13);
    expect(enElInicio.at(-1)).toMatchObject({
      kind: 'video',
      r2Key: key,
      contentType: 'video/mp4',
      posterKey: `${key}-miniatura`,
    });
  });

  it.each([1, 777, 1_000_000])('llega entero en trozos de %d bytes', async (trozo) => {
    const video = mp4({ relleno: 3000 }).map((b, i) => (i > 1500 ? i % 251 : b));
    const { fotos } = await subir(video, { trozo });
    expect(r2.objetos.get(fotos[0]?.key ?? '')?.contenido).toEqual(video);
  });

  it('se puede guardar sin ponerlo en el carrusel', async () => {
    const { fotos } = await subir(mp4(), { datos: { alt: 'El carrito', inCarousel: false } });
    expect(fotos[0]).toMatchObject({ kind: 'video', usos: [] });
  });

  it('si el carrusel está lleno se guarda, pero no entra', async () => {
    for (let i = 0; i < TOPE_CARRUSEL; i++) {
      sqlite.exec(
        `INSERT INTO media (kind, r2_key, content_type, width, height, alt, in_carousel)
         VALUES ('photo', 'fotos/extra-${i}', 'image/webp', 10, 10, 'x', 1)`,
      );
    }
    expect((await subir(mp4())).fotos[0]).toMatchObject({ kind: 'video', usos: [] });
  });

  it('acepta el de "1 minuto" del cel (60.03 s) y rechaza el más largo sin dejar nada', async () => {
    await subir(mp4({ segundos: 60.03 }));
    r2.objetos.clear();
    const error = await rechazo(subir(mp4({ segundos: 75 })));
    expect(error.status).toBe(400);
    expect(error.cuerpo.mensaje).toBe(
      'El video dura más de 60 segundos. Recórtalo en la galería de tu cel y súbelo otra vez.',
    );
    expect(r2.objetos.size).toBe(0);
    expect((await leerBiblioteca(db, HOY)).uso.subidasHoy).toBe(1);
  });

  it('rechaza el que pesa más de 50 MB antes de guardarlo', async () => {
    const subida = await leerSubidaDeVideo(await peticion(mp4()));
    const pasar = vi.fn(subida.pasar);
    const error = await rechazo(
      subirVideo(db, r2.cubeta, { ...subida, pasar, bytes: PESO_VIDEO + 12_400_000 }, HOY),
    );
    expect(error.status).toBe(413);
    expect(error.cuerpo.mensaje).toBe(
      'El video pesa 62.4 MB y el máximo es 50 MB. Recórtalo en la galería de tu cel.',
    );
    expect(pasar).not.toHaveBeenCalled();
  });

  it.each([
    ['HEVC sin convertir', mp4({ codec: 'hvc1' }), 415, 'no-es-video'],
    ['un archivo que no es video', new Uint8Array(3000).fill(37), 415, 'no-es-video'],
    ['uno enorme sin achicar', mp4({ ancho: 3840, alto: 2160 }), 400, 'sin-achicar'],
  ])('rechaza %s y borra lo que guardó', async (_, video, status, codigo) => {
    const error = await rechazo(subir(video));
    expect(error.status).toBe(status);
    expect(error.cuerpo.error).toBe(codigo);
    expect(r2.objetos.size).toBe(0);
  });

  it('pide que diga qué se ve, y su miniatura', async () => {
    await expect(subir(mp4(), { datos: { alt: '  ' } })).rejects.toBeInstanceOf(ZodError);
    expect((await rechazo(subir(mp4(), { sinMiniatura: true }))).cuerpo.error).toBe('no-es-foto');
    expect(r2.objetos.size).toBe(0);
  });

  it('si se va la señal a media subida, no queda nada guardado', async () => {
    await expect(subir(mp4({ relleno: 50_000 }), { cortar: 20_000 })).rejects.toThrow();
    expect(r2.objetos.size).toBe(0);
    expect((await leerBiblioteca(db, HOY)).fotos.some((f) => f.kind === 'video')).toBe(false);
  });

  it('si D1 falla, borra de R2 el video y la miniatura', async () => {
    const dbQueFalla: BaseD1 = {
      prepare: (sql) => db.prepare(sql),
      batch: () => Promise.reject(new Error('D1 no responde')),
    };
    await expect(subir(mp4(), {}, dbQueFalla)).rejects.toThrow('D1 no responde');
    expect(r2.objetos.size).toBe(0);
  });

  it('respeta los 2 GB y las subidas del día', async () => {
    sqlite.exec("UPDATE media SET bytes = 1999999000 WHERE r2_key = 'seed/carrito-dia'");
    expect((await rechazo(subir(mp4({ relleno: 9000 })))).cuerpo.error).toBe('sin-espacio');
    sqlite.exec("UPDATE media SET bytes = 1 WHERE r2_key = 'seed/carrito-dia'");
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('uploads', '{"day":"${HOY}","count":200}')`);
    expect((await rechazo(subir(mp4()))).cuerpo.error).toBe('tope-diario');
    expect(r2.objetos.size).toBe(0);
  });
});

describe('revisarSubida', () => {
  const datos = { alt: 'Preparando un dogo', caption: '', credit: '', inCarousel: true };
  const pide = (cambios: Record<string, unknown> = {}) =>
    revisarSubida(db, { ...datos, video: 3_000_000, miniatura: 90_000, ...cambios }, HOY);

  it('dice que sí cuando cabe', async () => {
    expect(await pide()).toEqual({ sePuede: true });
  });

  it('avisa antes de subir lo mismo que diría después', async () => {
    await expect(pide({ alt: '' })).rejects.toBeInstanceOf(ZodError);
    expect((await rechazo(pide({ video: PESO_VIDEO + 1 }))).cuerpo.error).toBe('muy-pesado');
    sqlite.exec("UPDATE media SET bytes = 1998000000 WHERE r2_key = 'seed/carrito-dia'");
    const sinEspacio = await rechazo(pide());
    expect(sinEspacio.cuerpo.mensaje).toBe(
      'Ya no cabe: usas 2 GB de 2 GB. Borra fotos o videos que ya no uses.',
    );
    sqlite.exec("UPDATE media SET bytes = 1 WHERE r2_key = 'seed/carrito-dia'");
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('uploads', '{"day":"${HOY}","count":200}')`);
    expect((await rechazo(pide())).cuerpo.error).toBe('tope-diario');
  });
});

describe('leerSubidaDeVideo', () => {
  const falla = async (cambios: Cambios) => rechazo(leerSubidaDeVideo(await peticion(mp4(), cambios)));

  it('solo acepta su formato', async () => {
    expect((await falla({ cabeceras: { 'content-type': 'text/plain' } })).status).toBe(415);
  });

  it.each([
    ['sin decir cuánto mide el formulario', { 'x-formulario': '' }],
    ['con un tamaño imposible', { 'x-formulario': '-5' }],
    ['con un formulario más largo que todo', { 'x-formulario': '999999' }],
    ['con otro separador', { 'x-formulario-tipo': 'multipart/form-data; boundary=otro' }],
    ['sin tipo', { 'x-formulario-tipo': '' }],
  ])('rechaza una petición %s', async (_, cabeceras) => {
    const error = await falla({ cabeceras });
    expect(error.status).toBe(400);
    expect(error.cuerpo.mensaje).toBe('El video llegó incompleto. Intenta otra vez.');
  });

  it('no lee en memoria un formulario enorme', async () => {
    const error = await falla({ cabeceras: { 'x-formulario': '9000000', 'content-length': '99000000' } });
    expect(error.status).toBe(413);
  });
});

describe('un video ya guardado', () => {
  it('se edita, se mueve en el carrusel y se borra con su miniatura', async () => {
    const { fotos } = await subir(mp4());
    const id = fotos[0]?.id ?? 0;
    const editada = await editarFoto(db, id, { alt: 'Otro texto', caption: '', credit: '' }, HOY);
    expect(editada.fotos[0]).toMatchObject({ kind: 'video', alt: 'Otro texto' });

    const { enCarrusel } = await leerCarrusel(db);
    expect(enCarrusel.at(-1)).toMatchObject({ id, kind: 'video' });
    const alFrente = [id, ...enCarrusel.map((f) => f.id).filter((otro) => otro !== id)];
    expect((await ponerFotos(db, { ids: alFrente })).enCarrusel[0]?.id).toBe(id);
    expect((await ponerFotos(db, { ids: alFrente.slice(1) })).otras.map((f) => f.id)).toContain(id);

    const sin = await borrarFoto(db, r2.cubeta, id, HOY);
    expect(sin.fotos.some((f) => f.id === id)).toBe(false);
    expect(r2.objetos.size).toBe(0);
  });
});
