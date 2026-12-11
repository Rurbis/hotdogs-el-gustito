import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, leerJson, responder } from '../../../lib/api';
import { borrarSucursal, editarSucursal } from '../../../lib/sucursales';

/** PUT /api/sucursales/:id: la sucursal completa (datos, pin y la semana). */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => editarSucursal(env.DB, idDeRuta(params.id), await leerJson(request)));

/** DELETE /api/sucursales/:id */
export const DELETE: APIRoute = ({ params }) => responder(() => borrarSucursal(env.DB, idDeRuta(params.id)));
