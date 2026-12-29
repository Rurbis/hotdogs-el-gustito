import { variantKey } from '@gustito/shared/media';

/** La foto (o la miniatura del video) en el ancho pedido; si es más angosta, la original. */
export const urlDeFoto = (foto: { key: string; posterKey?: string | null; width: number }, ancho: number) => {
  const key = foto.posterKey ?? foto.key;
  return `/media/${foto.width > ancho ? variantKey(key, ancho) : key}`;
};

export const urlDeVideo = (video: { key: string }) => `/media/${video.key}`;
