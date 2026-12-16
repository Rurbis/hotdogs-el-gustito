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

/** `cuerpo` va como JSON; un FormData (las fotos) va tal cual y el navegador pone su tipo. */
export async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> {
  const init: RequestInit = { method: metodo, credentials: 'same-origin', redirect: 'manual' };
  if (cuerpo instanceof FormData) {
    init.body = cuerpo;
  } else if (cuerpo !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(cuerpo);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, init);
  } catch {
    throw new ErrorDeApi('No se pudo conectar. Revisa tu internet e intenta otra vez.');
  }
  // Access manda a iniciar sesión cuando la sesión se vence: fetch no puede seguir esa redirección.
  if (respuesta.type === 'opaqueredirect') {
    throw new ErrorDeApi('Tu sesión se venció. Recarga la página para entrar otra vez.');
  }

  const datos = (await respuesta.json().catch(() => null)) as {
    mensaje?: string;
    campos?: Record<string, string>;
  } | null;
  if (!respuesta.ok) {
    throw new ErrorDeApi(
      datos?.mensaje ?? 'No se pudo guardar. Intenta otra vez en un momento.',
      datos?.campos,
    );
  }
  return datos as T;
}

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
