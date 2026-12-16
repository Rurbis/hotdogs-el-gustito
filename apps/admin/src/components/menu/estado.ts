/**
 * Lo puro de la pantalla del menú: leer lo que escribe el dueño y aplicar un cambio a la copia
 * local mientras el servidor lo guarda. No importa nada del servidor (solo tipos).
 */
import { formatPesos } from '@gustito/shared/money';
import type { CategoriaEditable, MenuEditable, ProductoEditable } from '../../lib/menu';

export type Lectura<T> = { precio: T } | { error: string };

/** "$ 1,200" → 1200. Acepta el signo de pesos, espacios y comas; no acepta centavos. */
export function leerPrecio(texto: string): Lectura<number>;
export function leerPrecio(texto: string, opciones: { opcional: true }): Lectura<number | null>;
export function leerPrecio(texto: string, { opcional = false } = {}): Lectura<number | null> {
  const limpio = texto.replace(/[\s$,]/g, '');
  if (!limpio) return opcional ? { precio: null } : { error: 'Escribe el precio' };
  if (/^\d+[.]\d*$/.test(limpio)) return { error: 'Sin centavos, solo pesos enteros' };
  if (!/^\d{1,9}$/.test(limpio)) return { error: 'Escribe el precio con números' };
  return { precio: Number(limpio) };
}

/** Mueve el elemento `indice` un lugar (`paso` -1 sube, 1 baja). En la orilla, la deja igual. */
export function mover<T>(lista: readonly T[], indice: number, paso: -1 | 1): T[] {
  const destino = indice + paso;
  const copia = [...lista];
  if (destino < 0 || destino >= copia.length) return copia;
  [copia[indice], copia[destino]] = [copia[destino] as T, copia[indice] as T];
  return copia;
}

const conCategorias = (menu: MenuEditable, categorias: readonly CategoriaEditable[]): MenuEditable => ({
  ...menu,
  categorias,
});

export function cambiarProducto(menu: MenuEditable, producto: ProductoEditable): MenuEditable {
  return conCategorias(
    menu,
    menu.categorias.map((c) =>
      c.items.some((i) => i.id === producto.id)
        ? { ...c, items: c.items.map((i) => (i.id === producto.id ? producto : i)) }
        : c,
    ),
  );
}

/** El menú sin ese producto, como queda en la pantalla mientras se puede deshacer. */
export function sinProducto(menu: MenuEditable, id: number): MenuEditable {
  return conCategorias(
    menu,
    menu.categorias.map((c) =>
      c.items.some((i) => i.id === id) ? { ...c, items: c.items.filter((i) => i.id !== id) } : c,
    ),
  );
}

/** El menú sin esa categoría (y sus productos). */
export function sinCategoria(menu: MenuEditable, id: number): MenuEditable {
  return conCategorias(
    menu,
    menu.categorias.filter((c) => c.id !== id),
  );
}

const enOrden = <T extends { id: number }>(lista: readonly T[], ids: readonly number[]): T[] =>
  ids.map((id) => lista.find((x) => x.id === id)).filter((x): x is T => x !== undefined);

export function ordenarProductosEn(
  menu: MenuEditable,
  categoriaId: number,
  ids: readonly number[],
): MenuEditable {
  return conCategorias(
    menu,
    menu.categorias.map((c) => (c.id === categoriaId ? { ...c, items: enOrden(c.items, ids) } : c)),
  );
}

export function ordenarCategoriasEn(menu: MenuEditable, ids: readonly number[]): MenuEditable {
  return conCategorias(menu, enOrden(menu.categorias, ids));
}

/** "$60 · con papas $70" */
export function textoPrecios(producto: Pick<ProductoEditable, 'price' | 'priceWithFries'>): string {
  const solo = formatPesos(producto.price);
  return producto.priceWithFries === null
    ? solo
    : `${solo} · con papas ${formatPesos(producto.priceWithFries)}`;
}

/** Lo que se manda a la API al guardar un producto (siempre completo). */
export const cuerpoProducto = ({
  name,
  description,
  price,
  priceWithFries,
  isAvailable,
}: ProductoEditable) => ({
  name,
  description,
  price,
  priceWithFries,
  isAvailable,
});
