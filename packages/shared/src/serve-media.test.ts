import { describe, expect, it } from 'vitest';
import { parseRange, serveMedia, type MediaBucket, type MediaObject } from './serve-media.ts';

/**
 * Un bucket de R2 de mentira: guarda cuerpos, responde sin cuerpo si la etiqueta coincide y, como
 * R2, corta el pedazo pedido y lanza un error si empieza después del final.
 */
function bucket(objetos: Record<string, string>): MediaBucket & { pedidas: string[] } {
  const pedidas: string[] = [];
  return {
    pedidas,
    async get(key, { onlyIf, range }) {
      pedidas.push(key);
      const cuerpo = objetos[key];
      if (cuerpo === undefined) return null;
      const etag = `"${key}"`;
      const objeto: MediaObject = {
        httpEtag: etag,
        size: cuerpo.length,
        writeHttpMetadata: (headers) => headers.set('content-type', 'image/webp'),
      };
      if (onlyIf.get('if-none-match') === etag) return objeto;
      if (range && 'suffix' in range)
        return { ...objeto, body: new Blob([cuerpo.slice(-range.suffix)]).stream() };
      if (range && range.offset >= cuerpo.length) throw new Error('get: range not satisfiable (10039)');
      const pedazo = range
        ? cuerpo.slice(range.offset, range.length === undefined ? undefined : range.offset + range.length)
        : cuerpo;
      return { ...objeto, body: new Blob([pedazo]).stream() };
    },
  };
}

const CACHE = 'public, max-age=60';
const pedir = (headers: HeadersInit = {}) => new Request('https://sitio.dev/media/x', { headers });

describe('serveMedia', () => {
  it('sirve el archivo con su tipo, su etiqueta y la caché indicada', async () => {
    const respuesta = await serveMedia(bucket({ 'fotos/a': 'AAA' }), 'fotos/a', pedir(), CACHE);
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toBe('AAA');
    expect(respuesta.headers.get('content-type')).toBe('image/webp');
    expect(respuesta.headers.get('etag')).toBe('"fotos/a"');
    expect(respuesta.headers.get('cache-control')).toBe(CACHE);
  });

  it('responde 304 sin cuerpo si el navegador ya tiene esa versión', async () => {
    const respuesta = await serveMedia(
      bucket({ 'fotos/a': 'AAA' }),
      'fotos/a',
      pedir({ 'if-none-match': '"fotos/a"' }),
      CACHE,
    );
    expect(respuesta.status).toBe(304);
    expect(respuesta.body).toBeNull();
  });

  it('si no existe el tamaño pedido, sirve el original', async () => {
    const r2 = bucket({ 'fotos/a': 'ORIGINAL' });
    const respuesta = await serveMedia(r2, 'fotos/a@540', pedir(), CACHE);
    expect(await respuesta.text()).toBe('ORIGINAL');
    expect(r2.pedidas).toEqual(['fotos/a@540', 'fotos/a']);
  });

  it('prefiere el tamaño pedido cuando existe', async () => {
    const respuesta = await serveMedia(
      bucket({ 'fotos/a': 'GRANDE', 'fotos/a@540': 'CHICA' }),
      'fotos/a@540',
      pedir(),
      CACHE,
    );
    expect(await respuesta.text()).toBe('CHICA');
  });

  it('responde 404 si no hay clave o no existe', async () => {
    expect((await serveMedia(bucket({}), undefined, pedir(), CACHE)).status).toBe(404);
    expect((await serveMedia(bucket({}), 'fotos/nada', pedir(), CACHE)).status).toBe(404);
    expect((await serveMedia(bucket({}), 'fotos/nada@540', pedir(), CACHE)).status).toBe(404);
  });
});

describe('parseRange', () => {
  it('entiende un pedazo, de un punto al final y los últimos bytes', () => {
    expect(parseRange('bytes=0-1')).toEqual({ offset: 0, length: 2 });
    expect(parseRange('bytes=500-')).toEqual({ offset: 500 });
    expect(parseRange('bytes=-500')).toEqual({ suffix: 500 });
  });

  it.each([null, '', 'bytes=', 'bytes=-', 'bytes=5-2', 'bytes=-0', 'bytes=0-1,4-5', 'lineas=0-1'])(
    'ignora %j: se manda completo',
    (valor) => expect(parseRange(valor)).toBeNull(),
  );
});

describe('serveMedia por pedazos (los videos)', () => {
  const VIDEO = { 'videos/a': '0123456789' };
  const pedazo = (range: string, mas: Record<string, string> = {}, clave = 'videos/a') =>
    serveMedia(bucket(VIDEO), clave, pedir({ range, ...mas }), CACHE);

  it('manda solo lo que se pidió, con 206 y de dónde a dónde va', async () => {
    // Así empieza Safari: pide dos bytes para ver si el servidor sabe mandar pedazos.
    const inicio = await pedazo('bytes=0-1');
    expect(inicio.status).toBe(206);
    expect(inicio.headers.get('content-range')).toBe('bytes 0-1/10');
    expect(inicio.headers.get('content-length')).toBe('2');
    expect(inicio.headers.get('accept-ranges')).toBe('bytes');
    expect(await inicio.text()).toBe('01');

    const resto = await pedazo('bytes=4-');
    expect(resto.headers.get('content-range')).toBe('bytes 4-9/10');
    expect(await resto.text()).toBe('456789');

    const final = await pedazo('bytes=-3');
    expect(final.headers.get('content-range')).toBe('bytes 7-9/10');
    expect(await final.text()).toBe('789');
  });

  it('si piden de más, llega hasta el final', async () => {
    const respuesta = await pedazo('bytes=8-999');
    expect(respuesta.headers.get('content-range')).toBe('bytes 8-9/10');
    expect(respuesta.headers.get('content-length')).toBe('2');
  });

  it('si empieza después del final, 416 con lo que pesa', async () => {
    const respuesta = await pedazo('bytes=10-');
    expect(respuesta.status).toBe(416);
    expect(respuesta.headers.get('content-range')).toBe('bytes */10');
  });

  it('sin Range manda todo y avisa que acepta pedazos', async () => {
    const respuesta = await serveMedia(bucket(VIDEO), 'videos/a', pedir(), CACHE);
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('accept-ranges')).toBe('bytes');
    expect(respuesta.headers.has('content-range')).toBe(false);
  });

  it('If-Range: si el archivo ya es otro, lo manda completo', async () => {
    expect((await pedazo('bytes=0-1', { 'if-range': '"videos/a"' })).status).toBe(206);
    const cambiado = await pedazo('bytes=0-1', { 'if-range': '"otra-version"' });
    expect(cambiado.status).toBe(200);
    expect(await cambiado.text()).toBe('0123456789');
  });

  it('si R2 falla una vez, manda el archivo completo sin decir que es un pedazo', async () => {
    const r2 = bucket(VIDEO);
    let fallas = 1;
    const tropieza: MediaBucket = {
      get: (clave, opciones) =>
        fallas-- > 0 ? Promise.reject(new Error('tropezón')) : r2.get(clave, opciones),
    };
    const respuesta = await serveMedia(tropieza, 'videos/a', pedir({ range: 'bytes=0-1' }), CACHE);
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.has('content-range')).toBe(false);
    expect(await respuesta.text()).toBe('0123456789');
  });

  it('un error de R2 que no es del pedazo no se disfraza', async () => {
    const roto: MediaBucket = { get: () => Promise.reject(new Error('R2 no responde')) };
    await expect(serveMedia(roto, 'videos/a', pedir({ range: 'bytes=0-1' }), CACHE)).rejects.toThrow(
      'R2 no responde',
    );
  });
});
