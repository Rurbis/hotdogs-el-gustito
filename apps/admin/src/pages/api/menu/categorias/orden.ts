import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../../lib/api';
import { ordenarCategorias } from '../../../../lib/menu';

/** PUT /api/menu/categorias/orden: `[ids]` en el orden de las pestañas. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => ordenarCategorias(env.DB, await leerJson(request)));
