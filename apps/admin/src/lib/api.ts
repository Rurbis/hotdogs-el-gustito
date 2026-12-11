/**
 * Lo común de la API del panel: leer el JSON que manda la pantalla y convertir cada error en una
 * respuesta con un mensaje en español que el dueño entienda. El acceso ya lo revisó el middleware.
 */
import { z, ZodError } from 'zod';
import { Conflicto, DatosInvalidos, NoEncontrado, Rechazo, type Fallo } from './errores.ts';

export { Rechazo };

z.config(z.locales.es());

/** Más que suficiente para un producto o una categoría; deja de leer en cuanto un cuerpo lo pasa. */
const TOPE_BYTES = 16 * 1024;

const muyGrande = () =>
  new Rechazo(413, { error: 'muy-grande', mensaje: 'Son demasiados datos para guardar de una vez.' });

export const fallo = (status: number, cuerpo: Fallo) => Response.json(cuerpo, { status });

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
  if (Number(request.headers.get('content-length')) > TOPE_BYTES) throw muyGrande();
  const cuerpo = await leerConTope(request, TOPE_BYTES, muyGrande);
  try {
    return JSON.parse(new TextDecoder().decode(cuerpo)) as unknown;
  } catch {
    throw new Rechazo(400, {
      error: 'json-invalido',
      mensaje: 'Los datos llegaron incompletos. Intenta otra vez.',
    });
  }
}

/** Lo más que puede pesar una subida: la foto en sus 4 tamaños, con holgura. */
const TOPE_FORMULARIO = 8_000_000;

const muyPesada = () =>
  new Rechazo(413, {
    error: 'muy-pesada',
    mensaje: 'La foto pesa demasiado aun achicada. Prueba con otra o tómale captura de pantalla.',
  });

/** El cuerpo completo, cortando en cuanto pase del tope (por si no trae Content-Length). */
async function leerConTope(
  request: Request,
  tope: number,
  rechazo: () => Rechazo,
): Promise<Uint8Array<ArrayBuffer>> {
  const lector = request.body?.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const trozo = lector ? await lector.read() : { done: true as const, value: undefined };
    if (trozo.done) break;
    total += trozo.value.length;
    if (total > tope) {
      await lector?.cancel();
      throw rechazo();
    }
    trozos.push(trozo.value);
  }
  const cuerpo = new Uint8Array(total);
  let desde = 0;
  for (const trozo of trozos) {
    cuerpo.set(trozo, desde);
    desde += trozo.length;
  }
  return cuerpo;
}

/**
 * El formulario con el que se sube una foto, sin leer nunca más de 8 MB. Un formulario sí lo puede
 * mandar otro sitio (no pide permiso como el JSON), así que aquí lo que protege es la revisión de
 * origen del middleware: los navegadores siempre mandan Origin en un POST.
 */
export async function leerFormulario(request: Request): Promise<FormData> {
  const tipo = request.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data\b/i.test(tipo)) {
    throw new Rechazo(415, {
      error: 'tipo-no-soportado',
      mensaje: 'La pantalla mandó los datos en otro formato.',
    });
  }
  if (Number(request.headers.get('content-length')) > TOPE_FORMULARIO) throw muyPesada();
  const cuerpo = await leerConTope(request, TOPE_FORMULARIO, muyPesada);
  try {
    return await new Response(cuerpo, { headers: { 'content-type': tipo } }).formData();
  } catch {
    throw new Rechazo(400, {
      error: 'foto-incompleta',
      mensaje: 'La foto llegó incompleta. Intenta otra vez.',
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
