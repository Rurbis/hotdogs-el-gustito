/**
 * Lo común de la API del panel: leer el JSON que manda la pantalla y convertir cada error en una
 * respuesta con un mensaje en español que el dueño entienda. El acceso ya lo revisó el middleware.
 */
import { z, ZodError } from 'zod';
import { Conflicto, DatosInvalidos, NoEncontrado } from './menu.ts';

z.config(z.locales.es());

/** Más que suficiente para un producto o una categoría; corta cuerpos absurdos antes de leerlos. */
const TOPE_BYTES = 16 * 1024;

export interface Fallo {
  readonly error: string;
  readonly mensaje: string;
  /** Campo → mensaje, para ponerlo junto al campo. */
  readonly campos?: Readonly<Record<string, string>>;
}

export const fallo = (status: number, cuerpo: Fallo) => Response.json(cuerpo, { status });

/** Error que ya trae su respuesta (cuerpo vacío, JSON roto, id que no es número…). */
export class Rechazo extends Error {
  constructor(
    readonly status: number,
    readonly cuerpo: Fallo,
  ) {
    super(cuerpo.mensaje);
    this.name = 'Rechazo';
  }
}

/**
 * El cuerpo JSON de una escritura. Pedir `application/json` también cierra la puerta a formularios
 * de otros sitios: el navegador no los puede mandar así sin permiso (preflight de CORS).
 */
export async function leerJson(request: Request): Promise<unknown> {
  const tipo = request.headers.get('content-type') ?? '';
  if (!/^application\/json\b/i.test(tipo)) {
    throw new Rechazo(415, {
      error: 'tipo-no-soportado',
      mensaje: 'La pantalla mandó los datos en otro formato.',
    });
  }
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > TOPE_BYTES) {
    throw new Rechazo(413, { error: 'muy-grande', mensaje: 'Son demasiados datos para guardar de una vez.' });
  }
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    throw new Rechazo(400, {
      error: 'json-invalido',
      mensaje: 'Los datos llegaron incompletos. Intenta otra vez.',
    });
  }
}

/** El id numérico de la ruta (`/api/menu/productos/12`). Si no es un id, es como si no existiera. */
export function idDeRuta(valor: string | undefined): number {
  const id = Number(valor);
  if (!valor || !/^\d{1,9}$/.test(valor) || !Number.isSafeInteger(id) || id <= 0) {
    throw new Rechazo(404, { error: 'no-existe', mensaje: 'Eso ya no existe. Recarga la página.' });
  }
  return id;
}

/** El primer mensaje de cada campo: `{ price: 'No puede ser negativo' }`. */
export function camposDeError(error: ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = issue.path.length > 0 ? String(issue.path[0]) : '_';
    campos[campo] ??= issue.message;
  }
  return campos;
}

/** Corre una acción de la API y traduce cualquier error a una respuesta para la pantalla. */
export async function responder(accion: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await accion());
  } catch (error) {
    if (error instanceof Rechazo) return fallo(error.status, error.cuerpo);
    if (error instanceof ZodError || error instanceof DatosInvalidos) {
      return fallo(400, {
        error: 'datos-invalidos',
        mensaje: 'Revisa lo que está marcado.',
        campos: error instanceof ZodError ? camposDeError(error) : error.campos,
      });
    }
    if (error instanceof NoEncontrado) {
      return fallo(404, { error: 'no-existe', mensaje: `${error.message}. Recarga la página.` });
    }
    if (error instanceof Conflicto) return fallo(409, { error: 'conflicto', mensaje: error.message });
    console.error('Error en la API del panel', error);
    return fallo(500, { error: 'error', mensaje: 'Algo falló. Intenta otra vez en un momento.' });
  }
}
