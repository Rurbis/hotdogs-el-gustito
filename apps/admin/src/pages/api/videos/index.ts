import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getLocalTime } from '@gustito/shared';
import { leerSubidaDeVideo, responder } from '../../../lib/api';
import { subirVideo } from '../../../lib/videos';

/** POST /api/videos: un video ya convertido en el navegador, con su miniatura. */
export const POST: APIRoute = ({ request }) =>
  responder(async () =>
    subirVideo(env.DB, env.MEDIA, await leerSubidaDeVideo(request), getLocalTime(new Date()).date),
  );
