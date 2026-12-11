/**
 * Qué foto es de verdad un archivo, leyendo solo su encabezado: el tipo (WebP, JPEG o PNG) y sus
 * medidas. El servidor no le cree al nombre ni al tipo que manda el navegador: si los bytes no son
 * una de estas fotos, no se guarda.
 */

export type TipoImagen = 'image/webp' | 'image/jpeg' | 'image/png';

export interface Medidas {
  readonly tipo: TipoImagen;
  readonly ancho: number;
  readonly alto: number;
}

const ascii = (bytes: Uint8Array, desde: number, largo: number) =>
  String.fromCharCode(...bytes.subarray(desde, desde + largo));
const be16 = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const be32 = (b: Uint8Array, i: number) => be16(b, i) * 0x10000 + be16(b, i + 2);
const le16 = (b: Uint8Array, i: number) => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const le24 = (b: Uint8Array, i: number) => le16(b, i) | ((b[i + 2] ?? 0) << 16);

/** El tipo y las medidas de la foto, o null si no es WebP, JPEG ni PNG (o viene cortada). */
export function medirImagen(bytes: Uint8Array): Medidas | null {
  const medidas = medirWebp(bytes) ?? medirJpeg(bytes) ?? medirPng(bytes);
  return medidas && medidas.ancho > 0 && medidas.alto > 0 ? medidas : null;
}

function medirPng(b: Uint8Array): Medidas | null {
  const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || firma.some((byte, i) => b[i] !== byte) || ascii(b, 12, 4) !== 'IHDR') return null;
  return { tipo: 'image/png', ancho: be32(b, 16), alto: be32(b, 20) };
}

function medirWebp(b: Uint8Array): Medidas | null {
  if (b.length < 30 || ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  const trozo = ascii(b, 12, 4);
  if (trozo === 'VP8 ') {
    // Con pérdida: después de la marca 9D 01 2A vienen ancho y alto en 14 bits.
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { tipo: 'image/webp', ancho: le16(b, 26) & 0x3fff, alto: le16(b, 28) & 0x3fff };
  }
  if (trozo === 'VP8L') {
    // Sin pérdida: firma 0x2F y luego ancho−1 y alto−1 en 14 bits cada uno.
    if (b[20] !== 0x2f) return null;
    const b1 = b[21] ?? 0;
    const b2 = b[22] ?? 0;
    const b3 = b[23] ?? 0;
    const b4 = b[24] ?? 0;
    return {
      tipo: 'image/webp',
      ancho: 1 + (((b2 & 0x3f) << 8) | b1),
      alto: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)),
    };
  }
  if (trozo === 'VP8X') {
    // Extendido (con transparencia, por ejemplo): ancho−1 y alto−1 en 24 bits.
    return { tipo: 'image/webp', ancho: 1 + le24(b, 24), alto: 1 + le24(b, 27) };
  }
  return null;
}

function medirJpeg(b: Uint8Array): Medidas | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marca = b[i + 1] ?? 0;
    if (marca === 0xff) {
      i += 1; // relleno entre segmentos
      continue;
    }
    // Marcas sin longitud: TEM y RST0–RST7.
    if (marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) {
      i += 2;
      continue;
    }
    // SOF0–SOF15 (menos DHT, JPG y DAC) traen alto y ancho.
    if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) {
      return { tipo: 'image/jpeg', alto: be16(b, i + 5), ancho: be16(b, i + 7) };
    }
    if (marca === 0xd9 || marca === 0xda) return null; // terminó o empezó la imagen sin medidas
    i += 2 + be16(b, i + 2);
  }
  return null;
}
