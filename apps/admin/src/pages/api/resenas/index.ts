import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { crearResena, leerResenas } from '../../../lib/resenas';

/** GET /api/resenas: las reseñas en su orden y el link de la ficha. */
export const GET: APIRoute = () => responder(() => leerResenas(env.DB));

/** POST /api/resenas: pone una al final. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => crearResena(env.DB, await leerJson(request)));
