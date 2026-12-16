/**
 * Convierte los datos del seed en SQL para D1. Todo pasa antes por los esquemas Zod,
 * así que un dato mal escrito en data.ts truena aquí y no a medias en la base.
 * El SQL borra y vuelve a llenar las tablas: correrlo dos veces deja lo mismo.
 */
import {
  businessSettingsSchema,
  carouselSettingsSchema,
  eventListItemSchema,
  eventPackageSchema,
  eventsSettingsSchema,
  locationSchema,
  mediaSchema,
  menuCategorySchema,
  menuItemSchema,
  menuSettingsSchema,
  textsSettingsSchema,
  type EventListKind,
} from '../../packages/shared/src/schema.ts';
import type { SeedData } from './data.ts';

/** Clave en R2 de cada archivo del seed. */
export const seedKey = (file: string) => `seed/${file}`;

type SqlValue = string | number | boolean | null;

function sql(value: SqlValue): string {
  if (value === null) return 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Número inválido en el seed: ${value}`);
    return String(value);
  }
  return `'${value.replaceAll("'", "''")}'`;
}

export function insert(table: string, row: Record<string, SqlValue>): string {
  const columns = Object.keys(row);
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((c) => sql(row[c] ?? null)).join(', ')});`;
}

/** Hijas primero, para no romper las llaves foráneas. */
const TABLES = [
  'reviews',
  'media',
  'event_lists',
  'event_package_prices',
  'event_packages',
  'menu_items',
  'menu_categories',
  'notices',
  'location_hours',
  'locations',
  'settings',
];

/**
 * @param describeFile Tipo y tamaño del archivo que de verdad se sube para cada foto
 *   (la real en WebP o la de demostración en SVG si no está la carpeta de fotos).
 */
export function buildSeedSql(
  data: SeedData,
  describeFile: (file: string) => { contentType: string; bytes: number },
): string {
  const lines: string[] = TABLES.map((table) => `DELETE FROM ${table};`);

  const { logoFile, ...business } = data.business;
  const settings = {
    business: businessSettingsSchema.parse({ ...business, logoKey: seedKey(logoFile) }),
    texts: textsSettingsSchema.parse(data.texts),
    carousel: carouselSettingsSchema.parse(data.carousel),
    events: eventsSettingsSchema.parse({ photoKey: seedKey(data.events.photoFile), faq: data.events.faq }),
    menu: menuSettingsSchema.parse({
      photos: Object.fromEntries(
        Object.entries(data.menuPhotos).map(([slug, { file, cutout }]) => [
          slug,
          { key: seedKey(file), cutout },
        ]),
      ),
    }),
  };
  for (const [key, value] of Object.entries(settings)) {
    lines.push(insert('settings', { key, value: JSON.stringify(value) }));
  }

  data.locations.forEach((input, index) => {
    const location = locationSchema.parse(input);
    const id = index + 1;
    lines.push(
      insert('locations', {
        id,
        slug: location.slug,
        name: location.name,
        address: location.address,
        reference: location.reference,
        maps_query: location.mapsQuery,
        lat: location.lat,
        lng: location.lng,
        hours_note: location.hoursNote,
        sort_order: index,
        is_active: location.isActive,
      }),
    );
    for (const hours of location.hours) {
      lines.push(
        insert('location_hours', {
          location_id: id,
          weekday: hours.weekday,
          opens: hours.opens,
          closes: hours.closes,
        }),
      );
    }
  });

  let itemId = 0;
  data.menu.forEach(({ items, ...categoryInput }, index) => {
    const category = menuCategorySchema.parse(categoryInput);
    const categoryId = index + 1;
    lines.push(
      insert('menu_categories', {
        id: categoryId,
        slug: category.slug,
        name: category.name,
        extras_title: category.extrasTitle,
        extras: JSON.stringify(category.extras),
        sort_order: index,
      }),
    );
    items.forEach((itemInput, order) => {
      const item = menuItemSchema.parse(itemInput);
      lines.push(
        insert('menu_items', {
          id: ++itemId,
          category_id: categoryId,
          name: item.name,
          description: item.description,
          price: item.price,
          price_with_fries: item.priceWithFries,
          sort_order: order,
          is_available: item.isAvailable,
        }),
      );
    });
  });

  data.eventPackages.forEach((input, index) => {
    const eventPackage = eventPackageSchema.parse(input);
    const id = index + 1;
    lines.push(
      insert('event_packages', {
        id,
        name: eventPackage.name,
        includes: eventPackage.includes,
        sort_order: index,
      }),
    );
    for (const [quantity, price] of Object.entries(eventPackage.prices)) {
      lines.push(insert('event_package_prices', { package_id: id, quantity: Number(quantity), price }));
    }
  });

  for (const [kind, labels] of Object.entries(data.eventLists) as [EventListKind, string[]][]) {
    labels.forEach((labelInput, order) => {
      const { label } = eventListItemSchema.parse({ kind, label: labelInput });
      lines.push(insert('event_lists', { kind, label, sort_order: order }));
    });
  }

  data.media.forEach(({ file, ...input }, order) => {
    const media = mediaSchema.parse({ ...input, ...describeFile(file), r2Key: seedKey(file) });
    lines.push(
      insert('media', {
        kind: media.kind,
        r2_key: media.r2Key,
        content_type: media.contentType,
        width: media.width,
        height: media.height,
        bytes: media.bytes,
        alt: media.alt,
        caption: media.caption,
        credit: media.credit,
        focus: media.focus,
        poster_key: media.posterKey,
        in_carousel: media.inCarousel,
        sort_order: order,
      }),
    );
  });

  return `${lines.join('\n')}\n`;
}
