/**
 * Lo que la pantalla de eventos calcula sin ir al servidor: la tabla de precios con una cantidad o un
 * paquete cambiado, cómo se lee un precio escrito a mano y los problemas que se ven antes de mandar.
 * Cada cambio arma la tabla completa, que es lo que recibe PUT /api/eventos/paquetes.
 */
import type { EventListKind } from '@gustito/shared';
import { formatPesos } from '@gustito/shared/money';
import { allQuantities } from '@gustito/shared/quote';
import { MAXIMO_CANTIDADES, MAXIMO_EN_LISTA } from '../../lib/topes';

/** Un paquete como lo manda la pantalla: sin id si es nuevo. */
export interface PaqueteEnTabla {
  readonly id: number | null;
  readonly name: string;
  readonly includes: string;
  readonly prices: Readonly<Record<number, number>>;
}

/** Los renglones de la tabla: todas las cantidades que ofrece algún paquete, de menor a mayor. */
export const cantidadesDe = (paquetes: readonly PaqueteEnTabla[]): number[] => allQuantities(paquetes);

// ── Precios y cantidades escritos a mano ────────────────────────────────────

/** "3,300", "$3300" o " 3300 " → 3300. Vacío → null (ese paquete no se ofrece). Otra cosa → NaN. */
export function leerPrecio(texto: string): number | null {
  const limpio = texto.replace(/[\s$]/g, '');
  if (limpio === '') return null;
  if (!/^\d+$|^\d{1,3}(,\d{3})+$/.test(limpio)) return Number.NaN;
  return Number(limpio.replaceAll(',', ''));
}

export function problemaDePrecio(texto: string): string | null {
  const precio = leerPrecio(texto);
  if (precio === null) return null;
  if (Number.isNaN(precio)) return 'Solo números, sin centavos: 3300 o 3,300';
  if (precio > 99_999) return 'Ese precio es demasiado alto';
  return null;
}

/** El precio guardado como va en el campo. */
export const precioEnCampo = (precio: number | undefined): string =>
  precio === undefined ? '' : String(precio);

/** "$37 c/u": se ve al momento si se coló un cero de más. Vacío si no se puede calcular. */
export function porDogo(texto: string, cantidad: number | null): string {
  const precio = leerPrecio(texto);
  if (precio === null || Number.isNaN(precio) || !cantidad) return '';
  return `${formatPesos(Math.round(precio / cantidad))} c/u`;
}

/** "250" → 250. Lo que no es una cantidad de 1 a 9999 → null. */
export function leerCantidad(texto: string): number | null {
  const limpio = texto.trim().replaceAll(',', '');
  return /^[1-9]\d{0,3}$/.test(limpio) ? Number(limpio) : null;
}

/** `antes`: la cantidad que se está cambiando, o null si es nueva. */
export function problemaDeCantidad(
  texto: string,
  cantidades: readonly number[],
  antes: number | null,
): string | null {
  if (!texto.trim()) return 'Escribe cuántos dogos';
  const cantidad = leerCantidad(texto);
  if (cantidad === null) return 'Solo el número de dogos, de 1 a 9999. Por ejemplo: 250';
  if (cantidad !== antes && cantidades.includes(cantidad)) {
    return `Ya tienes ${cantidad} dogos en la tabla. Tócalo ahí para cambiar sus precios.`;
  }
  if (antes === null && cantidades.length >= MAXIMO_CANTIDADES) {
    return `Ya tienes ${MAXIMO_CANTIDADES} cantidades. Quita una para poner otra.`;
  }
  return null;
}

// ── La tabla con un cambio ──────────────────────────────────────────────────

/**
 * La tabla con los precios de una cantidad. `antes`: la cantidad que se cambió (para mover sus
 * precios si cambió el número), o null si es nueva. `precios` va en el orden de los paquetes;
 * null = ese paquete no se ofrece con esa cantidad.
 */
export function conCantidad(
  paquetes: readonly PaqueteEnTabla[],
  antes: number | null,
  cantidad: number,
  precios: readonly (number | null)[],
): PaqueteEnTabla[] {
  return paquetes.map((paquete, i) => {
    const resto = sinLas(paquete.prices, antes === null ? [cantidad] : [antes, cantidad]);
    const precio = precios[i];
    return {
      ...paquete,
      prices: precio === null || precio === undefined ? resto : { ...resto, [cantidad]: precio },
    };
  });
}

export const sinCantidad = <P extends PaqueteEnTabla>(paquetes: readonly P[], cantidad: number): P[] =>
  paquetes.map((paquete) => ({ ...paquete, prices: sinLas(paquete.prices, [cantidad]) }));

/** Los precios sin esas cantidades. */
function sinLas(
  precios: Readonly<Record<number, number>>,
  cantidades: readonly number[],
): Record<number, number> {
  return Object.fromEntries(Object.entries(precios).filter(([n]) => !cantidades.includes(Number(n))));
}

/** Los nombres de los paquetes que se quedaron sin ningún precio (el servidor no los acepta). */
export const sinPrecios = (paquetes: readonly PaqueteEnTabla[]): string[] =>
  paquetes.filter((p) => Object.keys(p.prices).length === 0).map((p) => p.name);

/** La tabla con un paquete en su lugar (0 = el de la izquierda). `indice`: el que se cambió, o null si es nuevo. */
export function conPaquete(
  paquetes: readonly PaqueteEnTabla[],
  indice: number | null,
  paquete: PaqueteEnTabla,
  lugar: number,
): PaqueteEnTabla[] {
  const resto = paquetes.filter((_, i) => i !== indice);
  const destino = Math.max(0, Math.min(lugar, resto.length));
  return [...resto.slice(0, destino), paquete, ...resto.slice(destino)];
}

export const sinPaquete = <P extends PaqueteEnTabla>(paquetes: readonly P[], indice: number): P[] =>
  paquetes.filter((_, i) => i !== indice);

const mismo = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('es-MX') === b.trim().toLocaleLowerCase('es-MX');

export function problemaDeNombre(nombre: string, paquetes: readonly PaqueteEnTabla[], indice: number | null) {
  if (!nombre.trim()) return 'Escribe el nombre del paquete';
  const otro = paquetes.find((p, i) => i !== indice && mismo(p.name, nombre));
  return otro ? `Ya hay un paquete que se llama «${otro.name}»` : null;
}

/** Lo que recibe la API: solo los datos, sin nada de más. */
export const cuerpoTabla = (paquetes: readonly PaqueteEnTabla[]) =>
  paquetes.map(({ id, name, includes, prices }) => ({ id, name, includes, prices }));

// ── Listas ──────────────────────────────────────────────────────────────────

export interface DatosDeLista {
  readonly titulo: string;
  readonly ayuda: string;
  readonly ejemplo: string;
}

/** Cómo se llama cada lista en el panel y dónde sale en la página. */
export const LISTAS: Readonly<Record<EventListKind, DatosDeLista>> = {
  included: {
    titulo: 'Cada dogo incluye',
    ayuda: 'Sale como una frase: «Pan del día, salchicha… y chiles caribe toreados.»',
    ejemplo: 'Cebolla asada',
  },
  bar: {
    titulo: 'En la barra',
    ayuda: 'Los toppings que cada quien se sirve, uno por renglón.',
    ejemplo: 'Jalapeños',
  },
  extra_cost: {
    titulo: 'Con costo extra',
    ayuda: 'Sale debajo de la barra: «Con costo extra: platos, servilletas…»',
    ejemplo: 'Refrescos',
  },
  value: {
    titulo: 'Lo que llevamos',
    ayuda: 'Las palabras con flamita debajo del texto de arriba.',
    ejemplo: 'Puntualidad',
  },
  occasion: {
    titulo: 'Para qué ocasiones',
    ayuda: 'Cada una sale con su dibujito: pastel, birrete, gente o salón.',
    ejemplo: 'Bautizos',
  },
};

/** Lo escrito, sin espacios de más ni renglones vacíos. */
export const limpiarLista = (cosas: readonly string[]): string[] =>
  cosas.map((cosa) => cosa.trim()).filter(Boolean);

export function problemaDeLista(cosas: readonly string[]): string | null {
  const limpias = limpiarLista(cosas);
  if (limpias.length > MAXIMO_EN_LISTA) return `Máximo ${MAXIMO_EN_LISTA} en una lista`;
  const repetida = limpias.find((cosa, i) => limpias.slice(0, i).some((otra) => mismo(otra, cosa)));
  return repetida ? `«${repetida}» está dos veces` : null;
}
