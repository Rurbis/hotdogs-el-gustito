import { describe, expect, it } from 'vitest';
import {
  aMinutos,
  aReloj,
  copiarHoras,
  notaDeCierre,
  problemaDelDia,
  semanaEditable,
  turnosParaGuardar,
  type DiaEditable,
} from './semana';

const dia = (weekday: number, opens: string, closes: string, abre = true): DiaEditable => ({
  weekday,
  abre,
  opens,
  closes,
});

describe('aReloj y aMinutos', () => {
  it('van y vienen, y la madrugada vuelve a la hora del reloj', () => {
    expect(aReloj(1170)).toBe('19:30');
    expect(aReloj(1440)).toBe('00:00');
    expect(aReloj(1500)).toBe('01:00');
    expect(aMinutos('19:30')).toBe(1170);
    expect(aMinutos('7:30')).toBeNull();
    expect(aMinutos('')).toBeNull();
  });
});

describe('semanaEditable', () => {
  it('pone los 7 días de lunes a domingo; los de descanso llevan las horas del primero', () => {
    const semana = semanaEditable([
      { weekday: 5, opens: 1140, closes: 1440 },
      { weekday: 0, opens: 1140, closes: 1380 },
    ]);
    expect(semana.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(semana[4]).toEqual(dia(5, '19:00', '00:00'));
    expect(semana[0]).toEqual(dia(1, '19:00', '00:00', false));
    expect(semana[6]).toEqual(dia(0, '19:00', '23:00'));
  });

  it('sin horario, todos descansan con 7 a 11 p.m. listo para abrir', () => {
    expect(semanaEditable([]).every((d) => !d.abre && d.opens === '19:00' && d.closes === '23:00')).toBe(
      true,
    );
  });

  it('solo los días abiertos van al servidor', () => {
    const semana = semanaEditable([{ weekday: 2, opens: 600, closes: 900 }]);
    expect(turnosParaGuardar(semana)).toEqual([{ weekday: 2, opens: '10:00', closes: '15:00' }]);
  });
});

describe('problemaDelDia y notaDeCierre', () => {
  it('pide las dos horas y que no sean la misma', () => {
    expect(problemaDelDia(dia(1, '', '23:00'))).toMatch(/Pon la hora/);
    expect(problemaDelDia(dia(1, '19:00', '19:00'))).toBe('Abre y cierra a la misma hora');
    expect(problemaDelDia(dia(1, '19:00', '19:00', false))).toBeNull();
    expect(problemaDelDia(dia(1, '19:00', '01:00'))).toBeNull();
  });

  it('avisa cuando cierra de madrugada, con el día siguiente', () => {
    expect(notaDeCierre(dia(5, '19:00', '01:00'))).toBe('Cierra a la 1 a.m. del sábado');
    expect(notaDeCierre(dia(6, '19:00', '02:30'))).toBe('Cierra a las 2:30 a.m. del domingo');
    expect(notaDeCierre(dia(5, '19:00', '00:00'))).toBe('Cierra a las 12 de la noche');
    expect(notaDeCierre(dia(5, '19:00', '23:00'))).toBeNull();
  });
});

describe('copiarHoras', () => {
  it('copia a los días abiertos y deja los de descanso como están', () => {
    const semana = [dia(1, '19:00', '23:00'), dia(2, '18:00', '22:00'), dia(3, '10:00', '12:00', false)];
    expect(copiarHoras(semana, 1)).toEqual([
      dia(1, '19:00', '23:00'),
      dia(2, '19:00', '23:00'),
      dia(3, '10:00', '12:00', false),
    ]);
  });
});
