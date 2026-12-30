import type { APIRoute } from 'astro';
import { direccion } from '../lib/buscadores';

/** Las páginas del sitio. Sin `lastmod`: Google solo lo toma en cuenta si es exacto. */
const PAGINAS = ['/', '/eventos'] as const;

export const GET: APIRoute = () => {
  const urls = PAGINAS.map((ruta) => `  <url><loc>${direccion(ruta)}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    {
      headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
    },
  );
};
