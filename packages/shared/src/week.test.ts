import { describe, expect, it } from 'vitest';
import type { WeeklyHours } from './schedule.ts';
import { describeWeek, formatHoursRange } from './week.ts';

const SIETE_PM = 19 * 60;
const ONCE_PM = 23 * 60;
const MEDIANOCHE = 24 * 60;

const SAN_JAVIER: WeeklyHours = {
  0: { opens: SIETE_PM, closes: ONCE_PM },
  1: { opens: SIETE_PM, closes: ONCE_PM },
  2: { opens: SIETE_PM, closes: ONCE_PM },
  3: { opens: SIETE_PM, closes: ONCE_PM },
  4: { opens: SIETE_PM, closes: ONCE_PM },
  5: { opens: SIETE_PM, closes: MEDIANOCHE },
  6: { opens: SIETE_PM, closes: MEDIANOCHE },
};

describe('formatHoursRange', () => {
  it('escribe el turno completo', () => {
    expect(formatHoursRange({ opens: SIETE_PM, closes: ONCE_PM })).toBe('7 p.m. a 11 p.m.');
    expect(formatHoursRange({ opens: SIETE_PM, closes: MEDIANOCHE })).toBe('7 p.m. a 12 de la noche');
  });

  it('en corto junta el "p.m." cuando los dos lo llevan', () => {
    expect(formatHoursRange({ opens: SIETE_PM, closes: ONCE_PM }, true)).toBe('7 a 11 p.m.');
    expect(formatHoursRange({ opens: SIETE_PM, closes: MEDIANOCHE }, true)).toBe('7 p.m. a 12 de la noche');
    expect(formatHoursRange({ opens: SIETE_PM, closes: 25 * 60 }, true)).toBe('7 p.m. a 1 a.m.');
  });
});

describe('describeWeek', () => {
  it('junta los días seguidos con el mismo horario, empezando en domingo', () => {
    expect(describeWeek(SAN_JAVIER)).toEqual([
      { days: 'Domingo a jueves', hours: '7 p.m. a 11 p.m.' },
      { days: 'Viernes y sábado', hours: '7 p.m. a 12 de la noche' },
    ]);
  });

  it('tiene una versión corta para las tarjetas', () => {
    expect(describeWeek(SAN_JAVIER, true)).toEqual([
      { days: 'Dom a jue', hours: '7 a 11 p.m.' },
      { days: 'Vie y sáb', hours: '7 p.m. a 12 de la noche' },
    ]);
  });

  it('marca los días de descanso', () => {
    const conDescanso: WeeklyHours = { ...SAN_JAVIER, 1: null };
    expect(describeWeek(conDescanso)).toEqual([
      { days: 'Domingo', hours: '7 p.m. a 11 p.m.' },
      { days: 'Lunes', hours: null },
      { days: 'Martes a jueves', hours: '7 p.m. a 11 p.m.' },
      { days: 'Viernes y sábado', hours: '7 p.m. a 12 de la noche' },
    ]);
  });

  it('dice "Todos los días" si toda la semana es igual', () => {
    const diario = Object.fromEntries(
      [0, 1, 2, 3, 4, 5, 6].map((d) => [d, { opens: SIETE_PM, closes: ONCE_PM }]),
    );
    expect(describeWeek(diario)).toEqual([{ days: 'Todos los días', hours: '7 p.m. a 11 p.m.' }]);
  });

  it('sin ningún día capturado no inventa nada', () => {
    expect(describeWeek({})).toEqual([]);
  });
});
