import type { CubetaR2 } from '../src/lib/fotos.ts';

/** Una cubeta de R2 de mentira: guarda cuánto pesa y de qué tipo es cada archivo. */
export function cubetaEnMemoria() {
  const objetos = new Map<string, { bytes: number; tipo: string }>();
  const cubeta: CubetaR2 = {
    put: async (key, value, { httpMetadata }) => {
      objetos.set(key, { bytes: value.length, tipo: httpMetadata.contentType });
      return null;
    },
    delete: async (keys) => {
      for (const key of keys) objetos.delete(key);
    },
  };
  return { cubeta, objetos };
}
