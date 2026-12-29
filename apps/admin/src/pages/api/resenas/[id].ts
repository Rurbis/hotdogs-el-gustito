import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../lib/api';
import { borrarResena, editarResena } from '../../../lib/resenas';

/** PUT /api/resenas/:id: la reseña completa. */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => editarResena(env.DB, idDeRuta(params.id), await leerJson(request)));

/** DELETE /api/resenas/:id */
export const DELETE: APIRoute = ({ params }) => responder(() => borrarResena(env.DB, idDeRuta(params.id)));
