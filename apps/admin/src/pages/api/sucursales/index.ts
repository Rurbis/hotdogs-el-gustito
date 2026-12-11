import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { crearSucursal, leerSucursales } from '../../../lib/sucursales';

/** GET /api/sucursales: todas, también las escondidas, con su horario. */
export const GET: APIRoute = () => responder(() => leerSucursales(env.DB));

/** POST /api/sucursales: una nueva, al final. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => crearSucursal(env.DB, await leerJson(request)));
