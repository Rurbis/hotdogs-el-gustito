/**
 * Topes que revisan tanto la API como las pantallas. Este archivo no importa nada: una pantalla lo
 * puede usar sin cargar el código del servidor.
 */

/** Menú: opciones de una pestaña, como las salsas del boneless (el mismo tope que `extrasSchema`). */
export const MAXIMO_OPCIONES = 30;

/** Eventos: paquetes (columnas de la tabla) y cantidades de dogos distintas (renglones). */
export const MAXIMO_PAQUETES = 6;
export const MAXIMO_CANTIDADES = 12;
/** Cosas en una lista de eventos (la barra es la más larga: 18 en el flyer). */
export const MAXIMO_EN_LISTA = 30;
/** Preguntas de /eventos (el mismo tope que el ajuste `events.faq`). */
export const MAXIMO_PREGUNTAS = 12;

/** Reseñas en el inicio: tres renglones de tres en compu. */
export const MAXIMO_RESENAS = 9;

/** Fotos y videos: el lado más largo que se acepta. El navegador manda 1080 × 1350 como mucho. */
export const LADO_MAXIMO = 2560;

/** Video: lo más que dura, con medio segundo de gracia (el cel graba "1 minuto" de 60.03 s). */
export const MAXIMO_SEGUNDOS = 60;
export const duraDeMas = (segundos: number) => segundos > MAXIMO_SEGUNDOS + 0.5;
/** Lo más que pesa el video que se sube, ya convertido (uno de 1 minuto queda en unos 15 MB). */
export const PESO_VIDEO = 50_000_000;
