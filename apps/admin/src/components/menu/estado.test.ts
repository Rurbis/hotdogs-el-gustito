import { describe, expect, it } from 'vitest';
import type { MenuEditable } from '../../lib/menu';
import {
  cambiarProducto,
  leerPrecio,
  mover,
  ordenarCategoriasEn,
  ordenarProductosEn,
  textoPrecios,
} from './estado';

const menu: MenuEditable = {
  fotos: [],
  categorias: [
    {
      id: 1,
      slug: 'dogos',
      name: 'Dogos',
      extrasTitle: null,
      extras: [],
      foto: null,
      items: [
        { id: 10, name: 'Sencillo', description: null, price: 60, priceWithFries: 70, isAvailable: true },
        { id: 11, name: 'Doble', description: null, price: 70, priceWithFries: 80, isAvailable: true },
      ],
    },
    { id: 2, slug: 'bebidas', name: 'Bebidas', extrasTitle: null, extras: [], foto: null, items: [] },
  ],
};

describe('leerPrecio', () => {
  it.each([
    ['60', 60],
    ['$60', 60],
    [' 1,200 ', 1200],
    ['0', 0],
  ])('«%s» → %i', (texto, precio) => {
    expect(leerPrecio(texto)).toEqual({ precio });
  });

  it.each([
    ['', 'Escribe el precio'],
    ['60.50', 'Sin centavos, solo pesos enteros'],
    ['sesenta', 'Escribe el precio con números'],
    ['-5', 'Escribe el precio con números'],
  ])('«%s» → «%s»', (texto, error) => {
    expect(leerPrecio(texto)).toEqual({ error });
  });

  it('un precio opcional vacío es null', () => {
    expect(leerPrecio('  ', { opcional: true })).toEqual({ precio: null });
  });
});

describe('mover', () => {
  it('sube y baja un elemento sin salirse de la lista', () => {
    expect(mover([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(mover([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    expect(mover([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(mover([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });
});

describe('cambios locales mientras se guarda', () => {
  it('reemplaza un producto sin tocar lo demás', () => {
    const sencillo = menu.categorias[0]?.items[0];
    if (!sencillo) throw new Error('Falta Sencillo en el menú de prueba');
    const otro = cambiarProducto(menu, { ...sencillo, isAvailable: false });
    expect(otro.categorias[0]?.items[0]?.isAvailable).toBe(false);
    expect(otro.categorias[0]?.items[1]).toBe(menu.categorias[0]?.items[1]);
    expect(menu.categorias[0]?.items[0]?.isAvailable).toBe(true);
  });

  it('reordena productos y categorías por id', () => {
    expect(ordenarProductosEn(menu, 1, [11, 10]).categorias[0]?.items.map((i) => i.id)).toEqual([11, 10]);
    expect(ordenarCategoriasEn(menu, [2, 1]).categorias.map((c) => c.id)).toEqual([2, 1]);
  });
});

describe('textoPrecios', () => {
  it('dice el precio solo y con papas', () => {
    expect(textoPrecios({ price: 60, priceWithFries: 70 })).toBe('$60 · con papas $70');
    expect(textoPrecios({ price: 1200, priceWithFries: null })).toBe('$1,200');
  });
});
