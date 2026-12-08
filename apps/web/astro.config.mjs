// @ts-check
import cloudflare from '@astrojs/cloudflare';
import { defineConfig, fontProviders } from 'astro/config';

// Las fuentes de los flyers. Astro las baja de Fontsource al compilar y las sirve desde el
// mismo sitio (sin Google Fonts en el navegador), con fallbacks ajustados para no mover la página.
const fontsource = fontProviders.fontsource();

// Sitio público de El Gustito: se renderiza en el servidor (Worker) para leer el contenido
// que el dueño edita en el panel en cuanto lo guarda.
export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    // Las fotos ya llegan comprimidas desde el panel; no hace falta el servicio de imágenes.
    imageService: 'passthrough',
  }),
  // No usamos sesiones en el sitio público: así no se crea ningún namespace de KV.
  session: false,
  server: { port: 4322 },
  // El sitio real se armó en /nuevo (T5–T10); quien guardó esa dirección llega al inicio.
  redirects: { '/nuevo': '/' },
  fonts: [
    {
      provider: fontsource,
      name: 'Lobster',
      cssVariable: '--font-lobster',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['cursive'],
    },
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
