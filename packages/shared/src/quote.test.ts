import { describe, expect, it } from 'vitest';
import {
  allQuantities,
  defaultQuantity,
  packageQuantities,
  pricePerDog,
  quoteEvent,
  type EventPackage,
} from './quote.ts';

const PAQUETE_1: EventPackage = {
  name: 'Paquete 1',
  includes: 'Lo de la lista',
  // Desordenado a propósito: así puede llegar de la base de datos.
  prices: { 100: 3300, 60: 2200, 200: 6600, 80: 2900, 150: 4950 },
};

describe('quoteEvent', () => {
  it('da el total del paquete para esa cantidad de dogos', () => {
    expect(quoteEvent(PAQUETE_1, 60)).toEqual({ eventPackage: PAQUETE_1, quantity: 60, total: 2200 });
  });

  it('devuelve null si el paquete no tiene precio para esa cantidad', () => {
    expect(quoteEvent(PAQUETE_1, 70)).toBeNull();
  });
});

describe('packageQuantities', () => {
  it('lista las cantidades de menor a mayor', () => {
    expect(packageQuantities(PAQUETE_1)).toEqual([60, 80, 100, 150, 200]);
  });
});

const PAQUETE_2: EventPackage = {
  name: 'Paquete 2',
  includes: 'Lo de la lista + tocino y chorizo',
  prices: { 60: 2350, 100: 3800, 250: 9500 },
};

describe('allQuantities', () => {
  it('junta las cantidades de todos los paquetes, sin repetir y en orden', () => {
    expect(allQuantities([PAQUETE_1, PAQUETE_2])).toEqual([60, 80, 100, 150, 200, 250]);
    expect(allQuantities([])).toEqual([]);
  });
});

describe('defaultQuantity', () => {
  it('marca la cantidad de en medio, la que más se pide', () => {
    expect(defaultQuantity([60, 80, 100, 150, 200])).toBe(100);
    expect(defaultQuantity([60, 80, 100, 150])).toBe(80);
    expect(defaultQuantity([60])).toBe(60);
    expect(defaultQuantity([])).toBeUndefined();
  });
});

describe('pricePerDog', () => {
  it('reparte el total entre los dogos, redondeado al peso', () => {
    expect(pricePerDog({ eventPackage: PAQUETE_1, quantity: 100, total: 3300 })).toBe(33);
    expect(pricePerDog({ eventPackage: PAQUETE_1, quantity: 80, total: 2900 })).toBe(36);
  });
});
