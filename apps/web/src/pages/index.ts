import type { APIRoute } from 'astro';
import prototipo from '../../../../design/v2/index.html?raw';
import gustito from '../../../../design/shared/gustito.js?raw';

// Página temporal: publica el prototipo de diseño (design/v2) tal cual, para poder enseñarlo
// mientras se construye el sitio real. Se borra en la T5, cuando el inicio pasa a Astro con
// los datos de D1. Las imágenes salen de R2 (/media/provisional/) porque no van en el repo.
// Los reemplazos usan funciones: con un texto, replace() interpreta "$'" y "$&" del código
// pegado (gustito.js tiene '$' en los precios) y rompe el script.
const html = prototipo
  .replaceAll('../_ref/v2/', () => '/media/provisional/')
  .replace('<script src="../shared/gustito.js"></script>', () => `<script>\n${gustito}</script>`)
  .replace(
    '<meta charset="utf-8">',
    () => '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">',
  );

export const GET: APIRoute = () =>
  new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-robots-tag': 'noindex, nofollow',
      'cache-control': 'no-cache',
    },
  });
