/**
 * La imagen que sale al compartir el link (WhatsApp, Facebook, Instagram): el logo sobre el naranja
 * de la marca, con la banda de brocha y dos dogos. La hace el panel en el navegador al cambiar el
 * logo, y el seed con el logo provisional. Las dos usan este mismo fondo y ponen el logo encima.
 * Sin textos: el nombre ya está en el logo, y el título y la descripción van junto a la imagen.
 *
 * WhatsApp a veces recorta el cuadro de en medio: el logo cabe completo ahí.
 */
export const TARJETA = {
  ancho: 1200,
  alto: 630,
  /** Dónde va el logo, que siempre es cuadrado. */
  logo: { x: 345, y: 60, lado: 510 },
} as const;

/** Con borde crema, como calcomanía: sobre la banda café se perdería el contorno. */
export const DOGO = `<g fill="#fff3dc" stroke="#fff3dc" stroke-width="15" stroke-linejoin="round">
<path d="M-50-14C-48-36 48-36 50-14"/>
<rect x="-66" y="-24" width="132" height="27" rx="13.5"/>
<rect x="-58" y="-8" width="116" height="36" rx="18"/>
</g>
<g stroke="#4a1003" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">
<path d="M-50-14C-48-36 48-36 50-14" fill="#f6b37f"/>
<rect x="-66" y="-24" width="132" height="27" rx="13.5" fill="#e4471f"/>
<path d="M-54-18h60" stroke="#f47f58" stroke-width="3" fill="none"/>
<path d="M-46-12q5.5-7 11 0t11 0 11 0 11 0 11 0 11 0 11 0 11 0" stroke="#ffcc1a" stroke-width="5" fill="none"/>
<rect x="-58" y="-8" width="116" height="36" rx="18" fill="#f9c596"/>
<path d="M-44 17q44 9 88 0" stroke="#e39352" stroke-width="3" fill="none"/>
</g>`;

const CONTORNO = `<g fill="#f3871f" stroke="#b8470b" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" opacity=".42">
<path d="M-50-14C-48-35 48-35 50-14"/>
<rect x="-66" y="-24" width="132" height="27" rx="13.5"/>
<path d="M-46-12q5.5-7 11 0t11 0 11 0 11 0 11 0 11 0 11 0 11 0" fill="none"/>
<rect x="-58" y="-8" width="116" height="34" rx="17"/>
</g>`;

/** Los contornos del fondo: arriba y abajo, donde no los tapa la banda. */
const SUELTOS = [
  [70, 60, -20],
  [290, 110, -16],
  [915, 95, -22],
  [1120, 50, -17],
  [80, 560, -18],
  [300, 590, -23],
  [905, 575, -16],
  [1130, 540, -21],
] as const;

const BANDA =
  'M14 30C60 18 120 26 170 16C240 4 300 20 360 12C430 4 500 18 560 10L592 16C584 30 598 44 588 58C598 72 586 86 594 100L560 108C500 100 440 116 380 106C320 98 260 114 200 106C140 100 80 112 20 104L6 96C14 84 4 70 12 58C2 46 16 38 6 28Z';

/** El fondo de la tarjeta en SVG, sin el logo. */
export function fondoDeTarjeta(): string {
  const { ancho, alto } = TARJETA;
  const poner = (dibujo: string, x: number, y: number, giro: number, escala: number) =>
    `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${escala})">${dibujo}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">
<defs><radialGradient id="g" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#fdbb45"/><stop offset=".4" stop-color="#f6961f"/><stop offset=".72" stop-color="#f2851a"/><stop offset="1" stop-color="#d9670f"/></radialGradient></defs>
<rect width="${ancho}" height="${alto}" fill="url(#g)"/>
${SUELTOS.map(([x, y, giro]) => poner(CONTORNO, x, y, giro, 1.15)).join('\n')}
<path d="${BANDA}" fill="#4a1003" transform="translate(-30 173) scale(2.1 2.37)"/>
${poner(DOGO, 184, 316, -9, 1.7)}
${poner(DOGO, 1016, 316, 9, 1.7)}
</svg>`;
}
