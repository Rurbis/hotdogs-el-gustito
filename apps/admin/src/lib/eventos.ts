/**
 * Eventos desde el panel: los paquetes con su precio por cantidad de dogos, las listas de la sección
 * (qué incluye cada dogo, la barra, lo de costo extra, las ocasiones y lo que llevamos), el texto de
 * arriba, la foto del panel "Cada dogo incluye" y las preguntas de /eventos.
 * Todo entra por los esquemas de @gustito/shared y cada cambio devuelve todo otra vez, ya guardado.
 */
import {
  EVENT_LIST_KINDS,
  eventListItemSchema,
  eventPackageSchema,
  eventsSettingsSchema,
  textsSettingsSchema,
  type EventListKind,
  type EventsSettings,
} from '@gustito/shared';
import { z, ZodError } from 'zod';
import type { BaseD1 } from './d1.ts';
import { Conflicto, DatosInvalidos, NoEncontrado } from './errores.ts';
import type { FotoElegible } from './menu.ts';
import { MAXIMO_CANTIDADES, MAXIMO_EN_LISTA, MAXIMO_PAQUETES, MAXIMO_PREGUNTAS } from './topes.ts';

export interface PaqueteEditable {
  readonly id: number;
  readonly name: string;
  readonly includes: string;
  /** Cantidad de dogos → precio total. Sin la cantidad, el paquete no se ofrece para esa cantidad. */
  readonly prices: Readonly<Record<number, number>>;
}

export interface PreguntaEditable {
  readonly question: string;
  readonly answer: string;
}

export type ListasDeEventos = Readonly<Record<EventListKind, readonly string[]>>;

export interface EventosEditables {
  readonly paquetes: readonly PaqueteEditable[];
  readonly listas: ListasDeEventos;
  /** El texto debajo de "¡Tu evento necesita unos buenos dogos!". */
  readonly intro: string;
  /** Foto del panel "Cada dogo incluye". */
  readonly foto: string | null;
  readonly preguntas: readonly PreguntaEditable[];
  /** Las fotos guardadas que se pueden poner en ese panel. */
  readonly fotos: readonly FotoElegible[];
}

interface PaqueteFila {
  id: number;
  name: string;
  includes: string;
}
interface PrecioFila {
  package_id: number;
  quantity: number;
  price: number;
}
interface ListaFila {
  kind: EventListKind;
  label: string;
}
interface AjusteFila {
  key: string;
  value: string;
}
interface FotoFila {
  r2_key: string;
  alt: string;
  width: number;
  height: number;
}

const LEER = {
  paquetes: 'SELECT id, name, includes FROM event_packages ORDER BY sort_order, id',
  precios: 'SELECT package_id, quantity, price FROM event_package_prices ORDER BY quantity',
  listas: 'SELECT kind, label FROM event_lists ORDER BY sort_order, id',
  ajustes: "SELECT key, value FROM settings WHERE key IN ('texts', 'events', 'business')",
  fotos: "SELECT r2_key, alt, width, height FROM media WHERE kind = 'photo' ORDER BY sort_order, id",
} as const;

const json = (texto: string | undefined): unknown => {
  try {
    return texto === undefined ? undefined : JSON.parse(texto);
  } catch {
    return undefined;
  }
};

/** El ajuste guardado, o el de fábrica si no hay (o si se echó a perder). */
function ajusteEventos(valor: string | undefined): EventsSettings {
  const leido = eventsSettingsSchema.safeParse(json(valor) ?? {});
  return leido.success ? leido.data : eventsSettingsSchema.parse({});
}

/** Todo lo de eventos como lo edita el dueño, en un solo viaje a D1. */
export async function leerEventos(db: BaseD1): Promise<EventosEditables> {
  const [paquetes, precios, listas, ajustes, fotos] = await db.batch([
    db.prepare(LEER.paquetes),
    db.prepare(LEER.precios),
    db.prepare(LEER.listas),
    db.prepare(LEER.ajustes),
    db.prepare(LEER.fotos),
  ]);
  const crudo = new Map(((ajustes?.results ?? []) as AjusteFila[]).map((fila) => [fila.key, fila.value]));
  const textos = json(crudo.get('texts')) as { eventsIntro?: unknown } | undefined;
  const logo = (json(crudo.get('business')) as { logoKey?: unknown } | undefined)?.logoKey;
  const eventos = ajusteEventos(crudo.get('events'));

  const porPaquete = new Map<number, Record<number, number>>();
  for (const fila of (precios?.results ?? []) as PrecioFila[]) {
    const tabla = porPaquete.get(fila.package_id) ?? {};
    tabla[fila.quantity] = fila.price;
    porPaquete.set(fila.package_id, tabla);
  }
  const porTipo = Object.fromEntries(EVENT_LIST_KINDS.map((tipo) => [tipo, [] as string[]])) as Record<
    EventListKind,
    string[]
  >;
  for (const fila of (listas?.results ?? []) as ListaFila[]) porTipo[fila.kind]?.push(fila.label);

  return {
    paquetes: ((paquetes?.results ?? []) as PaqueteFila[]).map((fila) => ({
      id: fila.id,
      name: fila.name,
      includes: fila.includes,
      prices: porPaquete.get(fila.id) ?? {},
    })),
    listas: porTipo,
    intro: typeof textos?.eventsIntro === 'string' ? textos.eventsIntro : '',
    foto: eventos.photoKey,
    preguntas: eventos.faq,
    fotos: ((fotos?.results ?? []) as FotoFila[])
      .filter((fila) => fila.r2_key !== logo)
      .map((fila) => ({ key: fila.r2_key, alt: fila.alt, width: fila.width, height: fila.height })),
  };
}

/**
 * Los errores de una lista, por campo: en `[1, 'prices', '250']` el campo es `prices`.
 * Lo que no es de un campo (la lista entera) va en `general`.
 */
function porCampo(error: ZodError, general: string): DatosInvalidos {
  const campos: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = issue.path.find((parte): parte is string => typeof parte === 'string') ?? general;
    campos[campo] ??= issue.message;
  }
  return new DatosInvalidos(campos);
}

function leerCon<T>(esquema: z.ZodType<T>, entrada: unknown, general: string): T {
  try {
    return esquema.parse(entrada);
  } catch (error) {
    throw error instanceof ZodError ? porCampo(error, general) : error;
  }
}

const mismoTexto = (a: string, b: string) => a.toLocaleLowerCase('es-MX') === b.toLocaleLowerCase('es-MX');

const guardarAjusteEventos = (db: BaseD1, ajuste: EventsSettings) =>
  db
    .prepare(
      `INSERT INTO settings (key, value) VALUES ('events', ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    )
    .bind(JSON.stringify(eventsSettingsSchema.parse(ajuste)));

async function leerAjusteEventos(db: BaseD1): Promise<EventsSettings> {
  const fila = await db.prepare("SELECT value FROM settings WHERE key = 'events'").first<{ value: string }>();
  return ajusteEventos(fila?.value);
}

// ── Paquetes y precios ──────────────────────────────────────────────────────

const tablaSchema = z
  .array(eventPackageSchema.extend({ id: z.number().int().positive().nullable().default(null) }))
  .min(1, 'Deja al menos un paquete')
  .max(MAXIMO_PAQUETES, `Máximo ${MAXIMO_PAQUETES} paquetes`);

/**
 * La tabla completa de precios, en el orden en que salen los paquetes. Cada cambio de la pantalla
 * (un paquete, una cantidad, el orden, borrar) manda la tabla entera; aquí se guarda de un jalón.
 * Los paquetes sin `id` son nuevos; los guardados que no vienen se borran.
 */
export async function guardarPaquetes(db: BaseD1, entrada: unknown): Promise<EventosEditables> {
  const paquetes = leerCon(tablaSchema, entrada, 'paquetes');

  const cantidades = new Set(paquetes.flatMap((p) => Object.keys(p.prices)));
  if (cantidades.size > MAXIMO_CANTIDADES) {
    throw new DatosInvalidos({ prices: `Máximo ${MAXIMO_CANTIDADES} cantidades distintas de dogos` });
  }
  paquetes.forEach((paquete, i) => {
    if (paquetes.slice(0, i).some((otro) => mismoTexto(otro.name, paquete.name))) {
      throw new DatosInvalidos({ name: `Ya hay un paquete que se llama «${paquete.name}»` });
    }
  });

  const { results } = await db.prepare('SELECT id FROM event_packages').all<{ id: number }>();
  const guardados = new Set(results.map((fila) => fila.id));
  const ids = paquetes.flatMap((p) => (p.id === null ? [] : [p.id]));
  if (new Set(ids).size !== ids.length || ids.some((id) => !guardados.has(id))) {
    throw new Conflicto(
      'Los paquetes cambiaron mientras los editabas. Recarga la página y vuelve a intentarlo.',
    );
  }

  // Los nuevos llevan su id desde aquí, para poder poner sus precios en el mismo jalón.
  let siguiente = Math.max(0, ...guardados) + 1;
  const conId = paquetes.map((p) => ({ ...p, id: p.id ?? siguiente++ }));
  const quedan = new Set(ids);

  await db.batch([
    db.prepare('DELETE FROM event_package_prices'),
    ...[...guardados]
      .filter((id) => !quedan.has(id))
      .map((id) => db.prepare('DELETE FROM event_packages WHERE id = ?').bind(id)),
    ...conId.map((p, orden) =>
      guardados.has(p.id)
        ? db
            .prepare('UPDATE event_packages SET name = ?, includes = ?, sort_order = ? WHERE id = ?')
            .bind(p.name, p.includes, orden, p.id)
        : db
            .prepare('INSERT INTO event_packages (id, name, includes, sort_order) VALUES (?, ?, ?, ?)')
            .bind(p.id, p.name, p.includes, orden),
    ),
    ...conId.flatMap((p) =>
      Object.entries(p.prices).map(([cantidad, precio]) =>
        db
          .prepare('INSERT INTO event_package_prices (package_id, quantity, price) VALUES (?, ?, ?)')
          .bind(p.id, Number(cantidad), precio),
      ),
    ),
  ]);
  return leerEventos(db);
}

// ── Listas ──────────────────────────────────────────────────────────────────

const listaSchema = z
  .array(eventListItemSchema.shape.label)
  .max(MAXIMO_EN_LISTA, `Máximo ${MAXIMO_EN_LISTA} en una lista`);

/** Reemplaza una lista completa, en su orden. Vacía, esa parte no sale en la página. */
export async function guardarLista(
  db: BaseD1,
  tipo: string | undefined,
  entrada: unknown,
): Promise<EventosEditables> {
  const kind = z.enum(EVENT_LIST_KINDS).safeParse(tipo);
  if (!kind.success) throw new NoEncontrado('Esa lista');
  const etiquetas = leerCon(listaSchema, entrada, 'lista');
  etiquetas.forEach((etiqueta, i) => {
    if (etiquetas.slice(0, i).some((otra) => mismoTexto(otra, etiqueta))) {
      throw new DatosInvalidos({ lista: `«${etiqueta}» está dos veces` });
    }
  });

  await db.batch([
    db.prepare('DELETE FROM event_lists WHERE kind = ?').bind(kind.data),
    ...etiquetas.map((label, orden) =>
      db
        .prepare('INSERT INTO event_lists (kind, label, sort_order) VALUES (?, ?, ?)')
        .bind(kind.data, label, orden),
    ),
  ]);
  return leerEventos(db);
}

// ── Texto, foto y preguntas ─────────────────────────────────────────────────

const introSchema = z.object({ eventsIntro: textsSettingsSchema.shape.eventsIntro });

export async function guardarIntro(db: BaseD1, entrada: unknown): Promise<EventosEditables> {
  const { eventsIntro } = introSchema.parse(entrada);
  const fila = await db
    .prepare(
      "UPDATE settings SET value = json_set(value, '$.eventsIntro', ?) WHERE key = 'texts' RETURNING key",
    )
    .bind(eventsIntro)
    .first();
  if (!fila) throw new NoEncontrado('El texto de eventos');
  return leerEventos(db);
}

const fotoSchema = z.object({ key: z.string().max(200).nullable() });

/** La foto del panel "Cada dogo incluye": una de las guardadas, o null para quitarla. */
export async function ponerFotoEventos(db: BaseD1, entrada: unknown): Promise<EventosEditables> {
  const { key } = fotoSchema.parse(entrada);
  if (key !== null) {
    const foto = await db
      .prepare("SELECT 1 AS hay FROM media WHERE r2_key = ? AND kind = 'photo'")
      .bind(key)
      .first();
    if (!foto) throw new DatosInvalidos({ key: 'Esa foto ya no está guardada' });
  }
  const ajuste = await leerAjusteEventos(db);
  await guardarAjusteEventos(db, { ...ajuste, photoKey: key }).run();
  return leerEventos(db);
}

// Del ajuste se toma solo la forma de cada pregunta: su tope trae mensaje en inglés.
const preguntasSchema = z
  .array(eventsSettingsSchema.shape.faq.unwrap().element)
  .max(MAXIMO_PREGUNTAS, `Máximo ${MAXIMO_PREGUNTAS} preguntas`);

/** Todas las preguntas de /eventos, en su orden. Sin preguntas, esa sección no sale. */
export async function guardarPreguntas(db: BaseD1, entrada: unknown): Promise<EventosEditables> {
  const faq = leerCon(preguntasSchema, entrada, 'preguntas');
  const ajuste = await leerAjusteEventos(db);
  await guardarAjusteEventos(db, { ...ajuste, faq }).run();
  return leerEventos(db);
}
