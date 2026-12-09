/**
 * Las llamadas de la pantalla a /api/menu. Cada una devuelve el menú completo ya guardado.
 * Los errores llegan como ErrorDeApi con el mensaje para el dueño y, si aplica, uno por campo.
 */
import type { MenuEditable } from '../../lib/menu';

export class ErrorDeApi extends Error {
  constructor(
    mensaje: string,
    readonly campos: Readonly<Record<string, string>> = {},
  ) {
    super(mensaje);
    this.name = 'ErrorDeApi';
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';

export async function pedir(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<MenuEditable> {
  const init: RequestInit = { method: metodo, credentials: 'same-origin', redirect: 'manual' };
  if (cuerpo !== undefined) {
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
  return datos as unknown as MenuEditable;
}
