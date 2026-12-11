import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getLocalTime } from '@gustito/shared';
import { idDeRuta, leerJson, responder } from '../../../lib/api';
import { borrarFoto, editarFoto } from '../../../lib/fotos';

const hoy = () => getLocalTime(new Date()).date;

/** PUT /api/fotos/:id: lo que dice la foto (qué se ve, pie y crédito). */
export const PUT: APIRoute = ({ params, request }) =>
  responder(async () => editarFoto(env.DB, idDeRuta(params.id), await leerJson(request), hoy()));

/** DELETE /api/fotos/:id: la borra de R2 y de donde salía en la página. */
export const DELETE: APIRoute = ({ params }) =>
  responder(() => borrarFoto(env.DB, env.MEDIA, idDeRuta(params.id), hoy()));
