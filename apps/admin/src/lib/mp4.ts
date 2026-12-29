/**
 * Qué video es de verdad un archivo, leyendo solo su principio: que sea MP4 con H.264 (lo que
 * reproducen todos los cel y compus), sus medidas y cuánto dura. Como con las fotos (imagen.ts),
 * el servidor no le cree al nombre ni al tipo que manda el navegador.
 *
 * Un MP4 son cajas dentro de cajas: 4 bytes de tamaño, 4 letras de tipo y el contenido. Los datos
 * están en `moov`, que el panel siempre manda al principio para que el video empiece sin bajarse todo.
 */

export interface MedidasVideo {
  /** Como se ve: si el cel lo grabó de lado y lo marcó para girarse, ya vienen giradas. */
  readonly ancho: number;
  readonly alto: number;
  readonly segundos: number;
}

/** Con esto alcanza de sobra para el principio de un video de un minuto (unos 30 KB). */
export const PRINCIPIO_MP4 = 1_000_000;

interface Caja {
  readonly tipo: string;
  /** El contenido, sin el tamaño ni el tipo. */
  readonly datos: DataView;
}

const letras = (vista: DataView, i: number) =>
  String.fromCharCode(...[0, 1, 2, 3].map((n) => vista.getUint8(i + n)));

/** Las cajas que vienen completas; se detiene en la primera que quede cortada. */
function cajas(vista: DataView): Caja[] {
  const lista: Caja[] = [];
  let i = 0;
  while (i + 8 <= vista.byteLength) {
    let cabeza = 8;
    let largo = vista.getUint32(i);
    if (largo === 1 && i + 16 <= vista.byteLength) {
      cabeza = 16;
      largo = Number(vista.getBigUint64(i + 8));
    } else if (largo === 0) {
      largo = vista.byteLength - i;
    }
    if (largo < cabeza || i + largo > vista.byteLength) break;
    lista.push({
      tipo: letras(vista, i + 4),
      datos: new DataView(vista.buffer, vista.byteOffset + i + cabeza, largo - cabeza),
    });
    i += largo;
  }
  return lista;
}

/** Baja por las cajas una por una: `buscar(moov, 'mdia', 'hdlr')`. */
function buscar(vista: DataView, ...ruta: string[]): DataView | null {
  let actual: DataView | null = vista;
  for (const tipo of ruta) actual = (actual && cajas(actual).find((c) => c.tipo === tipo)?.datos) ?? null;
  return actual;
}

function segundosDe(mvhd: DataView): number {
  const [escala, duracion] =
    mvhd.getUint8(0) === 1
      ? [mvhd.getUint32(20), Number(mvhd.getBigUint64(24))]
      : [mvhd.getUint32(12), mvhd.getUint32(16)];
  return escala > 0 ? duracion / escala : 0;
}

/** Si el video va girado un cuarto de vuelta: la matriz de `tkhd` trae ceros en la diagonal. */
function deLado(tkhd: DataView): boolean {
  const matriz = tkhd.getUint8(0) === 1 ? 52 : 40;
  return tkhd.getInt32(matriz) === 0 && tkhd.getInt32(matriz + 16) === 0;
}

/** Las medidas del video, o null si no es un MP4 con H.264 (o viene cortado o con los datos al final). */
export function medirMp4(principio: Uint8Array): MedidasVideo | null {
  try {
    const vista = new DataView(principio.buffer, principio.byteOffset, principio.byteLength);
    const [primera, ...resto] = cajas(vista);
    const moov = resto.find((c) => c.tipo === 'moov')?.datos;
    if (primera?.tipo !== 'ftyp' || !moov) return null;

    const pista = cajas(moov).find((c) => {
      const hdlr = c.tipo === 'trak' && buscar(c.datos, 'mdia', 'hdlr');
      return hdlr && letras(hdlr, 8) === 'vide';
    })?.datos;
    const mvhd = buscar(moov, 'mvhd');
    const tkhd = pista && buscar(pista, 'tkhd');
    const stsd = pista && buscar(pista, 'mdia', 'minf', 'stbl', 'stsd');
    if (!mvhd || !tkhd || !stsd || letras(stsd, 12) !== 'avc1') return null;

    const [ancho, alto] = [stsd.getUint16(40), stsd.getUint16(42)];
    const segundos = segundosDe(mvhd);
    if (ancho === 0 || alto === 0 || segundos <= 0) return null;
    return deLado(tkhd) ? { ancho: alto, alto: ancho, segundos } : { ancho, alto, segundos };
  } catch {
    // Una caja más corta de lo que debe: DataView lanza un error en vez de leer basura.
    return null;
  }
}
