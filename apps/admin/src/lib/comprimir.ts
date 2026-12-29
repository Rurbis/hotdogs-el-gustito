/**
 * Achicar una foto en el navegador antes de subirla. La del cel pesa de 5 a 25 MB; aquí el tamaño
 * grande queda en 250 KB como mucho, más los chicos de MEDIA_WIDTHS para el `srcset` del sitio.
 * Va en WebP si el navegador sabe hacerlo; Safari no, y ahí va JPEG (o PNG si tiene transparencia).
 * Al redibujarla también se le quitan los metadatos, ubicación del GPS incluida.
 *
 * La miniatura de un video se achica igual (`aTodosLosTamanos`).
 *
 * Las funciones de arriba son puras (se prueban en Node); `comprimirFoto` usa el lienzo del navegador.
 */
import { MEDIA_WIDTHS } from '@gustito/shared/media';
import { pesoLegible } from './peso';

/** Donde cabe el tamaño grande: 1080 de ancho (3× la foto más ancha del sitio) y 1350 de alto (4:5). */
export const CAJA = { ancho: 1080, alto: 1350 } as const;
/** Lo más que debe pesar el tamaño grande. */
export const PESO_META = 250_000;
/** Lo más que puede pesar la foto que se escoge. */
export const PESO_MAXIMO = 25_000_000;
/** Calidades que se prueban, de mejor a peor, hasta que el tamaño grande quede en PESO_META. */
export const CALIDADES = [0.82, 0.76, 0.7, 0.62, 0.55] as const;

export type TipoFoto = 'image/webp' | 'image/jpeg' | 'image/png';

export interface Medida {
  readonly ancho: number;
  readonly alto: number;
}

/** Un error que se le puede mostrar tal cual al dueño. */
export class ErrorDeFoto extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDeFoto';
  }
}

/** El tamaño grande: la foto completa dentro de CAJA, sin agrandarla nunca. */
export function medidaGrande(ancho: number, alto: number): Medida {
  const escala = Math.min(1, CAJA.ancho / ancho, CAJA.alto / alto);
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

/** Los tamaños chicos: cada ancho de MEDIA_WIDTHS menor al grande, con su alto. */
export function tamanosChicos({ ancho, alto }: Medida): Medida[] {
  return MEDIA_WIDTHS.filter((w) => w < ancho).map((w) => ({
    ancho: w,
    alto: Math.max(1, Math.round((alto * w) / ancho)),
  }));
}

/** Lo que se ve antes de abrir el archivo. Devuelve el problema para el dueño, o null si se puede intentar. */
export function revisarArchivo({
  name,
  type,
  size,
}: {
  name: string;
  type: string;
  size: number;
}): string | null {
  // Algunos cel no dicen el tipo (fotos HEIC en Android): esas se intentan abrir.
  if (type && !type.startsWith('image/')) return `“${name}” no es una foto.`;
  if (size === 0) return `“${name}” está vacía.`;
  if (size > PESO_MAXIMO)
    return `“${name}” pesa ${pesoLegible(size)} y el máximo es ${pesoLegible(PESO_MAXIMO)}.`;
  return null;
}

/** La mejor calidad que deja el archivo en `meta` bytes; si ninguna alcanza, la más baja. */
export async function ajustarCalidad(
  codificar: (calidad: number) => Promise<Blob>,
  meta = PESO_META,
): Promise<{ blob: Blob; calidad: number }> {
  let ultimo: { blob: Blob; calidad: number } | null = null;
  for (const calidad of CALIDADES) {
    ultimo = { blob: await codificar(calidad), calidad };
    if (ultimo.blob.size <= meta) return ultimo;
  }
  if (!ultimo) throw new ErrorDeFoto('No pude preparar la foto.');
  return ultimo;
}

// ——— En el navegador ———

export interface FotoComprimida extends Medida {
  readonly tipo: TipoFoto;
  /** El tamaño grande primero y luego los chicos, de mayor a menor. */
  readonly archivos: readonly { readonly ancho: number; readonly blob: Blob }[];
  readonly pesoAntes: number;
  readonly pesoDespues: number;
}

const NO_SE_PUDO = 'No pude preparar la foto. Prueba con otra o tómale captura de pantalla.';

export function lienzo({ ancho, alto }: Medida): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return c;
}

/** Safari guarda la memoria de cada lienzo hasta que se achica: con fotos grandes, se acaba. */
export function soltar(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

export function aBlob(c: HTMLCanvasElement, tipo: TipoFoto, calidad?: number): Promise<Blob> {
  return new Promise((listo, fallo) => {
    c.toBlob((blob) => (blob ? listo(blob) : fallo(new ErrorDeFoto(NO_SE_PUDO))), tipo, calidad);
  });
}

function dibujar(fuente: CanvasImageSource, medida: Medida): HTMLCanvasElement {
  const c = lienzo(medida);
  const ctx = c.getContext('2d');
  if (!ctx) throw new ErrorDeFoto(NO_SE_PUDO);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fuente, 0, 0, medida.ancho, medida.alto);
  return c;
}

/** Baja a la mitad mientras se pueda y luego al tamaño final: de un jalón se vería pixeleada. */
export function reducir(fuente: CanvasImageSource, desde: Medida, hasta: Medida): HTMLCanvasElement {
  let actual = fuente;
  let medida = desde;
  const pasos: HTMLCanvasElement[] = [];
  while (medida.ancho / 2 >= hasta.ancho && medida.alto / 2 >= hasta.alto) {
    medida = { ancho: Math.round(medida.ancho / 2), alto: Math.round(medida.alto / 2) };
    const paso = dibujar(actual, medida);
    pasos.push(paso);
    actual = paso;
  }
  const final = dibujar(actual, hasta);
  pasos.forEach(soltar);
  return final;
}

function tieneTransparencia(c: HTMLCanvasElement): boolean {
  const datos = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
  if (!datos) return false;
  for (let i = 3; i < datos.length; i += 4) if ((datos[i] ?? 255) < 255) return true;
  return false;
}

let sabeWebp: Promise<boolean> | undefined;
/** Si el navegador sabe hacer WebP (Safari dice que sí pero entrega PNG: se revisa el resultado). */
export function codificaWebp(): Promise<boolean> {
  sabeWebp ??= aBlob(lienzo({ ancho: 2, alto: 2 }), 'image/webp', 0.8).then(
    (blob) => blob.type === 'image/webp',
    () => false,
  );
  return sabeWebp;
}

export async function abrir(
  url: string,
  nombre: string,
  problema = `No pude abrir “${nombre}”. Prueba con otra foto o tómale captura de pantalla.`,
): Promise<HTMLImageElement> {
  const imagen = new Image();
  imagen.decoding = 'async';
  imagen.src = url;
  try {
    await imagen.decode();
  } catch {
    throw new ErrorDeFoto(problema);
  }
  return imagen;
}

/** Achica una imagen ya abierta (una foto, un cuadro de un video) a todos sus tamaños. */
export async function aTodosLosTamanos(
  fuente: CanvasImageSource,
  desde: Medida,
  { pesoAntes = 0, revisarTransparencia = false } = {},
): Promise<FotoComprimida> {
  const grande = medidaGrande(desde.ancho, desde.alto);
  const lienzoGrande = reducir(fuente, desde, grande);

  const transparente = revisarTransparencia && tieneTransparencia(lienzoGrande);
  const tipo: TipoFoto = (await codificaWebp()) ? 'image/webp' : transparente ? 'image/png' : 'image/jpeg';
  const { blob, calidad } =
    tipo === 'image/png'
      ? { blob: await aBlob(lienzoGrande, tipo), calidad: 1 }
      : await ajustarCalidad((c) => aBlob(lienzoGrande, tipo, c));

  const archivos = [{ ancho: grande.ancho, blob }];
  for (const chico of tamanosChicos(grande)) {
    const c = reducir(lienzoGrande, grande, chico);
    archivos.push({ ancho: chico.ancho, blob: await aBlob(c, tipo, calidad) });
    soltar(c);
  }
  soltar(lienzoGrande);

  return {
    tipo,
    ...grande,
    archivos,
    pesoAntes,
    pesoDespues: archivos.reduce((suma, a) => suma + a.blob.size, 0),
  };
}

const EXTENSION = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' } as const;

/** Pone la foto en el formulario como la espera el servidor (`leerFoto`): `original` y cada ancho. */
export function agregarTamanos(formulario: FormData, foto: FotoComprimida): void {
  for (const { ancho, blob } of foto.archivos) {
    const nombre = ancho === foto.ancho ? 'original' : String(ancho);
    formulario.set(nombre, blob, `${nombre}.${EXTENSION[foto.tipo]}`);
  }
}

/** Achica la foto a todos sus tamaños. Lanza ErrorDeFoto con un mensaje para el dueño. */
export async function comprimirFoto(archivo: File): Promise<FotoComprimida> {
  const problema = revisarArchivo(archivo);
  if (problema) throw new ErrorDeFoto(problema);

  const url = URL.createObjectURL(archivo);
  try {
    // naturalWidth ya viene girada según la foto (EXIF), como se ve en la galería del cel.
    const imagen = await abrir(url, archivo.name);
    const desde = { ancho: imagen.naturalWidth, alto: imagen.naturalHeight };
    return await aTodosLosTamanos(imagen, desde, {
      pesoAntes: archivo.size,
      revisarTransparencia: archivo.type !== 'image/jpeg',
    });
  } catch (error) {
    throw error instanceof ErrorDeFoto ? error : new ErrorDeFoto(NO_SE_PUDO);
  } finally {
    URL.revokeObjectURL(url);
  }
}
