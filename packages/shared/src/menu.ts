/**
 * Lo que se calcula del menú para mostrarlo: si una categoría lleva el switch
 * "Solo / Con papas" y qué dice el sello de precio junto a la foto.
 */
import { formatPesos } from './money.ts';

interface PricedItem {
  readonly price: number;
  readonly priceWithFries: number | null;
}

/** El sello amarillo junto a la foto del menú: "desde $50", "nomás $35", "con papas +$10". */
export interface MenuStamp {
  readonly label: string;
  readonly price: string;
}

/** Solo las categorías con algún precio "con papas" muestran el switch. */
export const hasFriesPrice = (items: readonly PricedItem[]): boolean =>
  items.some((item) => item.priceWithFries !== null);

const allSame = (values: readonly number[]) => values.every((value) => value === values[0]);

/**
 * En una categoría con precio con papas solo cuentan esos productos:
 * el winie suelto de $15 no hace que los dogos digan "desde $15".
 */
export function menuStamp(items: readonly PricedItem[], withFries = false): MenuStamp | null {
  const priced = hasFriesPrice(items) ? items.filter((item) => item.priceWithFries !== null) : items;
  if (priced.length === 0) return null;

  if (withFries && hasFriesPrice(items)) {
    const extras = priced.map((item) => (item.priceWithFries ?? item.price) - item.price);
    if (allSame(extras)) return { label: 'con papas', price: `+${formatPesos(extras[0] ?? 0)}` };
    const lowest = Math.min(...priced.map((item) => item.priceWithFries ?? item.price));
    return { label: 'con papas desde', price: formatPesos(lowest) };
  }

  const prices = priced.map((item) => item.price);
  return { label: allSame(prices) ? 'nomás' : 'desde', price: formatPesos(Math.min(...prices)) };
}
