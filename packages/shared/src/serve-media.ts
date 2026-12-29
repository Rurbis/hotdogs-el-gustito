import { parseVariantKey } from './media.ts';

/** Un pedazo de un archivo, como lo entiende R2 (R2Range). */
export type MediaRange = { offset: number; length?: number } | { suffix: number };

/** Lo que se usa de un objeto de R2 (R2Object y R2ObjectBody cumplen esta forma). */
export interface MediaObject {
  readonly httpEtag: string;
  /** Lo que pesa el archivo completo, aunque solo se haya pedido un pedazo. */
  readonly size: number;
  writeHttpMetadata(headers: Headers): void;
}

/** Lo que contesta R2: el objeto con su cuerpo, sin cuerpo (no pasó `onlyIf`) o null si no existe. */
type MediaResult = MediaObject | (MediaObject & { readonly body: ReadableStream }) | null;

/** Lo que se usa de un bucket de R2 (R2Bucket cumple esta forma). */
export interface MediaBucket {
  get(key: string, options: { onlyIf: Headers; range?: MediaRange }): Promise<MediaResult>;
}

/**
 * El pedazo que pide la cabecera Range: `bytes=0-1`, `bytes=500-` o `bytes=-500`. Lo demás (varios
 * pedazos, otra unidad, al revés) se ignora y se manda el archivo completo, como permite el estándar.
 */
export function parseRange(value: string | null): MediaRange | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value?.trim() ?? '');
  if (!match) return null;
  const [start, end] = [match[1], match[2]].map((n) => (n ? Number(n) : null));
  if (start == null) return end ? { suffix: end } : null;
  if (end == null) return { offset: start };
  return end >= start ? { offset: start, length: end - start + 1 } : null;
}

/** De dónde a dónde va el pedazo dentro de un archivo de `size` bytes; null si empieza después del final. */
function resolveRange(range: MediaRange, size: number): { start: number; end: number } | null {
  if ('suffix' in range) return size > 0 ? { start: Math.max(0, size - range.suffix), end: size - 1 } : null;
  if (range.offset >= size) return null;
  const end = range.length === undefined ? size - 1 : Math.min(size, range.offset + range.length) - 1;
  return { start: range.offset, end };
}

/**
 * Responde con un archivo guardado en R2 (fotos, videos y logo), para las rutas /media/<clave>.
 * Los tamaños se piden como <clave>@<ancho> (ver media.ts); si ese tamaño no existe (una imagen
 * de demostración, una foto más angosta), se sirve el original. Con `onlyIf`, si el navegador
 * ya tiene esta versión (If-None-Match), R2 responde sin cuerpo y aquí sale un 304.
 *
 * Los videos se piden por pedazos (Range → 206): Safari en iPhone no los reproduce de otra forma.
 */
export async function serveMedia(
  bucket: MediaBucket,
  key: string | undefined,
  request: Request,
  cacheControl: string,
): Promise<Response> {
  if (!key) return new Response('No encontrado', { status: 404 });

  const onlyIf = request.headers;
  let range = parseRange(request.headers.get('range'));
  /** El objeto, o cuánto pesa si el pedazo empieza después del final. */
  const get = async (name: string): Promise<MediaResult | number> => {
    if (!range) return bucket.get(name, { onlyIf });
    try {
      const object = await bucket.get(name, { onlyIf, range });
      // If-Range: el pedazo solo sirve si el navegador tiene esta misma versión; si no, va completo.
      const version = request.headers.get('if-range');
      if (!object || !version || version === object.httpEtag) return object;
    } catch {
      // R2 lanza un error si el pedazo empieza después del final: se vuelve a pedir para saber cuánto pesa.
      const object = await bucket.get(name, { onlyIf });
      if (object && !resolveRange(range, object.size)) {
        if ('body' in object) await object.body.cancel();
        return object.size;
      }
      range = null;
      return object;
    }
    range = null;
    return bucket.get(name, { onlyIf });
  };

  let object = await get(key);
  const variant = object === null ? parseVariantKey(key) : null;
  if (variant) object = await get(variant.key);
  if (object === null) return new Response('No encontrado', { status: 404 });
  if (typeof object === 'number') {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${object}` } });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', cacheControl);
  headers.set('accept-ranges', 'bytes');

  if (!('body' in object)) return new Response(null, { status: 304, headers });
  const part = range && resolveRange(range, object.size);
  if (!part) return new Response(object.body, { headers });
  headers.set('content-range', `bytes ${part.start}-${part.end}/${object.size}`);
  headers.set('content-length', String(part.end - part.start + 1));
  return new Response(object.body, { status: 206, headers });
}
