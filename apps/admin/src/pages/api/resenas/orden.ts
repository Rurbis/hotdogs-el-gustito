import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { ordenarResenas } from '../../../lib/resenas';

/** PUT /api/resenas/orden: los ids de todas, en el orden en que salen en la página. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => ordenarResenas(env.DB, await leerJson(request)));
