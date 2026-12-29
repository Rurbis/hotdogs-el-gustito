/**
 * Reseñas contra un SQLite en memoria con la migración y el seed reales. Cada cambio se revisa
 * también del lado del sitio, con getSiteContent.
 */
import { getSiteContent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { Conflicto, DatosInvalidos, NoEncontrado, Rechazo } from './errores.ts';
import { guardarDatos, leerNegocio } from './negocio.ts';
import {
  borrarResena,
  crearResena,
  editarResena,
  guardarFicha,
  leerResenas,
  ordenarResenas,
} from './resenas.ts';
import { MAXIMO_RESENAS } from './topes.ts';

let db: ReturnType<typeof d1EnMemoria>['d1'];
beforeEach(() => {
  db = d1EnMemoria().d1;
});

const deGoogle = (cambios: Record<string, unknown> = {}) => ({
  author: 'Persona de prueba',
  body: 'Texto de prueba',
  source: 'google',
  rating: 4,
  sourceUrl: '',
  ...cambios,
});
const enElSitio = async () => (await getSiteContent(db, '2026-12-28')).reviews;
const errorDe = (promesa: Promise<unknown>) =>
  promesa.then(
    () => null,
    (e: unknown) => e,
  );
const mensajes = async (promesa: Promise<unknown>) => {
  const error = await errorDe(promesa);
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((i) => [i.path[0], i.message]));
  if (error instanceof DatosInvalidos) return error.campos;
  throw new Error(`Se esperaba un error de datos y llegó ${String(error)}`);
};

describe('leerResenas', () => {
  it('empieza sin reseñas y sin link: no se inventa ninguna', async () => {
    expect(await leerResenas(db)).toEqual({ resenas: [], ficha: '' });
    expect(await enElSitio()).toEqual([]);
  });
});

describe('crearResena', () => {
  it('sale en el sitio con su texto, nombre, fuente y estrellas', async () => {
    const link = 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8';
    await crearResena(db, deGoogle({ author: '  Persona de prueba ', sourceUrl: link }));
    expect(await enElSitio()).toEqual([
      {
        id: 1,
        author: 'Persona de prueba',
        body: 'Texto de prueba',
        source: 'google',
        rating: 4,
        sourceUrl: link,
        reviewedOn: null,
      },
    ]);
  });

  it('las de Google piden estrellas; las demás no las llevan aunque lleguen', async () => {
    expect(await mensajes(crearResena(db, deGoogle({ rating: null })))).toEqual({
      rating: 'Escoge cuántas estrellas le dio',
    });
    for (const source of ['facebook', 'instagram', 'manual']) {
      await crearResena(db, deGoogle({ source, rating: 2 }));
    }
    expect((await leerResenas(db)).resenas.map((r) => r.rating)).toEqual([null, null, null]);
    expect((await enElSitio()).map((r) => r.rating)).toEqual([null, null, null]);
  });

  it('respeta los renglones y quita los espacios de sobra', async () => {
    const { resenas } = await crearResena(db, deGoogle({ body: ' Uno  \r\ndos\n\n\n\ntres ' }));
    expect(resenas[0]?.body).toBe('Uno\ndos\n\ntres');
  });

  it('toma el link de lo que pega el cel y rechaza lo que no es https', async () => {
    const pegado = 'Mira esta reseña de Hot Dogs El Gustito\nhttps://maps.app.goo.gl/AbCd1234';
    const { resenas } = await crearResena(db, deGoogle({ sourceUrl: pegado }));
    expect(resenas[0]?.sourceUrl).toBe('https://maps.app.goo.gl/AbCd1234');
    for (const sourceUrl of ['javascript:alert(1)', 'http://ejemplo.com', 'hola']) {
      expect(await mensajes(crearResena(db, deGoogle({ sourceUrl }))), sourceUrl).toHaveProperty('sourceUrl');
    }
  });

  it('la que se dijo en persona no guarda link', async () => {
    const { resenas } = await crearResena(
      db,
      deGoogle({ source: 'manual', sourceUrl: 'https://ejemplo.com/x' }),
    );
    expect(resenas[0]?.sourceUrl).toBe('');
  });

  it('vacía, muy larga o de otra fuente, lo dice en español', async () => {
    expect(
      await mensajes(
        crearResena(db, { author: ' ', body: 'x'.repeat(601), source: 'yelp', rating: 5, sourceUrl: '' }),
      ),
    ).toMatchObject({
      author: 'No puede quedar vacío',
      body: 'Es muy largo: máximo 600 letras',
      source: 'Escoge de dónde es',
    });
    expect(await enElSitio()).toEqual([]);
  });

  it(`no pasa de ${MAXIMO_RESENAS}`, async () => {
    for (let n = 0; n < MAXIMO_RESENAS; n++) await crearResena(db, deGoogle());
    expect(await errorDe(crearResena(db, deGoogle()))).toBeInstanceOf(Rechazo);
    expect(await enElSitio()).toHaveLength(MAXIMO_RESENAS);
  });
});

describe('editar, ordenar y borrar', () => {
  beforeEach(async () => {
    for (const author of ['Uno', 'Dos', 'Tres']) await crearResena(db, deGoogle({ author }));
  });
  const nombres = async () => (await enElSitio()).map((r) => r.author);

  it('cambia una sin moverla de lugar', async () => {
    await editarResena(db, 2, deGoogle({ author: 'Dos bis', source: 'instagram' }));
    expect(await nombres()).toEqual(['Uno', 'Dos bis', 'Tres']);
    expect((await enElSitio())[1]).toMatchObject({ source: 'instagram', rating: null });
  });

  it('las ordena, y una nueva entra al final', async () => {
    await ordenarResenas(db, [3, 1, 2]);
    await crearResena(db, deGoogle({ author: 'Cuatro' }));
    expect(await nombres()).toEqual(['Tres', 'Uno', 'Dos', 'Cuatro']);
  });

  it('un orden al que le falta o le sobra una no se guarda', async () => {
    for (const ids of [[1, 2], [1, 2, 2], [1, 2, 9], []]) {
      expect(await errorDe(ordenarResenas(db, ids)), String(ids)).toBeInstanceOf(Conflicto);
    }
    expect(await nombres()).toEqual(['Uno', 'Dos', 'Tres']);
  });

  it('borra una; sin ninguna, el sitio se queda sin reseñas', async () => {
    await borrarResena(db, 2);
    expect(await nombres()).toEqual(['Uno', 'Tres']);
    await borrarResena(db, 1);
    expect((await borrarResena(db, 3)).resenas).toEqual([]);
    expect(await ordenarResenas(db, [])).toMatchObject({ resenas: [] });
  });

  it('la que ya no existe, lo dice', async () => {
    expect(await errorDe(editarResena(db, 9, deGoogle()))).toBeInstanceOf(NoEncontrado);
    expect(await errorDe(borrarResena(db, 9))).toBeInstanceOf(NoEncontrado);
  });
});

describe('guardarFicha', () => {
  const FICHA = 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8';
  const enAjustes = async () => (await getSiteContent(db, '2026-12-28')).business.googleMaps;

  it('guarda el link limpio y vacío lo quita', async () => {
    const { ficha } = await guardarFicha(db, { link: `Hot Dogs El Gustito\n${FICHA}?g_st=ic` });
    expect(ficha).toBe(FICHA);
    expect(await enAjustes()).toBe(FICHA);
    expect((await guardarFicha(db, { link: ' ' })).ficha).toBe('');
    expect(await enAjustes()).toBeNull();
  });

  it('un link de otro lado se rechaza y deja el que estaba', async () => {
    await guardarFicha(db, { link: FICHA });
    for (const link of ['https://www.facebook.com/x', 'javascript:alert(1)', 'mi negocio']) {
      expect(await mensajes(guardarFicha(db, { link })), link).toHaveProperty('link');
    }
    expect(await enAjustes()).toBe(FICHA);
  });

  it('no se pisa con "Logo y datos"', async () => {
    const antes = await leerNegocio(db);
    await guardarFicha(db, { link: FICHA });
    expect(await leerNegocio(db)).toEqual(antes);
    await guardarDatos(db, { ...antes.datos, name: 'Otro nombre' });
    expect(await enAjustes()).toBe(FICHA);
  });
});
