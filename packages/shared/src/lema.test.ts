import { describe, expect, it } from 'vitest';
import { lemaEnDosRenglones } from './lema.ts';

describe('lemaEnDosRenglones', () => {
  it('deja la última palabra en grande, como en los flyers', () => {
    expect(lemaEnDosRenglones('¡Date un Gustito!')).toEqual({ arriba: '¡Date un', grande: 'Gustito!' });
  });

  it('un lema de una palabra va todo en grande', () => {
    expect(lemaEnDosRenglones('  ¡Gustito!  ')).toEqual({ arriba: '', grande: '¡Gustito!' });
  });

  it('junta los espacios de más', () => {
    expect(lemaEnDosRenglones('Los   mejores  dogos')).toEqual({ arriba: 'Los mejores', grande: 'dogos' });
  });
});
