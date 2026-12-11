/**
 * Lo que hace el panel con el menú, contra un SQLite en memoria con la migración y el seed reales.
 * Cada cambio se revisa también con getSiteContent: lo que lee la página pública al recargar.
 */
import { getSiteContent } from '@gustito/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { d1EnMemoria } from '../../test/d1-memoria.ts';
import { Conflicto, DatosInvalidos, NoEncontrado } from './errores.ts';
import {
  borrarCategoria,
  borrarProducto,
  crearCategoria,
  crearProducto,
  editarCategoria,
  editarProducto,
  leerMenuEditable,
  ordenarCategorias,
  ordenarProductos,
  ponerFoto,
  slugDe,
  type MenuEditable,
} from './menu.ts';

const HOY = '2026-12-11';

let db: ReturnType<typeof d1EnMemoria>['d1'];
let menu: MenuEditable;

const categoria = (slug: string, m = menu) => {
  const encontrada = m.categorias.find((c) => c.slug === slug);
  if (!encontrada) throw new Error(`No está la categoría ${slug}`);
  return encontrada;
};
const producto = (slug: string, nombre: string, m = menu) => {
  const encontrado = categoria(slug, m).items.find((i) => i.name === nombre);
  if (!encontrado) throw new Error(`No está ${nombre}`);
  return encontrado;
};
const publico = async () => (await getSiteContent(db, HOY)).menu;

beforeEach(async () => {
  db = d1EnMemoria().d1;
  menu = await leerMenuEditable(db);
});

describe('leerMenuEditable', () => {
  it('trae las 5 categorías del seed en orden, con sus productos y la foto de cada pestaña', () => {
    expect(menu.categorias.map((c) => [c.slug, c.items.length])).toEqual([
      ['dogos', 13],
      ['papas', 7],
      ['boneless', 2],
      ['ensalada', 1],
      ['bebidas', 4],
    ]);
    expect(producto('dogos', 'Sencillo')).toMatchObject({ price: 60, priceWithFries: 70, isAvailable: true });
    expect(categoria('boneless')).toMatchObject({
      extrasTitle: 'Salsas',
      foto: { key: 'seed/boneless-papas' },
    });
    expect(categoria('dogos').foto).toEqual({ key: 'seed/dogo-recorte', cutout: true });
  });

  it('ofrece las fotos guardadas para la pestaña, sin el logo', () => {
    expect(menu.fotos.length).toBeGreaterThan(5);
    expect(menu.fotos.map((f) => f.key)).toContain('seed/boneless-papas');
    expect(menu.fotos.map((f) => f.key)).not.toContain('seed/logo');
    expect(menu.fotos[0]).toEqual(
      expect.objectContaining({
        alt: expect.any(String),
        width: expect.any(Number),
        height: expect.any(Number),
      }),
    );
  });
});

describe('editarProducto', () => {
  it('cambia el precio y la página lo muestra al recargar', async () => {
    const { id } = producto('dogos', 'Sencillo');
    menu = await editarProducto(db, id, {
      name: 'Sencillo',
      price: 65,
      priceWithFries: 75,
      isAvailable: true,
    });

    expect(producto('dogos', 'Sencillo')).toMatchObject({ price: 65, priceWithFries: 75 });
    const dogos = (await publico()).find((c) => c.slug === 'dogos');
    expect(dogos?.items.find((i) => i.id === id)).toMatchObject({ price: 65, priceWithFries: 75 });
  });

  it('lo agotado sigue en el panel pero ya no sale en la página', async () => {
    const { id } = producto('bebidas', 'Manzanita');
    menu = await editarProducto(db, id, { name: 'Manzanita', price: 35, isAvailable: false });

    expect(producto('bebidas', 'Manzanita').isAvailable).toBe(false);
    const bebidas = (await publico()).find((c) => c.slug === 'bebidas');
    expect(bebidas?.items.map((i) => i.name)).not.toContain('Manzanita');
  });

  it('rechaza datos inválidos con mensajes en español y no cambia nada', async () => {
    const { id } = producto('dogos', 'Sencillo');
    const error = await editarProducto(db, id, { name: '', price: -5 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ZodError);
    expect((error as ZodError).issues.map((i) => i.message)).toEqual([
      'No puede quedar vacío',
      'No puede ser negativo',
    ]);
    expect(producto('dogos', 'Sencillo', await leerMenuEditable(db)).price).toBe(60);
  });

  it('avisa si el producto ya no existe', async () => {
    await expect(editarProducto(db, 9999, { name: 'Fantasma', price: 10 })).rejects.toBeInstanceOf(
      NoEncontrado,
    );
  });
});

describe('crearProducto y borrarProducto', () => {
  it('agrega el producto al final de su categoría', async () => {
    const { id } = categoria('bebidas');
    menu = await crearProducto(db, id, { name: 'Agua de horchata', price: 30 });

    expect(categoria('bebidas').items.at(-1)).toMatchObject({ name: 'Agua de horchata', price: 30 });
    const bebidas = (await publico()).find((c) => c.slug === 'bebidas');
    expect(bebidas?.items.at(-1)?.name).toBe('Agua de horchata');
  });

  it('no agrega a una categoría que ya no existe', async () => {
    await expect(crearProducto(db, 9999, { name: 'Agua', price: 30 })).rejects.toBeInstanceOf(NoEncontrado);
  });

  it('borra el producto', async () => {
    const { id } = producto('papas', 'Salchipapas');
    menu = await borrarProducto(db, id);

    expect(categoria('papas').items.map((i) => i.name)).not.toContain('Salchipapas');
    await expect(borrarProducto(db, id)).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe('ordenarProductos', () => {
  it('guarda el orden nuevo y la página lo respeta', async () => {
    const { id, items } = categoria('boneless');
    const alReves = items.map((i) => i.id).reverse();
    menu = await ordenarProductos(db, id, alReves);

    expect(categoria('boneless').items.map((i) => i.id)).toEqual(alReves);
    const boneless = (await publico()).find((c) => c.slug === 'boneless');
    expect(boneless?.items.map((i) => i.id)).toEqual(alReves);
  });

  it('no guarda una lista que no coincide con lo que hay (otro cambio en medio)', async () => {
    const { id, items } = categoria('boneless');
    const incompleta = items.slice(1).map((i) => i.id);

    await expect(ordenarProductos(db, id, incompleta)).rejects.toBeInstanceOf(Conflicto);
    expect(categoria('boneless', await leerMenuEditable(db)).items.map((i) => i.id)).toEqual(
      items.map((i) => i.id),
    );
  });
});

describe('categorías', () => {
  it('crea una categoría al final, con un slug sin acentos que no choca con otro', async () => {
    menu = await crearCategoria(db, { name: 'Bebidas', extras: [] });
    menu = await crearCategoria(db, { name: 'Piñas locas' });

    expect(menu.categorias.slice(-2).map((c) => [c.slug, c.name])).toEqual([
      ['bebidas-2', 'Bebidas'],
      ['pinas-locas', 'Piñas locas'],
    ]);
  });

  it('cambia el nombre y las salsas sin cambiar el slug', async () => {
    const { id } = categoria('boneless');
    menu = await editarCategoria(db, id, {
      name: 'Boneless y alitas',
      extrasTitle: 'Salsas',
      extras: ['BBQ', 'Búfalo', 'Chipotle'],
    });

    expect(categoria('boneless')).toMatchObject({
      name: 'Boneless y alitas',
      extras: ['BBQ', 'Búfalo', 'Chipotle'],
    });
    const publica = (await publico()).find((c) => c.slug === 'boneless');
    expect(publica?.extras).toContain('Chipotle');
  });

  it('rechaza salsas repetidas', async () => {
    const { id } = categoria('boneless');
    await expect(
      editarCategoria(db, id, { name: 'Boneless', extras: ['BBQ', 'bbq'] }),
    ).rejects.toBeInstanceOf(ZodError);
  });

  it('al borrar una categoría se van sus productos y su foto', async () => {
    const { id } = categoria('ensalada');
    menu = await borrarCategoria(db, id);

    expect(menu.categorias.map((c) => c.slug)).not.toContain('ensalada');
    expect((await getSiteContent(db, HOY)).menuPhotos).not.toHaveProperty('ensalada');
    await expect(borrarCategoria(db, id)).rejects.toBeInstanceOf(NoEncontrado);
  });

  it('ordena las pestañas', async () => {
    const ids = menu.categorias.map((c) => c.id);
    const nuevo = [ids[4], ids[0], ids[1], ids[2], ids[3]] as number[];
    menu = await ordenarCategorias(db, nuevo);

    expect(menu.categorias.map((c) => c.id)).toEqual(nuevo);
    expect((await publico()).map((c) => c.id)).toEqual(nuevo);
  });

  it('no ordena con ids repetidos o de más', async () => {
    const ids = menu.categorias.map((c) => c.id);
    await expect(ordenarCategorias(db, [...ids.slice(0, 4), ids[0]])).rejects.toBeInstanceOf(Conflicto);
    await expect(ordenarCategorias(db, [...ids, 99])).rejects.toBeInstanceOf(Conflicto);
  });
});

describe('ponerFoto', () => {
  it('cambia la foto de la pestaña por otra de las guardadas', async () => {
    const { id } = categoria('bebidas');
    menu = await ponerFoto(db, id, { key: 'seed/boneless-papas', cutout: false });

    expect(categoria('bebidas').foto).toEqual({ key: 'seed/boneless-papas', cutout: false });
    expect((await getSiteContent(db, HOY)).menuPhotos['bebidas']).toEqual({
      key: 'seed/boneless-papas',
      cutout: false,
    });
  });

  it('quita la foto: la pestaña usa la de al lado', async () => {
    const { id } = categoria('bebidas');
    menu = await ponerFoto(db, id, { key: null });

    expect(categoria('bebidas').foto).toBeNull();
    expect((await getSiteContent(db, HOY)).menuPhotos).not.toHaveProperty('bebidas');
  });

  it('no acepta una foto que no está guardada', async () => {
    const { id } = categoria('bebidas');
    const error = await ponerFoto(db, id, { key: 'seed/no-existe' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DatosInvalidos);
    expect((error as DatosInvalidos).campos).toEqual({ key: 'Esa foto ya no está guardada' });
  });
});

describe('slugDe', () => {
  it.each([
    ['Dogos', 'dogos'],
    ['Piñas locas', 'pinas-locas'],
    ['  Café & Té  ', 'cafe-te'],
    ['¡¡!!', 'categoria'],
  ])('%s → %s', (nombre, slug) => {
    expect(slugDe(nombre)).toBe(slug);
  });
});
