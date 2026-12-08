import { describe, expect, it } from 'vitest';
import { packageQuantities, quoteEvent, type EventPackage } from './quote.ts';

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
