/**
 * Cuánto pesa algo, para leerlo de un vistazo: "184 KB", "12.4 MB", "1.95 GB".
 * Cuenta de 1000 en 1000, como Cloudflare cobra el espacio de R2.
 */
const numero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
const numeroFino = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

export function pesoLegible(bytes: number): string {
  if (bytes >= 1e9) return `${numeroFino.format(bytes / 1e9)} GB`;
  if (bytes >= 1e6) return `${numero.format(bytes / 1e6)} MB`;
  if (bytes <= 0) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
