import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarPaquetes } from '../../../lib/eventos';

/** PUT /api/eventos/paquetes: la tabla completa `[{ id, name, includes, prices }]` en su orden. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarPaquetes(env.DB, await leerJson(request)));
