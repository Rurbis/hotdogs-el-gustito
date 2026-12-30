import { BUSINESS_TIME_ZONE } from './time-zone.ts';

/** 0 = domingo … 6 = sábado, como `Date.getDay()`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Horario de un día en minutos desde la medianoche de ese día.
 * `closes` puede pasar de 1440 cuando cierra de madrugada: 1500 es la 1 a.m. del día siguiente.
 */
export interface DayHours {
  readonly opens: number;
  readonly closes: number;
}

/** Horario de la semana. Un día sin entrada o en `null` es de descanso. */
export type WeeklyHours = Readonly<Partial<Record<Weekday, DayHours | null>>>;

/** Aviso que cambia el horario entre dos fechas (YYYY-MM-DD, ambas incluidas). */
export type HoursChange =
  | { readonly from: string; readonly until: string; readonly closed: true }
  | { readonly from: string; readonly until: string; readonly closed: false; readonly hours: DayHours };

export interface BranchSchedule {
  readonly weekly: WeeklyHours;
  /** Si dos avisos tocan la misma fecha, gana el último. */
  readonly changes?: readonly HoursChange[];
}

export interface LocalTime {
  /** Fecha en Hermosillo, YYYY-MM-DD. */
  readonly date: string;
  readonly weekday: Weekday;
  /** Minutos desde la medianoche en Hermosillo. */
  readonly minutes: number;
}

export interface NextOpening {
  /** 0 = hoy, 1 = mañana… */
  readonly daysAhead: number;
  readonly weekday: Weekday;
  readonly opensAt: number;
  readonly minutesUntil: number;
}

export type ClosedReason = 'notice' | 'rest-day' | 'before-open' | 'after-close';

export type BranchStatus =
  | { readonly kind: 'open'; readonly closesAt: number; readonly minutesLeft: number }
  | { readonly kind: 'closed'; readonly reason: ClosedReason; readonly nextOpening: NextOpening | null }
  | { readonly kind: 'unknown' };

export interface StatusText {
  readonly short: string;
  readonly detail: string;
  readonly remaining: string;
}

const DAY = 24 * 60;
/** Hasta dónde se busca la próxima apertura. Más allá se dice "Volvemos pronto". */
const LOOKAHEAD_DAYS = 14;
const WEEKDAYS: Record<string, Weekday> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

const localParts = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Fecha, día de la semana y minuto de ese instante en Hermosillo. */
export function getLocalTime(now: Date): LocalTime {
  const parts = Object.fromEntries(localParts.formatToParts(now).map((p) => [p.type, p.value]));
  const weekday = WEEKDAYS[parts['weekday'] ?? ''];
  if (weekday === undefined) throw new Error(`Día de la semana inesperado: ${parts['weekday']}`);
  return {
    date: `${parts['year']}-${parts['month']}-${parts['day']}`,
    weekday,
    minutes: Number(parts['hour']) * 60 + Number(parts['minute']),
  };
}

export function addDays(date: string, days: number): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

const shiftWeekday = (weekday: Weekday, days: number) => ((((weekday + days) % 7) + 7) % 7) as Weekday;

/** Horario efectivo de una fecha: el de la semana, salvo que un aviso lo cambie. */
function hoursOn(schedule: BranchSchedule, date: string, weekday: Weekday) {
  const changes = schedule.changes ?? [];
  for (let i = changes.length - 1; i >= 0; i--) {
    const change = changes[i];
    if (change && change.from <= date && date <= change.until) {
      return { hours: change.closed ? null : change.hours, byNotice: true };
    }
  }
  return { hours: schedule.weekly[weekday] ?? null, byNotice: false };
}

function findNextOpening(schedule: BranchSchedule, now: LocalTime): NextOpening | null {
  for (let daysAhead = 0; daysAhead <= LOOKAHEAD_DAYS; daysAhead++) {
    const weekday = shiftWeekday(now.weekday, daysAhead);
    const { hours } = hoursOn(schedule, addDays(now.date, daysAhead), weekday);
    if (!hours || (daysAhead === 0 && now.minutes >= hours.opens)) continue;
    return {
      daysAhead,
      weekday,
      opensAt: hours.opens,
      minutesUntil: daysAhead * DAY + hours.opens - now.minutes,
    };
  }
  return null;
}

/** ¿Está abierta la sucursal en ese instante? Función pura: el "ahora" llega como parámetro. */
export function getBranchStatus(schedule: BranchSchedule, now: Date): BranchStatus {
  if (!Object.values(schedule.weekly).some(Boolean)) return { kind: 'unknown' };

  const local = getLocalTime(now);

  // El turno de ayer que cierra de madrugada sigue abierto hoy temprano.
  const yesterday = hoursOn(schedule, addDays(local.date, -1), shiftWeekday(local.weekday, -1)).hours;
  if (yesterday && yesterday.closes > DAY && local.minutes < yesterday.closes - DAY) {
    return { kind: 'open', closesAt: yesterday.closes, minutesLeft: yesterday.closes - DAY - local.minutes };
  }

  const today = hoursOn(schedule, local.date, local.weekday);
  if (today.hours && local.minutes >= today.hours.opens && local.minutes < today.hours.closes) {
    return { kind: 'open', closesAt: today.hours.closes, minutesLeft: today.hours.closes - local.minutes };
  }

  let reason: ClosedReason;
  if (!today.hours) reason = today.byNotice ? 'notice' : 'rest-day';
  else reason = local.minutes < today.hours.opens ? 'before-open' : 'after-close';

  return { kind: 'closed', reason, nextOpening: findNextOpening(schedule, local) };
}

/** "7 p.m.", "7:30 p.m.", "12 de la noche", "1 a.m.". */
export function formatTime(minutes: number): string {
  const m = ((minutes % DAY) + DAY) % DAY;
  if (m === 0) return '12 de la noche';
  const hour = Math.floor(m / 60);
  const minute = m % 60;
  const hour12 = ((hour + 11) % 12) + 1;
  return `${hour12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'a.m.' : 'p.m.'}`;
}

/** "a la 1 a.m." pero "a las 7 p.m.". */
function atTime(minutes: number): string {
  const text = formatTime(minutes);
  return /^1[ :]/.test(text) ? `a la ${text}` : `a las ${text}`;
}

/** "45 min", "2 h", "2 h 5 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Los textos que ve el cliente para un estado. */
export function describeStatus(status: BranchStatus): StatusText {
  if (status.kind === 'unknown') {
    return { short: 'Horario por confirmar', detail: 'Pregúntanos por WhatsApp', remaining: '' };
  }
  if (status.kind === 'open') {
    return {
      short: 'Abierto ahora',
      detail: `Cierra ${atTime(status.closesAt)}`,
      remaining: formatDuration(status.minutesLeft),
    };
  }

  const short = status.reason === 'notice' ? 'Hoy no abrimos' : 'Cerrado';
  const next = status.nextOpening;
  if (!next) return { short, detail: 'Volvemos pronto', remaining: '' };

  const when =
    next.daysAhead === 0 ? 'hoy' : next.daysAhead === 1 ? 'mañana' : `el ${WEEKDAY_NAMES[next.weekday]}`;
  return {
    short,
    detail: `Abre ${when} ${atTime(next.opensAt)}`,
    remaining: formatDuration(next.minutesUntil),
  };
}
