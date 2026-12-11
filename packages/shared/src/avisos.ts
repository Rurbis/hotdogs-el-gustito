/**
 * Cómo se anuncian los avisos del día en la página.
 *
 * Un aviso sale desde que el dueño lo pone hasta su último día, y luego desaparece solo. El texto
 * del dueño no dice cuándo ("No abrimos"); la etiqueta la calcula la página al servirla ("Hoy",
 * "Mañana", "El sábado", "Del 24 al 26 de diciembre"), así un aviso puesto un día antes nunca dice
 * "mañana" cuando ya es hoy.
 */
import type { Location, Notice } from './content.ts';

/** Más avisos a la vez ya no se leen arriba de la página. */
export const MAXIMO_AVISOS = 6;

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
/** Hasta 6 días adelante basta el nombre del día; a los 7 ya se repite el de hoy. */
const SEMANA = 6;

const partes = (fecha: string) => {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return { anio, mes, dia };
};
const utc = (fecha: string) => {
  const { anio, mes, dia } = partes(fecha);
  return Date.UTC(anio, mes - 1, dia);
};
/** Días de `desde` a `hasta` (negativo si `hasta` es antes). */
const diasEntre = (desde: string, hasta: string) => Math.round((utc(hasta) - utc(desde)) / 86_400_000);
const nombreDia = (fecha: string) => DIAS[new Date(utc(fecha)).getUTCDay()] ?? '';
const nombreMes = (fecha: string) => MESES[partes(fecha).mes - 1] ?? '';
/** "24 de diciembre". */
const fechaLarga = (fecha: string) => `${partes(fecha).dia} de ${nombreMes(fecha)}`;
const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "el sábado" si cae en esta semana, si no "el 24 de diciembre". */
function elDia(fecha: string, hoy: string) {
  return diasEntre(hoy, fecha) <= SEMANA ? `el ${nombreDia(fecha)}` : `el ${fechaLarga(fecha)}`;
}

/**
 * Cuándo aplica un aviso, visto desde `hoy` (YYYY-MM-DD en Hermosillo). Cadena vacía si ya venció.
 */
export function cuandoAviso(startsOn: string, endsOn: string, hoy: string): string {
  if (endsOn < hoy) return '';
  const hastaFin = diasEntre(hoy, endsOn);

  // Ya empezó: lo que importa es hasta cuándo dura.
  if (startsOn <= hoy) {
    if (hastaFin === 0) return 'Hoy';
    if (hastaFin === 1) return 'Hoy y mañana';
    return `Hasta ${elDia(endsOn, hoy)}`;
  }

  const hastaInicio = diasEntre(hoy, startsOn);
  if (startsOn === endsOn) return hastaInicio === 1 ? 'Mañana' : mayuscula(elDia(startsOn, hoy));
  if (hastaFin <= SEMANA) return `Del ${nombreDia(startsOn)} al ${nombreDia(endsOn)}`;
  if (partes(startsOn).mes === partes(endsOn).mes && partes(startsOn).anio === partes(endsOn).anio) {
    return `Del ${partes(startsOn).dia} al ${fechaLarga(endsOn)}`;
  }
  return `Del ${fechaLarga(startsOn)} al ${fechaLarga(endsOn)}`;
}

export interface AvisoVisible {
  readonly id: number;
  /** null = para todas las sucursales. */
  readonly locationId: number | null;
  /** "Hoy", "Mañana", "Del 24 al 26 de diciembre"… */
  readonly cuando: string;
  /** El nombre de la sucursal, solo si hay más de una y el aviso es de una sola. */
  readonly sucursal: string | null;
  readonly texto: string;
}

/**
 * Los avisos que muestra la página hoy: los que no han vencido y son para todas o para una
 * sucursal que sale en la página (los de una sucursal escondida no se anuncian).
 */
export function avisosVisibles(
  notices: readonly Notice[],
  locations: readonly Pick<Location, 'id' | 'name'>[],
  hoy: string,
): AvisoVisible[] {
  const varias = locations.length > 1;
  const visibles: AvisoVisible[] = [];
  for (const notice of notices) {
    const sucursal = notice.locationId === null ? null : locations.find((l) => l.id === notice.locationId);
    if (sucursal === undefined) continue;
    const cuando = cuandoAviso(notice.startsOn, notice.endsOn, hoy);
    if (!cuando) continue;
    visibles.push({
      id: notice.id,
      locationId: notice.locationId,
      cuando,
      sucursal: varias && sucursal ? sucursal.name : null,
      texto: notice.message,
    });
  }
  return visibles;
}
