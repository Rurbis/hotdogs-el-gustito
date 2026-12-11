/**
 * El horario como se edita: los 7 días, de lunes a domingo, cada uno abierto o de descanso, con las
 * horas como en el reloj ("19:00"). El servidor lo guarda en minutos (ver lib/sucursales.ts).
 */
import { formatTime } from '@gustito/shared/schedule';
import type { TurnoGuardado } from '../../lib/sucursales';

const DIA = 24 * 60;

/** De lunes a domingo, como se dice un horario. 0 = domingo, igual que en la base. */
export const DIAS = [
  { weekday: 1, nombre: 'Lunes' },
  { weekday: 2, nombre: 'Martes' },
  { weekday: 3, nombre: 'Miércoles' },
  { weekday: 4, nombre: 'Jueves' },
  { weekday: 5, nombre: 'Viernes' },
  { weekday: 6, nombre: 'Sábado' },
  { weekday: 0, nombre: 'Domingo' },
] as const;

export interface DiaEditable {
  readonly weekday: number;
  readonly abre: boolean;
  /** "19:00". Un día de descanso guarda sus horas por si lo vuelven a abrir. */
  readonly opens: string;
  readonly closes: string;
}

/** Horas para un día que se abre por primera vez: las del primer día abierto, o 7 a 11 p.m. */
const PREDETERMINADO = { opens: '19:00', closes: '23:00' };

/** 1170 → "19:30"; 1500 → "01:00". */
export function aReloj(minutos: number): string {
  const m = ((minutos % DIA) + DIA) % DIA;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "19:30" → 1170; null si no es una hora. */
export function aMinutos(reloj: string): number | null {
  const partes = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(reloj);
  return partes ? Number(partes[1]) * 60 + Number(partes[2]) : null;
}

export function semanaEditable(turnos: readonly TurnoGuardado[]): DiaEditable[] {
  const primero = turnos[0];
  const base = primero ? { opens: aReloj(primero.opens), closes: aReloj(primero.closes) } : PREDETERMINADO;
  return DIAS.map(({ weekday }) => {
    const turno = turnos.find((t) => t.weekday === weekday);
    return turno
      ? { weekday, abre: true, opens: aReloj(turno.opens), closes: aReloj(turno.closes) }
      : { weekday, abre: false, ...base };
  });
}

/** Lo que va al servidor: solo los días que abre. */
export function turnosParaGuardar(semana: readonly DiaEditable[]) {
  return semana.filter((d) => d.abre).map(({ weekday, opens, closes }) => ({ weekday, opens, closes }));
}

/** Lo que está mal en un día abierto, para decirlo junto a sus horas. */
export function problemaDelDia(dia: DiaEditable): string | null {
  if (!dia.abre) return null;
  const abre = aMinutos(dia.opens);
  const cierra = aMinutos(dia.closes);
  if (abre === null || cierra === null) return 'Pon la hora en que abre y la hora en que cierra';
  if (abre === cierra) return 'Abre y cierra a la misma hora';
  return null;
}

const nombreDe = (weekday: number) => DIAS.find((d) => d.weekday === weekday)?.nombre.toLowerCase() ?? '';

/** "Cierra a la 1 a.m. del sábado" cuando el cierre cae de madrugada; si no, null. */
export function notaDeCierre(dia: DiaEditable): string | null {
  const abre = aMinutos(dia.opens);
  const cierra = aMinutos(dia.closes);
  if (!dia.abre || abre === null || cierra === null || cierra === abre) return null;
  if (cierra === 0) return 'Cierra a las 12 de la noche';
  if (cierra > abre) return null;
  const hora = formatTime(cierra);
  const articulo = cierra < 120 ? 'a la' : 'a las';
  return `Cierra ${articulo} ${hora} del ${nombreDe((dia.weekday + 1) % 7)}`;
}

/** Pone las horas de `desde` en los demás días abiertos. */
export function copiarHoras(semana: readonly DiaEditable[], desde: number): DiaEditable[] {
  const origen = semana.find((d) => d.weekday === desde);
  if (!origen) return [...semana];
  return semana.map((d) => (d.abre ? { ...d, opens: origen.opens, closes: origen.closes } : d));
}
