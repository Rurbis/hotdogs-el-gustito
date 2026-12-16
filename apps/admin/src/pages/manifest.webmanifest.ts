import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { variantKey } from '@gustito/shared/media';
import { leerNegocio } from '../lib/negocio';

/**
 * Lo que usa el celular para instalar el panel como app: se abre sin la barra del navegador, con
 * el logo que el dueño subió (los íconos de 180 y 512 que el panel saca al subirlo) y atajos a lo
 * que más se usa. Va detrás de Access como todo el panel: por eso el <link> del layout lo pide con
 * la sesión (crossorigin="use-credentials"); sin eso el navegador lo pide sin cookie y Access lo
 * manda a iniciar sesión.
 * Sin service worker a propósito: no hay nada que guardar sin internet y uno con caché podría
 * mostrar precios viejos o estorbarle a Access cuando la sesión se vence.
 */
export const GET: APIRoute = async () => {
  let nombre = 'El Gustito';
  let logoKey: string | null = null;
  try {
    const negocio = await leerNegocio(env.DB);
    nombre = negocio.datos.name;
    logoKey = negocio.logoKey;
  } catch (error) {
    // Sin base, el panel se instala igual, solo que sin el logo.
    console.error('No se pudo leer el negocio para el manifest del panel', error);
  }

  const clave = logoKey;
  const iconos =
    clave === null
      ? []
      : [180, 512].map((lado) => ({
          src: `/media/${variantKey(clave, lado)}`,
          sizes: `${lado}x${lado}`,
          type: 'image/png',
        }));

  return Response.json(
    {
      id: '/',
      name: `Panel de ${nombre}`,
      short_name: 'Panel',
      description: 'Precios, fotos, horario y avisos de tu página, desde el celular.',
      lang: 'es-MX',
      dir: 'ltr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#fff3dc',
      theme_color: '#4a1003',
      icons: iconos,
      shortcuts: [
        { name: 'Avisos del día', short_name: 'Avisos', url: '/avisos' },
        { name: 'Menú y precios', short_name: 'Menú', url: '/menu' },
        { name: 'Eventos', url: '/eventos' },
      ],
    },
    { headers: { 'content-type': 'application/manifest+json' } },
  );
};
