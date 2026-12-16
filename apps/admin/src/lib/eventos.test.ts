/**
 * Eventos contra un SQLite en memoria con la migración y el seed reales. Cada cambio se revisa
 * también del lado del sitio: lo que lee getSiteContent es lo que usan el cotizador y /eventos.
 */
import { allQuantities, getSiteContent, quoteEvent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { Conflicto, DatosInvalidos, NoEncontrado } from './errores.ts';
import {
  guardarIntro,
  guardarLista,
  guardarPaquetes,
  guardarPreguntas,
  leerEventos,
  ponerFotoEventos,
  type PaqueteEditable,
} from './eventos.ts';

const HOY = '2026-12-11';

let db: ReturnType<typeof d1EnMemoria>['d1'];
beforeEach(() => {
  db = d1EnMemoria().d1;
});

const sitio = () => getSiteContent(db, HOY);

/** Lo que manda la pantalla: la tabla completa, con los precios como los manda JSON. */
const tabla = (paquetes: readonly (Omit<PaqueteEditable, 'id'> & { id: number | null })[]) =>
  JSON.parse(JSON.stringify(paquetes)) as unknown;

/** El error por campo que devolvería la API. */
async function camposDe(promesa: Promise<unknown>): Promise<Record<string, string>> {
  const error = await promesa.then(
    () => null,
    (e: unknown) => e,
  );
  if (error instanceof DatosInvalidos) return { ...error.campos };
  if (error instanceof ZodError)
    return Object.fromEntries(error.issues.map((i) => [String(i.path[0]), i.message]));
  throw new Error(`Se esperaba un error de datos y llegó: ${String(error)}`);
}

describe('leer', () => {
  it('trae los paquetes del flyer con su tabla, las listas, el texto y la foto', async () => {
    const eventos = await leerEventos(db);
    expect(eventos.paquetes.map((p) => p.name)).toEqual(['Paquete 1', 'Paquete 2', 'Paquete 3']);
    expect(eventos.paquetes[0]?.prices).toEqual({ 60: 2200, 80: 2900, 100: 3300, 150: 4950, 200: 6600 });
    expect(eventos.listas.included[0]).toBe('Pan del día');
    expect(eventos.listas.bar).toHaveLength(18);
    expect(eventos.listas.extra_cost).toContain('Papas');
    expect(eventos.intro.length).toBeGreaterThan(0);
    expect(eventos.foto).toMatch(/barra-toppings/);
    expect(eventos.preguntas).toEqual([]);
    expect(eventos.fotos.some((f) => f.key === eventos.foto)).toBe(true);
  });
});

describe('paquetes y precios', () => {
  it('el cotizador usa los precios nuevos', async () => {
    const { paquetes } = await leerEventos(db);
    const cambiados = paquetes.map((p) =>
      p.name === 'Paquete 2' ? { ...p, prices: { ...p.prices, 100: 3990 } } : p,
    );
    const guardado = await guardarPaquetes(db, tabla(cambiados));
    expect(guardado.paquetes[1]?.prices[100]).toBe(3990);

    const { eventPackages } = await sitio();
    const paquete2 = eventPackages.find((p) => p.name === 'Paquete 2');
    if (!paquete2) throw new Error('Falta el Paquete 2');
    expect(quoteEvent(paquete2, 100)?.total).toBe(3990);
    // Lo demás no se movió.
    expect(eventPackages[0]?.prices).toEqual(paquetes[0]?.prices);
  });

  it('agregar 250 dogos crea su columna en el cotizador y en la tabla de /eventos', async () => {
    const { paquetes } = await leerEventos(db);
    const precios250: Record<string, number> = { 'Paquete 1': 8250, 'Paquete 2': 9500 };
    await guardarPaquetes(
      db,
      tabla(
        paquetes.map((p) => {
          const precio = precios250[p.name];
          return precio === undefined ? p : { ...p, prices: { ...p.prices, 250: precio } };
        }),
      ),
    );

    const { eventPackages } = await sitio();
    expect(allQuantities(eventPackages)).toEqual([60, 80, 100, 150, 200, 250]);
    expect(eventPackages.map((p) => quoteEvent(p, 250)?.total ?? null)).toEqual([8250, 9500, null]);
  });

  it('agrega, borra y reordena paquetes de un jalón', async () => {
    const { paquetes } = await leerEventos(db);
    const [p1, , p3] = paquetes;
    if (!p1 || !p3) throw new Error('Faltan paquetes del seed');
    const guardado = await guardarPaquetes(
      db,
      tabla([
        p3,
        { id: null, name: 'Paquete especial', includes: 'Con todo', prices: { 100: 4800 } },
        { ...p1, name: 'Sencillo' },
      ]),
    );

    expect(guardado.paquetes.map((p) => p.name)).toEqual(['Paquete 3', 'Paquete especial', 'Sencillo']);
    expect(guardado.paquetes[1]?.prices).toEqual({ 100: 4800 });
    expect(guardado.paquetes[0]?.id).toBe(p3.id);
    expect(guardado.paquetes[2]?.id).toBe(p1.id);

    const { eventPackages } = await sitio();
    expect(eventPackages.map((p) => p.name)).toEqual(['Paquete 3', 'Paquete especial', 'Sencillo']);
    expect(eventPackages.some((p) => p.name === 'Paquete 2')).toBe(false);
  });

  it('quitar una cantidad la quita de todos los paquetes', async () => {
    const { paquetes } = await leerEventos(db);
    await guardarPaquetes(
      db,
      tabla(
        paquetes.map((p) => ({
          ...p,
          prices: Object.fromEntries(Object.entries(p.prices).filter(([n]) => n !== '60')),
        })),
      ),
    );
    expect(allQuantities((await sitio()).eventPackages)).toEqual([80, 100, 150, 200]);
  });

  it('marca lo que está mal en su campo', async () => {
    const { paquetes } = await leerEventos(db);
    const [p1] = paquetes;
    if (!p1) throw new Error('Falta el Paquete 1');

    expect(await camposDe(guardarPaquetes(db, []))).toEqual({ paquetes: 'Deja al menos un paquete' });
    expect(await camposDe(guardarPaquetes(db, tabla([{ ...p1, prices: {} }])))).toEqual({
      prices: 'Pon al menos una cantidad con precio',
    });
    expect(await camposDe(guardarPaquetes(db, tabla([{ ...p1, prices: { 60: -5 } }])))).toEqual({
      prices: 'No puede ser negativo',
    });
    expect(await camposDe(guardarPaquetes(db, tabla([{ ...p1, name: '  ' }])))).toHaveProperty('name');
    expect(
      await camposDe(
        guardarPaquetes(
          db,
          tabla([p1, { id: null, name: 'paquete 1', includes: 'Otro', prices: { 60: 1 } }]),
        ),
      ),
    ).toEqual({ name: 'Ya hay un paquete que se llama «paquete 1»' });

    const trece = Object.fromEntries(
      Array.from({ length: 13 }, (_, i) => [String((i + 1) * 10), 100 * (i + 1)]),
    );
    expect(await camposDe(guardarPaquetes(db, tabla([{ ...p1, prices: trece }])))).toEqual({
      prices: 'Máximo 12 cantidades distintas de dogos',
    });
    // Nada de eso tocó la base.
    expect((await leerEventos(db)).paquetes).toEqual(paquetes);
  });

  it('un paquete que ya no existe es un conflicto, no un paquete nuevo', async () => {
    const { paquetes } = await leerEventos(db);
    const [p1] = paquetes;
    if (!p1) throw new Error('Falta el Paquete 1');
    await expect(
      guardarPaquetes(db, tabla([...paquetes, { ...p1, id: 999, name: 'Fantasma' }])),
    ).rejects.toThrow(Conflicto);
    await expect(guardarPaquetes(db, tabla([p1, { ...p1, name: 'Repetido' }]))).rejects.toThrow(Conflicto);
  });
});

describe('listas', () => {
  it('reemplaza la barra completa, en su orden', async () => {
    const guardado = await guardarLista(db, 'bar', ['  Aguacate ', 'Jalapeños', 'Queso fundido']);
    expect(guardado.listas.bar).toEqual(['Aguacate', 'Jalapeños', 'Queso fundido']);
    expect((await sitio()).eventLists.bar).toEqual(['Aguacate', 'Jalapeños', 'Queso fundido']);
    // Las demás listas no se tocan.
    expect(guardado.listas.included[0]).toBe('Pan del día');
  });

  it('una lista vacía deja de salir', async () => {
    await guardarLista(db, 'value', []);
    expect((await sitio()).eventLists.value).toEqual([]);
  });

  it('no deja repetidos, textos vacíos ni listas que no existen', async () => {
    expect(await camposDe(guardarLista(db, 'extra_cost', ['Platos', 'platos']))).toEqual({
      lista: '«platos» está dos veces',
    });
    expect(await camposDe(guardarLista(db, 'extra_cost', ['Platos', ' ']))).toHaveProperty('lista');
    await expect(guardarLista(db, 'postres', ['Pastel'])).rejects.toThrow(NoEncontrado);
    expect((await leerEventos(db)).listas.extra_cost).toContain('Servilletas');
  });
});

describe('texto, foto y preguntas', () => {
  it('cambia el texto de arriba de la sección', async () => {
    const guardado = await guardarIntro(db, { eventsIntro: 'Llevamos el carrito a tu fiesta.' });
    expect(guardado.intro).toBe('Llevamos el carrito a tu fiesta.');
    expect((await sitio()).texts.eventsIntro).toBe('Llevamos el carrito a tu fiesta.');
    await expect(guardarIntro(db, { eventsIntro: '' })).rejects.toThrow(ZodError);
  });

  it('pone otra foto en "Cada dogo incluye", o ninguna', async () => {
    const { fotos, foto } = await leerEventos(db);
    const otra = fotos.find((f) => f.key !== foto);
    if (!otra) throw new Error('El seed necesita al menos dos fotos');

    expect((await ponerFotoEventos(db, { key: otra.key })).foto).toBe(otra.key);
    expect((await sitio()).eventSettings.photoKey).toBe(otra.key);
    expect((await ponerFotoEventos(db, { key: null })).foto).toBeNull();
    expect(await camposDe(ponerFotoEventos(db, { key: 'no/existe.webp' }))).toEqual({
      key: 'Esa foto ya no está guardada',
    });
  });

  it('guarda las preguntas de /eventos sin perder la foto', async () => {
    const { foto } = await leerEventos(db);
    const faq = [
      { question: '¿Cuánto es de anticipo?', answer: 'La mitad al apartar.' },
      { question: '¿Hasta dónde llegan?', answer: 'A todo Hermosillo.' },
    ];
    const guardado = await guardarPreguntas(db, faq);
    expect(guardado.preguntas).toEqual(faq);
    expect(guardado.foto).toBe(foto);
    expect((await sitio()).eventSettings).toEqual({ photoKey: foto, faq });

    expect(await camposDe(guardarPreguntas(db, [{ question: '¿Y?', answer: '' }]))).toHaveProperty('answer');
    const trece = Array.from({ length: 13 }, (_, i) => ({ question: `¿${i}?`, answer: 'Sí.' }));
    expect(await camposDe(guardarPreguntas(db, trece))).toEqual({ preguntas: 'Máximo 12 preguntas' });
  });
});
