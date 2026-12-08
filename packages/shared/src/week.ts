/**
 * El horario de la semana en palabras, como lo escribe el negocio en sus flyers:
 * "Domingo a jueves · 7 p.m. a 11 p.m." y "Viernes y sábado · 7 p.m. a 12 de la noche".
 */
import { formatTime, type DayHours, type Weekday, type WeeklyHours } from './schedule.ts';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
const SEMANA: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Un renglón del horario. `hours` en null es día de descanso. */
export interface WeekLine {
  readonly days: string;
  readonly hours: string | null;
}

/** "7 p.m. a 11 p.m."; en corto, "7 a 11 p.m." cuando las dos horas son p.m. (o a.m.). */
export function formatHoursRange({ opens, closes }: DayHours, short = false): string {
  const desde = formatTime(opens);
  const hasta = formatTime(closes);
  const sufijo = / (a\.m\.|p\.m\.)$/;
  const [, a] = sufijo.exec(desde) ?? [];
  const [, b] = sufijo.exec(hasta) ?? [];
  if (short && a && a === b) return `${desde.replace(sufijo, '')} a ${hasta}`;
  return `${desde} a ${hasta}`;
}

const mismoTurno = (a: DayHours | null, b: DayHours | null) =>
  a === b || (a !== null && b !== null && a.opens === b.opens && a.closes === b.closes);

function nombrarDias(desde: Weekday, hasta: Weekday, short: boolean): string {
  const nombres = short ? DIAS_CORTOS : DIAS;
  const primero = nombres[desde];
  const ultimo = nombres[hasta].toLowerCase();
  if (desde === hasta) return primero;
  return hasta - desde === 1 ? `${primero} y ${ultimo}` : `${primero} a ${ultimo}`;
}

/** Junta los días seguidos con el mismo turno, de domingo a sábado. Sin ningún día capturado, devuelve []. */
export function describeWeek(weekly: WeeklyHours, short = false): WeekLine[] {
  if (SEMANA.every((dia) => !weekly[dia])) return [];
  const turno = (dia: Weekday) => weekly[dia] ?? null;

  const grupos: { desde: Weekday; hasta: Weekday; horas: DayHours | null }[] = [];
  for (const dia of SEMANA) {
    const ultimo = grupos.at(-1);
    if (ultimo && mismoTurno(ultimo.horas, turno(dia))) ultimo.hasta = dia;
    else grupos.push({ desde: dia, hasta: dia, horas: turno(dia) });
  }

  if (grupos.length === 1 && grupos[0]?.horas)
    return [{ days: 'Todos los días', hours: formatHoursRange(grupos[0].horas, short) }];
  return grupos.map(({ desde, hasta, horas }) => ({
    days: nombrarDias(desde, hasta, short),
    hours: horas ? formatHoursRange(horas, short) : null,
  }));
}
