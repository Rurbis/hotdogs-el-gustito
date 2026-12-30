/**
 * Logo y datos del negocio contra un SQLite en memoria con el seed real y una cubeta de mentira.
 * Cada cambio se revisa también con getSiteContent: lo que lee el sitio en la siguiente visita.
 */
import { getSiteContent } from '@gustito/shared';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { cubetaEnMemoria } from '../../test/cubeta-memoria.ts';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import type { BaseD1 } from './d1.ts';
import { Rechazo } from './errores.ts';
import { TOPE_DIARIO } from './fotos.ts';
import { guardarDatos, leerNegocio, subirLogo, type DatosNegocio } from './negocio.ts';

const HOY = '2026-12-11';

let db: ReturnType<typeof d1EnMemoria>['d1'];
let r2: ReturnType<typeof cubetaEnMemoria>;

beforeEach(() => {
  db = d1EnMemoria().d1;
  r2 = cubetaEnMemoria();
});

const sitio = async () => (await getSiteContent(db, HOY)).business;

const imagen = async (lado: number, formato: 'png' | 'webp' | 'jpeg', alto = lado) => {
  const lienzo = sharp({ create: { width: lado, height: alto, channels: 4, background: '#4a1003' } });
  return new Blob([new Uint8Array(await lienzo[formato]().toBuffer())]);
};

/** Lo que manda el panel: el logo cuadrado, sus tres íconos en PNG y la imagen para compartir en JPG. */
async function formulario(
  cambios: Partial<Record<'logo' | '32' | '180' | '512' | '1200', Blob | null>> = {},
) {
  const partes: Record<string, Blob | null> = {
    logo: await imagen(960, 'webp'),
    32: await imagen(32, 'png'),
    180: await imagen(180, 'png'),
    512: await imagen(512, 'png'),
    1200: await imagen(1200, 'jpeg', 630),
    ...cambios,
  };
  const f = new FormData();
  for (const [nombre, valor] of Object.entries(partes)) if (valor) f.set(nombre, valor, nombre);
  return f;
}

const rechazo = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (!(error instanceof Rechazo)) throw new Error(`Se esperaba un Rechazo y llegó ${String(error)}`);
  return error;
};

const camposDe = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (!(error instanceof ZodError)) throw new Error(`Se esperaba un ZodError y llegó ${String(error)}`);
  return error.issues.map((issue) => issue.path.join('.'));
};

describe('leerNegocio', () => {
  it('trae los datos del seed listos para los campos', async () => {
    expect(await leerNegocio(db)).toEqual({
      datos: {
        name: "Hot Dog's El Gustito",
        tagline: '¡Date un Gustito!',
        heroText: 'Hot dogs estilo Sonora, todas las noches en Hermosillo. San Javier y Los Viñedos.',
        menuNote: 'Precios en pesos. Para llevar o a domicilio en área limitada.',
        deliveryText: 'Área limitada. Mándanos mensaje por WhatsApp y te decimos si llegamos hasta tu casa.',
        whatsapp: '662 173 1333',
        instagram: 'hotdogselgustito_',
        tiktok: '',
        facebook: '',
      },
      logoKey: 'seed/logo',
    });
  });
});

describe('guardarDatos', () => {
  const base = async (): Promise<DatosNegocio> => (await leerNegocio(db)).datos;

  it('guarda todo y el sitio lo lee: WhatsApp listo para wa.me, redes como usuario', async () => {
    const despues = await guardarDatos(db, {
      ...(await base()),
      tagline: '¡Date otro Gustito!',
      heroText: 'Dogos estilo Sonora en San Javier.',
      whatsapp: '+52 (662) 555-0101',
      instagram: 'https://www.instagram.com/el.gustito/',
      tiktok: '@elgustito',
      facebook: 'https://www.facebook.com/elgustito',
    });
    expect(despues.datos).toMatchObject({
      whatsapp: '662 555 0101',
      instagram: 'el.gustito',
      tiktok: 'elgustito',
    });

    const contenido = await getSiteContent(db, HOY);
    expect(contenido.business).toMatchObject({
      tagline: '¡Date otro Gustito!',
      whatsapp: '526625550101',
      instagram: 'el.gustito',
      tiktok: 'elgustito',
      facebook: 'https://www.facebook.com/elgustito',
      logoKey: 'seed/logo',
    });
    expect(contenido.texts.heroText).toBe('Dogos estilo Sonora en San Javier.');
    expect(contenido.texts.menuNote).toBe('Precios en pesos. Para llevar o a domicilio en área limitada.');
  });

  it('la nota del menú y el texto a domicilio llegan al sitio sin tocar el de eventos', async () => {
    const antes = (await getSiteContent(db, HOY)).texts;
    await guardarDatos(db, {
      ...(await base()),
      menuNote: 'Precios en pesos. Solo para llevar.',
      deliveryText: 'Repartimos en San Javier y Los Viñedos.',
    });
    expect((await getSiteContent(db, HOY)).texts).toEqual({
      ...antes,
      menuNote: 'Precios en pesos. Solo para llevar.',
      deliveryText: 'Repartimos en San Javier y Los Viñedos.',
    });
  });

  it('la nota del menú y el texto a domicilio no pueden quedar vacíos ni pasarse de largo', async () => {
    const campos = await camposDe(
      guardarDatos(db, { ...(await base()), menuNote: '  ', deliveryText: 'a'.repeat(201) }),
    );
    expect(campos.sort()).toEqual(['deliveryText', 'menuNote']);
  });

  it('las redes vacías se quitan del sitio', async () => {
    await guardarDatos(db, { ...(await base()), instagram: '  ', facebook: '' });
    expect(await sitio()).toMatchObject({ instagram: null, facebook: null, tiktok: null });
  });

  it('un Facebook pegado sin https se completa', async () => {
    const despues = await guardarDatos(db, { ...(await base()), facebook: ' www.facebook.com/elgustito ' });
    expect(despues.datos.facebook).toBe('https://www.facebook.com/elgustito');
  });

  it('el WhatsApp debe tener 10 dígitos de México', async () => {
    for (const malo of ['662 173 133', '1 662 173 1333', '']) {
      expect(await camposDe(guardarDatos(db, { ...(await base()), whatsapp: malo }))).toEqual(['whatsapp']);
    }
    expect((await sitio()).whatsapp).toBe('526621731333');
  });

  it('rechaza lema largo, frase vacía, usuario raro y Facebook sin https', async () => {
    const campos = await camposDe(
      guardarDatos(db, {
        ...(await base()),
        tagline: 'Los hot dogs más sabrosos de todo Hermosillo',
        heroText: ' ',
        instagram: 'el gustito',
        facebook: 'javascript:alert(1)',
      }),
    );
    expect(campos.sort()).toEqual(['facebook', 'heroText', 'instagram', 'tagline']);
  });
});

describe('subirLogo', () => {
  it('guarda el logo y sus íconos, y el sitio usa el nuevo', async () => {
    const despues = await subirLogo(db, r2.cubeta, await formulario(), HOY);
    const key = despues.logoKey;
    expect(key).toMatch(/^logos\/2026-12-11-[0-9a-f]{12}$/);
    expect([...r2.objetos.keys()].sort()).toEqual(
      [key, `${key}@180`, `${key}@32`, `${key}@512`, `${key}@1200`].sort(),
    );
    expect(r2.objetos.get(key)?.tipo).toBe('image/webp');
    expect(r2.objetos.get(`${key}@32`)?.tipo).toBe('image/png');
    expect(r2.objetos.get(`${key}@1200`)?.tipo).toBe('image/jpeg');
    expect((await sitio()).logoKey).toBe(key);
  });

  it('al cambiarlo otra vez borra el anterior, pero nunca el del seed', async () => {
    const primero = (await subirLogo(db, r2.cubeta, await formulario(), HOY)).logoKey;
    const segundo = (
      await subirLogo(db, r2.cubeta, await formulario({ logo: await imagen(512, 'png') }), HOY)
    ).logoKey;
    expect([...r2.objetos.keys()].some((k) => k.startsWith(primero))).toBe(false);
    expect(r2.objetos.get(segundo)?.tipo).toBe('image/png');
    expect(r2.objetos.size).toBe(5);
  });

  it('cuenta en las subidas del día y respeta el tope', async () => {
    await subirLogo(db, r2.cubeta, await formulario(), HOY);
    const fila = await db
      .prepare("SELECT value FROM settings WHERE key = 'uploads'")
      .first<{ value: string }>();
    expect(JSON.parse(fila?.value ?? '{}')).toEqual({ day: HOY, count: 1 });

    await db
      .prepare("UPDATE settings SET value = json_object('day', ?, 'count', ?) WHERE key = 'uploads'")
      .bind(HOY, TOPE_DIARIO)
      .run();
    expect((await rechazo(subirLogo(db, r2.cubeta, await formulario(), HOY))).status).toBe(429);
  });

  it('rechaza lo que no es logo: JPG, archivos que no son imagen o nada', async () => {
    expect(
      (await rechazo(subirLogo(db, r2.cubeta, await formulario({ logo: await imagen(960, 'jpeg') }), HOY)))
        .status,
    ).toBe(415);
    expect(
      (await rechazo(subirLogo(db, r2.cubeta, await formulario({ logo: new Blob(['<svg/>']) }), HOY))).status,
    ).toBe(415);
    expect((await rechazo(subirLogo(db, r2.cubeta, await formulario({ logo: null }), HOY))).status).toBe(415);
    expect(r2.objetos.size).toBe(0);
  });

  it('pide el logo cuadrado y del tamaño que prepara el navegador, con sus tres íconos en PNG', async () => {
    const malos = [
      { logo: await imagen(960, 'webp', 700) },
      { logo: await imagen(200, 'png') },
      { logo: await imagen(1100, 'png') },
      { 180: null },
      { 32: await imagen(48, 'png') },
      { 512: await imagen(512, 'webp') },
      { 1200: null },
      { 1200: await imagen(1200, 'png', 630) },
      { 1200: await imagen(1200, 'jpeg') },
    ];
    for (const cambio of malos) {
      expect((await rechazo(subirLogo(db, r2.cubeta, await formulario(cambio), HOY))).status).toBe(400);
    }
    expect((await sitio()).logoKey).toBe('seed/logo');
  });

  it('si D1 falla después de subir a R2, borra lo que subió', async () => {
    const dbQueFalla: BaseD1 = {
      prepare: (sql) => db.prepare(sql),
      batch: () => Promise.reject(new Error('D1 no responde')),
    };
    await expect(subirLogo(dbQueFalla, r2.cubeta, await formulario(), HOY)).rejects.toThrow('D1 no responde');
    expect(r2.objetos.size).toBe(0);
    expect((await sitio()).logoKey).toBe('seed/logo');
  });
});
