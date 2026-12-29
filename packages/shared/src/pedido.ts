/**
 * Pedido por WhatsApp: lo que el cliente va escogiendo del menú, su total y el mensaje que se manda.
 * Un renglón guarda solo qué producto es y cuántos; el nombre y el precio salen siempre del menú,
 * así un pedido a medias nunca lleva un precio viejo.
 */
import type { MenuCategory } from './content.ts';
import { formatCantidad, formatPesos } from './money.ts';
import { SALUDO } from './whatsapp.ts';

/** Más que eso ya es un evento: los paquetes empiezan en 60. */
export const MAXIMO_POR_PRODUCTO = 50;
/** Para que el mensaje siempre quepa en el link de WhatsApp. */
export const MAXIMO_RENGLONES = 30;
/** Letras de la dirección y de la nota. */
export const MAXIMO_TEXTO = 200;

export interface ProductoDePedido {
  readonly id: number;
  readonly nombre: string;
  readonly categoria: string;
  readonly precio: number;
  /** Precio con papas, o null si no se vende así. */
  readonly conPapas: number | null;
  /** Lo que se puede escoger, como las salsas del boneless. */
  readonly extras: { readonly titulo: string; readonly opciones: readonly string[] } | null;
}

export interface Renglon {
  readonly id: number;
  readonly papas: boolean;
  readonly cantidad: number;
  readonly extras: readonly string[];
}
export type Pedido = readonly Renglon[];

export interface RenglonDetallado extends Renglon {
  readonly producto: ProductoDePedido;
  /** "Sencillo con papas". */
  readonly nombre: string;
  readonly categoria: string;
  readonly importe: number;
}

export type Entrega =
  | { readonly modo: 'recoger'; readonly sucursal: string | null }
  | { readonly modo: 'domicilio'; readonly direccion: string };

/** Los productos del menú con lo que hace falta para pedirlos, en el mismo orden. */
export function catalogoDe(menu: readonly MenuCategory[]): ProductoDePedido[] {
  return menu.flatMap((categoria) =>
    categoria.items.map((item) => ({
      id: item.id,
      nombre: item.name,
      categoria: categoria.name,
      precio: item.price,
      conPapas: item.priceWithFries,
      extras:
        categoria.extras.length > 0
          ? { titulo: categoria.extrasTitle ?? 'Opciones', opciones: categoria.extras }
          : null,
    })),
  );
}

const es = (id: number, papas: boolean) => (r: Renglon) => r.id === id && r.papas === papas;
const topar = (cantidad: number) => Math.min(cantidad, MAXIMO_POR_PRODUCTO);

/** Uno más de ese producto. Si ya no se puede, regresa el mismo pedido (sirve para avisar). */
export function agregar(pedido: Pedido, id: number, papas: boolean): Pedido {
  const actual = pedido.find(es(id, papas));
  if (actual) {
    if (actual.cantidad >= MAXIMO_POR_PRODUCTO) return pedido;
    return pedido.map((r) => (r === actual ? { ...r, cantidad: r.cantidad + 1 } : r));
  }
  if (pedido.length >= MAXIMO_RENGLONES) return pedido;
  return [...pedido, { id, papas, cantidad: 1, extras: [] }];
}

/** Con cero o menos, el renglón se quita. */
export function cambiarCantidad(pedido: Pedido, id: number, papas: boolean, cantidad: number): Pedido {
  const coincide = es(id, papas);
  if (cantidad <= 0) return pedido.filter((r) => !coincide(r));
  return pedido.map((r) => (coincide(r) ? { ...r, cantidad: topar(cantidad) } : r));
}

/** Suma dos renglones del mismo producto en uno. */
const juntar = (a: Renglon, b: Renglon): Renglon => ({
  ...a,
  cantidad: topar(a.cantidad + b.cantidad),
  extras: [...new Set([...a.extras, ...b.extras])],
});

/** Le pone o le quita las papas al renglón; si ya había uno así, los junta. */
export function alternarPapas(pedido: Pedido, id: number, papas: boolean): Pedido {
  const actual = pedido.find(es(id, papas));
  if (!actual) return pedido;
  const otro = pedido.find(es(id, !papas));
  const nuevo: Renglon = { ...actual, papas: !papas };
  return pedido
    .filter((r) => r !== otro)
    .map((r) => (r === actual ? (otro ? juntar(nuevo, otro) : nuevo) : r));
}

/** Pone o quita una opción (una salsa). Se pueden llevar varias. */
export function alternarExtra(pedido: Pedido, id: number, papas: boolean, extra: string): Pedido {
  const coincide = es(id, papas);
  return pedido.map((r) => {
    if (!coincide(r)) return r;
    const extras = r.extras.includes(extra) ? r.extras.filter((e) => e !== extra) : [...r.extras, extra];
    return { ...r, extras };
  });
}

/** Cada renglón con su nombre y su importe, en el orden del menú. Lo que ya no se vende no sale. */
export function detallar(pedido: Pedido, catalogo: readonly ProductoDePedido[]): RenglonDetallado[] {
  return catalogo.flatMap((producto) =>
    pedido
      .filter((r) => r.id === producto.id)
      .sort((a, b) => Number(a.papas) - Number(b.papas))
      .map((r) => {
        const conPapas = r.papas && producto.conPapas !== null;
        const precio = conPapas ? (producto.conPapas ?? producto.precio) : producto.precio;
        return {
          ...r,
          producto,
          nombre: conPapas ? `${producto.nombre} con papas` : producto.nombre,
          categoria: producto.categoria,
          importe: precio * r.cantidad,
        };
      }),
  );
}

export const totalDe = (detalle: readonly RenglonDetallado[]) =>
  detalle.reduce((suma, r) => suma + r.importe, 0);

export const piezasDe = (detalle: readonly RenglonDetallado[]) =>
  detalle.reduce((suma, r) => suma + r.cantidad, 0);

/** Lo que quedó guardado en el navegador puede ser de otro menú o venir roto: se queda lo que sirve. */
export function leerPedido(dato: unknown, catalogo: readonly ProductoDePedido[]): Pedido {
  if (!Array.isArray(dato)) return [];
  const porId = new Map(catalogo.map((p) => [p.id, p]));
  const pedido: Renglon[] = [];
  for (const crudo of dato as unknown[]) {
    if (typeof crudo !== 'object' || crudo === null) continue;
    const r = crudo as Partial<Record<keyof Renglon, unknown>>;
    const producto = typeof r.id === 'number' ? porId.get(r.id) : undefined;
    if (!producto || !Number.isInteger(r.cantidad) || (r.cantidad as number) < 1) continue;
    const elegidos: unknown[] = Array.isArray(r.extras) ? r.extras : [];
    const nuevo: Renglon = {
      id: producto.id,
      papas: r.papas === true && producto.conPapas !== null,
      cantidad: topar(r.cantidad as number),
      extras: producto.extras?.opciones.filter((opcion) => elegidos.includes(opcion)) ?? [],
    };
    const i = pedido.findIndex(es(nuevo.id, nuevo.papas));
    const repetido = pedido[i];
    if (repetido) pedido[i] = juntar(repetido, nuevo);
    else if (pedido.length < MAXIMO_RENGLONES) pedido.push(nuevo);
  }
  return pedido;
}

const lista = new Intl.ListFormat('es-MX', { type: 'conjunction' });

/** Lo que escribió el cliente, en un solo renglón. */
export const enUnRenglon = (texto: string) =>
  texto
    .split(/\s*\n\s*/)
    .map((parte) => parte.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .join(', ');

/**
 * El mensaje completo. Va agrupado por categoría porque hay nombres que solos no dicen qué son
 * ("Orden" es de papas). Lo que va entre asteriscos sale en negritas en WhatsApp.
 */
export function mensajeDePedido(datos: {
  detalle: readonly RenglonDetallado[];
  entrega: Entrega;
  nota?: string;
}): string {
  const { detalle, entrega } = datos;
  const nota = enUnRenglon(datos.nota ?? '');
  const renglones = [`${SALUDO} Quiero hacer un pedido:`];

  let categoria: string | undefined;
  for (const r of detalle) {
    if (r.categoria !== categoria) renglones.push('', `*${r.categoria}*`);
    categoria = r.categoria;
    renglones.push(`${formatCantidad(r.cantidad)} × ${r.nombre}: ${formatPesos(r.importe)}`);
    if (r.extras.length > 0) {
      renglones.push(`${r.producto.extras?.titulo ?? 'Opciones'}: ${lista.format(r.extras)}`);
    }
  }

  renglones.push('', `*Total: ${formatPesos(totalDe(detalle))}*`);
  if (entrega.modo === 'domicilio') {
    // Ni la zona ni el costo del envío están escritos en ningún lado: se preguntan.
    renglones.push(
      `A domicilio: ${enUnRenglon(entrega.direccion)}`,
      '¿Llegan hasta ahí? ¿Tiene costo el envío?',
    );
  } else {
    renglones.push(entrega.sucursal ? `Para recoger en ${entrega.sucursal}` : 'Para recoger');
  }
  if (nota) renglones.push(`Nota: ${nota}`);
  return renglones.join('\n');
}
