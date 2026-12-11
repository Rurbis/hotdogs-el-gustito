import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getLocalTime } from '@gustito/shared';
import { leerFormulario, responder } from '../../../lib/api';
import { subirLogo } from '../../../lib/negocio';

const hoy = () => getLocalTime(new Date()).date;

/** POST /api/negocio/logo: el logo nuevo y sus íconos, hechos en el navegador. */
export const POST: APIRoute = ({ request }) =>
  responder(async () => subirLogo(env.DB, env.MEDIA, await leerFormulario(request), hoy()));
