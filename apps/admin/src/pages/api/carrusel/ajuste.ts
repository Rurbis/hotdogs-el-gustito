import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarAjuste } from '../../../lib/carrusel';

/** PUT /api/carrusel/ajuste: cómo se muestran las fotos del inicio y cuál forma sale primero. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarAjuste(env.DB, await leerJson(request)));
