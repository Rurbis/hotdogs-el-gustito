import type { APIRoute } from 'astro';
import { leerJson, responder } from '../../../lib/api';
import { pinDeLink } from '../../../lib/sucursales';

/** POST /api/sucursales/pin: `{ link }` de Google Maps → `{ lat, lng }`. No guarda nada. */
export const POST: APIRoute = ({ request }) => responder(async () => pinDeLink(await leerJson(request)));
