/**
 * El menú desde el panel: leer todo (también lo agotado) y cada cambio que hace el dueño.
 * Todo entra por los esquemas Zod de @gustito/shared, así que un dato mal escrito nunca llega a D1.
 * Cada cambio devuelve el menú completo otra vez: la pantalla se queda igual que la base.
 */
import { menuCategorySchema, menuItemSchema, menuSettingsSchema, type MenuSettings } from '@gustito/shared';
import { z } from 'zod';

/** Lo que se usa de D1. El binding real cumple con esta forma, y el de las pruebas también. */
export interface SentenciaD1 {
  bind(...valores: unknown[]): SentenciaD1;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface BaseD1 {
  prepare(sql: string): SentenciaD1;
  batch(sentencias: SentenciaD1[]): Promise<{ results: unknown[] }[]>;
}

export interface ProductoEditable {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly price: number;
  readonly priceWithFries: number | null;
  readonly isAvailable: boolean;
}

export interface CategoriaEditable {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly extrasTitle: string | null;
  readonly extras: readonly string[];
  /** Foto de la pestaña. null: usa la de la pestaña de al lado. */
  readonly foto: { readonly key: string; readonly cutout: boolean } | null;
  readonly items: readonly ProductoEditable[];
}

/** Una foto guardada que se puede poner en una pestaña. */
export interface FotoElegible {
  readonly key: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
}

export interface MenuEditable {
  readonly categorias: readonly CategoriaEditable[];
  readonly fotos: readonly FotoElegible[];
}

/** Lo que se pidió cambiar ya no existe (lo borraron en otra pestaña o en otro cel). */
export class NoEncontrado extends Error {
  constructor(que: string) {
    super(`${que} ya no existe`);
    this.name = 'NoEncontrado';
  }
}

/** El menú cambió por otro lado mientras se editaba; el mensaje es para el dueño. */
export class Conflicto extends Error {
  constructor(mensaje = 'El menú cambió mientras lo editabas. Recarga la página y vuelve a intentarlo.') {
    super(mensaje);
    this.name = 'Conflicto';
  }
}

/** Un dato que pasó el esquema pero no cuadra con lo guardado. `campos`: campo → mensaje. */
export class DatosInvalidos extends Error {
  constructor(readonly campos: Readonly<Record<string, string>>) {
    super(Object.values(campos).join(' '));
    this.name = 'DatosInvalidos';
  }
}

const categoriaEntradaSchema = menuCategorySchema.omit({ slug: true });
const idsSchema = z.array(z.number().int().positive()).max(500);
const fotoEntradaSchema = z.object({
  key: z.string().max(200).nullable(),
  cutout: z.boolean().default(false),
});

/** "Piñas locas" → "pinas-locas". Es el id de la pestaña en la página y la llave de su foto. */
export function slugDe(nombre: string): string {
  const slug = nombre
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
  return slug || 'categoria';
}

interface CategoriaFila {
  id: number;
  slug: string;
  name: string;
  extras_title: string | null;
  extras: string;
}
interface ProductoFila {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  price: number;
  price_with_fries: number | null;
  is_available: number;
}
interface FotoFila {
  r2_key: string;
  alt: string;
  width: number;
  height: number;
}
interface AjusteFila {
  key: string;
  value: string;
}

const LEER = {
  categorias: 'SELECT id, slug, name, extras_title, extras FROM menu_categories ORDER BY sort_order, id',
  productos: `SELECT id, category_id, name, description, price, price_with_fries, is_available
    FROM menu_items ORDER BY sort_order, id`,
  fotos: "SELECT r2_key, alt, width, height FROM media WHERE kind = 'photo' ORDER BY sort_order, id",
  ajustes: "SELECT key, value FROM settings WHERE key IN ('menu', 'business')",
} as const;

const bit = (valor: boolean) => (valor ? 1 : 0);

function ajustesDelMenu(filas: readonly AjusteFila[]): MenuSettings {
  const menu = filas.find((fila) => fila.key === 'menu');
  return menuSettingsSchema.parse(menu ? JSON.parse(menu.value) : {});
}

/** El menú completo como lo edita el dueño, en un solo viaje a D1. */
export async function leerMenuEditable(db: BaseD1): Promise<MenuEditable> {
  const [categorias, productos, fotos, ajustes] = await db.batch([
    db.prepare(LEER.categorias),
    db.prepare(LEER.productos),
    db.prepare(LEER.fotos),
    db.prepare(LEER.ajustes),
  ]);
  const filasAjustes = (ajustes?.results ?? []) as AjusteFila[];
  const { photos } = ajustesDelMenu(filasAjustes);
  const negocio = filasAjustes.find((fila) => fila.key === 'business');
  const logo = negocio ? (JSON.parse(negocio.value) as { logoKey?: string }).logoKey : undefined;

  const porCategoria = new Map<number, ProductoEditable[]>();
  for (const fila of (productos?.results ?? []) as ProductoFila[]) {
    const lista = porCategoria.get(fila.category_id) ?? [];
    lista.push({
      id: fila.id,
      name: fila.name,
      description: fila.description,
      price: fila.price,
      priceWithFries: fila.price_with_fries,
      isAvailable: fila.is_available === 1,
    });
    porCategoria.set(fila.category_id, lista);
  }

  return {
    categorias: ((categorias?.results ?? []) as CategoriaFila[]).map((fila) => ({
      id: fila.id,
      slug: fila.slug,
      name: fila.name,
      extrasTitle: fila.extras_title,
      extras: JSON.parse(fila.extras) as string[],
      foto: photos[fila.slug] ?? null,
      items: porCategoria.get(fila.id) ?? [],
    })),
    fotos: ((fotos?.results ?? []) as FotoFila[])
      .filter((fila) => fila.r2_key !== logo)
      .map((fila) => ({ key: fila.r2_key, alt: fila.alt, width: fila.width, height: fila.height })),
  };
}

async function slugDeCategoria(db: BaseD1, id: number): Promise<string> {
  const fila = await db
    .prepare('SELECT slug FROM menu_categories WHERE id = ?')
    .bind(id)
    .first<{ slug: string }>();
  if (!fila) throw new NoEncontrado('La categoría');
  return fila.slug;
}

async function leerAjusteMenu(db: BaseD1): Promise<MenuSettings> {
  const { results } = await db.prepare(LEER.ajustes).all<AjusteFila>();
  return ajustesDelMenu(results);
}

const guardarAjusteMenu = (db: BaseD1, ajuste: MenuSettings) =>
  db
    .prepare(
      `INSERT INTO settings (key, value) VALUES ('menu', ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    )
    .bind(JSON.stringify(menuSettingsSchema.parse(ajuste)));

/** Revisa que `ids` sea exactamente lo que hay guardado, en otro orden. */
function mismaLista(ids: readonly number[], guardados: readonly number[]): boolean {
  if (ids.length !== guardados.length || new Set(ids).size !== ids.length) return false;
  const esperados = new Set(guardados);
  return ids.every((id) => esperados.has(id));
}

// ── Categorías ──────────────────────────────────────────────────────────────

export async function crearCategoria(db: BaseD1, entrada: unknown): Promise<MenuEditable> {
  const datos = categoriaEntradaSchema.parse(entrada);
  const { results } = await db.prepare('SELECT slug FROM menu_categories').all<{ slug: string }>();
  const usados = new Set(results.map((fila) => fila.slug));
  const base = slugDe(datos.name);
  let slug = base;
  for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;

  await db
    .prepare(
      `INSERT INTO menu_categories (slug, name, extras_title, extras, sort_order)
      VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM menu_categories))`,
    )
    .bind(slug, datos.name, datos.extrasTitle, JSON.stringify(datos.extras))
    .run();
  return leerMenuEditable(db);
}

/** Cambia nombre y lista de opciones. El slug no cambia: es la llave de la foto y de la pestaña. */
export async function editarCategoria(db: BaseD1, id: number, entrada: unknown): Promise<MenuEditable> {
  const datos = categoriaEntradaSchema.parse(entrada);
  const fila = await db
    .prepare('UPDATE menu_categories SET name = ?, extras_title = ?, extras = ? WHERE id = ? RETURNING id')
    .bind(datos.name, datos.extrasTitle, JSON.stringify(datos.extras), id)
    .first();
  if (!fila) throw new NoEncontrado('La categoría');
  return leerMenuEditable(db);
}

/** Borra la categoría con sus productos y su foto de pestaña, todo o nada. */
export async function borrarCategoria(db: BaseD1, id: number): Promise<MenuEditable> {
  const slug = await slugDeCategoria(db, id);
  const ajuste = await leerAjusteMenu(db);
  const photos = Object.fromEntries(Object.entries(ajuste.photos).filter(([clave]) => clave !== slug));

  await db.batch([
    db.prepare('DELETE FROM menu_items WHERE category_id = ?').bind(id),
    db.prepare('DELETE FROM menu_categories WHERE id = ?').bind(id),
    guardarAjusteMenu(db, { ...ajuste, photos }),
  ]);
  return leerMenuEditable(db);
}

/** El orden de las pestañas. `ids` tiene que traer todas las categorías, una vez cada una. */
export async function ordenarCategorias(db: BaseD1, entrada: unknown): Promise<MenuEditable> {
  const ids = idsSchema.parse(entrada);
  const { results } = await db.prepare('SELECT id FROM menu_categories').all<{ id: number }>();
  if (
    !mismaLista(
      ids,
      results.map((fila) => fila.id),
    )
  )
    throw new Conflicto();

  await db.batch(
    ids.map((id, orden) =>
      db.prepare('UPDATE menu_categories SET sort_order = ? WHERE id = ?').bind(orden, id),
    ),
  );
  return leerMenuEditable(db);
}

/** La foto de la pestaña: una de las guardadas, o null para usar la de al lado. */
export async function ponerFoto(db: BaseD1, categoriaId: number, entrada: unknown): Promise<MenuEditable> {
  const { key, cutout } = fotoEntradaSchema.parse(entrada);
  const slug = await slugDeCategoria(db, categoriaId);

  if (key !== null) {
    const foto = await db
      .prepare("SELECT 1 AS hay FROM media WHERE r2_key = ? AND kind = 'photo'")
      .bind(key)
      .first();
    if (!foto) throw new DatosInvalidos({ key: 'Esa foto ya no está guardada' });
  }

  const ajuste = await leerAjusteMenu(db);
  const photos = Object.fromEntries(Object.entries(ajuste.photos).filter(([clave]) => clave !== slug));
  if (key !== null) photos[slug] = { key, cutout };
  await guardarAjusteMenu(db, { ...ajuste, photos }).run();
  return leerMenuEditable(db);
}

// ── Productos ───────────────────────────────────────────────────────────────

export async function crearProducto(
  db: BaseD1,
  categoriaId: number,
  entrada: unknown,
): Promise<MenuEditable> {
  const datos = menuItemSchema.parse(entrada);
  await slugDeCategoria(db, categoriaId);

  await db
    .prepare(
      `INSERT INTO menu_items (category_id, name, description, price, price_with_fries, is_available, sort_order)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6,
        (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM menu_items WHERE category_id = ?1))`,
    )
    .bind(
      categoriaId,
      datos.name,
      datos.description,
      datos.price,
      datos.priceWithFries,
      bit(datos.isAvailable),
    )
    .run();
  return leerMenuEditable(db);
}

/** Reemplaza todos los datos del producto (la pantalla siempre manda el producto completo). */
export async function editarProducto(db: BaseD1, id: number, entrada: unknown): Promise<MenuEditable> {
  const datos = menuItemSchema.parse(entrada);
  const fila = await db
    .prepare(
      `UPDATE menu_items SET name = ?, description = ?, price = ?, price_with_fries = ?, is_available = ?
      WHERE id = ? RETURNING id`,
    )
    .bind(datos.name, datos.description, datos.price, datos.priceWithFries, bit(datos.isAvailable), id)
    .first();
  if (!fila) throw new NoEncontrado('El producto');
  return leerMenuEditable(db);
}

export async function borrarProducto(db: BaseD1, id: number): Promise<MenuEditable> {
  const fila = await db.prepare('DELETE FROM menu_items WHERE id = ? RETURNING id').bind(id).first();
  if (!fila) throw new NoEncontrado('El producto');
  return leerMenuEditable(db);
}

/** El orden dentro de una categoría. `ids` tiene que traer todos sus productos, una vez cada uno. */
export async function ordenarProductos(
  db: BaseD1,
  categoriaId: number,
  entrada: unknown,
): Promise<MenuEditable> {
  const ids = idsSchema.parse(entrada);
  await slugDeCategoria(db, categoriaId);
  const { results } = await db
    .prepare('SELECT id FROM menu_items WHERE category_id = ?')
    .bind(categoriaId)
    .all<{ id: number }>();
  if (
    !mismaLista(
      ids,
      results.map((fila) => fila.id),
    )
  )
    throw new Conflicto();

  await db.batch(
    ids.map((id, orden) => db.prepare('UPDATE menu_items SET sort_order = ? WHERE id = ?').bind(orden, id)),
  );
  return leerMenuEditable(db);
}
