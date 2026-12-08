import { defineMiddleware } from 'astro:middleware';
import { env } from 'cloudflare:workers';
import { blindar, CABECERA_JWT, leerConfig, origenValido, verificarToken, type Usuario } from './lib/acceso';

// Las variables del Worker se leen como datos sin tipo y se validan en leerConfig.
const vars = env as unknown as Readonly<Record<string, unknown>>;

/**
 * Nada del panel responde sin un usuario verificado. El orden importa:
 * 1. Sin configuración de Access → 403 para todo (cerrado mientras no se active).
 * 2. Sin JWT válido → 401 en la API y 403 en las páginas.
 * 3. Escrituras desde otro origen → 403.
 */
export const onRequest = defineMiddleware(async ({ request, url, locals }, next) => {
  const api = url.pathname.startsWith('/api/');
  const usuario = await identificar(request);

  if (usuario === 'sin-configurar') return blindar(rechazo(api, 403, 'panel-cerrado'));
  if (!usuario) return blindar(rechazo(api, api ? 401 : 403, 'no-autorizado'));
  if (!origenValido(request)) return blindar(rechazo(api, 403, 'origen-no-permitido'));

  locals.usuario = usuario;
  return blindar(await next());
});

async function identificar(request: Request): Promise<Usuario | null | 'sin-configurar'> {
  // Atajo solo para `astro dev` con ACCESS_BYPASS=local en .dev.vars (no va al repo).
  // import.meta.env.DEV es false al compilar, así que este bloque ni siquiera llega al Worker publicado.
  if (import.meta.env.DEV && vars.ACCESS_BYPASS === 'local') return { email: 'desarrollo@local' };

  const config = leerConfig(vars);
  if (!config) return 'sin-configurar';
  return verificarToken(request.headers.get(CABECERA_JWT), config);
}

const MENSAJES = {
  'panel-cerrado': 'El panel está cerrado mientras se termina de configurar el acceso.',
  'no-autorizado': 'Este panel es privado. Entra con el correo que tiene permiso.',
  'origen-no-permitido': 'Este cambio no salió del panel, así que no se guardó.',
} as const;

function rechazo(api: boolean, status: number, motivo: keyof typeof MENSAJES): Response {
  if (api) return Response.json({ error: motivo, mensaje: MENSAJES[motivo] }, { status });
  const html = `<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Panel privado</title><body style="font:1.1rem/1.5 system-ui,sans-serif;background:#fff3dc;color:#4a1003;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px"><main style="max-width:28rem"><h1 style="font-size:1.6rem;margin:0 0 .4em">Panel de El Gustito</h1><p style="margin:0">${MENSAJES[motivo]}</p></main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}
