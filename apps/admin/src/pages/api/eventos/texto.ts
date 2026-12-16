import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarIntro } from '../../../lib/eventos';

/** PUT /api/eventos/texto: `{ eventsIntro }`, el texto de arriba de la sección. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarIntro(env.DB, await leerJson(request)));
