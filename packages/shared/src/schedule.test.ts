import { describe, expect, it } from 'vitest';
import {
  describeStatus,
  formatDuration,
  formatTime,
  getBranchStatus,
  getLocalTime,
  type BranchSchedule,
} from './schedule.ts';

/** Una hora local de Hermosillo (UTC−7 todo el año) como instante. */
const at = (local: string) => new Date(`${local}:00-07:00`);

const SIETE = 19 * 60;
const ONCE = 23 * 60;
const MEDIANOCHE = 24 * 60;
const UNA_AM = 25 * 60;

// Semana del 7 al 13 de diciembre de 2026: lunes 7 … viernes 11, sábado 12, domingo 13.
// Descansa el lunes. El viernes cierra a medianoche y el sábado a la 1 a.m. (del domingo).
const SAN_JAVIER: BranchSchedule = {
  weekly: {
    0: { opens: SIETE, closes: ONCE },
    1: null,
    2: { opens: SIETE, closes: ONCE },
    3: { opens: SIETE, closes: ONCE },
    4: { opens: SIETE, closes: ONCE },
    5: { opens: SIETE, closes: MEDIANOCHE },
    6: { opens: SIETE, closes: UNA_AM },
  },
};

describe('getLocalTime', () => {
  it('convierte el instante a fecha, día y minutos de Hermosillo', () => {
    expect(getLocalTime(new Date('2026-12-12T06:59:00Z'))).toEqual({
      date: '2026-12-11',
      weekday: 5,
      minutes: 23 * 60 + 59,
    });
  });
});

describe('getBranchStatus', () => {
  it('a las 23:59 del viernes sigue abierto y le falta 1 minuto', () => {
    const status = getBranchStatus(SAN_JAVIER, at('2026-12-11T23:59'));
    expect(status).toEqual({ kind: 'open', closesAt: MEDIANOCHE, minutesLeft: 1 });
    expect(describeStatus(status)).toEqual({
      short: 'Abierto ahora',
      detail: 'Cierra a las 12 de la noche',
      remaining: '1 min',
    });
  });

  it('a las 00:00 del sábado ya cerró y abre ese mismo día a las 7', () => {
    const status = getBranchStatus(SAN_JAVIER, at('2026-12-12T00:00'));
    expect(status).toEqual({
      kind: 'closed',
      reason: 'before-open',
      nextOpening: { daysAhead: 0, weekday: 6, opensAt: SIETE, minutesUntil: SIETE },
    });
    expect(describeStatus(status)).toEqual({
      short: 'Cerrado',
      detail: 'Abre hoy a las 7 p.m.',
      remaining: '19 h',
    });
  });

  it('a las 00:30 del domingo sigue abierto por el turno del sábado que cierra a la 1', () => {
    const status = getBranchStatus(SAN_JAVIER, at('2026-12-13T00:30'));
    expect(status).toEqual({ kind: 'open', closesAt: UNA_AM, minutesLeft: 30 });
    expect(describeStatus(status).detail).toBe('Cierra a la 1 a.m.');
  });

  it('el día de descanso dice que abre mañana', () => {
    const status = getBranchStatus(SAN_JAVIER, at('2026-12-07T20:00'));
    expect(status).toMatchObject({ kind: 'closed', reason: 'rest-day' });
    expect(describeStatus(status)).toEqual({
      short: 'Cerrado',
      detail: 'Abre mañana a las 7 p.m.',
      remaining: '23 h',
    });
  });

  it('después de cerrar se salta el día de descanso y nombra el día que abre', () => {
    const status = getBranchStatus(SAN_JAVIER, at('2026-12-13T23:30'));
    expect(status).toMatchObject({
      kind: 'closed',
      reason: 'after-close',
      nextOpening: { daysAhead: 2, weekday: 2 },
    });
    expect(describeStatus(status).detail).toBe('Abre el martes a las 7 p.m.');
  });

  it('a la hora exacta de cierre ya está cerrado', () => {
    expect(getBranchStatus(SAN_JAVIER, at('2026-12-08T23:00')).kind).toBe('closed');
  });

  it('un aviso de "hoy no abrimos" lo cierra todo el día', () => {
    const schedule: BranchSchedule = {
      ...SAN_JAVIER,
      changes: [{ from: '2026-12-11', until: '2026-12-11', closed: true }],
    };
    const status = getBranchStatus(schedule, at('2026-12-11T20:00'));
    expect(status).toMatchObject({ kind: 'closed', reason: 'notice', nextOpening: { daysAhead: 1 } });
    expect(describeStatus(status)).toMatchObject({
      short: 'Hoy no abrimos',
      detail: 'Abre mañana a las 7 p.m.',
    });
  });

  it('un aviso de varios días se salta todas esas fechas al buscar cuándo abre', () => {
    const schedule: BranchSchedule = {
      ...SAN_JAVIER,
      changes: [{ from: '2026-12-11', until: '2026-12-13', closed: true }],
    };
    const status = getBranchStatus(schedule, at('2026-12-11T20:00'));
    expect(status).toMatchObject({ nextOpening: { daysAhead: 4, weekday: 2 } });
  });

  it('un aviso de "hoy abrimos a las 8" cambia el horario de ese día', () => {
    const schedule: BranchSchedule = {
      ...SAN_JAVIER,
      changes: [
        {
          from: '2026-12-11',
          until: '2026-12-11',
          closed: false,
          hours: { opens: 20 * 60, closes: MEDIANOCHE },
        },
      ],
    };
    expect(describeStatus(getBranchStatus(schedule, at('2026-12-11T19:30')))).toEqual({
      short: 'Cerrado',
      detail: 'Abre hoy a las 8 p.m.',
      remaining: '30 min',
    });
    expect(getBranchStatus(schedule, at('2026-12-11T20:10')).kind).toBe('open');
  });

  it('una sucursal sin horario no dice ni abierto ni cerrado', () => {
    const status = getBranchStatus({ weekly: {} }, at('2026-12-11T20:00'));
    expect(status).toEqual({ kind: 'unknown' });
    expect(describeStatus(status)).toEqual({
      short: 'Horario por confirmar',
      detail: 'Pregúntanos por WhatsApp',
      remaining: '',
    });
  });

  it('si un aviso la cierra por más de dos semanas, no inventa fecha de regreso', () => {
    const schedule: BranchSchedule = {
      ...SAN_JAVIER,
      changes: [{ from: '2026-12-01', until: '2027-01-31', closed: true }],
    };
    const status = getBranchStatus(schedule, at('2026-12-11T20:00'));
    expect(status).toEqual({ kind: 'closed', reason: 'notice', nextOpening: null });
    expect(describeStatus(status)).toEqual({
      short: 'Hoy no abrimos',
      detail: 'Volvemos pronto',
      remaining: '',
    });
  });
});

describe('formatTime', () => {
  it.each([
    [SIETE, '7 p.m.'],
    [19 * 60 + 30, '7:30 p.m.'],
    [12 * 60, '12 p.m.'],
    [MEDIANOCHE, '12 de la noche'],
    [0, '12 de la noche'],
    [UNA_AM, '1 a.m.'],
  ])('%i minutos → %s', (minutes, text) => {
    expect(formatTime(minutes)).toBe(text);
  });
});

describe('formatDuration', () => {
  it.each([
    [1, '1 min'],
    [60, '1 h'],
    [125, '2 h 5 min'],
  ])('%i minutos → %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
