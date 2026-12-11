/**
 * Avisos contra un SQLite en memoria con la migración y el seed reales. Cada aviso se revisa también
 * del lado del sitio: getSiteContent, avisosVisibles (la franja de arriba) y "Abierto ahora".
 */
import { avisosVisibles, describeStatus, getBranchStatus, getSiteContent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { borrarAviso, crearAviso, hoyEnHermosillo, leerAvisos, MAXIMO_AVISOS } from './avisos.ts';
import { DatosInvalidos, NoEncontrado, Rechazo } from './errores.ts';

const HOY = '2026-12-11'; // viernes
const MANANA = '2026-12-12';
/** Viernes 11 a mediodía en Hermosillo (UTC−7). */
const MEDIODIA = new Date('2026-12-11T19:00:00Z');
/** Viernes 11 a las 9 p.m. */
const NOCHE = new Date('2026-12-12T04:00:00Z');
/** Sábado 12 a las 12:30 a.m.: sigue siendo el turno del viernes. */
const MADRUGADA = new Date('2026-12-12T07:30:00Z');

let db: ReturnType<typeof d1EnMemoria>['d1'];
beforeEach(() => {
  db = d1EnMemoria().d1;
});

const aviso = (cambios: Record<string, unknown> = {}) => ({
  locationId: null,
  effect: 'closed',
  startsOn: HOY,
  endsOn: HOY,
  message: 'No abrimos',
  hours: null,
  ...cambios,
});

/** Lo que dice el sitio de San Javier (la sucursal del "Abierto ahora") en ese instante. */
const estadoEnElSitio = async (ahora: Date, hoy = hoyEnHermosillo(ahora)) => {
  const { locations } = await getSiteContent(db, hoy);
  const sanJavier = locations.find((l) => l.name === 'San Javier');
  if (!sanJavier) throw new Error('Falta San Javier en el seed');
  return describeStatus(getBranchStatus(sanJavier.schedule, ahora));
};
const franja = async (hoy: string) => {
  const { notices, locations } = await getSiteContent(db, hoy);
  return avisosVisibles(notices, locations, hoy);
};
const camposDe = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (error instanceof ZodError) return error.issues.map((issue) => String(issue.path[0]));
  if (error instanceof DatosInvalidos) return Object.keys(error.campos);
  throw new Error(`Se esperaba un error de datos y llegó ${String(error)}`);
};

describe('leerAvisos', () => {
  it('sin avisos, trae las sucursales de la página con su horario de siempre', async () => {
    const { hoy, avisos, sucursales } = await leerAvisos(db, HOY);
    expect(hoy).toBe(HOY);
    expect(avisos).toEqual([]);
    expect(sucursales.map((s) => [s.name, s.hours.length])).toEqual([
      ['San Javier', 7],
      ['Los Viñedos', 0],
    ]);
  });

  it('no ofrece las sucursales escondidas', async () => {
    await db.prepare('UPDATE locations SET is_active = 0 WHERE id = 2').run();
    expect((await leerAvisos(db, HOY)).sucursales.map((s) => s.name)).toEqual(['San Javier']);
  });
});

describe('crearAviso', () => {
  it('"No abrimos" de hoy sale arriba y el sitio dice "Hoy no abrimos"', async () => {
    expect((await estadoEnElSitio(MEDIODIA)).detail).toBe('Abre hoy a las 7 p.m.');
    const { avisos } = await crearAviso(db, aviso(), HOY);
    expect(avisos).toMatchObject([{ message: 'No abrimos', effect: 'closed', sucursal: null }]);

    expect(await franja(HOY)).toEqual([
      { id: avisos[0]?.id, locationId: null, cuando: 'Hoy', sucursal: null, texto: 'No abrimos' },
    ]);
    expect(await estadoEnElSitio(MEDIODIA)).toMatchObject({
      short: 'Hoy no abrimos',
      detail: 'Abre mañana a las 7 p.m.',
    });
  });

  it('al vencer desaparece solo, y el siguiente aviso borra los vencidos', async () => {
    await crearAviso(db, aviso(), HOY);
    expect(await franja(MANANA)).toEqual([]);
    expect((await leerAvisos(db, MANANA)).avisos).toEqual([]);
    expect((await estadoEnElSitio(new Date('2026-12-12T19:00:00Z'))).short).toBe('Cerrado');

    await crearAviso(
      db,
      aviso({ startsOn: MANANA, endsOn: MANANA, effect: 'none', message: 'Hay elote' }),
      MANANA,
    );
    const filas = await db.prepare('SELECT message FROM notices').all<{ message: string }>();
    expect(filas.results.map((f) => f.message)).toEqual(['Hay elote']);
  });

  it('otro horario con cierre de madrugada: abre a las 8 y sigue abierto pasada la medianoche', async () => {
    const { avisos } = await crearAviso(
      db,
      aviso({
        effect: 'hours',
        hours: { opens: '20:00', closes: '01:00' },
        message: 'Abrimos de 8 p.m. a 1 a.m.',
      }),
      HOY,
    );
    expect(avisos[0]).toMatchObject({ opens: 1200, closes: 1500 });
    expect((await estadoEnElSitio(MEDIODIA)).detail).toBe('Abre hoy a las 8 p.m.');
    expect((await estadoEnElSitio(NOCHE)).short).toBe('Abierto ahora');
    expect(await estadoEnElSitio(MADRUGADA)).toMatchObject({
      short: 'Abierto ahora',
      detail: 'Cierra a la 1 a.m.',
    });
  });

  it('un aviso para mañana se anuncia desde hoy sin cambiar el horario de hoy', async () => {
    await crearAviso(db, aviso({ startsOn: MANANA, endsOn: MANANA }), HOY);
    expect((await franja(HOY)).map((a) => a.cuando)).toEqual(['Mañana']);
    expect((await estadoEnElSitio(MEDIODIA)).detail).toBe('Abre hoy a las 7 p.m.');
    expect((await franja(MANANA)).map((a) => a.cuando)).toEqual(['Hoy']);
  });

  it('el de una sucursal no toca a la otra y nombra la suya', async () => {
    const { avisos } = await crearAviso(db, aviso({ locationId: 2 }), HOY);
    expect(avisos[0]?.sucursal).toBe('Los Viñedos');
    expect((await estadoEnElSitio(MEDIODIA)).short).toBe('Cerrado');
    expect((await franja(HOY))[0]?.sucursal).toBe('Los Viñedos');
  });

  it('marca cada dato malo en su campo', async () => {
    expect(await camposDe(crearAviso(db, aviso({ message: '  ' }), HOY))).toEqual(['message']);
    expect(await camposDe(crearAviso(db, aviso({ effect: 'hours' }), HOY))).toEqual(['hours']);
    expect(
      await camposDe(
        crearAviso(db, aviso({ effect: 'hours', hours: { opens: '20:00', closes: '20:00' } }), HOY),
      ),
    ).toEqual(['hours']);
    expect(await camposDe(crearAviso(db, aviso({ startsOn: MANANA, endsOn: HOY }), HOY))).toEqual(['endsOn']);
    expect(await camposDe(crearAviso(db, aviso({ startsOn: '2026-12-10' }), HOY))).toEqual(['startsOn']);
    expect(await camposDe(crearAviso(db, aviso({ endsOn: '2027-12-13' }), HOY))).toEqual(['endsOn']);
    expect(await camposDe(crearAviso(db, aviso({ locationId: 99 }), HOY))).toEqual(['locationId']);
    expect(await camposDe(crearAviso(db, aviso({ effect: 'otra' }), HOY))).toEqual(['effect']);
  });

  it('no acepta avisos para una sucursal escondida', async () => {
    await db.prepare('UPDATE locations SET is_active = 0 WHERE id = 2').run();
    const error = await crearAviso(db, aviso({ locationId: 2 }), HOY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DatosInvalidos);
    expect((error as DatosInvalidos).campos['locationId']).toBe('Esa sucursal no sale en tu página');
  });

  it(`con ${MAXIMO_AVISOS} avisos puestos pide quitar uno`, async () => {
    for (let i = 0; i < MAXIMO_AVISOS; i++) await crearAviso(db, aviso({ message: `Aviso ${i}` }), HOY);
    const error = await crearAviso(db, aviso(), HOY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Rechazo);
    expect((error as Rechazo).status).toBe(409);
  });
});

describe('borrarAviso', () => {
  it('lo quita y el horario vuelve al de siempre', async () => {
    const { avisos } = await crearAviso(db, aviso(), HOY);
    const id = avisos[0]?.id ?? 0;
    expect((await borrarAviso(db, id, HOY)).avisos).toEqual([]);
    expect((await estadoEnElSitio(MEDIODIA)).short).toBe('Cerrado');
    await expect(borrarAviso(db, id, HOY)).rejects.toBeInstanceOf(NoEncontrado);
  });
});
