import { defineConfig, devices } from '@playwright/test';
import { SITIO } from './e2e/direcciones.ts';

const enCI = Boolean(process.env['CI']);

/**
 * Recorridos en el navegador (`npm run e2e`). Primero el celular: así entra casi todo mundo, y es
 * donde el dueño usa el panel. Usa el Chrome instalado: no hay que bajar otro navegador.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  timeout: 20_000,
  reporter: enCI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: SITIO,
    channel: 'chrome',
    locale: 'es-MX',
    timezoneId: 'America/Hermosillo',
    trace: 'retain-on-failure',
    // Sin animaciones: se prueba lo que hace la página. El loader tiene su propia prueba.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'cel', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    {
      name: 'compu',
      testMatch: 'sitio.spec.ts',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: 'node e2e/servidores.ts',
    // Sale cuando los dos Workers ya contestaron.
    wait: { stdout: /Listo: http/ },
    timeout: 90_000,
    stdout: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
});
