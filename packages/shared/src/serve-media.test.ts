import { describe, expect, it } from 'vitest';
import { serveMedia, type MediaBucket, type MediaObject } from './serve-media.ts';

/** Un bucket de R2 de mentira: guarda cuerpos y responde 304 si la etiqueta coincide. */
function bucket(objetos: Record<string, string>): MediaBucket & { pedidas: string[] } {
  const pedidas: string[] = [];
  return {
    pedidas,
    async get(key, { onlyIf }) {
      pedidas.push(key);
      const cuerpo = objetos[key];
      if (cuerpo === undefined) return null;
      const etag = `"${key}"`;
      const objeto: MediaObject = {
        httpEtag: etag,
        writeHttpMetadata: (headers) => headers.set('content-type', 'image/webp'),
      };
      if (onlyIf.get('if-none-match') === etag) return objeto;
      return { ...objeto, body: new Blob([cuerpo]).stream() };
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
