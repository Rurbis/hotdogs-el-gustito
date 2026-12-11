import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { crearAviso, hoyEnHermosillo, leerAvisos } from '../../../lib/avisos';

/** GET /api/avisos: los que no han vencido, con las sucursales a las que se les puede poner uno. */
export const GET: APIRoute = () => responder(() => leerAvisos(env.DB, hoyEnHermosillo()));

/** POST /api/avisos: pone uno nuevo (y borra los vencidos). */
export const POST: APIRoute = ({ request }) =>
  responder(async () => crearAviso(env.DB, await leerJson(request), hoyEnHermosillo()));
