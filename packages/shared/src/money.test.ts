import { describe, expect, it } from 'vitest';
import { formatPesos } from './money.ts';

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
