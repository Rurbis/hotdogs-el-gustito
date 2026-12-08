/** Paquete para eventos: el precio depende de cuántos dogos se piden. */
export interface EventPackage {
  readonly name: string;
  readonly includes: string;
  /** Cantidad de dogos → precio total en pesos. */
  readonly prices: Readonly<Record<number, number>>;
}

export interface EventQuote {
  readonly eventPackage: EventPackage;
  readonly quantity: number;
  readonly total: number;
}

/** Total del paquete para esa cantidad, o `null` si el paquete no la ofrece. */
export function quoteEvent(eventPackage: EventPackage, quantity: number): EventQuote | null {
  const total = eventPackage.prices[quantity];
  return total === undefined ? null : { eventPackage, quantity, total };
}

/** Las cantidades que ofrece el paquete, de menor a mayor. */
export function packageQuantities(eventPackage: EventPackage): number[] {
  return Object.keys(eventPackage.prices)
    .map(Number)
    .sort((a, b) => a - b);
}

/** Todas las cantidades que ofrece algún paquete, sin repetir y de menor a mayor. */
export function allQuantities(packages: readonly EventPackage[]): number[] {
  return [...new Set(packages.flatMap(packageQuantities))].sort((a, b) => a - b);
}

/** La cantidad que sale marcada en el cotizador: la de en medio. */
export const defaultQuantity = (quantities: readonly number[]): number | undefined =>
  quantities[Math.floor((quantities.length - 1) / 2)];

/** Cuánto sale cada dogo, redondeado al peso. */
export const pricePerDog = ({ quantity, total }: EventQuote): number => Math.round(total / quantity);
