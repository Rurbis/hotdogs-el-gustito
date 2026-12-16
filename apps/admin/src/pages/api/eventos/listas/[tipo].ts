import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../../lib/api';
import { guardarLista } from '../../../../lib/eventos';

/** PUT /api/eventos/listas/:tipo: la lista completa (`["Pan del día", …]`) en su orden. */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => guardarLista(env.DB, params.tipo, await leerJson(request)));
