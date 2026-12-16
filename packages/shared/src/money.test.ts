import { describe, expect, it } from 'vitest';
import { formatCantidad, formatPesos } from './money.ts';

describe('formatPesos', () => {
  it.each([
    [0, '$0'],
    [50, '$50'],
    [2200, '$2,200'],
    [1_000_000, '$1,000,000'],
  ])('%i → %s', (amount, text) => {
    expect(formatPesos(amount)).toBe(text);
  });
});

describe('formatCantidad', () => {
  it('separa los miles con coma, sin signo de pesos', () => {
    expect(formatCantidad(30)).toBe('30');
    expect(formatCantidad(1000)).toBe('1,000');
    expect(formatCantidad(9999)).toBe('9,999');
  });
});
