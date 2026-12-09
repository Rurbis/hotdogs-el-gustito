import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../../lib/api';
import { crearCategoria } from '../../../../lib/menu';

/** POST /api/menu/categorias: categoría nueva al final. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => crearCategoria(env.DB, await leerJson(request)));
