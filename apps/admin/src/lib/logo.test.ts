import { describe, expect, it } from 'vitest';
import { LADO_LOGO, LADO_MINIMO, ladoDelLogo, revisarLogo } from './logo.ts';
import { LOGO_MAXIMO, LOGO_MINIMO } from './negocio.ts';

const archivo = (name: string, type: string, size = 50_000) => ({ name, type, size });

describe('revisarLogo', () => {
  it('acepta PNG, WebP y SVG, aunque el cel no diga el tipo', () => {
    expect(revisarLogo(archivo('logo.png', 'image/png'))).toBeNull();
    expect(revisarLogo(archivo('logo.webp', 'image/webp'))).toBeNull();
    expect(revisarLogo(archivo('logo.svg', 'image/svg+xml'))).toBeNull();
    expect(revisarLogo(archivo('logo.SVG', ''))).toBeNull();
  });

  it('rechaza en español lo que no sirve como logo', () => {
    expect(revisarLogo(archivo('logo.jpg', 'image/jpeg'))).toBe(
      '“logo.jpg” no sirve como logo. Súbelo en PNG, SVG o WebP.',
    );
    expect(revisarLogo(archivo('menu.pdf', 'application/pdf'))).toMatch(/no sirve como logo/);
    expect(revisarLogo(archivo('logo.png', 'image/png', 0))).toBe('“logo.png” está vacío.');
    expect(revisarLogo(archivo('logo.png', 'image/png', 12_000_000))).toMatch(/máximo 10 MB/);
  });
});

describe('ladoDelLogo', () => {
  it('usa el lado más largo, sin pasar de 960', () => {
    expect(ladoDelLogo(480, 480, false)).toBe(480);
    expect(ladoDelLogo(3000, 1200, false)).toBe(LADO_LOGO);
    expect(ladoDelLogo(300, 600, false)).toBe(600);
  });

  it('un SVG siempre va a 960 y uno muy chico no sirve', () => {
    expect(ladoDelLogo(150, 150, true)).toBe(LADO_LOGO);
    expect(ladoDelLogo(200, 120, false)).toBeNull();
  });

  it('cae dentro de lo que acepta el servidor', () => {
    expect(LADO_MINIMO).toBe(LOGO_MINIMO);
    expect(LADO_LOGO).toBeLessThanOrEqual(LOGO_MAXIMO);
  });
});
