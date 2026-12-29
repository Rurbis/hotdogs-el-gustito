import type { CubetaDeVideo } from '../src/lib/videos.ts';

/** Una cubeta de R2 de mentira: guarda cuánto pesa y de qué tipo es cada archivo, y sus bytes. */
export function cubetaEnMemoria() {
  const objetos = new Map<string, { bytes: number; tipo: string; contenido?: Uint8Array<ArrayBuffer> }>();
  const cubeta: CubetaDeVideo = {
    put: async (key, value, { httpMetadata }) => {
      const contenido = new Uint8Array(await new Response(value as BodyInit).arrayBuffer());
      objetos.set(key, { bytes: contenido.length, tipo: httpMetadata.contentType, contenido });
      return null;
    },
    get: async (key, { range }) => {
      const contenido = objetos.get(key)?.contenido;
      if (!contenido) return null;
      const pedazo = contenido.slice(range.offset, range.offset + range.length);
      return { arrayBuffer: async () => pedazo.buffer };
    },
    delete: async (keys) => {
      for (const key of keys) objetos.delete(key);
    },
  };
  return { cubeta, objetos };
}
