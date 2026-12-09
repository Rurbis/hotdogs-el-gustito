import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../../lib/api';
import { borrarCategoria, editarCategoria } from '../../../../lib/menu';

/** PUT /api/menu/categorias/:id: nombre y lista de opciones (las salsas). */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => editarCategoria(env.DB, idDeRuta(params.id), await leerJson(request)));

/** DELETE /api/menu/categorias/:id: la categoría con sus productos. */
export const DELETE: APIRoute = ({ params }) => responder(() => borrarCategoria(env.DB, idDeRuta(params.id)));
