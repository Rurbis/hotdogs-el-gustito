import { describe, expect, it } from 'vitest';
import type { AvisoGuardado, SucursalDeAviso } from '../../lib/avisos';
import {
  efectoEnElEstado,
  fechaConDia,
  fechasDe,
  horasDeSiempre,
  mensajeSugerido,
  problemasDelAviso,
  queHace,
  type AvisoEnCurso,
} from './textos';

const HOY = '2026-12-11'; // viernes

const sucursales: SucursalDeAviso[] = [
  {
    id: 1,
    name: 'San Javier',
    hours: [
      { weekday: 4, opens: 1140, closes: 1380 },
      { weekday: 5, opens: 1140, closes: 1440 },
    ],
  },
  { id: 2, name: 'Los Viñedos', hours: [] },
];

describe('fechasDe', () => {
  it('"Hoy" y "Mañana" son un solo día; "Otras fechas" usa las que escogió', () => {
    const fechas = { desde: '2026-12-24', hasta: '2026-12-26' };
    expect(fechasDe({ cuando: 'hoy', ...fechas }, HOY)).toEqual({ startsOn: HOY, endsOn: HOY });
    expect(fechasDe({ cuando: 'manana', ...fechas }, '2026-12-31')).toEqual({
      startsOn: '2027-01-01',
      endsOn: '2027-01-01',
    });
    expect(fechasDe({ cuando: 'otras', ...fechas }, HOY)).toEqual({
      startsOn: '2026-12-24',
      endsOn: '2026-12-26',
    });
  });
});

describe('horasDeSiempre', () => {
  it('propone las de esa sucursal ese día (el viernes cierra a las 12)', () => {
    expect(horasDeSiempre(sucursales, 1, HOY)).toEqual({ abre: '19:00', cierra: '00:00' });
    expect(horasDeSiempre(sucursales, null, '2026-12-10')).toEqual({ abre: '19:00', cierra: '23:00' });
  });

  it('si ese día descansa toma otro turno, y sin horario propone 7 a 11 p.m.', () => {
    expect(horasDeSiempre(sucursales, 1, '2026-12-13')).toEqual({ abre: '19:00', cierra: '23:00' });
    expect(horasDeSiempre(sucursales, 2, HOY)).toEqual({ abre: '19:00', cierra: '23:00' });
  });
});

describe('textos', () => {
  it('sugiere el mensaje sin decir "hoy"', () => {
    expect(mensajeSugerido('closed', '', '')).toBe('No abrimos');
    expect(mensajeSugerido('hours', '20:00', '01:00')).toBe('Abrimos de 8 p.m. a 1 a.m.');
    expect(mensajeSugerido('hours', '20:00', '')).toBe('Abrimos con otro horario');
    expect(mensajeSugerido('none', '', '')).toBe('');
  });

  it('dice qué le hace cada aviso al horario', () => {
    const base: AvisoGuardado = {
      id: 1,
      locationId: null,
      sucursal: null,
      message: 'x',
      startsOn: HOY,
      endsOn: HOY,
      effect: 'closed',
      opens: null,
      closes: null,
    };
    expect(queHace(base)).toBe('Ese día no abre');
    expect(queHace({ ...base, endsOn: '2026-12-13' })).toBe('Esos días no abre');
    expect(queHace({ ...base, effect: 'hours', opens: 1200, closes: 1500 })).toBe('Abre de 8 p.m. a 1 a.m.');
    expect(queHace({ ...base, effect: 'none' })).toBe('Solo avisa: el horario no cambia');
    expect(efectoEnElEstado('closed', false)).toBe('«Abierto ahora» dirá «Hoy no abrimos» esos días.');
    expect(fechaConDia('2026-12-11')).toBe('viernes 11 de diciembre');
  });
});

describe('problemasDelAviso', () => {
  const aviso = (cambios: Partial<AvisoEnCurso> = {}): AvisoEnCurso => ({
    efecto: 'closed',
    cuando: 'hoy',
    desde: HOY,
    hasta: HOY,
    locationId: null,
    abre: '19:00',
    cierra: '23:00',
    mensaje: 'No abrimos',
    ...cambios,
  });

  it('un aviso completo no tiene problemas', () => {
    expect(problemasDelAviso(aviso(), HOY)).toEqual({});
  });

  it('marca el mensaje vacío, las horas y las fechas, todo a la vez', () => {
    expect(
      problemasDelAviso(
        aviso({
          efecto: 'hours',
          abre: '20:00',
          cierra: '20:00',
          cuando: 'otras',
          desde: '2026-12-10',
          hasta: '2026-12-09',
          mensaje: ' ',
        }),
        HOY,
      ),
    ).toEqual({
      hours: 'Abre y cierra a la misma hora',
      startsOn: 'Esa fecha ya pasó',
      endsOn: 'Termina antes de empezar',
      message: 'Escribe el aviso',
    });
    expect(problemasDelAviso(aviso({ efecto: 'hours', cierra: '' }), HOY)).toEqual({
      hours: 'Pon la hora en que abres y la hora en que cierras',
    });
  });

  it('las fechas solo se revisan con "Otras fechas"', () => {
    expect(problemasDelAviso(aviso({ desde: '', hasta: '' }), HOY)).toEqual({});
    expect(problemasDelAviso(aviso({ cuando: 'otras', desde: '', hasta: '' }), HOY)).toEqual({
      startsOn: 'Escoge desde qué día',
      endsOn: 'Escoge hasta qué día',
    });
  });
});
