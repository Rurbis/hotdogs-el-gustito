import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { ponerFotoEventos } from '../../../lib/eventos';

/** PUT /api/eventos/foto: `{ key }` de una foto guardada, o `{ key: null }` para quitarla. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => ponerFotoEventos(env.DB, await leerJson(request)));
