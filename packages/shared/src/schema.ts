/**
 * Esquemas Zod del contenido. Validan lo que escribe el panel y lo que trae el seed.
 * Repiten las reglas de db/migrations/0001_init.sql para dar errores claros antes de llegar a D1.
 * Horas en minutos desde la medianoche del día (1140 = 7 p.m., 1500 = 1 a.m. del día siguiente).
 */
import { z } from 'zod';
import { normalizePhone } from './whatsapp.ts';

const DAY = 24 * 60;

const EMPTY = 'No puede quedar vacío';
/** Los mensajes de error los ve el dueño en el panel, junto al campo: van en español y sin tecnicismos. */
const text = (max: number) =>
  z.string({ error: EMPTY }).trim().min(1, EMPTY).max(max, `Es muy largo: máximo ${max} letras`);
/** Texto opcional: vacío o ausente se guarda como null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Es muy largo: máximo ${max} letras`)
    .transform((value) => value || null)
    .nullable()
    .default(null);
/**
 * Un enlace que el sitio pone en un <a href>: solo https. z.url() por sí solo acepta `javascript:`
 * y `data:`, que al tocarlos correrían código dentro de la página.
 */
const httpsUrl = () =>
  z.url({ protocol: /^https$/, error: 'Pega el enlace completo, que empiece con https://' });

const isRealDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/** Fecha de calendario YYYY-MM-DD que existe (rechaza el 30 de febrero). */
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
  .refine(isRealDate, 'Esa fecha no existe');

/** Pesos enteros. */
export const priceSchema = z
  .number({ error: 'Escribe el precio con números' })
  .int('Sin centavos, solo pesos enteros')
  .min(0, 'No puede ser negativo')
  .max(99_999, 'Ese precio es demasiado alto');

/** "19:30" → 1170. */
export const clockSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida, usa HH:MM')
  .transform((value) => {
    const [hours = 0, minutes = 0] = value.split(':').map(Number);
    return hours * 60 + minutes;
  });

const hoursShape = {
  opens: z
    .number()
    .int()
    .min(0)
    .max(DAY - 1),
  closes: z.number().int(),
};
const validShift = (hours: { opens: number; closes: number }) =>
  hours.closes > hours.opens && hours.closes <= hours.opens + DAY;
const SHIFT_MESSAGE = 'El cierre tiene que ser después de abrir y antes de 24 horas';

/** Un turno como se guarda: cierre hasta 24 h después de abrir. */
export const dayHoursSchema = z.object(hoursShape).refine(validShift, SHIFT_MESSAGE);

/**
 * Un turno como lo escribe el dueño ("19:00" a "01:00").
 * Si el cierre es igual o antes que la apertura, es de madrugada del día siguiente.
 */
export const dayHoursInputSchema = z
  .object({ opens: clockSchema, closes: clockSchema })
  .refine((hours) => hours.opens !== hours.closes, 'Abre y cierra a la misma hora')
  .transform(({ opens, closes }) => ({ opens, closes: closes <= opens ? closes + DAY : closes }));

export const locationHourSchema = z
  .object({ weekday: z.number().int().min(0).max(6), ...hoursShape })
  .refine(validShift, SHIFT_MESSAGE);

const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones');
const r2KeySchema = z
  .string()
  .max(200)
  .regex(/^[a-z0-9][a-z0-9/_.-]*$/i, 'Clave de archivo inválida');

export const locationSchema = z.object({
  slug: slugSchema,
  name: text(60),
  address: text(160),
  reference: optionalText(160),
  mapsQuery: text(200),
  lat: z.number().min(-90).max(90).nullable().default(null),
  lng: z.number().min(-180).max(180).nullable().default(null),
  hoursNote: optionalText(120),
  isActive: z.boolean().default(true),
  hours: z
    .array(locationHourSchema)
    .refine((hours) => new Set(hours.map((h) => h.weekday)).size === hours.length, 'Un día está repetido')
    .default([]),
});

const noticeBase = {
  locationId: z.number().int().positive().nullable().default(null),
  message: text(140),
  startsOn: dateSchema,
  endsOn: dateSchema,
};

/** Aviso del día. `closed` cierra la sucursal esos días; `hours` le cambia el horario. */
export const noticeSchema = z
  .discriminatedUnion('effect', [
    z.object({ ...noticeBase, effect: z.literal('none') }),
    z.object({ ...noticeBase, effect: z.literal('closed') }),
    z.object({ ...noticeBase, effect: z.literal('hours'), hours: dayHoursSchema }),
  ])
  .refine((notice) => notice.endsOn >= notice.startsOn, {
    message: 'El aviso termina antes de empezar',
    path: ['endsOn'],
  });

/** Lista corta de opciones (las salsas del boneless): sin vacías ni repetidas. */
const extrasSchema = z
  .array(text(40))
  .max(30, 'Máximo 30 opciones')
  .superRefine((extras, ctx) => {
    const seen = new Set<string>();
    for (const extra of extras) {
      const key = extra.toLocaleLowerCase('es-MX');
      if (seen.has(key)) {
        ctx.addIssue({ code: 'custom', message: `“${extra}” está repetida` });
        return;
      }
      seen.add(key);
    }
  });

export const menuCategorySchema = z.object({
  slug: slugSchema,
  name: text(40),
  extrasTitle: optionalText(40),
  extras: extrasSchema.default([]),
});

export const menuItemSchema = z
  .object({
    name: text(60),
    description: optionalText(120),
    price: priceSchema,
    /** Solo los dogos tienen precio "con papas". */
    priceWithFries: priceSchema.nullable().default(null),
    isAvailable: z.boolean().default(true),
  })
  .refine((item) => item.priceWithFries === null || item.priceWithFries >= item.price, {
    message: 'Con papas no puede costar menos que solo',
    path: ['priceWithFries'],
  });

/** Cantidad de dogos → precio total. */
export const eventPackageSchema = z.object({
  name: text(40),
  includes: text(120),
  prices: z
    .record(z.string().regex(/^[1-9]\d{0,3}$/, 'Cantidad inválida'), priceSchema)
    .refine((prices) => Object.keys(prices).length > 0, 'Pon al menos una cantidad con precio'),
});

export const EVENT_LIST_KINDS = ['included', 'bar', 'extra_cost', 'occasion', 'value'] as const;

export const eventListItemSchema = z.object({
  kind: z.enum(EVENT_LIST_KINDS),
  label: text(80),
});

export const mediaSchema = z.object({
  kind: z.enum(['photo', 'video']),
  r2Key: r2KeySchema,
  contentType: z.string().regex(/^(image|video)\/[a-z0-9.+-]+$/),
  width: z.number().int().positive().max(10_000),
  height: z.number().int().positive().max(10_000),
  bytes: z.number().int().min(0).default(0),
  alt: text(200),
  caption: optionalText(80),
  credit: optionalText(80),
  /** Como object-position de CSS: "50% 60%". */
  focus: z
    .string()
    .regex(/^\d{1,3}% \d{1,3}%$/)
    .nullable()
    .default(null),
  posterKey: r2KeySchema.nullable().default(null),
  inCarousel: z.boolean().default(false),
});

/** De dónde se copió una reseña. 'manual': se la dijeron al dueño en persona o por WhatsApp. */
export const FUENTES_DE_RESENA = ['google', 'facebook', 'instagram', 'manual'] as const;

export const reviewSchema = z.object({
  author: text(60),
  /** Las estrellas de Google. La columna no acepta vacío: en las demás fuentes no se lee nunca. */
  rating: z.number().int().min(1).max(5),
  body: text(600),
  source: z.enum(FUENTES_DE_RESENA).default('manual'),
  sourceUrl: httpsUrl().nullable().default(null),
  reviewedOn: dateSchema.nullable().default(null),
  isVisible: z.boolean().default(true),
});

export const businessSettingsSchema = z.object({
  name: text(60),
  /** Sale en letras grandes en el hero, en dos renglones (ver lemaEnDosRenglones). */
  tagline: text(32),
  whatsapp: z
    .string()
    .transform(normalizePhone)
    .refine((phone) => /^52\d{10}$/.test(phone), 'El WhatsApp debe tener 10 dígitos'),
  instagram: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._]{1,30}$/, 'Solo el usuario, sin @')
    .nullable()
    .default(null),
  facebook: httpsUrl().nullable().default(null),
  tiktok: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._]{1,30}$/, 'Solo el usuario, sin @')
    .nullable()
    .default(null),
  /** La ficha del negocio en Google Maps: a donde lleva "Ver más reseñas". */
  googleMaps: httpsUrl().nullable().default(null),
  logoKey: r2KeySchema,
});

export const textsSettingsSchema = z.object({
  heroText: text(160),
  menuNote: text(160),
  deliveryText: text(200),
  eventsIntro: text(240),
});

/** Cómo se ven las fotos del inicio. `firstView` solo cuenta cuando `display` es 'ambos'. */
export const carouselSettingsSchema = z.object({
  display: z.enum(['tira', 'abanico', 'ambos']).default('ambos'),
  firstView: z.enum(['tira', 'abanico']).default('tira'),
});

/** Foto de cada pestaña del menú, por slug de categoría. Sin foto, la pestaña usa la de al lado. */
export const menuSettingsSchema = z.object({
  photos: z
    .record(
      slugSchema,
      z.object({
        key: r2KeySchema,
        /** Recorte con fondo transparente: se ve suelto y sin marco de foto. */
        cutout: z.boolean().default(false),
      }),
    )
    .default({}),
});

/** La sección de eventos y la página /eventos. */
export const eventsSettingsSchema = z.object({
  /** Foto del panel "Cada dogo incluye" (la barra de toppings). */
  photoKey: r2KeySchema.nullable().default(null),
  /** Preguntas de /eventos (anticipo, hasta dónde llegan…). Vacío hasta que el dueño las conteste. */
  faq: z
    .array(z.object({ question: text(120), answer: text(600) }))
    .max(12)
    .default([]),
});

/** Cada clave de la tabla `settings` con su esquema. */
export const settingsSchemas = {
  business: businessSettingsSchema,
  texts: textsSettingsSchema,
  carousel: carouselSettingsSchema,
  menu: menuSettingsSchema,
  events: eventsSettingsSchema,
} as const;

export type SettingsKey = keyof typeof settingsSchemas;
export type BusinessSettings = z.output<typeof businessSettingsSchema>;
export type TextsSettings = z.output<typeof textsSettingsSchema>;
export type CarouselSettings = z.output<typeof carouselSettingsSchema>;
export type MenuSettings = z.output<typeof menuSettingsSchema>;
export type EventsSettings = z.output<typeof eventsSettingsSchema>;
export type LocationInput = z.input<typeof locationSchema>;
export type NoticeInput = z.input<typeof noticeSchema>;
export type MenuCategoryInput = z.input<typeof menuCategorySchema>;
export type MenuItemInput = z.input<typeof menuItemSchema>;
export type EventPackageInput = z.input<typeof eventPackageSchema>;
export type EventListKind = (typeof EVENT_LIST_KINDS)[number];
export type MediaInput = z.input<typeof mediaSchema>;
export type ReviewInput = z.input<typeof reviewSchema>;
export type FuenteDeResena = (typeof FUENTES_DE_RESENA)[number];
