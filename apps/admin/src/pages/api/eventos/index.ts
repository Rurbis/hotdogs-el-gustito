import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { responder } from '../../../lib/api';
import { leerEventos } from '../../../lib/eventos';

/** GET /api/eventos: paquetes con precios, listas, texto, foto y preguntas. */
export const GET: APIRoute = () => responder(() => leerEventos(env.DB));
