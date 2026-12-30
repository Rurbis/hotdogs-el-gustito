/** Qué dirección es la oficial y si los buscadores pueden mostrar la página (variables de wrangler.jsonc). */
import { env } from 'cloudflare:workers';

/** La dirección pública, sin diagonal al final. */
export const SITIO: string = env.SITIO_URL.replace(/\/+$/, '');

/** La dirección oficial de una ruta: una sola por página, sin parámetros ni diagonal al final. */
export const direccion = (ruta: string): string => SITIO + (ruta === '/' ? ruta : ruta.replace(/\/+$/, ''));

/**
 * Solo la dirección oficial, y solo cuando INDEXAR está en "si". Las vistas previas por rama y el
 * workers.dev (cuando haya dominio propio) son copias: nunca deben salir en Google.
 */
export const seIndexa = (url: URL): boolean =>
  // Las variables tienen el tipo de su valor actual; se comparan como texto porque T25 lo cambia.
  String(env.INDEXAR) === 'si' && url.host === new URL(SITIO).host;
