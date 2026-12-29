import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarFicha } from '../../../lib/resenas';

/** PUT /api/resenas/ficha: `{ link }` de su ficha de Google Maps; vacío lo quita. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarFicha(env.DB, await leerJson(request)));
