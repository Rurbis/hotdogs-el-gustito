/**
 * Prepara un video en el navegador antes de subirlo: lo deja en MP4 con H.264 a 720p como mucho, sin
 * sonido, sin la ubicación del GPS y con los datos al principio, para que empiece sin bajarse todo.
 * Los iPhone graban en HEVC, que no se ve en todos lados; aquí se convierte.
 *
 * Usa Mediabunny sobre WebCodecs, lo que ya trae el navegador para leer y hacer video. Este archivo
 * se carga solo al escoger un video: `import('…/convertir-video')`.
 */
import {
  BlobSource,
  BufferTarget,
  CanvasSink,
  Conversion,
  Input,
  MP4,
  Mp4OutputFormat,
  Output,
  QTFF,
  Quality,
  canEncodeVideo,
  type InputVideoTrack,
} from 'mediabunny';
import { aTodosLosTamanos, type FotoComprimida, type Medida } from './comprimir';
import { pesoLegible } from './peso';
import { LADO_MAXIMO, PESO_VIDEO } from './topes';
import { ErrorDeVideo, esH264Comun, planear, revisarDuracion, type Plan, type VideoListo } from './video';

const NO_ABRE = 'No pude abrir ese video. Prueba con otro grabado con tu cel.';
const NO_CONVIERTE =
  'Este navegador no puede convertir ese video. Actualízalo o prueba con otro. Si es un iPhone, en Ajustes › Cámara › Formatos escoge el más compatible y grábalo otra vez.';

const abrir = (archivo: Blob) => new Input({ source: new BlobSource(archivo), formats: [MP4, QTFF] });

/** Si este navegador puede leer ese video y hacer uno nuevo del tamaño que toca. */
async function puedeConvertir(pista: InputVideoTrack, { ancho, alto }: Medida): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  return (await pista.canDecode()) && (await canEncodeVideo('avc', { width: ancho, height: alto }));
}

async function convertir(
  input: Input,
  plan: Plan,
  { copiar, cuadros }: { copiar: boolean; cuadros: number },
  alAvanzar: (parte: number) => void,
  senal: AbortSignal,
): Promise<Blob> {
  const destino = new BufferTarget();
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino }),
    tracks: 'primary',
    audio: { discard: true },
    // Sin título, sin modelo del cel y sin ubicación.
    tags: {},
    showWarnings: false,
    ...(copiar
      ? { copy: { mode: 'forced' as const, shiftTolerance: Infinity } }
      : {
          video: {
            codec: 'avc' as const,
            width: plan.ancho,
            height: plan.alto,
            fit: 'fill' as const,
            // Se guarda ya girado: así no depende de que cada aparato lea la marca de giro.
            allowTransformationMetadata: false,
            forceTranscode: true,
            quality: new Quality({ bitrate: plan.bitsPorSegundo }),
            // A más de 30 cuadros (los cel graban a 60) solo pesaría el doble.
            ...(cuadros > 33 ? { frameRate: 30 } : {}),
          },
        }),
  });
  if (!conversion.isValid) throw new ErrorDeVideo(NO_CONVIERTE);

  const cancelar = () => void conversion.cancel();
  senal.addEventListener('abort', cancelar, { once: true });
  conversion.onProgress = alAvanzar;
  try {
    senal.throwIfAborted();
    await conversion.execute();
  } finally {
    senal.removeEventListener('abort', cancelar);
  }
  if (!destino.buffer) throw new ErrorDeVideo(NO_CONVIERTE);
  return new Blob([destino.buffer], { type: 'video/mp4' });
}

/** Un cuadro sacado con el reproductor del navegador, para los que no traen WebCodecs. */
async function cuadroDelReproductor(video: Blob, segundo: number): Promise<HTMLVideoElement> {
  const reproductor = document.createElement('video');
  reproductor.muted = true;
  reproductor.playsInline = true;
  reproductor.preload = 'auto';
  const esperar = (evento: 'loadeddata' | 'seeked') =>
    new Promise<void>((listo, fallo) => {
      const reloj = setTimeout(() => fallo(new ErrorDeVideo(NO_ABRE)), 10_000);
      reproductor.addEventListener(evento, () => (clearTimeout(reloj), listo()), { once: true });
      reproductor.addEventListener('error', () => (clearTimeout(reloj), fallo(new ErrorDeVideo(NO_ABRE))), {
        once: true,
      });
    });
  const url = URL.createObjectURL(video);
  try {
    const cargado = esperar('loadeddata');
    reproductor.src = url;
    reproductor.load();
    await cargado;
    const movido = esperar('seeked');
    reproductor.currentTime = segundo;
    await movido;
    return reproductor;
  } finally {
    // El cuadro ya está en memoria; se suelta el archivo cuando se termine de dibujar.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

/** La miniatura: un cuadro del primer segundo, no el primero, que muchas veces sale movido o negro. */
async function hacerMiniatura(video: Blob, segundos: number): Promise<FotoComprimida & { medida: Medida }> {
  const input = abrir(video);
  try {
    const pista = await input.getPrimaryVideoTrack();
    if (!pista) throw new ErrorDeVideo(NO_ABRE);
    const medida = { ancho: await pista.getDisplayWidth(), alto: await pista.getDisplayHeight() };
    const segundo = Math.min(1, segundos / 3);
    const cuadro =
      typeof VideoDecoder !== 'undefined' && (await pista.canDecode())
        ? (await new CanvasSink(pista).getCanvas((await pista.getFirstTimestamp()) + segundo))?.canvas
        : await cuadroDelReproductor(video, segundo);
    if (!cuadro) throw new ErrorDeVideo(NO_ABRE);
    return { ...(await aTodosLosTamanos(cuadro, medida)), medida };
  } finally {
    input.dispose();
  }
}

/** Deja el video listo para subirse, con su miniatura. Lanza ErrorDeVideo con un mensaje para el dueño. */
export async function prepararVideo(
  archivo: File,
  alAvanzar: (parte: number) => void,
  senal: AbortSignal,
): Promise<VideoListo> {
  const input = abrir(archivo);
  try {
    const pista = await input.getPrimaryVideoTrack();
    if (!pista) throw new ErrorDeVideo(NO_ABRE);
    const segundos = await pista.computeDuration();
    const muyLargo = revisarDuracion(segundos);
    if (muyLargo) throw new ErrorDeVideo(muyLargo);

    const { averageBitrate, averagePacketRate } = await pista.computePacketStats();
    const original = {
      ancho: await pista.getDisplayWidth(),
      alto: await pista.getDisplayHeight(),
      codec: await pista.getCodecParameterString(),
      bitsPorSegundo: averageBitrate,
    };
    const plan = planear(original);
    const copiar = plan.yaEstaBien || !(await puedeConvertir(pista, plan));
    // Sin poder convertir, solo sirve el que ya se ve en todos lados y no es enorme.
    if (copiar && (!esH264Comun(original.codec) || Math.max(original.ancho, original.alto) > LADO_MAXIMO)) {
      throw new ErrorDeVideo(NO_CONVIERTE);
    }

    const blob = await convertir(input, plan, { copiar, cuadros: averagePacketRate }, alAvanzar, senal);
    if (blob.size > PESO_VIDEO) {
      throw new ErrorDeVideo(
        `El video pesa ${pesoLegible(blob.size)} y el máximo es ${pesoLegible(PESO_VIDEO)}. Recórtalo en la galería de tu cel y escógelo otra vez.`,
      );
    }
    senal.throwIfAborted();
    const { medida, ...miniatura } = await hacerMiniatura(blob, segundos);
    return { blob, ...medida, segundos, miniatura, pesoAntes: archivo.size };
  } catch (error) {
    if (error instanceof ErrorDeVideo || senal.aborted) throw error;
    console.error('No se pudo preparar el video', error);
    throw new ErrorDeVideo(NO_ABRE);
  } finally {
    input.dispose();
  }
}
