import { defineMiddleware } from 'astro:middleware';

/**
 * Cabeceras de seguridad de todo lo que contesta el Worker (páginas, fotos, robots…). El CSS, el JS y
 * las fuentes los sirve Cloudflare directo y no pasan por aquí.
 */
const CABECERAS = {
  // Nadie puede meter la página en la suya, ni cambiar a dónde apuntan las ligas.
  'Content-Security-Policy': "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'",
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
} as const;

export const onRequest = defineMiddleware(async (_, next) => {
  const respuesta = await next();
  for (const [nombre, valor] of Object.entries(CABECERAS)) respuesta.headers.set(nombre, valor);
  return respuesta;
});
