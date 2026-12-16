import { describe, expect, it } from 'vitest';
import {
  conCantidad,
  conPaquete,
  cantidadesDe,
  leerCantidad,
  leerPrecio,
  porDogo,
  problemaDeCantidad,
  problemaDeLista,
  problemaDeNombre,
  problemaDePrecio,
  sinCantidad,
  sinPaquete,
  sinPrecios,
  type PaqueteEnTabla,
} from './tabla';

const p1: PaqueteEnTabla = {
  id: 1,
  name: 'Paquete 1',
  includes: 'Lo de la lista',
  prices: { 60: 2200, 100: 3300 },
};
const p2: PaqueteEnTabla = {
  id: 2,
  name: 'Paquete 2',
  includes: 'Con tocino',
  prices: { 60: 2350, 100: 3800 },
};
const p3: PaqueteEnTabla = { id: 3, name: 'Paquete 3', includes: 'Con papas', prices: { 100: 4300 } };
const tabla = [p1, p2, p3];

describe('precios escritos a mano', () => {
  it('entiende pesos con coma, con signo o con espacios', () => {
    expect(leerPrecio('3300')).toBe(3300);
    expect(leerPrecio('3,300')).toBe(3300);
    expect(leerPrecio(' $ 12,500 ')).toBe(12500);
    expect(leerPrecio('')).toBeNull();
    expect(leerPrecio('33,00')).toBeNaN();
    expect(leerPrecio('3300.50')).toBeNaN();
  });

  it('dice qué está mal sin regañar por dejarlo vacío', () => {
    expect(problemaDePrecio('')).toBeNull();
    expect(problemaDePrecio('tres mil')).toBe('Solo números, sin centavos: 3300 o 3,300');
    expect(problemaDePrecio('100000')).toBe('Ese precio es demasiado alto');
  });

  it('enseña cuánto sale cada dogo para cachar un cero de más', () => {
    expect(porDogo('3300', 100)).toBe('$33 c/u');
    expect(porDogo('33000', 100)).toBe('$330 c/u');
    expect(porDogo('', 100)).toBe('');
    expect(porDogo('3300', null)).toBe('');
  });
});

describe('cantidades', () => {
  it('lee solo números de 1 a 9999', () => {
    expect(leerCantidad(' 250 ')).toBe(250);
    expect(leerCantidad('1,000')).toBe(1000);
    expect(leerCantidad('0')).toBeNull();
    expect(leerCantidad('10000')).toBeNull();
    expect(leerCantidad('2.5')).toBeNull();
  });

  it('no deja repetir una cantidad que ya está en la tabla', () => {
    expect(problemaDeCantidad('', [60, 100], null)).toBe('Escribe cuántos dogos');
    expect(problemaDeCantidad('100', [60, 100], null)).toMatch(/^Ya tienes 100 dogos/);
    expect(problemaDeCantidad('100', [60, 100], 100)).toBeNull();
    expect(problemaDeCantidad('250', [60, 100], null)).toBeNull();
    const doce = Array.from({ length: 12 }, (_, i) => (i + 1) * 10);
    expect(problemaDeCantidad('250', doce, null)).toBe('Ya tienes 12 cantidades. Quita una para poner otra.');
    expect(problemaDeCantidad('250', doce, 10)).toBeNull();
  });
});

describe('la tabla con un cambio', () => {
  it('agregar 250 crea su renglón solo en los paquetes con precio', () => {
    const nueva = conCantidad(tabla, null, 250, [8250, 9500, null]);
    expect(cantidadesDe(nueva)).toEqual([60, 100, 250]);
    expect(nueva.map((p) => p.prices[250])).toEqual([8250, 9500, undefined]);
    expect(nueva[0]?.prices[60]).toBe(2200);
  });

  it('cambiar el número de una cantidad mueve sus precios', () => {
    const nueva = conCantidad(tabla, 60, 70, [2500, null, 2900]);
    expect(cantidadesDe(nueva)).toEqual([70, 100]);
    expect(nueva.map((p) => p.prices[70])).toEqual([2500, undefined, 2900]);
    expect(nueva[1]?.prices).toEqual({ 100: 3800 });
  });

  it('quitar una cantidad avisa qué paquete se queda sin precios', () => {
    expect(sinPrecios(sinCantidad(tabla, 60))).toEqual([]);
    expect(sinPrecios(sinCantidad(tabla, 100))).toEqual(['Paquete 3']);
  });

  it('pone cada paquete en su lugar', () => {
    const nuevo: PaqueteEnTabla = { id: null, name: 'Especial', includes: 'Con todo', prices: { 100: 4800 } };
    expect(conPaquete(tabla, null, nuevo, 3).map((p) => p.name)).toEqual([
      'Paquete 1',
      'Paquete 2',
      'Paquete 3',
      'Especial',
    ]);
    expect(conPaquete(tabla, null, nuevo, 0).map((p) => p.name)).toEqual([
      'Especial',
      'Paquete 1',
      'Paquete 2',
      'Paquete 3',
    ]);
    expect(conPaquete(tabla, 2, { ...p3, name: 'Tercero' }, 0).map((p) => p.name)).toEqual([
      'Tercero',
      'Paquete 1',
      'Paquete 2',
    ]);
    expect(conPaquete(tabla, 0, p1, 0)).toEqual(tabla);
    expect(sinPaquete(tabla, 1).map((p) => p.id)).toEqual([1, 3]);
  });

  it('no deja dos paquetes con el mismo nombre', () => {
    expect(problemaDeNombre(' ', tabla, null)).toBe('Escribe el nombre del paquete');
    expect(problemaDeNombre('paquete 2 ', tabla, null)).toBe('Ya hay un paquete que se llama «Paquete 2»');
    expect(problemaDeNombre('Paquete 2', tabla, 1)).toBeNull();
  });
});

describe('listas', () => {
  it('encuentra repetidos aunque cambien mayúsculas o espacios', () => {
    expect(problemaDeLista(['Platos', ' platos'])).toBe('«platos» está dos veces');
    expect(problemaDeLista(['Platos', '', 'Servilletas'])).toBeNull();
    expect(problemaDeLista(Array.from({ length: 31 }, (_, i) => `Cosa ${i}`))).toBe('Máximo 30 en una lista');
  });
});
