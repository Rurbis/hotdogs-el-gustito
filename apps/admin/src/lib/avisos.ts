/**
 * Avisos del día: "No abrimos", "Abrimos de 8 p.m. a 12 de la noche", "Estamos en la feria".
 * Para una sucursal o para todas, de un día a otro.
 *
 * Vencen solos: el sitio solo lee los que no han terminado (`ends_on >= hoy` en Hermosillo) y, al
 * poner uno nuevo, los vencidos se borran. El aviso sale en la página desde que se pone; los de
 * cierre u otro horario cambian "Abierto ahora" solo en sus días.
 */
import { clockSchema, dateSchema, getLocalTime, MAXIMO_AVISOS, noticeSchema } from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1 } from './d1.ts';
import { DatosInvalidos, NoEncontrado, Rechazo } from './errores.ts';

const DIA = 24 * 60;
export { MAXIMO_AVISOS };
/** Un aviso se puede poner hasta un año antes. */
const DIAS_ADELANTE = 366;

export type EfectoAviso = 'none' | 'closed' | 'hours';

export interface AvisoGuardado {
  readonly id: number;
  /** null = para todas las sucursales. */
  readonly locationId: number | null;
  /** El nombre de su sucursal (null si es para todas). */
  readonly sucursal: string | null;
  readonly message: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly effect: EfectoAviso;
  /** Solo con effect 'hours'; `closes` puede pasar de 1440 (de madrugada). */
  readonly opens: number | null;
  readonly closes: number | null;
}

export interface SucursalDeAviso {
  readonly id: number;
  readonly name: string;
  /** Su horario de siempre, para proponer las horas de un aviso de otro horario. */
  readonly hours: readonly { weekday: number; opens: number; closes: number }[];
}

export interface AvisosEditables {
  /** Hoy en Hermosillo (YYYY-MM-DD): la pantalla calcula con esto, no con el reloj del cel. */
  readonly hoy: string;
  readonly avisos: readonly AvisoGuardado[];
  /** Las que salen en la página, en su orden. */
  readonly sucursales: readonly SucursalDeAviso[];
}

/** Hoy en Hermosillo. */
export const hoyEnHermosillo = (ahora = new Date()) => getLocalTime(ahora).date;

const avisoSchema = z
  .object({
    locationId: z.number().int().positive().nullable().default(null),
    effect: z.enum(['none', 'closed', 'hours'], 'Escoge qué pasa'),
    startsOn: dateSchema,
    endsOn: dateSchema,
    message: z
      .string({ error: 'Escribe el aviso' })
      .trim()
      .min(1, 'Escribe el aviso')
      .max(140, 'Es muy largo: máximo 140 letras'),
    hours: z.object({ opens: clockSchema, closes: clockSchema }).nullable().default(null),
  })
  .superRefine((aviso, ctx) => {
    if (aviso.effect === 'hours' && !aviso.hours) {
      ctx.addIssue({
        code: 'custom',
        path: ['hours'],
        message: 'Pon la hora en que abres y la hora en que cierras',
      });
    }
    if (aviso.effect === 'hours' && aviso.hours && aviso.hours.opens === aviso.hours.closes) {
      ctx.addIssue({ code: 'custom', path: ['hours'], message: 'Abre y cierra a la misma hora' });
    }
    if (aviso.endsOn < aviso.startsOn) {
      ctx.addIssue({ code: 'custom', path: ['endsOn'], message: 'Termina antes de empezar' });
    }
  });

const sumarDias = (fecha: string, dias: number) => {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
};

interface AvisoFila {
  id: number;
  location_id: number | null;
  sucursal: string | null;
  message: string;
  starts_on: string;
  ends_on: string;
  effect: EfectoAviso;
  opens: number | null;
  closes: number | null;
}

/** Los avisos que no han vencido y las sucursales a las que se les puede poner uno. */
export async function leerAvisos(db: BaseD1, hoy: string): Promise<AvisosEditables> {
  const [avisos, sucursales, turnos] = await db.batch([
    db
      .prepare(
        `SELECT n.id, n.location_id, l.name AS sucursal, n.message, n.starts_on, n.ends_on, n.effect,
                n.opens, n.closes
         FROM notices n LEFT JOIN locations l ON l.id = n.location_id
         WHERE n.ends_on >= ? ORDER BY n.starts_on, n.id`,
      )
      .bind(hoy),
    db.prepare('SELECT id, name FROM locations WHERE is_active = 1 ORDER BY sort_order, id'),
    db.prepare('SELECT location_id, weekday, opens, closes FROM location_hours ORDER BY weekday'),
  ]);
  const horas = (turnos?.results ?? []) as {
    location_id: number;
    weekday: number;
    opens: number;
    closes: number;
  }[];
  return {
    hoy,
    avisos: ((avisos?.results ?? []) as AvisoFila[]).map((fila) => ({
      id: fila.id,
      locationId: fila.location_id,
      sucursal: fila.sucursal,
      message: fila.message,
      startsOn: fila.starts_on,
      endsOn: fila.ends_on,
      effect: fila.effect,
      opens: fila.opens,
      closes: fila.closes,
    })),
    sucursales: ((sucursales?.results ?? []) as { id: number; name: string }[]).map((s) => ({
      id: s.id,
      name: s.name,
      hours: horas
        .filter((h) => h.location_id === s.id)
        .map(({ weekday, opens, closes }) => ({ weekday, opens, closes })),
    })),
  };
}

/**
 * Pone un aviso. Las horas llegan como en el reloj ("20:00" a "01:00"): si el cierre es igual o
 * antes que la apertura, es de madrugada del día siguiente.
 */
export async function crearAviso(db: BaseD1, entrada: unknown, hoy: string): Promise<AvisosEditables> {
  const datos = avisoSchema.parse(entrada);
  const hours =
    datos.effect === 'hours' && datos.hours
      ? {
          opens: datos.hours.opens,
          closes: datos.hours.closes <= datos.hours.opens ? datos.hours.closes + DIA : datos.hours.closes,
        }
      : undefined;
  // La misma revisión que el seed y el sitio (mensaje, fechas y turno válidos).
  noticeSchema.parse({ ...datos, ...(hours ? { hours } : {}) });

  const problemas: Record<string, string> = {};
  if (datos.startsOn < hoy) problemas['startsOn'] = 'Esa fecha ya pasó';
  if (datos.endsOn < hoy) problemas['endsOn'] = 'Esa fecha ya pasó';
  if (datos.endsOn > sumarDias(hoy, DIAS_ADELANTE)) problemas['endsOn'] = 'Máximo un año adelante';
  if (datos.locationId !== null) {
    const sucursal = await db
      .prepare('SELECT is_active FROM locations WHERE id = ?')
      .bind(datos.locationId)
      .first<{ is_active: number }>();
    if (!sucursal) problemas['locationId'] = 'Esa sucursal ya no existe. Recarga la página.';
    else if (sucursal.is_active !== 1) problemas['locationId'] = 'Esa sucursal no sale en tu página';
  }
  if (Object.keys(problemas).length > 0) throw new DatosInvalidos(problemas);

  const vigentes = await db
    .prepare('SELECT COUNT(*) AS n FROM notices WHERE ends_on >= ?')
    .bind(hoy)
    .first<{ n: number }>();
  if ((vigentes?.n ?? 0) >= MAXIMO_AVISOS) {
    throw new Rechazo(409, {
      error: 'demasiados-avisos',
      mensaje: `Ya tienes ${MAXIMO_AVISOS} avisos puestos. Quita uno antes de poner otro.`,
    });
  }

  await db.batch([
    db.prepare('DELETE FROM notices WHERE ends_on < ?').bind(hoy),
    db
      .prepare(
        `INSERT INTO notices (location_id, message, starts_on, ends_on, effect, opens, closes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        datos.locationId,
        datos.message,
        datos.startsOn,
        datos.endsOn,
        datos.effect,
        hours?.opens ?? null,
        hours?.closes ?? null,
      ),
  ]);
  return leerAvisos(db, hoy);
}

/** Quita un aviso antes de que venza. */
export async function borrarAviso(db: BaseD1, id: number, hoy: string): Promise<AvisosEditables> {
  const existe = await db.prepare('SELECT id FROM notices WHERE id = ?').bind(id).first();
  if (!existe) throw new NoEncontrado('El aviso');
  await db.prepare('DELETE FROM notices WHERE id = ?').bind(id).run();
  return leerAvisos(db, hoy);
}
