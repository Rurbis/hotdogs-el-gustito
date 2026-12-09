import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../../../lib/api';
import { crearProducto } from '../../../../../lib/menu';

/** POST /api/menu/categorias/:id/productos: producto nuevo al final de la categoría. */
export const POST: APIRoute = ({ params, request }) =>
  responder(async () => crearProducto(env.DB, idDeRuta(params.id), await leerJson(request)));
