const pesos = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

/** "$2,200". Los precios del negocio son en pesos mexicanos. */
export function formatPesos(amount: number): string {
  return `$${pesos.format(amount)}`;
}
