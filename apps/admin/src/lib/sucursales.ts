/**
 * Sucursales: dirección, pin del mapa y horario por día. El sitio lee D1 en cada visita, así que
 * "Abierto ahora" usa el horario nuevo desde la siguiente carga.
 *
 * El horario llega como lo escribe el dueño ("19:00" a "01:00") y se guarda en minutos; si el
 * cierre es igual o antes que la apertura, es de madrugada del día siguiente (1500 = 1 a.m.).
 */
import { clockSchema, linkCorto, locationSchema, puntoDeLink, type Punto } from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1 } from './d1.ts';
import { Conflicto, NoEncontrado, Rechazo } from './errores.ts';
import { slugDe } from './menu.ts';

const DIA = 24 * 60;

export interface TurnoGuardado {
  /** 0 = domingo … 6 = sábado. */
  readonly weekday: number;
  readonly opens: number;
  /** Puede pasar de 1440: cierra de madrugada. */
  readonly closes: number;
}

export interface SucursalEditable {
  readonly id: number;
  readonly name: string;
  readonly address: string;
  readonly reference: string | null;
  readonly mapsQuery: string;
  readonly lat: number | null;
  readonly lng: number | null;
  readonly hoursNote: string | null;
  readonly isActive: boolean;
  /** Solo los días que abre, de domingo a sábado. */
  readonly hours: readonly TurnoGuardado[];
}

export interface SucursalesEditables {
  readonly sucursales: readonly SucursalEditable[];
}

const turnoSchema = z
  .object({ weekday: z.number().int().min(0).max(6), opens: clockSchema, closes: clockSchema })
  .refine((turno) => turno.opens !== turno.closes, 'Abre y cierra a la misma hora')
  .transform(({ weekday, opens, closes }) => ({
    weekday,
    opens,
    closes: closes <= opens ? closes + DIA : closes,
  }));

const coordenada = (min: number, max: number) => z.number().min(min).max(max).nullable().default(null);

const sucursalSchema = z
  .object({
    name: locationSchema.shape.name,
    address: locationSchema.shape.address,
    reference: locationSchema.shape.reference,
    mapsQuery: z
      .string()
      .trim()
      .max(200, 'Es muy largo: máximo 200 letras')
      .transform((valor) => valor || null)
      .nullable()
      .default(null),
    lat: coordenada(-90, 90),
    lng: coordenada(-180, 180),
    hoursNote: locationSchema.shape.hoursNote,
    isActive: z.boolean().default(true),
    hours: z
      .array(turnoSchema)
      .max(7)
      .refine(
        (turnos) => new Set(turnos.map((t) => t.weekday)).size === turnos.length,
        'Un día está repetido',
      ),
  })
  .refine((s) => (s.lat === null) === (s.lng === null), { message: 'Falta una coordenada', path: ['lat'] });

type SucursalEntrada = z.output<typeof sucursalSchema>;

/** Sin pin, el mapa busca esto. Si el dueño no escribe nada, la dirección en Hermosillo. */
function busquedaDe(datos: SucursalEntrada): string {
  if (datos.mapsQuery) return datos.mapsQuery;
  return /hermosillo/i.test(datos.address) ? datos.address : `${datos.address}, Hermosillo, Sonora`;
}

interface SucursalFila {
  id: number;
  name: string;
  address: string;
  reference: string | null;
  maps_query: string;
  lat: number | null;
  lng: number | null;
  hours_note: string | null;
  is_active: number;
}

export async function leerSucursales(db: BaseD1): Promise<SucursalesEditables> {
  const [sucursales, turnos] = await db.batch([
    db.prepare(
      `SELECT id, name, address, reference, maps_query, lat, lng, hours_note, is_active
       FROM locations ORDER BY sort_order, id`,
    ),
    db.prepare('SELECT location_id, weekday, opens, closes FROM location_hours ORDER BY weekday'),
  ]);
  const filas = (sucursales?.results ?? []) as SucursalFila[];
  const horas = (turnos?.results ?? []) as (TurnoGuardado & { location_id: number })[];
  return {
    sucursales: filas.map((fila) => ({
      id: fila.id,
      name: fila.name,
      address: fila.address,
      reference: fila.reference,
      mapsQuery: fila.maps_query,
      lat: fila.lat,
      lng: fila.lng,
      hoursNote: fila.hours_note,
      isActive: fila.is_active === 1,
      hours: horas
        .filter((h) => h.location_id === fila.id)
        .map(({ weekday, opens, closes }) => ({ weekday, opens, closes })),
    })),
  };
}

/** Lo que va a D1, revisado también con las reglas del seed (locationSchema). */
function paraGuardar(entrada: unknown, slug: string) {
  const datos = sucursalSchema.parse(entrada);
  const final = locationSchema.parse({ ...datos, slug, mapsQuery: busquedaDe(datos) });
  return { ...final, hours: [...final.hours].sort((a, b) => a.weekday - b.weekday) };
}

const insertarTurnos = (db: BaseD1, idSql: string, idValor: unknown, turnos: readonly TurnoGuardado[]) =>
  turnos.map((t) =>
    db
      .prepare(`INSERT INTO location_hours (location_id, weekday, opens, closes) VALUES (${idSql}, ?, ?, ?)`)
      .bind(idValor, t.weekday, t.opens, t.closes),
  );

export async function crearSucursal(db: BaseD1, entrada: unknown): Promise<SucursalesEditables> {
  const nombre = sucursalSchema.parse(entrada).name;
  const { results } = await db.prepare('SELECT slug FROM locations').all<{ slug: string }>();
  const usados = new Set(results.map((fila) => fila.slug));
  const base = slugDe(nombre, 'sucursal');
  let slug = base;
  for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
  const s = paraGuardar(entrada, slug);

  await db.batch([
    db
      .prepare(
        `INSERT INTO locations (slug, name, address, reference, maps_query, lat, lng, hours_note, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM locations))`,
      )
      .bind(slug, s.name, s.address, s.reference, s.mapsQuery, s.lat, s.lng, s.hoursNote, s.isActive ? 1 : 0),
    ...insertarTurnos(db, '(SELECT id FROM locations WHERE slug = ?)', slug, s.hours),
  ]);
  return leerSucursales(db);
}

/** Cambia todo de una vez: datos, pin y la semana completa. El slug no cambia. */
export async function editarSucursal(db: BaseD1, id: number, entrada: unknown): Promise<SucursalesEditables> {
  const fila = await db.prepare('SELECT slug FROM locations WHERE id = ?').bind(id).first<{ slug: string }>();
  if (!fila) throw new NoEncontrado('La sucursal');
  const s = paraGuardar(entrada, fila.slug);

  await db.batch([
    db
      .prepare(
        `UPDATE locations SET name = ?, address = ?, reference = ?, maps_query = ?, lat = ?, lng = ?,
           hours_note = ?, is_active = ? WHERE id = ?`,
      )
      .bind(s.name, s.address, s.reference, s.mapsQuery, s.lat, s.lng, s.hoursNote, s.isActive ? 1 : 0, id),
    db.prepare('DELETE FROM location_hours WHERE location_id = ?').bind(id),
    ...insertarTurnos(db, '?', id, s.hours),
  ]);
  return leerSucursales(db);
}

/** Quita la sucursal con su horario y sus avisos. La última no se puede quitar. */
export async function borrarSucursal(db: BaseD1, id: number): Promise<SucursalesEditables> {
  const { results } = await db.prepare('SELECT id FROM locations').all<{ id: number }>();
  if (!results.some((fila) => fila.id === id)) throw new NoEncontrado('La sucursal');
  if (results.length === 1) {
    throw new Rechazo(409, {
      error: 'ultima-sucursal',
      mensaje: 'Tu página necesita al menos una sucursal. Cámbiale los datos en lugar de quitarla.',
    });
  }
  await db.batch([
    db.prepare('DELETE FROM location_hours WHERE location_id = ?').bind(id),
    db.prepare('DELETE FROM notices WHERE location_id = ?').bind(id),
    db.prepare('DELETE FROM locations WHERE id = ?').bind(id),
  ]);
  return leerSucursales(db);
}

const idsSchema = z.array(z.number().int().positive()).max(50);

/** El orden en la página. `ids` trae todas las sucursales, una vez cada una. */
export async function ordenarSucursales(db: BaseD1, entrada: unknown): Promise<SucursalesEditables> {
  const ids = idsSchema.parse(entrada);
  const { results } = await db.prepare('SELECT id FROM locations').all<{ id: number }>();
  const guardados = new Set(results.map((fila) => fila.id));
  if (
    ids.length !== guardados.size ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => guardados.has(id))
  ) {
    throw new Conflicto(
      'Las sucursales cambiaron mientras editabas. Recarga la página y vuelve a intentarlo.',
    );
  }
  await db.batch(
    ids.map((id, orden) => db.prepare('UPDATE locations SET sort_order = ? WHERE id = ?').bind(orden, id)),
  );
  return leerSucursales(db);
}

// ── Pin desde un link de Google Maps ───────────────────────────────────────

export type Pedir = (url: string, init: RequestInit) => Promise<Response>;

const linkSchema = z.object({
  link: z.string({ error: 'Pega el link' }).trim().min(1, 'Pega el link').max(2000),
});

const sinPunto = (mensaje: string, error = 'sin-punto') =>
  new Rechazo(422, { error, mensaje, campos: { link: mensaje } });

/**
 * El punto de un link de Google Maps. Los cortos (maps.app.goo.gl) se resuelven preguntándole a
 * Google a dónde redirigen, sin seguir la redirección ni abrir otra cosa: solo se piden links
 * cortos de Google, a lo más 3 saltos.
 */
export async function pinDeLink(
  entrada: unknown,
  pedir: Pedir = (url, init) => fetch(url, init),
): Promise<Punto> {
  const { link } = linkSchema.parse(entrada);
  const directo = puntoDeLink(link);
  if (directo) return directo;

  let corto = linkCorto(link);
  if (!corto) {
    throw sinPunto(
      'Ese no es un link de Google Maps. En Google Maps toca «Compartir» y copia el link.',
      'no-es-mapa',
    );
  }
  for (let salto = 0; salto < 3 && corto; salto++) {
    let respuesta: Response;
    try {
      respuesta = await pedir(corto, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    } catch {
      throw new Rechazo(502, {
        error: 'sin-respuesta',
        mensaje: 'Google Maps no contestó. Intenta otra vez en un momento.',
      });
    }
    await respuesta.body?.cancel().catch(() => undefined);
    const destino = respuesta.headers.get('location');
    if (!destino) break;
    const absoluto = new URL(destino, corto).toString();
    const encontrado = puntoDeLink(absoluto);
    if (encontrado) return encontrado;
    corto = linkCorto(absoluto);
  }
  throw sinPunto(
    'Ese link no trae el punto exacto. En Google Maps mantén presionado el lugar hasta que salga el pin, toca «Compartir» y pega ese link.',
  );
}
