// @ts-check
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import { defineConfig, fontProviders } from 'astro/config';

const fontsource = fontProviders.fontsource();

// Panel del dueño: Astro en el servidor (Worker) y React para los editores.
export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough',
    // En `astro dev` usa la misma base y las mismas fotos locales que el sitio (npm run seed),
    // para ver en http://localhost:4322 lo que se guarda aquí.
    persistState: { path: '../web/.wrangler/state' },
  }),
  integrations: [react()],
  session: false,
  // La revisión de Origin la hace src/middleware.ts para TODAS las escrituras (Astro solo revisa
  // formularios) y responde con el mismo formato que el resto de la API. Una sola regla, con pruebas.
  security: { checkOrigin: false },
  server: { port: 4323 },
  fonts: [
    {
      provider: fontsource,
      name: 'Anton',
      cssVariable: '--font-anton',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontsource,
      name: 'Baloo 2',
      cssVariable: '--font-baloo',
      weights: [500, 600, 700, 800],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],
});
