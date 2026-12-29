/**
 * Las llamadas de las pantallas del panel a su API. Cada escritura devuelve el estado completo ya
 * guardado (el menú, la biblioteca de fotos…). Los errores llegan como ErrorDeApi con el mensaje
 * para el dueño y, si aplica, uno por campo.
 */

export class ErrorDeApi extends Error {
  constructor(
    mensaje: string,
    readonly campos: Readonly<Record<string, string>> = {},
  ) {
    super(mensaje);
    this.name = 'ErrorDeApi';
  }
}

export type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Lo más que se espera una respuesta: con mala señal, mejor avisar que dejar "Guardando…" para siempre. */
const ESPERA_MAXIMA = 30_000;
/** Las fotos ya van achicadas, pero con señal de una rayita tardan más. */
const ESPERA_MAXIMA_FOTO = 120_000;
/** Un video son varios MB y se ve cuánto lleva: solo se corta si de plano no avanza. */
const ESPERA_MAXIMA_VIDEO = 15 * 60_000;

const TARDO = 'Tardó demasiado en guardarse. Revisa tu internet e intenta otra vez.';
const SIN_CONEXION = 'No se pudo conectar. Revisa tu internet e intenta otra vez.';

function peticion(metodo: Metodo, cuerpo: unknown): RequestInit {
  const init: RequestInit = { method: metodo, credentials: 'same-origin', redirect: 'manual' };
  if (cuerpo instanceof FormData) {
    init.body = cuerpo;
  } else if (cuerpo !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(cuerpo);
  }
  return init;
}

/** `cuerpo` va como JSON; un FormData (las fotos) va tal cual y el navegador pone su tipo. */
export async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> {
  const init = peticion(metodo, cuerpo);
  init.signal = AbortSignal.timeout(cuerpo instanceof FormData ? ESPERA_MAXIMA_FOTO : ESPERA_MAXIMA);

  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, init);
  } catch (error) {
    throw new ErrorDeApi(
      error instanceof DOMException && error.name === 'TimeoutError' ? TARDO : SIN_CONEXION,
    );
  }
  // Access manda a iniciar sesión cuando la sesión se vence: fetch no puede seguir esa redirección.
  if (respuesta.type === 'opaqueredirect') {
    throw new ErrorDeApi('Tu sesión se venció. Recarga la página para entrar otra vez.');
  }

  return revisar<T>(respuesta.ok, await respuesta.json().catch(() => null));
}

/** Lo que contestó la API, o el error con su mensaje para el dueño. */
function revisar<T>(bien: boolean, cuerpo: unknown): T {
  if (bien) return cuerpo as T;
  const datos = cuerpo as { mensaje?: string; campos?: Record<string, string> } | null;
  throw new ErrorDeApi(
    datos?.mensaje ?? 'No se pudo guardar. Intenta otra vez en un momento.',
    datos?.campos,
  );
}

/**
 * Sube un archivo grande diciendo cuánto lleva (de 0 a 1). Primero va el formulario y, pegado, el
 * archivo: así el servidor revisa lo escrito y pasa el resto directo a R2 (`leerSubidaDeVideo`).
 * Usa XMLHttpRequest porque fetch no avisa cuánto se ha mandado.
 */
export async function subirConAvance<T>(
  ruta: string,
  formulario: FormData,
  archivo: Blob,
  alAvanzar: (parte: number) => void,
  senal: AbortSignal,
): Promise<T> {
  const armado = new Response(formulario);
  const tipo = armado.headers.get('content-type') ?? '';
  const cabeza = await armado.blob();
  senal.throwIfAborted();

  return new Promise<T>((listo, fallo) => {
    const xhr = new XMLHttpRequest();
    const cancelar = () => xhr.abort();
    const falla = (mensaje: string) => () => fallo(new ErrorDeApi(mensaje));
    xhr.open('POST', ruta);
    xhr.responseType = 'json';
    xhr.timeout = ESPERA_MAXIMA_VIDEO;
    xhr.setRequestHeader('content-type', 'application/octet-stream');
    xhr.setRequestHeader('x-formulario', String(cabeza.size));
    xhr.setRequestHeader('x-formulario-tipo', tipo);
    xhr.upload.onprogress = ({ loaded, total }) => alAvanzar(total > 0 ? loaded / total : 0);
    xhr.onerror = falla(SIN_CONEXION);
    xhr.ontimeout = falla(TARDO);
    xhr.onabort = falla('Se canceló la subida.');
    xhr.onloadend = () => senal.removeEventListener('abort', cancelar);
    xhr.onload = () => {
      try {
        listo(revisar<T>(xhr.status >= 200 && xhr.status < 300, xhr.response));
      } catch (error) {
        fallo(error as ErrorDeApi);
      }
    };
    senal.addEventListener('abort', cancelar, { once: true });
    xhr.send(new Blob([cabeza, archivo]));
  });
}

/**
 * Manda un cambio cuando la página se está cerrando: `keepalive` deja que llegue aunque la pestaña
 * ya no exista. No espera respuesta.
 */
export function mandarAlSalir(metodo: Metodo, ruta: string, cuerpo?: unknown): void {
  fetch(ruta, { ...peticion(metodo, cuerpo), keepalive: true }).catch(() => undefined);
}

/**
 * Si el mensaje le pide al dueño recargar la página (sesión vencida, algo que ya no existe o que
 * cambió en otro lado: todos dicen "Recarga la página"), para ponerle el botón.
 */
export const pideRecargar = (mensaje: string) => mensaje.includes('Recarga la página');

/**
 * Un error al guardar, repartido para un formulario: lo de sus campos va junto a cada campo y lo
 * demás (o el mensaje general) arriba de los botones.
 */
export function erroresDeForm(
  error: unknown,
  campos: readonly string[],
): { porCampo: Record<string, string>; general: string } {
  if (!(error instanceof ErrorDeApi)) {
    return { porCampo: {}, general: error instanceof Error ? error.message : 'No se pudo guardar.' };
  }
  const porCampo: Record<string, string> = {};
  const otros: string[] = [];
  for (const [campo, mensaje] of Object.entries(error.campos)) {
    if (campos.includes(campo)) porCampo[campo] = mensaje;
    else otros.push(mensaje);
  }
  const general = otros.length > 0 ? otros.join(' ') : Object.keys(porCampo).length > 0 ? '' : error.message;
  return { porCampo, general };
}
