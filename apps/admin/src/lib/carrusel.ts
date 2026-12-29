/**
 * Las fotos y videos del inicio: cuáles van al carrusel, en qué orden y cómo se muestran (tira, abanico o
 * que el cliente escoja). El sitio lee lo mismo en getSiteContent: `media.in_carousel` ordenado
 * por `sort_order`, y el ajuste `carousel` de `settings`.
 */
import { carouselSettingsSchema, type CarouselSettings } from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1 } from './d1.ts';
import { Conflicto } from './errores.ts';

/** Fotos y videos que caben en el carrusel. Más ya no se aprecian y la tira las repite para no dejar huecos. */
export const TOPE_CARRUSEL = 30;

export interface FotoDeCarrusel {
  readonly id: number;
  readonly kind: 'photo' | 'video';
  readonly key: string;
  /** La miniatura, si es un video. */
  readonly posterKey: string | null;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly caption: string | null;
}

export interface CarruselEditable {
  readonly ajuste: CarouselSettings;
  /** En el orden en que salen en el inicio. */
  readonly enCarrusel: readonly FotoDeCarrusel[];
  /** Las demás, de la más nueva a la más vieja, para agregarlas. */
  readonly otras: readonly FotoDeCarrusel[];
  /** Cuántas caben (TOPE_CARRUSEL), para que la pantalla no tenga que cargar Zod. */
  readonly tope: number;
}

const fotosSchema = z.object({
  ids: z
    .array(z.number().int().positive())
    .max(TOPE_CARRUSEL, `Caben ${TOPE_CARRUSEL} fotos como máximo`)
    .refine((ids) => new Set(ids).size === ids.length, 'Hay una foto repetida'),
});

interface Fila {
  id: number;
  kind: 'photo' | 'video';
  r2_key: string;
  poster_key: string | null;
  width: number;
  height: number;
  alt: string;
  caption: string | null;
}

const aFoto = (fila: Fila): FotoDeCarrusel => ({
  id: fila.id,
  kind: fila.kind,
  key: fila.r2_key,
  posterKey: fila.poster_key,
  width: fila.width,
  height: fila.height,
  alt: fila.alt,
  caption: fila.caption,
});

const COLUMNAS = 'id, kind, r2_key, poster_key, width, height, alt, caption';

export async function leerCarrusel(db: BaseD1): Promise<CarruselEditable> {
  const [enCarrusel, otras, ajuste] = await Promise.all([
    db.prepare(`SELECT ${COLUMNAS} FROM media WHERE in_carousel = 1 ORDER BY sort_order, id`).all<Fila>(),
    db
      .prepare(`SELECT ${COLUMNAS} FROM media WHERE in_carousel = 0 ORDER BY created_at DESC, id DESC`)
      .all<Fila>(),
    db.prepare("SELECT value FROM settings WHERE key = 'carousel'").first<{ value: string }>(),
  ]);
  return {
    ajuste: carouselSettingsSchema.parse(ajuste ? JSON.parse(ajuste.value) : {}),
    enCarrusel: enCarrusel.results.map(aFoto),
    otras: otras.results.map(aFoto),
    tope: TOPE_CARRUSEL,
  };
}

/** "¿Cómo se muestran?" y "¿Cuál ven primero?". */
export async function guardarAjuste(db: BaseD1, entrada: unknown): Promise<CarruselEditable> {
  const ajuste = carouselSettingsSchema.parse(entrada);
  await db
    .prepare(
      "INSERT INTO settings (key, value) VALUES ('carousel', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    )
    .bind(JSON.stringify(ajuste))
    .run();
  return leerCarrusel(db);
}

/**
 * Deja en el carrusel exactamente estas fotos, en este orden: sirve para agregar, quitar y mover.
 * Si alguna ya no existe (la borraron en otra pestaña), no cambia nada y pide recargar.
 */
export async function ponerFotos(db: BaseD1, entrada: unknown): Promise<CarruselEditable> {
  const { ids } = fotosSchema.parse(entrada);
  const { results } = await db.prepare('SELECT id FROM media').all<{ id: number }>();
  const existen = new Set(results.map((fila) => fila.id));
  if (ids.some((id) => !existen.has(id))) {
    throw new Conflicto('Las fotos cambiaron mientras editabas. Recarga la página y vuelve a intentarlo.');
  }
  await db.batch([
    db.prepare('UPDATE media SET in_carousel = 0 WHERE in_carousel = 1'),
    ...ids.map((id, i) =>
      db.prepare('UPDATE media SET in_carousel = 1, sort_order = ? WHERE id = ?').bind(i + 1, id),
    ),
  ]);
  return leerCarrusel(db);
}
