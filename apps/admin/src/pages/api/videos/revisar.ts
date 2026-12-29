import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getLocalTime } from '@gustito/shared';
import { leerJson, responder } from '../../../lib/api';
import { revisarSubida } from '../../../lib/videos';

/** POST /api/videos/revisar: si ese video se puede subir, antes de gastar datos en mandarlo. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => revisarSubida(env.DB, await leerJson(request), getLocalTime(new Date()).date));
