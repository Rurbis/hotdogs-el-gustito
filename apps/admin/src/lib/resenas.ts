/**
 * Reseñas del inicio: las que el dueño escoge y copia de Google, Facebook, Instagram o de lo que le
 * dicen, y el link a su ficha de Google Maps. El panel nunca propone el texto de una reseña.
 *
 * Las estrellas solo existen en Google. La columna `rating` no acepta vacío, así que en las demás se
 * guarda SIN_ESTRELLAS y ni el panel ni el sitio lo leen (ver `reviews` en getSiteContent).
 */
import {
  businessSettingsSchema,
  FUENTES_DE_RESENA,
  linkDeFicha,
  reviewSchema,
  type FuenteDeResena,
} from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1 } from './d1.ts';
import { Conflicto, DatosInvalidos, NoEncontrado, Rechazo } from './errores.ts';
import { MAXIMO_RESENAS } from './topes.ts';

const SIN_ESTRELLAS = 5;

export interface ResenaEditable {
  readonly id: number;
  readonly author: string;
  readonly body: string;
  readonly source: FuenteDeResena;
  /** De 1 a 5. null si no es de Google. */
  readonly rating: number | null;
  /** El link a esa reseña, o '' si no tiene. */
  readonly sourceUrl: string;
}

export interface ResenasEditables {
  readonly resenas: readonly ResenaEditable[];
  /** El link a su ficha de Google Maps, o '' si no lo ha puesto. */
  readonly ficha: string;
}

/** Vacío es null. De un texto con link ("Mira esta reseña… https://…") se toma el link. */
const enlace = (valor: unknown) => {
  if (typeof valor !== 'string') return valor;
  const limpio = valor.trim();
  if (limpio === '') return null;
  return /https:\/\/\S+/i.exec(limpio)?.[0] ?? limpio;
};
/** Los renglones se respetan, sin los espacios de sobra que trae lo copiado. */
const renglones = (valor: unknown) =>
  typeof valor === 'string'
    ? valor
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
    : valor;

const resenaSchema = z
  .object({
    author: reviewSchema.shape.author,
    body: z.preprocess(renglones, reviewSchema.shape.body),
    source: z.enum(FUENTES_DE_RESENA, 'Escoge de dónde es'),
    rating: z.number().int().min(1).max(5).nullable().default(null),
    sourceUrl: z.preprocess(enlace, reviewSchema.shape.sourceUrl),
  })
  .superRefine((resena, ctx) => {
    if (resena.source === 'google' && resena.rating === null) {
      ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Escoge cuántas estrellas le dio' });
    }
  })
  .transform((r) => ({
    ...r,
    rating: r.source === 'google' ? (r.rating ?? SIN_ESTRELLAS) : SIN_ESTRELLAS,
    // Lo que se dijo en persona o por WhatsApp no está en ningún link.
    sourceUrl: r.source === 'manual' ? null : r.sourceUrl,
  }));

interface ResenaFila {
  id: number;
  author: string;
  body: string;
  source: FuenteDeResena;
  rating: number;
  source_url: string | null;
}

export async function leerResenas(db: BaseD1): Promise<ResenasEditables> {
  const [resenas, negocio] = await db.batch([
    db.prepare('SELECT id, author, body, source, rating, source_url FROM reviews ORDER BY sort_order, id'),
    db.prepare("SELECT value FROM settings WHERE key = 'business'"),
  ]);
  const ajuste = (negocio?.results as { value: string }[] | undefined)?.[0]?.value;
  return {
    resenas: ((resenas?.results ?? []) as ResenaFila[]).map((fila) => ({
      id: fila.id,
      author: fila.author,
      body: fila.body,
      source: fila.source,
      rating: fila.source === 'google' ? fila.rating : null,
      sourceUrl: fila.source_url ?? '',
    })),
    ficha: businessSettingsSchema.parse(JSON.parse(ajuste ?? 'null')).googleMaps ?? '',
  };
}

/** Pone una al final. */
export async function crearResena(db: BaseD1, entrada: unknown): Promise<ResenasEditables> {
  const r = resenaSchema.parse(entrada);
  const puestas = await db.prepare('SELECT COUNT(*) AS n FROM reviews').first<{ n: number }>();
  if ((puestas?.n ?? 0) >= MAXIMO_RESENAS) {
    throw new Rechazo(409, {
      error: 'demasiadas-resenas',
      mensaje: `Ya tienes ${MAXIMO_RESENAS} reseñas puestas. Borra una antes de poner otra.`,
    });
  }
  await db
    .prepare(
      `INSERT INTO reviews (author, body, source, rating, source_url, sort_order)
       VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM reviews))`,
    )
    .bind(r.author, r.body, r.source, r.rating, r.sourceUrl)
    .run();
  return leerResenas(db);
}

export async function editarResena(db: BaseD1, id: number, entrada: unknown): Promise<ResenasEditables> {
  const r = resenaSchema.parse(entrada);
  const fila = await db
    .prepare(
      'UPDATE reviews SET author = ?, body = ?, source = ?, rating = ?, source_url = ? WHERE id = ? RETURNING id',
    )
    .bind(r.author, r.body, r.source, r.rating, r.sourceUrl, id)
    .first();
  if (!fila) throw new NoEncontrado('La reseña');
  return leerResenas(db);
}

export async function borrarResena(db: BaseD1, id: number): Promise<ResenasEditables> {
  const fila = await db.prepare('DELETE FROM reviews WHERE id = ? RETURNING id').bind(id).first();
  if (!fila) throw new NoEncontrado('La reseña');
  return leerResenas(db);
}

const idsSchema = z.array(z.number().int().positive()).max(50);

/** El orden en la página. `ids` trae todas las reseñas, una vez cada una. */
export async function ordenarResenas(db: BaseD1, entrada: unknown): Promise<ResenasEditables> {
  const ids = idsSchema.parse(entrada);
  const { results } = await db.prepare('SELECT id FROM reviews').all<{ id: number }>();
  const guardadas = new Set(results.map((fila) => fila.id));
  if (
    ids.length !== guardadas.size ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => guardadas.has(id))
  ) {
    throw new Conflicto('Las reseñas cambiaron mientras editabas. Recarga la página y vuelve a intentarlo.');
  }
  if (ids.length > 0) {
    await db.batch(
      ids.map((id, orden) => db.prepare('UPDATE reviews SET sort_order = ? WHERE id = ?').bind(orden, id)),
    );
  }
  return leerResenas(db);
}

const fichaSchema = z.object({ link: z.string({ error: 'Pega el link' }).trim().max(2000, 'Es muy largo') });

/** El link a la ficha de Google Maps. Vacío lo quita, y el botón ya no sale en la página. */
export async function guardarFicha(db: BaseD1, entrada: unknown): Promise<ResenasEditables> {
  const { link } = fichaSchema.parse(entrada);
  const ficha = link === '' ? null : linkDeFicha(link);
  if (link !== '' && !ficha) {
    throw new DatosInvalidos({
      link: 'Ese link no es de Google Maps. Abre tu negocio en Google Maps, toca «Compartir» y copia el link.',
    });
  }
  const fila = await db
    .prepare(
      "UPDATE settings SET value = json_set(value, '$.googleMaps', ?) WHERE key = 'business' RETURNING key",
    )
    .bind(ficha)
    .first();
  if (!fila) throw new NoEncontrado('Los datos del negocio');
  return leerResenas(db);
}
