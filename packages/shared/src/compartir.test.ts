import { describe, expect, it } from 'vitest';
import { TARJETA, fondoDeTarjeta } from './compartir.ts';

describe('la imagen para compartir', () => {
  it('mide lo que piden las redes y el logo cabe en el cuadro de en medio', () => {
    const { ancho, alto, logo } = TARJETA;
    expect(ancho / alto).toBeCloseTo(1.91, 1);
    const margen = (ancho - alto) / 2;
    expect(logo.x).toBeGreaterThanOrEqual(margen);
    expect(logo.x + logo.lado).toBeLessThanOrEqual(ancho - margen);
    expect(logo.x + logo.lado / 2).toBe(ancho / 2);
    expect(logo.y + logo.lado / 2).toBe(alto / 2);
  });
  it('no carga nada de fuera: si no, el navegador no deja guardar el lienzo', () => {
    expect(fondoDeTarjeta()).not.toMatch(/href|url\((?!#)|<image|<text/);
  });
});
