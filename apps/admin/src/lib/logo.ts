/**
 * Prepara el logo en el navegador antes de subirlo:
 * - lo deja cuadrado (centrado, con lo demás transparente) y a lo más de 960 px;
 * - saca los íconos de 32 (pestaña), 180 (iPhone, con fondo naranja: iOS pinta de negro lo
 *   transparente) y 512 (Android), en PNG;
 * - arma la imagen que sale al compartir el link, en JPG (WhatsApp no siempre abre WebP).
 * Un SVG se convierte aquí a imagen: al sitio nunca llega un SVG, que podría traer código.
 */
import { TARJETA, fondoDeTarjeta } from '@gustito/shared/compartir';
import { ICON_SIZES } from '@gustito/shared/media';
import { ErrorDeFoto, aBlob, abrir, codificaWebp, lienzo, reducir, soltar } from './comprimir';

/** Lado del logo que se guarda. El hero lo muestra a menos de 300 px: 960 cubre pantallas 3x. */
export const LADO_LOGO = 960;
/** Igual que LOGO_MINIMO del servidor (lib/negocio.ts): más chico, el ícono de 512 se vería borroso. */
export const LADO_MINIMO = 256;
export const PESO_MAXIMO_LOGO = 10_000_000;
/** El naranja del sitio (theme-color), de fondo para el ícono del iPhone. */
const FONDO_IPHONE = '#f88f21';
/** Margen del logo dentro del ícono del iPhone, para que las esquinas redondas no lo corten. */
const MARGEN_IPHONE = 14;

const TIPOS = ['image/png', 'image/webp', 'image/svg+xml'];
const EXTENSION = /\.(png|webp|svg)$/i;

/** Lo que se puede saber del archivo antes de abrirlo. null si está bien. */
export function revisarLogo({ name, type, size }: Pick<File, 'name' | 'type' | 'size'>): string | null {
  const esLogo = type ? TIPOS.includes(type) : EXTENSION.test(name);
  if (!esLogo) return `“${name}” no sirve como logo. Súbelo en PNG, SVG o WebP.`;
  if (size === 0) return `“${name}” está vacío.`;
  if (size > PESO_MAXIMO_LOGO) return `“${name}” pesa demasiado para ser un logo (máximo 10 MB).`;
  return null;
}

/** Lado del cuadrado: el lado más largo del logo, sin pasar de 960. Un SVG siempre va a 960. */
export function ladoDelLogo(ancho: number, alto: number, vectorial: boolean): number | null {
  if (vectorial) return LADO_LOGO;
  const largo = Math.max(ancho, alto);
  return largo < LADO_MINIMO ? null : Math.min(LADO_LOGO, largo);
}

export interface LogoPreparado {
  readonly logo: Blob;
  readonly lado: number;
  /** Por lado: 32, 180 y 512. */
  readonly iconos: ReadonlyMap<number, Blob>;
  /** La imagen para compartir el link, de 1200 × 630. */
  readonly tarjeta: Blob;
}

function contexto(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d');
  if (!ctx) throw new ErrorDeFoto('No pude preparar el logo. Prueba exportándolo como PNG.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** El fondo de la marca con el logo encima. El fondo es un SVG nuestro, sin nada del archivo del dueño. */
async function dibujarTarjeta(c: HTMLCanvasElement, cuadro: HTMLCanvasElement, lado: number): Promise<void> {
  const url = URL.createObjectURL(new Blob([fondoDeTarjeta()], { type: 'image/svg+xml' }));
  try {
    const fondo = await abrir(url, 'fondo', 'No pude preparar el logo. Intenta otra vez.');
    const { logo } = TARJETA;
    const chico = reducir(cuadro, { ancho: lado, alto: lado }, { ancho: logo.lado, alto: logo.lado });
    const ctx = contexto(c);
    ctx.drawImage(fondo, 0, 0, TARJETA.ancho, TARJETA.alto);
    ctx.drawImage(chico, logo.x, logo.y, logo.lado, logo.lado);
    soltar(chico);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Deja el logo listo para subir. Lanza ErrorDeFoto con un mensaje para el dueño. */
export async function prepararLogo(archivo: File): Promise<LogoPreparado> {
  const problema = revisarLogo(archivo);
  if (problema) throw new ErrorDeFoto(problema);
  const vectorial = archivo.type === 'image/svg+xml' || /\.svg$/i.test(archivo.name);

  const url = URL.createObjectURL(archivo);
  const usados: HTMLCanvasElement[] = [];
  const nuevo = (lado: number) => {
    const c = lienzo({ ancho: lado, alto: lado });
    usados.push(c);
    return c;
  };
  try {
    const imagen = await abrir(
      url,
      archivo.name,
      `No pude abrir “${archivo.name}”. Prueba exportando el logo como PNG.`,
    );
    // Un SVG sin medidas puede decir 0: se toma cuadrado.
    const ancho = imagen.naturalWidth || LADO_LOGO;
    const alto = imagen.naturalHeight || LADO_LOGO;
    const lado = ladoDelLogo(ancho, alto, vectorial);
    if (!lado) {
      throw new ErrorDeFoto(
        `El logo es muy chico (${ancho} × ${alto} px). Súbelo de al menos ${LADO_MINIMO} px por lado.`,
      );
    }

    // El logo completo, centrado en el cuadrado.
    const escala = lado / Math.max(ancho, alto);
    const medida = { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
    const ajustado = reducir(imagen, { ancho, alto }, medida);
    usados.push(ajustado);
    const cuadro = nuevo(lado);
    contexto(cuadro).drawImage(ajustado, (lado - medida.ancho) / 2, (lado - medida.alto) / 2);

    const lienzos = ICON_SIZES.map((tamano) => {
      if (tamano !== 180) {
        const icono = reducir(cuadro, { ancho: lado, alto: lado }, { ancho: tamano, alto: tamano });
        usados.push(icono);
        return icono;
      }
      const dentro = tamano - MARGEN_IPHONE * 2;
      const chico = reducir(cuadro, { ancho: lado, alto: lado }, { ancho: dentro, alto: dentro });
      usados.push(chico);
      const icono = nuevo(tamano);
      const ctx = contexto(icono);
      ctx.fillStyle = FONDO_IPHONE;
      ctx.fillRect(0, 0, tamano, tamano);
      ctx.drawImage(chico, MARGEN_IPHONE, MARGEN_IPHONE);
      return icono;
    });

    const tarjeta = lienzo({ ancho: TARJETA.ancho, alto: TARJETA.alto });
    usados.push(tarjeta);
    await dibujarTarjeta(tarjeta, cuadro, lado);

    // Todos a la vez: Chrome deja los PNG para cuando la página está libre (hasta 1 s cada uno).
    const webp = await codificaWebp();
    const [logo, compartir, ...pngs] = await Promise.all([
      webp ? aBlob(cuadro, 'image/webp', 0.92) : aBlob(cuadro, 'image/png'),
      aBlob(tarjeta, 'image/jpeg', 0.86),
      ...lienzos.map((icono) => aBlob(icono, 'image/png')),
    ]);
    if (!logo || !compartir) throw new ErrorDeFoto('No pude preparar el logo. Prueba exportándolo como PNG.');
    const iconos = new Map(ICON_SIZES.map((tamano, i) => [tamano, pngs[i]] as const));
    if ([...iconos.values()].some((icono) => !icono)) {
      throw new ErrorDeFoto('No pude preparar el logo. Prueba exportándolo como PNG.');
    }
    return { logo, lado, iconos: iconos as ReadonlyMap<number, Blob>, tarjeta: compartir };
  } catch (error) {
    throw error instanceof ErrorDeFoto
      ? error
      : new ErrorDeFoto('No pude preparar el logo. Prueba exportándolo como PNG.');
  } finally {
    usados.forEach(soltar);
    URL.revokeObjectURL(url);
  }
}
