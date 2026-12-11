import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { idDeRuta, responder } from '../../../lib/api';
import { borrarAviso, hoyEnHermosillo } from '../../../lib/avisos';

/** DELETE /api/avisos/:id: lo quita antes de que venza. */
export const DELETE: APIRoute = ({ params }) =>
  responder(() => borrarAviso(env.DB, idDeRuta(params.id), hoyEnHermosillo()));
