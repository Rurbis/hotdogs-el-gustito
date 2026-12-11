/**
 * Lo que la pantalla de avisos calcula sin ir al servidor: las fechas de "Hoy" / "Mañana", las horas
 * que propone, el texto sugerido y los problemas que se ven antes de mandar.
 */
import { formatTime } from '@gustito/shared/schedule';
import type { AvisoGuardado, EfectoAviso, SucursalDeAviso } from '../../lib/avisos';
import { aMinutos, aReloj } from '../sucursales/semana';

export type Cuando = 'hoy' | 'manana' | 'otras';

export interface AvisoEnCurso {
  efecto: EfectoAviso;
  cuando: Cuando;
  /** Solo con "Otras fechas" (YYYY-MM-DD). */
  desde: string;
  hasta: string;
  /** null = todas las sucursales. */
  locationId: number | null;
  abre: string;
  cierra: string;
  mensaje: string;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;
const PREDETERMINADO = { abre: '19:00', cierra: '23:00' };

const enUtc = (fecha: string) => new Date(`${fecha}T12:00:00Z`);

export function sumarDias(fecha: string, dias: number): string {
  const dia = enUtc(fecha);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

/** "viernes 11 de diciembre". */
export function fechaConDia(fecha: string): string {
  const dia = enUtc(fecha);
  return `${DIAS[dia.getUTCDay()]} ${dia.getUTCDate()} de ${MESES[dia.getUTCMonth()]}`;
}

/** Las fechas que se guardan según lo que se escogió. */
export function fechasDe(aviso: Pick<AvisoEnCurso, 'cuando' | 'desde' | 'hasta'>, hoy: string) {
  if (aviso.cuando === 'hoy') return { startsOn: hoy, endsOn: hoy };
  if (aviso.cuando === 'manana') return { startsOn: sumarDias(hoy, 1), endsOn: sumarDias(hoy, 1) };
  return { startsOn: aviso.desde, endsOn: aviso.hasta };
}

/**
 * Las horas que se proponen para "Abrimos con otro horario": las de siempre de esa sucursal ese día,
 * para que el dueño solo cambie la que es distinta.
 */
export function horasDeSiempre(
  sucursales: readonly SucursalDeAviso[],
  locationId: number | null,
  fecha: string,
): { abre: string; cierra: string } {
  const weekday = enUtc(fecha).getUTCDay();
  const candidatas = locationId === null ? sucursales : sucursales.filter((s) => s.id === locationId);
  const turnos = candidatas.flatMap((s) => s.hours);
  const turno = turnos.find((t) => t.weekday === weekday) ?? turnos[0];
  return turno ? { abre: aReloj(turno.opens), cierra: aReloj(turno.closes) } : PREDETERMINADO;
}

/** "Abrimos de 8 p.m. a 1 a.m." con las horas del reloj; null si falta una. */
function deA(abre: string, cierra: string) {
  const a = aMinutos(abre);
  const c = aMinutos(cierra);
  if (a === null || c === null || a === c) return null;
  return `de ${formatTime(a)} a ${formatTime(c)}`;
}

/** El texto que propone el panel. Sin "hoy": arriba ya sale la etiqueta del día. */
export function mensajeSugerido(efecto: EfectoAviso, abre: string, cierra: string): string {
  if (efecto === 'closed') return 'No abrimos';
  if (efecto === 'hours') {
    const horas = deA(abre, cierra);
    return horas ? `Abrimos ${horas}` : 'Abrimos con otro horario';
  }
  return '';
}

/** Qué le hace el aviso al horario, para la lista de avisos puestos. */
export function queHace(aviso: AvisoGuardado): string {
  const varios = aviso.startsOn !== aviso.endsOn;
  if (aviso.effect === 'closed') return varios ? 'Esos días no abre' : 'Ese día no abre';
  if (aviso.effect === 'hours' && aviso.opens !== null && aviso.closes !== null) {
    return `Abre de ${formatTime(aviso.opens)} a ${formatTime(aviso.closes)}`;
  }
  return 'Solo avisa: el horario no cambia';
}

/** Cierra la oración sin dejar dos puntos seguidos ("a 1 a.m." ya trae el suyo). */
export const conPunto = (texto: string) => (texto.endsWith('.') ? texto : `${texto}.`);

/** Cómo cambia "Abierto ahora" con el aviso que se está escribiendo. */
export function efectoEnElEstado(efecto: EfectoAviso, unDia: boolean): string {
  const cuando = unDia ? 'ese día' : 'esos días';
  if (efecto === 'closed') return `«Abierto ahora» dirá «Hoy no abrimos» ${cuando}.`;
  if (efecto === 'hours') return `«Abierto ahora» usará este horario ${cuando}.`;
  return 'El horario de siempre no cambia.';
}

/** Los problemas que se ven antes de mandar, con la llave del campo que marca el servidor. */
export function problemasDelAviso(aviso: AvisoEnCurso, hoy: string): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (aviso.efecto === 'hours') {
    const a = aMinutos(aviso.abre);
    const c = aMinutos(aviso.cierra);
    if (a === null || c === null) problemas['hours'] = 'Pon la hora en que abres y la hora en que cierras';
    else if (a === c) problemas['hours'] = 'Abre y cierra a la misma hora';
  }
  if (aviso.cuando === 'otras') {
    if (!aviso.desde) problemas['startsOn'] = 'Escoge desde qué día';
    else if (aviso.desde < hoy) problemas['startsOn'] = 'Esa fecha ya pasó';
    if (!aviso.hasta) problemas['endsOn'] = 'Escoge hasta qué día';
    else if (aviso.desde && aviso.hasta < aviso.desde) problemas['endsOn'] = 'Termina antes de empezar';
  }
  if (!aviso.mensaje.trim()) problemas['message'] = 'Escribe el aviso';
  return problemas;
}
