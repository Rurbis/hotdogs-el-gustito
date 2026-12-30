/**
 * Dibujos de demostración para quien clona el repo: las fotos reales del negocio no están aquí.
 * Usan el mismo dogo y los mismos colores que el sitio, para que se vea como un sitio y no como cajas grises.
 */
import { DOGO } from '../../packages/shared/src/compartir.ts';

const FONDOS = [
  { de: '#fdbb45', a: '#e2700f' },
  { de: '#7a2a10', a: '#4a1003' },
  { de: '#ffd65c', a: '#f6961f' },
  { de: '#e4471f', a: '#a82a0c' },
] as const;

interface Medida {
  readonly width: number;
  readonly height: number;
}

/** Un dogo sobre un color de la marca. `turno` cambia el color y el giro para que no salgan todos iguales. */
export function fotoDeDemo({ width, height }: Medida, turno: number, recorte: boolean): string {
  const fondo = FONDOS[turno % FONDOS.length] ?? FONDOS[0];
  const lado = Math.min(width, height);
  const giro = ((turno * 7) % 25) - 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><radialGradient id="g" cy="42%" r="80%"><stop offset="0" stop-color="${fondo.de}"/><stop offset="1" stop-color="${fondo.a}"/></radialGradient></defs>
${recorte ? '' : `<rect width="100%" height="100%" fill="url(#g)"/>`}
<g transform="translate(${width / 2} ${height / 2}) rotate(${giro}) scale(${(lado / (recorte ? 150 : 185)).toFixed(3)})">${DOGO}</g>
</svg>`;
}

/** Un sello redondo con el dogo, en lugar del logo del negocio. */
export function logoDeDemo({ width }: Medida): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="-100 -100 200 200">
<circle r="98" fill="#4a1003"/><circle r="84" fill="none" stroke="#ffc928" stroke-width="4"/>
<g transform="translate(0 2) rotate(-12) scale(1.02)">${DOGO}</g>
</svg>`;
}
