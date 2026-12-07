// @ts-check
import cloudflare from '@astrojs/cloudflare';
import { defineConfig } from 'astro/config';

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
});
