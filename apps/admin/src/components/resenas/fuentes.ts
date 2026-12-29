/** De dónde puede ser una reseña y qué ayuda sale en el formulario para cada una. */
import type { FuenteDeResena } from '@gustito/shared';

interface Fuente {
  readonly nombre: string;
  /** Debajo de "¿Quién la escribió?". */
  readonly ayudaNombre: string;
  /** Debajo del link. null: esa fuente no tiene link. */
  readonly ayudaLink: string | null;
}

export const FUENTES: Readonly<Record<FuenteDeResena, Fuente>> = {
  google: {
    nombre: 'Google Maps',
    ayudaNombre: 'Como sale en Google.',
    ayudaLink: 'En Google Maps, toca los tres puntos de la reseña, luego «Compartir», y copia el link.',
  },
  facebook: {
    nombre: 'Facebook',
    ayudaNombre: 'Como sale en Facebook.',
    ayudaLink: 'El link de la publicación o del comentario.',
  },
  instagram: {
    nombre: 'Instagram',
    ayudaNombre: 'Su nombre o su usuario.',
    ayudaLink: 'El link de la publicación donde comentó.',
  },
  manual: {
    nombre: 'En persona o WhatsApp',
    ayudaNombre: 'Pídele permiso antes de ponerla: su nombre sale en tu página.',
    ayudaLink: null,
  },
};
export const ORDEN_FUENTES: readonly FuenteDeResena[] = ['google', 'facebook', 'instagram', 'manual'];

export const enEstrellas = (n: number) => `${n} ${n === 1 ? 'estrella' : 'estrellas'}`;
