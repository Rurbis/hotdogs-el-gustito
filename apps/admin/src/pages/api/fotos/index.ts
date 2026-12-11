import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getLocalTime } from '@gustito/shared';
import { leerFormulario, responder } from '../../../lib/api';
import { leerBiblioteca, subirFoto } from '../../../lib/fotos';

const hoy = () => getLocalTime(new Date()).date;

/** GET /api/fotos: todas las fotos, dónde sale cada una y cuánto espacio queda. */
export const GET: APIRoute = () => responder(() => leerBiblioteca(env.DB, hoy()));

/** POST /api/fotos: una foto nueva, ya achicada en el navegador, en todos sus tamaños. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => subirFoto(env.DB, env.MEDIA, await leerFormulario(request), hoy()));
