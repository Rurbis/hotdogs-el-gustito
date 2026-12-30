import type { APIRoute } from 'astro';
import { direccion, seIndexa } from '../lib/buscadores';

/**
 * Nunca se bloquea nada aquí: mientras el sitio no se indexa, Google tiene que poder entrar para leer
 * el `noindex` de cada página. El mapa del sitio se anuncia hasta que se abre a los buscadores.
 */
export const GET: APIRoute = ({ url }) => {
  const lineas = ['User-agent: *', 'Allow: /'];
  if (seIndexa(url)) lineas.push('', `Sitemap: ${direccion('/sitemap.xml')}`);
  return new Response(`${lineas.join('\n')}\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
};
