import { env } from 'cloudflare:workers';
import { getLocalTime, getSiteContent, type Location, type SiteContent } from '@gustito/shared';

/** Todo el contenido de la página, leído de D1 en un solo lote. */
export function loadSiteContent(now = new Date()): Promise<SiteContent> {
  return getSiteContent(env.DB, getLocalTime(now).date);
}

/** URL pública de un archivo guardado en R2 (lo sirve pages/media/[...key].ts). */
export const mediaUrl = (key: string) => `/media/${key}`;

/** La sucursal cuyo horario se anuncia arriba: la primera que tiene horario capturado. */
export function mainLocation(content: SiteContent): Location | undefined {
  return (
    content.locations.find((location) => Object.values(location.schedule.weekly).some(Boolean)) ??
    content.locations[0]
  );
}

/** Dirección del inicio. En la T10 el sitio real pasa de /nuevo a /. */
export const INICIO = '/nuevo';
