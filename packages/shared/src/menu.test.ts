import { describe, expect, it } from 'vitest';
import { hasFriesPrice, menuStamp } from './menu.ts';

const item = (price: number, priceWithFries: number | null = null) => ({ price, priceWithFries });

describe('hasFriesPrice', () => {
  it('es cierto si algún producto tiene precio con papas', () => {
    expect(hasFriesPrice([item(15), item(60, 70)])).toBe(true);
    expect(hasFriesPrice([item(60), item(45)])).toBe(false);
    expect(hasFriesPrice([])).toBe(false);
  });
});

describe('menuStamp', () => {
  it('dice "desde" con el precio más bajo cuando los precios cambian', () => {
    expect(menuStamp([item(60), item(45), item(80)])).toEqual({ label: 'desde', price: '$45' });
  });

  it('dice "nomás" cuando todo cuesta lo mismo', () => {
    expect(menuStamp([item(35), item(35), item(35)])).toEqual({ label: 'nomás', price: '$35' });
    expect(menuStamp([item(70)])).toEqual({ label: 'nomás', price: '$70' });
  });

  it('en los dogos solo cuenta lo que lleva papas: el winie suelto no es "desde $15"', () => {
    const dogos = [item(60, 70), item(50, 60), item(15), item(20)];
    expect(menuStamp(dogos)).toEqual({ label: 'desde', price: '$50' });
  });

  it('con papas muestra cuánto se suma si es lo mismo en todos', () => {
    expect(menuStamp([item(60, 70), item(50, 60), item(15)], true)).toEqual({
      label: 'con papas',
      price: '+$10',
    });
  });

  it('con papas muestra el precio más bajo si lo que se suma cambia', () => {
    expect(menuStamp([item(60, 75), item(50, 60)], true)).toEqual({ label: 'con papas desde', price: '$60' });
  });

  it('sin productos no hay sello, y sin precio con papas el switch no cambia nada', () => {
    expect(menuStamp([])).toBeNull();
    expect(menuStamp([item(60)], true)).toEqual({ label: 'nomás', price: '$60' });
  });
});
