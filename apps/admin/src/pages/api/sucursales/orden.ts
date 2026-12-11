import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { ordenarSucursales } from '../../../lib/sucursales';

/** PUT /api/sucursales/orden: los ids de todas, en el orden en que salen en la página. */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => ordenarSucursales(env.DB, await leerJson(request)));
