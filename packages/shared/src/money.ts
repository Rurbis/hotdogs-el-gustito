const pesos = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

/** "$2,200". Los precios del negocio son en pesos mexicanos. */
export function formatPesos(amount: number): string {
  return `$${pesos.format(amount)}`;
}

/** "1,000": cuántos dogos, con la coma de miles como los precios. */
export function formatCantidad(cantidad: number): string {
  return pesos.format(cantidad);
}
