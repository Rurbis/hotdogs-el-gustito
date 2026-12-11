import { describe, expect, it } from 'vitest';
import { avisosVisibles, cuandoAviso } from './avisos.ts';
import type { Notice } from './content.ts';

const HOY = '2026-12-11'; // viernes

describe('cuandoAviso', () => {
  it.each([
    ['2026-12-11', '2026-12-11', 'Hoy'],
    ['2026-12-09', '2026-12-11', 'Hoy'],
    ['2026-12-11', '2026-12-12', 'Hoy y mañana'],
    ['2026-12-11', '2026-12-13', 'Hasta el domingo'],
    ['2026-12-10', '2026-12-17', 'Hasta el jueves'],
    // A los 7 días el nombre del día sería el de hoy: va la fecha.
    ['2026-12-11', '2026-12-18', 'Hasta el 18 de diciembre'],
  ])('ya empezó: %s a %s → %s', (desde, hasta, esperado) => {
    expect(cuandoAviso(desde, hasta, HOY)).toBe(esperado);
  });

  it.each([
    ['2026-12-12', '2026-12-12', 'Mañana'],
    ['2026-12-13', '2026-12-13', 'El domingo'],
    ['2026-12-17', '2026-12-17', 'El jueves'],
    ['2026-12-18', '2026-12-18', 'El 18 de diciembre'],
    ['2026-12-12', '2026-12-14', 'Del sábado al lunes'],
    ['2026-12-24', '2026-12-26', 'Del 24 al 26 de diciembre'],
    ['2026-12-30', '2027-01-02', 'Del 30 de diciembre al 2 de enero'],
  ])('todavía no empieza: %s a %s → %s', (desde, hasta, esperado) => {
    expect(cuandoAviso(desde, hasta, HOY)).toBe(esperado);
  });

  it('un aviso puesto para mañana dice "Hoy" al día siguiente y luego desaparece', () => {
    expect(cuandoAviso('2026-12-12', '2026-12-12', '2026-12-11')).toBe('Mañana');
    expect(cuandoAviso('2026-12-12', '2026-12-12', '2026-12-12')).toBe('Hoy');
    expect(cuandoAviso('2026-12-12', '2026-12-12', '2026-12-13')).toBe('');
  });

  it('cruza el año sin perder la cuenta', () => {
    expect(cuandoAviso('2027-01-01', '2027-01-01', '2026-12-31')).toBe('Mañana');
    expect(cuandoAviso('2026-12-31', '2027-01-02', '2026-12-31')).toBe('Hasta el sábado');
  });
});

describe('avisosVisibles', () => {
  const aviso = (id: number, cambios: Partial<Notice> = {}): Notice => ({
    id,
    locationId: null,
    message: 'No abrimos',
    startsOn: HOY,
    endsOn: HOY,
    effect: 'closed',
    hours: null,
    ...cambios,
  });
  const sanJavier = { id: 1, name: 'San Javier' };
  const vinedos = { id: 2, name: 'Los Viñedos' };

  it('con varias sucursales nombra la del aviso; los de todas van sin nombre', () => {
    expect(
      avisosVisibles(
        [aviso(1), aviso(2, { locationId: 2, message: 'Abrimos a las 8' })],
        [sanJavier, vinedos],
        HOY,
      ),
    ).toEqual([
      { id: 1, locationId: null, cuando: 'Hoy', sucursal: null, texto: 'No abrimos' },
      { id: 2, locationId: 2, cuando: 'Hoy', sucursal: 'Los Viñedos', texto: 'Abrimos a las 8' },
    ]);
  });

  it('con una sola sucursal no hace falta decir cuál', () => {
    expect(avisosVisibles([aviso(1, { locationId: 1 })], [sanJavier], HOY)[0]?.sucursal).toBeNull();
  });

  it('deja fuera los vencidos y los de una sucursal escondida o borrada', () => {
    const avisos = [
      aviso(1, { startsOn: '2026-12-09', endsOn: '2026-12-10' }),
      aviso(2, { locationId: 2 }),
      aviso(3, { locationId: 9 }),
      aviso(4, { startsOn: '2026-12-12', endsOn: '2026-12-12' }),
    ];
    expect(avisosVisibles(avisos, [sanJavier], HOY).map((a) => [a.id, a.cuando])).toEqual([[4, 'Mañana']]);
  });
});
