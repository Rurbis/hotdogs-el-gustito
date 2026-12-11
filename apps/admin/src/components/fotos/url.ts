import { variantKey } from '@gustito/shared/media';

/** La dirección de la foto en el ancho pedido; si es más angosta, la original. */
export const urlDeFoto = (foto: { key: string; width: number }, ancho: number) =>
  `/media/${foto.width > ancho ? variantKey(foto.key, ancho) : foto.key}`;
