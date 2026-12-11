import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { leerJson, responder } from '../../../lib/api';
import { guardarDatos, leerNegocio } from '../../../lib/negocio';

/** GET /api/negocio: nombre, lema, frase de arriba, WhatsApp, redes y la clave del logo. */
export const GET: APIRoute = () => responder(() => leerNegocio(env.DB));

/** PUT /api/negocio: guarda los datos (el logo va aparte, en /api/negocio/logo). */
export const PUT: APIRoute = ({ request }) =>
  responder(async () => guardarDatos(env.DB, await leerJson(request)));
