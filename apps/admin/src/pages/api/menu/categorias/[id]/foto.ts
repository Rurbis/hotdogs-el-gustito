import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../../../lib/api';
import { ponerFoto } from '../../../../../lib/menu';

/** PUT /api/menu/categorias/:id/foto: `{ key, cutout }`, o `{ key: null }` para quitarla. */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => ponerFoto(env.DB, idDeRuta(params.id), await leerJson(request)));
