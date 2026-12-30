import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { PANEL, PASE, SITIO } from './direcciones.ts';
import { expect, sinDesborde, sinFallasDeAccesibilidad, test as base } from './ayudas.ts';

/** Los botones ya están en el HTML, pero no hacen nada hasta que React termina de tomar la pantalla. */
async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

/** Entra al panel con el JWT que en producción pone Cloudflare Access, y solo se lo manda al panel. */
const test = base.extend({
  baseURL: PANEL,
  page: async ({ page, context }, usar) => {
    const pase = readFileSync(PASE, 'utf8');
    await context.route(`${PANEL}/**`, (ruta) =>
      ruta.continue({ headers: { ...ruta.request().headers(), 'cf-access-jwt-assertion': pase } }),
    );
    await usar(page);
  },
});

base('sin pasar por Access, el panel no abre', async ({ page }) => {
  expect((await page.goto(`${PANEL}/menu`))?.status()).toBe(403);
});

test('cambiar un precio y verlo en la página', async ({ page }) => {
  await abrir(page, '/menu');
  await page.getByRole('button', { name: /Jumbo/ }).first().click();
  await page.getByLabel('Precio', { exact: true }).fill('77');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto(SITIO);
  await expect(page.locator('#menu li', { hasText: 'Jumbo' }).first().locator('.p')).toHaveText('$77');
});

test('subir una foto desde el celular', async ({ page }) => {
  // Del tamaño de una foto de celular: el panel la achica antes de mandarla.
  const foto = await sharp({ create: { width: 3024, height: 4032, channels: 3, background: '#f88f21' } })
    .jpeg()
    .toBuffer();
  await abrir(page, '/fotos');
  const antes = await page.locator('.galeria__foto').count();
  await page
    .locator('input[accept="image/*"]')
    .setInputFiles({ name: 'dogo.jpg', mimeType: 'image/jpeg', buffer: foto });
  await page.locator('#foto-alt').fill('Foto de prueba');
  await page.getByRole('dialog').locator('button[type=submit]').click();
  await expect(page.locator('.galeria__foto')).toHaveCount(antes + 1);

  const src = await page.locator('.galeria__foto img').first().getAttribute('src');
  expect((await page.request.get(new URL(src ?? '', SITIO).href)).ok()).toBe(true);
});

const PANTALLAS = [
  '/',
  '/avisos',
  '/carrusel',
  '/eventos',
  '/fotos',
  '/menu',
  '/negocio',
  '/resenas',
  '/sucursales',
];
for (const ruta of PANTALLAS) {
  test(`${ruta} es accesible y nada se sale de la pantalla`, async ({ page }) => {
    await abrir(page, ruta);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await sinDesborde(page);
    await sinFallasDeAccesibilidad(page);
  });
}
