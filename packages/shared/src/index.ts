/**
 * Lógica de negocio compartida por el sitio público y el panel.
 * Todo lo que vive aquí es puro (sin red ni base de datos) y está cubierto por pruebas.
 */

/** Zona horaria del negocio: Hermosillo usa UTC−7 todo el año (sin horario de verano). */
export const BUSINESS_TIME_ZONE = 'America/Hermosillo';

/** Diferencia fija de Hermosillo contra UTC, en minutos. */
export const BUSINESS_UTC_OFFSET_MINUTES = -7 * 60;
