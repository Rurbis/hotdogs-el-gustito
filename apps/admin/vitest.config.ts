import { defineConfig } from 'vitest/config';

// `npm test -w apps/admin`: pruebas de la lógica (src) y la de integración contra el Worker
// compilado (test/), que corre en Miniflare. El script compila antes de correrlas.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
