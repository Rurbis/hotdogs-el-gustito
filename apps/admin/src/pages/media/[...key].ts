import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { serveMedia } from '@gustito/shared';

// Las mismas fotos de R2 que ve el sitio, para mostrarlas dentro del panel (detrás de Access).
// El middleware cambia la caché a no-store, como todo lo del panel.
export const GET: APIRoute = ({ params, request }) => serveMedia(env.MEDIA, params.key, request, 'no-store');
