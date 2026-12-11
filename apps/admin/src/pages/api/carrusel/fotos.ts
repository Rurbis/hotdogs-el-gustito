import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { ponerFotos } from '../../../lib/carrusel';

/** PUT /api/carrusel/fotos: `{ ids }`, las fotos del carrusel en orden (agregar, quitar y mover). */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => ponerFotos(env.DB, await leerJson(request)));
