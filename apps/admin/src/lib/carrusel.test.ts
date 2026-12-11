/**
 * Las fotos del inicio contra un SQLite en memoria con la migración y el seed reales.
 * Cada cambio se revisa también con getSiteContent: lo que lee la página pública al recargar.
 */
import { getSiteContent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { TOPE_CARRUSEL, guardarAjuste, leerCarrusel, ponerFotos, type CarruselEditable } from './carrusel.ts';
import { Conflicto } from './errores.ts';

const HOY = '2026-12-11';

let db: ReturnType<typeof d1EnMemoria>['d1'];
let inicial: CarruselEditable;

beforeEach(async () => {
  db = d1EnMemoria().d1;
  inicial = await leerCarrusel(db);
});

const ids = (fotos: CarruselEditable['enCarrusel']) => fotos.map((f) => f.id);
/** Las fotos del carrusel como las pinta el inicio. */
const enElInicio = async () =>
  (await getSiteContent(db, HOY)).media.filter((m) => m.inCarousel && m.kind === 'photo').map((m) => m.r2Key);

describe('leerCarrusel', () => {
  it('trae el ajuste del seed, las 12 fotos del carrusel en orden y las demás aparte', async () => {
    expect(inicial.ajuste).toEqual({ display: 'ambos', firstView: 'tira' });
    expect(inicial.enCarrusel).toHaveLength(12);
    expect(inicial.enCarrusel[0]?.key).toBe('seed/dogo-papas-vapor');
    expect(inicial.enCarrusel.map((f) => f.key)).toEqual(await enElInicio());
    expect(inicial.otras.map((f) => f.key).sort()).toEqual([
      'seed/carrito-cocinero',
      'seed/dogo-recorte',
      'seed/papas-dogo',
    ]);
  });
});

describe('guardarAjuste', () => {
  it('cambia cómo se muestran y cuál sale primero, y el inicio lo lee', async () => {
    const despues = await guardarAjuste(db, { display: 'ambos', firstView: 'abanico' });
    expect(despues.ajuste).toEqual({ display: 'ambos', firstView: 'abanico' });
    expect((await getSiteContent(db, HOY)).carousel).toEqual({ display: 'ambos', firstView: 'abanico' });

    await guardarAjuste(db, { display: 'tira', firstView: 'abanico' });
    expect((await getSiteContent(db, HOY)).carousel.display).toBe('tira');
  });

  it('rechaza opciones fuera de la lista', async () => {
    await expect(guardarAjuste(db, { display: 'circulo', firstView: 'tira' })).rejects.toBeInstanceOf(
      ZodError,
    );
    await expect(guardarAjuste(db, { display: 'ambos', firstView: 'ambos' })).rejects.toBeInstanceOf(
      ZodError,
    );
    expect((await leerCarrusel(db)).ajuste).toEqual(inicial.ajuste);
  });
});

describe('ponerFotos', () => {
  it('cambia el orden', async () => {
    const alReves = [...ids(inicial.enCarrusel)].reverse();
    const despues = await ponerFotos(db, { ids: alReves });
    expect(ids(despues.enCarrusel)).toEqual(alReves);
    expect(await enElInicio()).toEqual(despues.enCarrusel.map((f) => f.key));
  });

  it('agrega y quita: las que no van pasan a "otras"', async () => {
    const recorte = inicial.otras.find((f) => f.key === 'seed/dogo-recorte');
    const [primera, ...resto] = ids(inicial.enCarrusel);
    const despues = await ponerFotos(db, { ids: [recorte?.id, ...resto] });

    expect(despues.enCarrusel[0]?.key).toBe('seed/dogo-recorte');
    expect(despues.enCarrusel).toHaveLength(12);
    expect(ids(despues.otras)).toContain(primera);
    expect(await enElInicio()).toEqual(despues.enCarrusel.map((f) => f.key));
  });

  it('se puede dejar vacío: el inicio ya no pinta el carrusel', async () => {
    const despues = await ponerFotos(db, { ids: [] });
    expect(despues.enCarrusel).toEqual([]);
    expect(despues.otras).toHaveLength(15);
    expect(await enElInicio()).toEqual([]);
  });

  it('no acepta repetidas ni más del tope', async () => {
    const [una] = ids(inicial.enCarrusel);
    await expect(ponerFotos(db, { ids: [una, una] })).rejects.toBeInstanceOf(ZodError);
    const muchas = Array.from({ length: TOPE_CARRUSEL + 1 }, (_, i) => i + 1);
    await expect(ponerFotos(db, { ids: muchas })).rejects.toBeInstanceOf(ZodError);
  });

  it('si una foto ya no existe, no cambia nada y pide recargar', async () => {
    const error = await ponerFotos(db, { ids: [...ids(inicial.enCarrusel), 9999] }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Conflicto);
    expect((error as Conflicto).message).toMatch(/Recarga la página/);
    expect(ids((await leerCarrusel(db)).enCarrusel)).toEqual(ids(inicial.enCarrusel));
  });
});
