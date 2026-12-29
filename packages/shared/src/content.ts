/**
 * Lectura de todo el contenido del sitio en un solo viaje a D1 (db.batch).
 * Las filas ya pasaron por los esquemas Zod al escribirse (panel o seed); aquí solo se les da forma.
 * Los ajustes sí se validan al leer: son tres objetos chicos y traen valores por defecto.
 */
import type { EventPackage } from './quote.ts';
import type { BranchSchedule, DayHours, HoursChange, Weekday } from './schedule.ts';
import {
  businessSettingsSchema,
  carouselSettingsSchema,
  menuSettingsSchema,
  eventsSettingsSchema,
  textsSettingsSchema,
  type BusinessSettings,
  type CarouselSettings,
  type MenuSettings,
  type EventsSettings,
  type EventListKind,
  type FuenteDeResena,
  type TextsSettings,
} from './schema.ts';

/** Lo mínimo de D1 que se usa. El binding real (D1Database) cumple con esta forma. */
export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
}
export interface D1Like {
  prepare(query: string): D1StatementLike;
  batch<T = unknown>(statements: D1StatementLike[]): Promise<{ results: T[] }[]>;
}

export interface Location {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly address: string;
  readonly reference: string | null;
  readonly mapsQuery: string;
  readonly lat: number | null;
  readonly lng: number | null;
  readonly hoursNote: string | null;
  /** Horario de la semana con los avisos que lo cambian, listo para getBranchStatus. */
  readonly schedule: BranchSchedule;
}

export interface Notice {
  readonly id: number;
  /** null = para todas las sucursales. */
  readonly locationId: number | null;
  readonly message: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly effect: 'none' | 'closed' | 'hours';
  readonly hours: DayHours | null;
}

export interface MenuItem {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly price: number;
  readonly priceWithFries: number | null;
}

export interface MenuCategory {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly extrasTitle: string | null;
  readonly extras: readonly string[];
  readonly items: readonly MenuItem[];
}

export interface EventPackageContent extends EventPackage {
  readonly id: number;
}

export type EventLists = Readonly<Record<EventListKind, readonly string[]>>;

export interface Media {
  readonly id: number;
  readonly kind: 'photo' | 'video';
  readonly r2Key: string;
  readonly contentType: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly caption: string | null;
  readonly credit: string | null;
  readonly focus: string | null;
  readonly posterKey: string | null;
  readonly inCarousel: boolean;
}

export interface Review {
  readonly id: number;
  readonly author: string;
  /** De 1 a 5. null si no es de Google: ahí nadie le puso estrellas. */
  readonly rating: number | null;
  readonly body: string;
  readonly source: FuenteDeResena;
  readonly sourceUrl: string | null;
  readonly reviewedOn: string | null;
}

export interface SiteContent {
  readonly business: BusinessSettings;
  readonly texts: TextsSettings;
  readonly carousel: CarouselSettings;
  readonly locations: readonly Location[];
  /** Avisos que no han vencido (incluye los que empiezan después). */
  readonly notices: readonly Notice[];
  readonly menu: readonly MenuCategory[];
  readonly menuPhotos: MenuSettings['photos'];
  readonly eventPackages: readonly EventPackageContent[];
  readonly eventLists: EventLists;
  readonly eventSettings: EventsSettings;
  readonly media: readonly Media[];
  readonly reviews: readonly Review[];
}

interface SettingRow {
  key: string;
  value: string;
}
interface LocationRow {
  id: number;
  slug: string;
  name: string;
  address: string;
  reference: string | null;
  maps_query: string;
  lat: number | null;
  lng: number | null;
  hours_note: string | null;
}
interface HourRow {
  location_id: number;
  weekday: Weekday;
  opens: number;
  closes: number;
}
interface NoticeRow {
  id: number;
  location_id: number | null;
  message: string;
  starts_on: string;
  ends_on: string;
  effect: Notice['effect'];
  opens: number | null;
  closes: number | null;
}
interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  extras_title: string | null;
  extras: string;
}
interface ItemRow {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  price: number;
  price_with_fries: number | null;
}
interface PackageRow {
  id: number;
  name: string;
  includes: string;
}
interface PriceRow {
  package_id: number;
  quantity: number;
  price: number;
}
interface ListRow {
  kind: EventListKind;
  label: string;
}
interface MediaRow {
  id: number;
  kind: Media['kind'];
  r2_key: string;
  content_type: string;
  width: number;
  height: number;
  alt: string;
  caption: string | null;
  credit: string | null;
  focus: string | null;
  poster_key: string | null;
  in_carousel: number;
}
interface ReviewRow {
  id: number;
  author: string;
  rating: number;
  body: string;
  source: FuenteDeResena;
  source_url: string | null;
  reviewed_on: string | null;
}

const QUERIES = {
  settings: 'SELECT key, value FROM settings',
  locations: `SELECT id, slug, name, address, reference, maps_query, lat, lng, hours_note
    FROM locations WHERE is_active = 1 ORDER BY sort_order, id`,
  hours: 'SELECT location_id, weekday, opens, closes FROM location_hours',
  // Desde ayer: un aviso de ayer con cierre de madrugada sigue mandando hasta esa hora de hoy.
  notices: `SELECT id, location_id, message, starts_on, ends_on, effect, opens, closes
    FROM notices WHERE ends_on >= ?1 ORDER BY starts_on, id`,
  categories: 'SELECT id, slug, name, extras_title, extras FROM menu_categories ORDER BY sort_order, id',
  items: `SELECT id, category_id, name, description, price, price_with_fries
    FROM menu_items WHERE is_available = 1 ORDER BY sort_order, id`,
  packages: 'SELECT id, name, includes FROM event_packages ORDER BY sort_order, id',
  prices: 'SELECT package_id, quantity, price FROM event_package_prices ORDER BY quantity',
  lists: 'SELECT kind, label FROM event_lists ORDER BY sort_order, id',
  media: `SELECT id, kind, r2_key, content_type, width, height, alt, caption, credit, focus, poster_key, in_carousel
    FROM media ORDER BY sort_order, id`,
  reviews: `SELECT id, author, rating, body, source, source_url, reviewed_on
    FROM reviews WHERE is_visible = 1 ORDER BY sort_order, id`,
} as const;

function groupBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const list = groups.get(key(row));
    if (list) list.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Ajustes con valores por omisión: pueden faltar en la tabla. */
const OPTIONAL_SETTINGS = new Set(['carousel', 'menu', 'events']);

function readSetting<T>(settings: Map<string, string>, key: string, parse: (value: unknown) => T): T {
  const raw = settings.get(key);
  if (raw === undefined && !OPTIONAL_SETTINGS.has(key))
    throw new Error(`Falta el ajuste "${key}" en la tabla settings`);
  return parse(raw === undefined ? {} : JSON.parse(raw));
}

const toChange = (notice: Notice): HoursChange | null => {
  if (notice.effect === 'closed') return { from: notice.startsOn, until: notice.endsOn, closed: true };
  if (notice.effect === 'hours' && notice.hours) {
    return { from: notice.startsOn, until: notice.endsOn, closed: false, hours: notice.hours };
  }
  return null;
};

/** "2026-12-11" → "2026-12-10". */
function previousDay(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

/**
 * Todo el contenido público en un solo lote de consultas.
 * @param today Fecha de hoy en Hermosillo (YYYY-MM-DD) para dejar fuera los avisos vencidos.
 */
export async function getSiteContent(db: D1Like, today: string): Promise<SiteContent> {
  const keys = Object.keys(QUERIES) as (keyof typeof QUERIES)[];
  const results = await db.batch(
    keys.map((key) =>
      key === 'notices' ? db.prepare(QUERIES[key]).bind(previousDay(today)) : db.prepare(QUERIES[key]),
    ),
  );
  const rowsOf = <T>(key: keyof typeof QUERIES) => (results[keys.indexOf(key)]?.results ?? []) as T[];

  const settings = new Map(rowsOf<SettingRow>('settings').map((row) => [row.key, row.value]));

  // Los de ayer solo cuentan para el horario (turno de madrugada); ya no se anuncian.
  const allNotices: Notice[] = rowsOf<NoticeRow>('notices').map((row) => ({
    id: row.id,
    locationId: row.location_id,
    message: row.message,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    effect: row.effect,
    hours: row.opens !== null && row.closes !== null ? { opens: row.opens, closes: row.closes } : null,
  }));
  const notices = allNotices.filter((notice) => notice.endsOn >= today);

  const hoursByLocation = groupBy(rowsOf<HourRow>('hours'), (row) => row.location_id);
  const locations: Location[] = rowsOf<LocationRow>('locations').map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    address: row.address,
    reference: row.reference,
    mapsQuery: row.maps_query,
    lat: row.lat,
    lng: row.lng,
    hoursNote: row.hours_note,
    schedule: {
      weekly: Object.fromEntries(
        (hoursByLocation.get(row.id) ?? []).map((h) => [h.weekday, { opens: h.opens, closes: h.closes }]),
      ),
      changes: allNotices
        .filter((notice) => notice.locationId === null || notice.locationId === row.id)
        .map(toChange)
        .filter((change) => change !== null),
    },
  }));

  const itemsByCategory = groupBy(rowsOf<ItemRow>('items'), (row) => row.category_id);
  const menu: MenuCategory[] = rowsOf<CategoryRow>('categories').map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    extrasTitle: row.extras_title,
    extras: JSON.parse(row.extras) as string[],
    items: (itemsByCategory.get(row.id) ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      price: item.price,
      priceWithFries: item.price_with_fries,
    })),
  }));

  const pricesByPackage = groupBy(rowsOf<PriceRow>('prices'), (row) => row.package_id);
  const eventPackages: EventPackageContent[] = rowsOf<PackageRow>('packages').map((row) => ({
    id: row.id,
    name: row.name,
    includes: row.includes,
    prices: Object.fromEntries((pricesByPackage.get(row.id) ?? []).map((p) => [p.quantity, p.price])),
  }));

  const eventLists: Record<EventListKind, string[]> = {
    included: [],
    bar: [],
    extra_cost: [],
    occasion: [],
    value: [],
  };
  for (const row of rowsOf<ListRow>('lists')) eventLists[row.kind].push(row.label);

  return {
    business: readSetting(settings, 'business', (v) => businessSettingsSchema.parse(v)),
    texts: readSetting(settings, 'texts', (v) => textsSettingsSchema.parse(v)),
    carousel: readSetting(settings, 'carousel', (v) => carouselSettingsSchema.parse(v)),
    locations,
    notices,
    menu,
    menuPhotos: readSetting(settings, 'menu', (v) => menuSettingsSchema.parse(v)).photos,
    eventPackages,
    eventLists,
    eventSettings: readSetting(settings, 'events', (v) => eventsSettingsSchema.parse(v)),
    media: rowsOf<MediaRow>('media').map((row) => ({
      id: row.id,
      kind: row.kind,
      r2Key: row.r2_key,
      contentType: row.content_type,
      width: row.width,
      height: row.height,
      alt: row.alt,
      caption: row.caption,
      credit: row.credit,
      focus: row.focus,
      posterKey: row.poster_key,
      inCarousel: row.in_carousel === 1,
    })),
    reviews: rowsOf<ReviewRow>('reviews').map((row) => ({
      id: row.id,
      author: row.author,
      rating: row.source === 'google' ? row.rating : null,
      body: row.body,
      source: row.source,
      sourceUrl: row.source_url,
      reviewedOn: row.reviewed_on,
    })),
  };
}
