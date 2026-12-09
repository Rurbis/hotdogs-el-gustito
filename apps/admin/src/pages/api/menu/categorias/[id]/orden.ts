import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../../../lib/api';
import { ordenarProductos } from '../../../../../lib/menu';

/** PUT /api/menu/categorias/:id/orden: `[ids]` de sus productos en el orden nuevo. */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => ordenarProductos(env.DB, idDeRuta(params.id), await leerJson(request)));
