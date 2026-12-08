import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { serveMedia } from '@gustito/shared';

// Sirve las fotos y el logo guardados en R2 (bucket gustito-media) en /media/<clave>.
// Todo lo que hay en el bucket es público a propósito: son las fotos que se ven en la página.
export const GET: APIRoute = ({ params, request }) =>
  serveMedia(env.MEDIA, params.key, request, 'public, max-age=3600, stale-while-revalidate=86400');
