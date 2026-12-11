/**
 * La biblioteca de fotos contra un SQLite en memoria con la migración y el seed reales, y una
 * cubeta de R2 de mentira. Las fotos son de verdad (hechas con sharp) para que el servidor las mida.
 */
import { MEDIA_WIDTHS, getSiteContent } from '@gustito/shared';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import type { BaseD1 } from './d1.ts';
import { NoEncontrado, Rechazo } from './errores.ts';
import {
  TOPE_DIARIO,
  borrarFoto,
  editarFoto,
  leerBiblioteca,
  subirFoto,
  type Biblioteca,
  type CubetaR2,
} from './fotos.ts';

const HOY = '2026-12-11';

function cubetaEnMemoria() {
  const objetos = new Map<string, { bytes: number; tipo: string }>();
  const cubeta: CubetaR2 = {
    put: async (key, value, { httpMetadata }) => {
      objetos.set(key, { bytes: value.length, tipo: httpMetadata.contentType });
      return null;
    },
    delete: async (keys) => {
      for (const key of keys) objetos.delete(key);
    },
  };
  return { cubeta, objetos };
}

const foto = async (ancho: number, alto: number, formato: 'webp' | 'jpeg' = 'webp') => {
  const lienzo = sharp({ create: { width: ancho, height: alto, channels: 3, background: '#f88f21' } });
  return new Blob([new Uint8Array(await lienzo[formato]({ quality: 80 }).toBuffer())]);
};

/** Lo que manda el panel: los datos y la foto en cada tamaño menor al original. */
async function formulario(
  ancho: number,
  alto: number,
  datos: Record<string, unknown> = { alt: 'Dogo con tocino y papas', credit: 'byFelixJR' },
) {
  const f = new FormData();
  f.set('datos', JSON.stringify(datos));
  f.set('original', await foto(ancho, alto), 'original');
  for (const w of MEDIA_WIDTHS.filter((w) => w < ancho)) {
    f.set(String(w), await foto(w, Math.round((alto * w) / ancho)), String(w));
  }
  return f;
}

const rechazo = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (!(error instanceof Rechazo)) throw new Error(`Se esperaba un Rechazo y llegó ${String(error)}`);
  return error;
};

let sqlite: ReturnType<typeof d1EnMemoria>['sqlite'];
let db: ReturnType<typeof d1EnMemoria>['d1'];
let r2: ReturnType<typeof cubetaEnMemoria>;
let inicial: Biblioteca;

beforeEach(async () => {
  ({ sqlite, d1: db } = d1EnMemoria());
  r2 = cubetaEnMemoria();
  inicial = await leerBiblioteca(db, HOY);
});

const porClave = (b: Biblioteca, key: string) => b.fotos.find((f) => f.key === key);

describe('leerBiblioteca', () => {
  it('trae las fotos del seed, dónde sale cada una y cuánto ocupan', () => {
    expect(inicial.fotos.length).toBe(15);
    expect(porClave(inicial, 'seed/boneless-papas')?.usos).toEqual([
      'Carrusel del inicio',
      'Pestaña Boneless',
    ]);
    expect(porClave(inicial, 'seed/carrito-cocinero')?.usos).toEqual(['Pestaña Ensalada', 'Pestaña Bebidas']);
    expect(porClave(inicial, 'seed/barra-toppings')?.usos).toContain('Eventos: “Cada dogo incluye”');
    expect(inicial.uso).toMatchObject({ subidasHoy: 0, topeDiario: 200, tope: 2_000_000_000 });
    expect(inicial.uso.bytes).toBeGreaterThan(0);
  });
});

describe('subirFoto', () => {
  it('guarda la foto en cada tamaño, la pone primero y la cuenta en el día', async () => {
    const despues = await subirFoto(db, r2.cubeta, await formulario(1080, 1350), HOY);

    const nueva = despues.fotos[0];
    expect(nueva).toMatchObject({
      width: 1080,
      height: 1350,
      alt: 'Dogo con tocino y papas',
      caption: null,
      credit: 'byFelixJR',
      usos: [],
    });
    expect(nueva?.key).toMatch(/^fotos\/2026-12-11-[0-9a-f]{12}$/);
    const claves = [...r2.objetos.keys()].sort();
    expect(claves).toEqual([nueva?.key, ...MEDIA_WIDTHS.map((w) => `${nueva?.key}@${w}`)].sort());
    expect([...r2.objetos.values()].every((o) => o.tipo === 'image/webp')).toBe(true);
    const total = [...r2.objetos.values()].reduce((s, o) => s + o.bytes, 0);
    expect(nueva?.bytes).toBe(total);
    expect(despues.uso.bytes).toBe(inicial.uso.bytes + total);
    expect(despues.uso.subidasHoy).toBe(1);

    // La página la ve (sin carrusel todavía) y su crédito.
    const sitio = await getSiteContent(db, HOY);
    expect(sitio.media.find((m) => m.r2Key === nueva?.key)).toMatchObject({
      inCarousel: false,
      kind: 'photo',
    });
  });

  it('a una foto angosta solo le pide los tamaños menores a ella', async () => {
    const despues = await subirFoto(db, r2.cubeta, await formulario(500, 700), HOY);
    const key = despues.fotos[0]?.key ?? '';
    expect([...r2.objetos.keys()].sort()).toEqual([key, `${key}@360`].sort());
  });

  it('acepta JPEG (Safari) y guarda su tipo', async () => {
    const f = new FormData();
    f.set('datos', JSON.stringify({ alt: 'El carrito de noche' }));
    f.set('original', await foto(400, 300, 'jpeg'));
    f.set('360', await foto(360, 270, 'jpeg'));
    await subirFoto(db, r2.cubeta, f, HOY);
    expect([...r2.objetos.values()].map((o) => o.tipo)).toEqual(['image/jpeg', 'image/jpeg']);
  });

  it('rechaza lo que no es foto sin guardar nada', async () => {
    const f = await formulario(1080, 1350);
    f.set('original', new Blob(['%PDF-1.7 no soy foto']));
    const error = await rechazo(subirFoto(db, r2.cubeta, f, HOY));
    expect(error.status).toBe(415);
    expect(error.cuerpo.mensaje).toContain('no es una foto');
    expect(r2.objetos.size).toBe(0);
    expect((await leerBiblioteca(db, HOY)).fotos.length).toBe(inicial.fotos.length);
  });

  it('rechaza una foto a la que le falta un tamaño o trae uno que no cuadra', async () => {
    const sinTamano = await formulario(1080, 1350);
    sinTamano.delete('540');
    expect((await rechazo(subirFoto(db, r2.cubeta, sinTamano, HOY))).status).toBe(400);

    const otraForma = await formulario(1080, 1350);
    otraForma.set('360', await foto(360, 360));
    expect((await rechazo(subirFoto(db, r2.cubeta, otraForma, HOY))).cuerpo.error).toBe('foto-incompleta');

    const otroTipo = await formulario(1080, 1350);
    otroTipo.set('720', await foto(720, 900, 'jpeg'));
    expect((await rechazo(subirFoto(db, r2.cubeta, otroTipo, HOY))).cuerpo.error).toBe('foto-incompleta');
    expect(r2.objetos.size).toBe(0);
  });

  it('rechaza una foto sin achicar', async () => {
    const error = await rechazo(subirFoto(db, r2.cubeta, await formulario(3000, 2000), HOY));
    expect(error.cuerpo.error).toBe('sin-achicar');
  });

  it('pide que diga qué se ve en la foto', async () => {
    const error = await subirFoto(db, r2.cubeta, await formulario(400, 400, { alt: '   ' }), HOY).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ZodError);
    expect((error as ZodError).issues[0]?.path).toEqual(['alt']);
  });

  it('no deja pasar de 2 GB y dice cuánto se usa', async () => {
    sqlite.exec("UPDATE media SET bytes = 1999990000 WHERE r2_key = 'seed/carrito-dia'");
    const error = await rechazo(subirFoto(db, r2.cubeta, await formulario(1080, 1350), HOY));
    expect(error.status).toBe(413);
    expect(error.cuerpo.mensaje).toMatch(/^Ya no cabe: usas 2 GB de 2 GB\./);
    expect(r2.objetos.size).toBe(0);
  });

  it(`no deja subir más de ${TOPE_DIARIO} al día, y al otro día vuelve a contar`, async () => {
    const contador = (day: string, count: number) =>
      sqlite.exec(
        `INSERT OR REPLACE INTO settings (key, value) VALUES ('uploads', '{"day":"${day}","count":${count}}')`,
      );

    contador(HOY, TOPE_DIARIO);
    const error = await rechazo(subirFoto(db, r2.cubeta, await formulario(400, 400), HOY));
    expect(error.status).toBe(429);
    expect(error.cuerpo.mensaje).toBe('Ya subiste 200 fotos hoy. Mañana puedes subir más.');

    contador('2026-12-10', TOPE_DIARIO);
    expect((await leerBiblioteca(db, HOY)).uso.subidasHoy).toBe(0);
    const despues = await subirFoto(db, r2.cubeta, await formulario(400, 400), HOY);
    expect(despues.uso.subidasHoy).toBe(1);
  });

  it('si D1 falla, borra de R2 lo que ya había subido', async () => {
    const dbQueFalla: BaseD1 = {
      prepare: (sql) => db.prepare(sql),
      batch: () => Promise.reject(new Error('D1 no responde')),
    };
    await expect(subirFoto(dbQueFalla, r2.cubeta, await formulario(1080, 1350), HOY)).rejects.toThrow(
      'D1 no responde',
    );
    expect(r2.objetos.size).toBe(0);
  });
});

describe('editarFoto', () => {
  it('cambia la descripción, el pie y el crédito; vacío queda sin texto', async () => {
    const id = porClave(inicial, 'seed/carrito-dia')?.id ?? 0;
    const despues = await editarFoto(
      db,
      id,
      { alt: 'El carrito de día', caption: '', credit: ' Rubén ' },
      HOY,
    );
    expect(despues.fotos.find((f) => f.id === id)).toMatchObject({
      alt: 'El carrito de día',
      caption: null,
      credit: 'Rubén',
    });
  });

  it('avisa si la foto ya no existe', async () => {
    await expect(editarFoto(db, 9999, { alt: 'x' }, HOY)).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe('borrarFoto', () => {
  it('la quita de la pestaña del menú y del carrusel, y borra sus archivos', async () => {
    const boneless = porClave(inicial, 'seed/boneless-papas');
    r2.objetos.set('seed/boneless-papas', { bytes: 1, tipo: 'image/webp' });
    r2.objetos.set('seed/boneless-papas@360', { bytes: 1, tipo: 'image/webp' });
    r2.objetos.set('seed/dogo-recorte', { bytes: 1, tipo: 'image/webp' });

    const despues = await borrarFoto(db, r2.cubeta, boneless?.id ?? 0, HOY);
    expect(porClave(despues, 'seed/boneless-papas')).toBeUndefined();
    expect([...r2.objetos.keys()]).toEqual(['seed/dogo-recorte']);

    const sitio = await getSiteContent(db, HOY);
    expect(sitio.menuPhotos['boneless']).toBeUndefined();
    expect(sitio.menuPhotos['dogos']?.key).toBe('seed/dogo-recorte');
    expect(sitio.media.some((m) => m.r2Key === 'seed/boneless-papas')).toBe(false);
  });

  it('quita la foto de la sección de eventos', async () => {
    const barra = porClave(inicial, 'seed/barra-toppings');
    await borrarFoto(db, r2.cubeta, barra?.id ?? 0, HOY);
    expect((await getSiteContent(db, HOY)).eventSettings.photoKey).toBeNull();
  });

  it('avisa si la foto ya no existe', async () => {
    await expect(borrarFoto(db, r2.cubeta, 9999, HOY)).rejects.toBeInstanceOf(NoEncontrado);
  });
});
