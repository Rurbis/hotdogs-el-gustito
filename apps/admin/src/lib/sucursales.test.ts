/**
 * Sucursales contra un SQLite en memoria con la migración y el seed reales. Cada cambio se revisa
 * también con getSiteContent y getBranchStatus: lo que lee el sitio y su "Abierto ahora".
 */
import { getBranchStatus, getSiteContent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { Conflicto, NoEncontrado, Rechazo } from './errores.ts';
import {
  borrarSucursal,
  crearSucursal,
  editarSucursal,
  leerSucursales,
  ordenarSucursales,
  pinDeLink,
  type Pedir,
  type SucursalEditable,
} from './sucursales.ts';

const HOY = '2026-12-11'; // viernes
/** Viernes 11 de diciembre a mediodía en Hermosillo (UTC−7). */
const MEDIODIA = new Date('2026-12-11T19:00:00Z');
/** Sábado 12 a la 1:30 a.m. en Hermosillo: madrugada después del viernes. */
const MADRUGADA = new Date('2026-12-12T08:30:00Z');

let db: ReturnType<typeof d1EnMemoria>['d1'];
beforeEach(() => {
  db = d1EnMemoria().d1;
});

const sitio = async () => (await getSiteContent(db, HOY)).locations;
const camposDe = async (promesa: Promise<unknown>) => {
  const error = await promesa.catch((e: unknown) => e);
  if (!(error instanceof ZodError)) throw new Error(`Se esperaba un ZodError y llegó ${String(error)}`);
  return error.issues.map((issue) => issue.path.join('.'));
};

/** Lo que manda la pantalla al guardar: la sucursal completa, con las horas como en el reloj. */
const cuerpo = (s: SucursalEditable, cambios: Record<string, unknown> = {}) => ({
  name: s.name,
  address: s.address,
  reference: s.reference ?? '',
  mapsQuery: s.mapsQuery,
  lat: s.lat,
  lng: s.lng,
  hoursNote: s.hoursNote ?? '',
  isActive: s.isActive,
  hours: [] as unknown[],
  ...cambios,
});

const primera = async () => {
  const [sanJavier, vinedos] = (await leerSucursales(db)).sucursales;
  if (!sanJavier || !vinedos) throw new Error('Faltan las sucursales del seed');
  return { sanJavier, vinedos };
};

describe('leerSucursales', () => {
  it('trae las del seed en orden, con el horario en minutos', async () => {
    const { sanJavier, vinedos } = await primera();
    expect(sanJavier).toMatchObject({ name: 'San Javier', isActive: true, lat: null });
    expect(sanJavier.hours).toHaveLength(7);
    expect(sanJavier.hours[5]).toEqual({ weekday: 5, opens: 1140, closes: 1440 });
    expect(vinedos).toMatchObject({
      name: 'Los Viñedos',
      hours: [],
      hoursNote: 'Pregunta el horario por WhatsApp',
    });
  });
});

describe('editarSucursal', () => {
  it('"Abierto ahora" usa el horario nuevo en la siguiente visita', async () => {
    const { sanJavier } = await primera();
    const antes = (await sitio())[0];
    expect(antes && getBranchStatus(antes.schedule, MEDIODIA).kind).toBe('closed');

    await editarSucursal(
      db,
      sanJavier.id,
      cuerpo(sanJavier, { hours: [{ weekday: 5, opens: '10:00', closes: '15:30' }] }),
    );
    const despues = (await sitio())[0];
    expect(despues && getBranchStatus(despues.schedule, MEDIODIA)).toMatchObject({
      kind: 'open',
      closesAt: 930,
    });
    expect(despues?.schedule.weekly).toEqual({ 5: { opens: 600, closes: 930 } });
  });

  it('un cierre antes de abrir es de madrugada del día siguiente', async () => {
    const { sanJavier } = await primera();
    const guardado = await editarSucursal(
      db,
      sanJavier.id,
      cuerpo(sanJavier, { hours: [{ weekday: 5, opens: '19:00', closes: '02:00' }] }),
    );
    expect(guardado.sucursales[0]?.hours).toEqual([{ weekday: 5, opens: 1140, closes: 1560 }]);
    const despues = (await sitio())[0];
    expect(despues && getBranchStatus(despues.schedule, MADRUGADA).kind).toBe('open');
  });

  it('guarda dirección, referencia, pin y nota; sin búsqueda usa la dirección en Hermosillo', async () => {
    const { vinedos } = await primera();
    await editarSucursal(
      db,
      vinedos.id,
      cuerpo(vinedos, {
        address: 'Blvd. Solidaridad #500',
        reference: '  ',
        mapsQuery: '',
        lat: 29.087123,
        lng: -110.979877,
        hoursNote: 'Horario por confirmar',
      }),
    );
    const enSitio = (await sitio())[1];
    expect(enSitio).toMatchObject({
      address: 'Blvd. Solidaridad #500',
      reference: null,
      mapsQuery: 'Blvd. Solidaridad #500, Hermosillo, Sonora',
      lat: 29.087123,
      lng: -110.979877,
      hoursNote: 'Horario por confirmar',
    });
  });

  it('una sucursal escondida no sale en el sitio pero sigue en el panel', async () => {
    const { vinedos } = await primera();
    await editarSucursal(db, vinedos.id, cuerpo(vinedos, { isActive: false }));
    expect((await sitio()).map((l) => l.name)).toEqual(['San Javier']);
    expect((await leerSucursales(db)).sucursales).toHaveLength(2);
  });

  it('marca cada campo malo y no cambia nada', async () => {
    const { sanJavier } = await primera();
    const campos = await camposDe(
      editarSucursal(
        db,
        sanJavier.id,
        cuerpo(sanJavier, {
          name: ' ',
          lat: 29.08,
          lng: null,
          hours: [
            { weekday: 1, opens: '19:00', closes: '19:00' },
            { weekday: 2, opens: '7 pm', closes: '23:00' },
          ],
        }),
      ),
    );
    expect(campos.sort()).toEqual(['hours.0', 'hours.1.opens', 'lat', 'name']);
    expect((await primera()).sanJavier.hours).toHaveLength(7);
  });

  it('rechaza un día repetido', async () => {
    const { sanJavier } = await primera();
    const turno = { weekday: 3, opens: '19:00', closes: '23:00' };
    expect(
      await camposDe(editarSucursal(db, sanJavier.id, cuerpo(sanJavier, { hours: [turno, turno] }))),
    ).toEqual(['hours']);
  });

  it('una sucursal que ya no existe', async () => {
    const { sanJavier } = await primera();
    await expect(editarSucursal(db, 999, cuerpo(sanJavier))).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe('crearSucursal', () => {
  it('la agrega al final y sale en el sitio con su horario', async () => {
    const { sanJavier } = await primera();
    const guardado = await crearSucursal(
      db,
      cuerpo(sanJavier, {
        name: 'Pueblo Dorado',
        address: 'Calle Falsa 123',
        hours: [{ weekday: 6, opens: '18:00', closes: '00:00' }],
      }),
    );
    expect(guardado.sucursales.map((s) => s.name)).toEqual(['San Javier', 'Los Viñedos', 'Pueblo Dorado']);
    const nueva = (await sitio())[2];
    expect(nueva).toMatchObject({
      slug: 'pueblo-dorado',
      schedule: { weekly: { 6: { opens: 1080, closes: 1440 } } },
    });

    const otra = await crearSucursal(db, cuerpo(sanJavier, { name: 'Pueblo Dorado', address: 'Otra calle' }));
    expect(otra.sucursales).toHaveLength(4);
    expect((await sitio()).map((l) => l.slug)).toContain('pueblo-dorado-2');
  });
});

describe('ordenarSucursales y borrarSucursal', () => {
  it('cambia el orden en el sitio', async () => {
    const { sanJavier, vinedos } = await primera();
    await ordenarSucursales(db, [vinedos.id, sanJavier.id]);
    expect((await sitio()).map((l) => l.name)).toEqual(['Los Viñedos', 'San Javier']);
    await expect(ordenarSucursales(db, [vinedos.id])).rejects.toBeInstanceOf(Conflicto);
  });

  it('quita la sucursal con su horario, pero nunca la última', async () => {
    const { sanJavier, vinedos } = await primera();
    await borrarSucursal(db, sanJavier.id);
    const horas = await db.prepare('SELECT COUNT(*) AS n FROM location_hours').first<{ n: number }>();
    expect(horas?.n).toBe(0);
    const error = await borrarSucursal(db, vinedos.id).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Rechazo);
    expect((error as Rechazo).cuerpo.error).toBe('ultima-sucursal');
    await expect(borrarSucursal(db, sanJavier.id)).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe('pinDeLink', () => {
  const largo =
    'https://www.google.com/maps/place/42.578496,1.895566/data=!4m6!3m5!1s0!7e2!8m2!3d42.5784957!4d1.8955661?entry=gps';
  const redirige =
    (destino: string | null, pedidos: string[] = []): Pedir =>
    async (url) => {
      pedidos.push(url);
      return new Response(null, {
        status: destino ? 302 : 404,
        headers: destino ? { location: destino } : {},
      });
    };
  const nuncaLlama: Pedir = () => Promise.reject(new Error('No debía salir a internet'));
  const rechazo = async (promesa: Promise<unknown>) => {
    const error = await promesa.catch((e: unknown) => e);
    if (!(error instanceof Rechazo)) throw new Error(`Se esperaba un Rechazo y llegó ${String(error)}`);
    return error;
  };

  it('un link largo o unas coordenadas no salen a internet', async () => {
    expect(await pinDeLink({ link: largo }, nuncaLlama)).toEqual({ lat: 42.578496, lng: 1.895566 });
    expect(await pinDeLink({ link: '29.0891, -110.9612' }, nuncaLlama)).toEqual({
      lat: 29.0891,
      lng: -110.9612,
    });
  });

  it('un link corto pregunta a dónde lleva, sin lo que agrega el cel', async () => {
    const pedidos: string[] = [];
    const punto = await pinDeLink(
      { link: 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8?g_st=ic' },
      redirige(largo, pedidos),
    );
    expect(punto).toEqual({ lat: 42.578496, lng: 1.895566 });
    expect(pedidos).toEqual(['https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8']);
  });

  it('si el link corto lleva a un lugar sin punto, explica cómo sacar el pin', async () => {
    const error = await rechazo(
      pinDeLink(
        { link: 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8' },
        redirige('https://maps.google.com/?q=Zapater%C3%ADa+Berl%C3%ADn&ftid=0x86ce:0x1'),
      ),
    );
    expect(error.status).toBe(422);
    expect(error.cuerpo.campos?.['link']).toMatch(/mantén presionado/);
  });

  it('no sigue redirecciones fuera de los links cortos de Google', async () => {
    const pedidos: string[] = [];
    await rechazo(
      pinDeLink(
        { link: 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8' },
        redirige('http://169.254.169.254/latest', pedidos),
      ),
    );
    expect(pedidos).toHaveLength(1);
  });

  it('lo que no es de Google Maps ni se intenta', async () => {
    for (const link of ['https://ejemplo.com/maps/@29.08,-110.96,17z', 'Paseo de la Vid 687']) {
      const error = await rechazo(pinDeLink({ link }, nuncaLlama));
      expect(error.cuerpo.error).toBe('no-es-mapa');
    }
  });

  it('si Google no contesta, lo dice', async () => {
    const error = await rechazo(pinDeLink({ link: 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8' }, nuncaLlama));
    expect(error.status).toBe(502);
  });
});
