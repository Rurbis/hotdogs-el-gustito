import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarPreguntas } from '../../../lib/eventos';

/** PUT /api/eventos/preguntas: todas las preguntas `[{ question, answer }]` en su orden. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarPreguntas(env.DB, await leerJson(request)));
