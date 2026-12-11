import type { APIRoute } from 'astro';
import { variantKey } from '@gustito/shared/media';
import { loadSiteContent, mediaUrl } from '../lib/content';

/**
 * Lo que usa Android al guardar la página en la pantalla de inicio: el nombre y los íconos que el
 * panel saca del logo. Sin modo app: se abre como página normal.
 */
export const GET: APIRoute = async () => {
  const { business } = await loadSiteContent();
  const manifiesto = {
    name: business.name,
    short_name: business.name,
    start_url: '/',
    display: 'browser',
    background_color: '#f88f21',
    theme_color: '#f88f21',
    icons: [
      { src: mediaUrl(variantKey(business.logoKey, 180)), sizes: '180x180', type: 'image/png' },
      { src: mediaUrl(variantKey(business.logoKey, 512)), sizes: '512x512', type: 'image/png' },
    ],
  };
  return new Response(JSON.stringify(manifiesto), {
    headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' },
  });
};
