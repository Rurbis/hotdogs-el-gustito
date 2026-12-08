import { parseVariantKey } from './media.ts';

/** Lo que se usa de un objeto de R2 (R2Object y R2ObjectBody cumplen esta forma). */
export interface MediaObject {
  readonly httpEtag: string;
  writeHttpMetadata(headers: Headers): void;
}

/** Lo que se usa de un bucket de R2 (R2Bucket cumple esta forma). */
export interface MediaBucket {
  get(
    key: string,
    options: { onlyIf: Headers },
  ): Promise<MediaObject | (MediaObject & { readonly body: ReadableStream }) | null>;
}

/**
 * Responde con un archivo guardado en R2 (fotos y logo), para las rutas /media/<clave>.
 * Los tamaños se piden como <clave>@<ancho> (ver media.ts); si ese tamaño no existe (una imagen
 * de demostración, una foto más angosta), se sirve el original. Con `onlyIf`, si el navegador
 * ya tiene esta versión (If-None-Match), R2 responde sin cuerpo y aquí sale un 304.
 */
export async function serveMedia(
  bucket: MediaBucket,
  key: string | undefined,
  request: Request,
  cacheControl: string,
): Promise<Response> {
  if (!key) return new Response('No encontrado', { status: 404 });

  let object = await bucket.get(key, { onlyIf: request.headers });
  const variant = object === null ? parseVariantKey(key) : null;
  if (variant) object = await bucket.get(variant.key, { onlyIf: request.headers });
  if (object === null) return new Response('No encontrado', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', cacheControl);

  if (!('body' in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
}
