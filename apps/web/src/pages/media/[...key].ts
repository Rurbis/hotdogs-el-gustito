import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { parseVariantKey } from '@gustito/shared';

// Sirve las fotos y el logo guardados en R2 (bucket gustito-media) en /media/<clave>.
// Todo lo que hay en el bucket es público a propósito: son las fotos que se ven en la página.
// Los tamaños se piden como /media/<clave>@<ancho> (ver packages/shared/src/media.ts); si ese tamaño
// no existe (una imagen de demostración, una foto más angosta), se sirve el original.
export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key;
  if (!key) return new Response('No encontrado', { status: 404 });

  // Con onlyIf, si el navegador ya tiene esta versión (If-None-Match), R2 responde sin cuerpo.
  let object = await env.MEDIA.get(key, { onlyIf: request.headers });
  const variant = object === null ? parseVariantKey(key) : null;
  if (variant) object = await env.MEDIA.get(variant.key, { onlyIf: request.headers });
  if (object === null) return new Response('No encontrado', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=3600, stale-while-revalidate=86400');

  if (!('body' in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
};
