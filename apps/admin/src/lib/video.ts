/**
 * Qué se hace con un video antes de subirlo: lo que se revisa y a qué medidas y calidad queda.
 * Son funciones puras, sin la librería que convierte: esa pesa y solo se carga al escoger un video
 * (convertir-video.ts).
 */
import type { FotoComprimida, Medida } from './comprimir';
import { pesoLegible } from './peso';
import { MAXIMO_SEGUNDOS, duraDeMas } from './topes';

/** Lo más que pesa el video que se escoge: un minuto en 4K. Se lee por partes, no entero en memoria. */
export const PESO_MAXIMO_ORIGINAL = 500_000_000;
/** Donde cabe el video: 720p, parado o acostado. En la página nunca se ve más grande que una foto. */
export const LADO_CORTO = 720;
export const LADO_LARGO = 1280;
/** Bits por segundo a 720p; los más chicos usan menos. Un video de 15 s queda en unos 4 MB. */
const BITS_720P = 2_000_000;

/** Un error que se le puede mostrar tal cual al dueño. */
export class ErrorDeVideo extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDeVideo';
  }
}

export interface VideoListo extends Medida {
  /** MP4 en H.264, sin sonido ni ubicación. */
  readonly blob: Blob;
  readonly segundos: number;
  readonly miniatura: FotoComprimida;
  readonly pesoAntes: number;
}

/** Lo que se ve antes de abrir el archivo. Devuelve el problema para el dueño, o null si se puede intentar. */
export function revisarVideo({
  name,
  type,
  size,
}: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (type && !type.startsWith('video/')) return `“${name}” no es un video.`;
  if (size === 0) return `“${name}” está vacío.`;
  if (size > PESO_MAXIMO_ORIGINAL)
    return `“${name}” pesa ${pesoLegible(size)} y el máximo es ${pesoLegible(PESO_MAXIMO_ORIGINAL)}. Recórtalo en la galería de tu cel.`;
  return null;
}

/** "0:08", "1:15". */
export function duracionLegible(segundos: number): string {
  const total = Math.max(1, Math.round(segundos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Si dura más de lo que se puede, lo que se le dice al dueño. */
export function revisarDuracion(segundos: number): string | null {
  if (!duraDeMas(segundos)) return null;
  // Hacia arriba: que uno de 61 s no diga que dura lo mismo que el máximo.
  return `El video dura ${duracionLegible(Math.ceil(segundos))} y el máximo es ${duracionLegible(MAXIMO_SEGUNDOS)}. Recórtalo en la galería de tu cel y escógelo otra vez.`;
}

/** El video completo dentro de 720p, sin agrandarlo. H.264 pide medidas pares. */
export function medidaDeVideo(ancho: number, alto: number): Medida {
  const escala = Math.min(1, LADO_CORTO / Math.min(ancho, alto), LADO_LARGO / Math.max(ancho, alto));
  const par = (n: number) => Math.max(2, 2 * Math.round((n * escala) / 2));
  return { ancho: par(ancho), alto: par(alto) };
}

/** H.264 que reproduce cualquier aparato: 8 bits y color normal (perfiles base, principal y alto). */
export const esH264Comun = (codec: string | null) => /^avc1\.(42|4d|58|64)/i.test(codec ?? '');

export interface VideoOriginal extends Medida {
  /** Como lo dice el archivo: `avc1.64001f`, `hvc1.1.6.L120.90`… */
  readonly codec: string | null;
  readonly bitsPorSegundo: number;
}

export interface Plan extends Medida {
  /** Ya viene bien (por ejemplo, uno que llegó por WhatsApp): solo se le quitan el sonido y los datos. */
  readonly yaEstaBien: boolean;
  readonly bitsPorSegundo: number;
}

/** A qué medidas y calidad queda. Nunca usa más bits que el original: engordarlo no lo mejora. */
export function planear(original: VideoOriginal): Plan {
  const medida = medidaDeVideo(original.ancho, original.alto);
  const meta = BITS_720P * ((medida.ancho * medida.alto) / (LADO_CORTO * LADO_LARGO));
  const cabe = medida.ancho >= original.ancho && medida.alto >= original.alto;
  return {
    ...medida,
    yaEstaBien: cabe && esH264Comun(original.codec) && original.bitsPorSegundo <= meta * 1.25,
    bitsPorSegundo: Math.round(Math.min(meta, Math.max(original.bitsPorSegundo, 300_000))),
  };
}
