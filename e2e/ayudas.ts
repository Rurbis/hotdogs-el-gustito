import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/**
 * Nada sale a internet: el mapa de Google se corta y WhatsApp se contesta aquí.
 * `mensajes` junta lo que se le habría escrito al negocio, y cualquier error de la página tumba la prueba.
 */
export const test = base.extend<{ mensajes: string[] }>({
  mensajes: [
    async ({ context, page }, usar) => {
      const mensajes: string[] = [];
      const errores: string[] = [];
      await context.route(/^https:\/\/wa\.me\//, async (ruta) => {
        mensajes.push(new URL(ruta.request().url()).searchParams.get('text') ?? '');
        await ruta.fulfill({ contentType: 'text/html', body: '<title>WhatsApp</title>' });
      });
      await context.route(/^https:\/\/(www|maps)\.google\.com\//, (ruta) => ruta.abort());
      page.on('pageerror', (error) => errores.push(error.message));
      await usar(mensajes);
      expect(errores, 'errores de JavaScript en la página').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Ninguna falla de accesibilidad que axe sepa encontrar. */
export async function sinFallasDeAccesibilidad(page: Page) {
  // A media aparición el texto todavía es transparente y axe lo toma por falta de contraste.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  // El mapa es una página de Google: no se revisa.
  const { violations } = await new AxeBuilder({ page }).exclude('iframe').analyze();
  const fallas = violations.flatMap(({ id, nodes }) =>
    nodes.map((n) => `${id}: ${n.target.join(' ')} · ${n.failureSummary ?? ''}`),
  );
  expect(fallas).toEqual([]);
}

/** Nada se sale por los lados. En celular la ventana crece con la página, así que se mide contra la pantalla. */
export async function sinDesborde(page: Page) {
  const { pagina, pantalla } = await page.evaluate(() => ({
    pagina: document.documentElement.scrollWidth,
    pantalla: Math.min(window.innerWidth, screen.width),
  }));
  expect(pagina).toBeLessThanOrEqual(pantalla);
}
