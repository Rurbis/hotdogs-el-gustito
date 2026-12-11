import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { responder } from '../../../lib/api';
import { leerCarrusel } from '../../../lib/carrusel';

/** GET /api/carrusel: el ajuste, las fotos del carrusel en orden y las demás. */
export const GET: APIRoute = () => responder(() => leerCarrusel(env.DB));
