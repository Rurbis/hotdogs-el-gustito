import { SITIO } from './direcciones.ts';
import { expect, sinDesborde, sinFallasDeAccesibilidad, test } from './ayudas.ts';

test('ver el menú: cambia de categoría y de precio con papas', async ({ page }) => {
  await page.goto('/');
  const menu = page.locator('#menu');
  const sencillo = menu.locator('li', { hasText: 'Sencillo' }).locator('.p');
  await expect(sencillo).toHaveText('$60');
  await menu.getByRole('button', { name: 'Con papas', exact: true }).click();
  await expect(sencillo).not.toHaveText('$60');

  await menu.getByRole('tab', { name: 'Bebidas' }).click();
  await expect(menu.getByText('Coca-Cola')).toBeVisible();
  await expect(menu.getByText('Sencillo')).toBeHidden();
});

test('armar un pedido y mandarlo por WhatsApp', async ({ page, mensajes }) => {
  await page.goto('/');
  const menu = page.locator('#menu');
  await menu.getByRole('button', { name: /^Agregar Sencillo/ }).click();
  await menu.getByRole('button', { name: /^Agregar Sencillo/ }).click();
  await menu.getByRole('tab', { name: 'Bebidas' }).click();
  await menu.getByRole('button', { name: /^Agregar Coca-Cola/ }).click();

  await page.locator('[data-pedir]:visible').first().click();
  const pedido = page.getByRole('dialog', { name: 'Tu pedido' });
  await expect(pedido).toBeVisible();

  // Sin sucursal no se manda nada, y se dice qué falta.
  await pedido.locator('[data-mandar]').click();
  await expect(pedido.locator('[data-error=sucursal]')).toBeVisible();
  expect(mensajes).toEqual([]);

  await pedido.getByRole('radio', { name: /San Javier/ }).check();
  await pedido.locator('[data-mandar]').click();
  await expect.poll(() => mensajes.length).toBe(1);
  expect(mensajes[0]).toMatch(/2 .*Sencillo/);
  expect(mensajes[0]).toContain('Coca-Cola');
  expect(mensajes[0]).toContain('$155');
  expect(mensajes[0]).toContain('San Javier');
});

test('cotizar un evento', async ({ page, mensajes }) => {
  await page.goto('/eventos');
  await page.getByRole('radio', { name: '100', exact: true }).check();
  await page.getByRole('radio', { name: /^Paquete 2/ }).check();
  await expect(page.locator('[data-total]')).toHaveText('$3,800');

  const [nueva] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('link', { name: '¡Aparta tu fecha!' }).click(),
  ]);
  await nueva.waitForLoadState();
  expect(mensajes[0]).toMatch(/Paquete 2 .*100 dogos, \$3,800/);
});

test('en la primera visita, el loader se quita solo', async ({ browser }) => {
  const contexto = await browser.newContext({ baseURL: SITIO, reducedMotion: 'no-preference' });
  const page = await contexto.newPage();
  await page.goto('/');
  await expect(page.locator('#carga')).toBeVisible();
  await expect(page.locator('#carga')).toBeHidden({ timeout: 8_000 });
  await contexto.close();
});

test('en una laptop de pantalla baja, las fotos no tapan los botones del inicio', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/listo/);
  const tapados = await page.locator('.hero__acciones > *').evaluateAll((botones) =>
    botones
      .filter((boton) => {
        const { left, right, bottom } = boton.getBoundingClientRect();
        // Tres puntos de la orilla de abajo, que es por donde se asoman las fotos.
        return [0.25, 0.5, 0.75].some((k) =>
          document.elementFromPoint(left + (right - left) * k, bottom - 6)?.closest('#escenario'),
        );
      })
      .map((boton) => boton.textContent?.trim()),
  );
  expect(tapados).toEqual([]);
});

test('sin reseñas no hay sección de reseñas', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ubicaciones')).toBeAttached();
  await expect(page.locator('#resenas')).toHaveCount(0);
});

test('lo que leen los buscadores', async ({ page, request }) => {
  const respuesta = await page.goto('/');
  // servidores.ts abre el sitio sin indexar, como está hasta el lanzamiento (T25).
  expect(respuesta?.headers()['x-robots-tag']).toBe('noindex, nofollow');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITIO}/`);

  const datos = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? '',
  ) as {
    '@graph': { '@type': string; name: string }[];
  };
  const locales = datos['@graph'].filter((nodo) => nodo['@type'] === 'FastFoodRestaurant');
  expect(locales.map((local) => local.name)).toEqual([
    "Hot Dog's El Gustito San Javier",
    "Hot Dog's El Gustito Los Viñedos",
  ]);

  const imagen = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect((await request.get(imagen ?? '')).headers()['content-type']).toBe('image/jpeg');
  // robots.txt no bloquea nada: si lo hiciera, Google no podría leer el noindex.
  expect(await (await request.get('/robots.txt')).text()).not.toContain('Disallow');
  expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>${SITIO}/eventos</loc>`);
});

test('las cabeceras de seguridad van en páginas y fotos', async ({ page, request }) => {
  const pagina = await page.goto('/');
  const logo = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  for (const cabeceras of [pagina?.headers(), (await request.get(logo ?? '')).headers()]) {
    expect(cabeceras?.['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(cabeceras?.['x-content-type-options']).toBe('nosniff');
  }
});

for (const { ruta, estado, titulo, boton } of [
  { ruta: '/no-existe', estado: 404, titulo: 'Esta página no existe', boton: 'Ver el menú' },
  { ruta: '/500', estado: 500, titulo: 'Algo falló de nuestro lado', boton: 'Volver a intentar' },
]) {
  test(`la página de error ${estado} es nuestra y ofrece salida`, async ({ page }) => {
    expect((await page.goto(ruta))?.status()).toBe(estado);
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await expect(page.getByRole('link', { name: boton })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 640 });
    await sinDesborde(page);
    await sinFallasDeAccesibilidad(page);
  });
}

for (const ruta of ['/', '/eventos']) {
  test(`${ruta} es accesible y nada se sale de la pantalla`, async ({ page }) => {
    await page.goto(ruta);
    await sinDesborde(page);
    await sinFallasDeAccesibilidad(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await sinDesborde(page);
  });
}
