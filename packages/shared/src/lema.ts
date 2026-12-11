/**
 * El lema va en el hero en dos renglones: el de arriba más chico y la última palabra en grande,
 * como en los flyers ("¡Date un" / "Gustito!"). Un lema de una sola palabra va todo en grande.
 */
export function lemaEnDosRenglones(lema: string): { arriba: string; grande: string } {
  const palabras = lema.trim().split(/\s+/).filter(Boolean);
  const grande = palabras.pop() ?? '';
  return { arriba: palabras.join(' '), grande };
}
