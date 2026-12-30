/**
 * Tamaños de las fotos (decisión A5 del plan): de cada foto se guardan en R2 el original y una copia
 * por cada ancho de MEDIA_WIDTHS que sea menor, con la clave `<clave>@<ancho>`. Las hace el seed y,
 * más adelante, el panel al subir (en el navegador). Así el sitio da `srcset` sin pagar transformaciones.
 */

/** Anchos en px que se guardan además del original. 720 cubre la foto más grande del sitio a 2x. */
export const MEDIA_WIDTHS = [360, 540, 720] as const;

/**
 * Íconos que se sacan del logo, con la misma regla de nombre (`<logo>@32`): 32 para la pestaña,
 * 180 para la pantalla de inicio del iPhone y 512 para Android. Si faltan (el logo del seed),
 * /media sirve el logo original.
 */
export const ICON_SIZES = [32, 180, 512] as const;
/** El ícono más grande: Android y el logo que lee Google. */
export const ICONO_GRANDE = 512;

/** La imagen para compartir el link (`<logo>@1200`, ver compartir.ts). También sale del logo. */
export const ANCHO_COMPARTIR = 1200;

/** Todo lo que se guarda junto al logo, además del original. */
export const TAMANOS_DEL_LOGO = [...ICON_SIZES, ANCHO_COMPARTIR] as const;

/** Clave en R2 de un tamaño de la foto. */
export const variantKey = (key: string, width: number): string => `${key}@${width}`;

/** Si la clave pide un tamaño (`foto@540`), devuelve la foto y el ancho; si no, null. */
export function parseVariantKey(key: string): { key: string; width: number } | null {
  const match = /^(.+)@(\d+)$/.exec(key);
  if (!match?.[1] || !match[2]) return null;
  const width = Number(match[2]);
  const conocidos: readonly number[] = [...MEDIA_WIDTHS, ...TAMANOS_DEL_LOGO];
  return conocidos.includes(width) ? { key: match[1], width } : null;
}

/** Los anchos que hay de una foto: los de MEDIA_WIDTHS menores que el original, y el original. */
export function mediaWidths(width: number): number[] {
  return [...MEDIA_WIDTHS.filter((w) => w < width), width];
}

/** El `srcset` de una foto. El ancho más grande es el original, sin sufijo. */
export function mediaSrcset(url: (key: string) => string, key: string, width: number): string {
  return mediaWidths(width)
    .map((w) => `${url(w === width ? key : variantKey(key, w))} ${w}w`)
    .join(', ');
}
