import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { responder } from '../../../lib/api';
import { leerMenuEditable } from '../../../lib/menu';

/** GET /api/menu: el menú completo como lo edita el dueño (también lo agotado). */
export const GET: APIRoute = () => responder(() => leerMenuEditable(env.DB));
