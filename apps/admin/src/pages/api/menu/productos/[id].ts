import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../../lib/api';
import { borrarProducto, editarProducto } from '../../../../lib/menu';

/** PUT /api/menu/productos/:id: el producto completo (nombre, precios, si hay). */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => editarProducto(env.DB, idDeRuta(params.id), await leerJson(request)));

/** DELETE /api/menu/productos/:id */
export const DELETE: APIRoute = ({ params }) => responder(() => borrarProducto(env.DB, idDeRuta(params.id)));
