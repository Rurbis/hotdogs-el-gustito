import { describe, expect, it } from 'vitest';
import {
  businessSettingsSchema,
  carouselSettingsSchema,
  menuSettingsSchema,
  clockSchema,
  dayHoursInputSchema,
  dayHoursSchema,
  eventPackageSchema,
  menuCategorySchema,
  menuItemSchema,
  noticeSchema,
  reviewSchema,
  priceSchema,
} from './schema.ts';

describe('priceSchema', () => {
  it.each([0, 15, 8600])('acepta %i', (price) => {
    expect(priceSchema.parse(price)).toBe(price);
  });

  it.each([-1, 12.5, Number.NaN, 1_000_000])('rechaza %d', (price) => {
    expect(priceSchema.safeParse(price).success).toBe(false);
  });
});

describe('menuItemSchema', () => {
  it('rechaza un precio negativo', () => {
    const result = menuItemSchema.safeParse({ name: 'Sencillo', price: -60 });
    expect(result.success).toBe(false);
  });

  it('acepta un dogo con precio solo y con papas', () => {
    expect(menuItemSchema.parse({ name: 'Sencillo', price: 60, priceWithFries: 70 })).toMatchObject({
      name: 'Sencillo',
      price: 60,
      priceWithFries: 70,
      isAvailable: true,
    });
  });

  it('no deja el nombre vacío', () => {
    expect(menuItemSchema.safeParse({ name: '   ', price: 60 }).success).toBe(false);
  });

  // El panel le muestra estos mensajes al dueño tal cual, junto al campo.
  const mensaje = (input: unknown, campo: string) =>
    menuItemSchema.safeParse(input).error?.issues.find((issue) => issue.path[0] === campo)?.message;

  it('no deja que con papas cueste menos que solo', () => {
    expect(mensaje({ name: 'Sencillo', price: 60, priceWithFries: 50 }, 'priceWithFries')).toBe(
      'Con papas no puede costar menos que solo',
    );
    expect(menuItemSchema.safeParse({ name: 'Sencillo', price: 60, priceWithFries: 60 }).success).toBe(true);
  });

  it('explica en español cada dato mal escrito', () => {
    expect(mensaje({ name: 'Sencillo', price: '60' }, 'price')).toBe('Escribe el precio con números');
    expect(mensaje({ name: 'Sencillo', price: 60.5 }, 'price')).toBe('Sin centavos, solo pesos enteros');
    expect(mensaje({ name: 'Sencillo', price: 100_000 }, 'price')).toBe('Ese precio es demasiado alto');
    expect(mensaje({ name: 'x'.repeat(61), price: 60 }, 'name')).toBe('Es muy largo: máximo 60 letras');
    expect(mensaje({ price: 60 }, 'name')).toBe('No puede quedar vacío');
  });
});

describe('menuCategorySchema', () => {
  it('acepta una categoría con su lista de salsas', () => {
    expect(
      menuCategorySchema.parse({
        slug: 'boneless',
        name: 'Boneless',
        extrasTitle: 'Salsas',
        extras: ['BBQ'],
      }),
    ).toEqual({ slug: 'boneless', name: 'Boneless', extrasTitle: 'Salsas', extras: ['BBQ'] });
  });

  it('no deja repetir una salsa, aunque cambien las mayúsculas', () => {
    const result = menuCategorySchema.safeParse({
      slug: 'boneless',
      name: 'Boneless',
      extras: ['BBQ', 'bbq '],
    });
    expect(result.error?.issues[0]).toMatchObject({ path: ['extras'], message: '“bbq” está repetida' });
  });
});

describe('clockSchema', () => {
  it.each([
    ['19:00', 19 * 60],
    ['07:30', 7 * 60 + 30],
    ['00:00', 0],
    ['23:59', 23 * 60 + 59],
  ])('%s → %i minutos', (text, minutes) => {
    expect(clockSchema.parse(text)).toBe(minutes);
  });

  it.each(['25:00', '19:60', '7pm', '7:00', '', '19:00:00'])('rechaza la hora inválida "%s"', (text) => {
    expect(clockSchema.safeParse(text).success).toBe(false);
  });
});

describe('dayHoursInputSchema', () => {
  it('convierte un turno normal', () => {
    expect(dayHoursInputSchema.parse({ opens: '19:00', closes: '23:00' })).toEqual({
      opens: 1140,
      closes: 1380,
    });
  });

  it('un cierre a las 00:00 es la medianoche de ese día', () => {
    expect(dayHoursInputSchema.parse({ opens: '19:00', closes: '00:00' })).toEqual({
      opens: 1140,
      closes: 1440,
    });
  });

  it('un cierre antes de la apertura es de madrugada del día siguiente', () => {
    expect(dayHoursInputSchema.parse({ opens: '19:00', closes: '01:00' })).toEqual({
      opens: 1140,
      closes: 1500,
    });
  });

  it('rechaza abrir y cerrar a la misma hora', () => {
    expect(dayHoursInputSchema.safeParse({ opens: '19:00', closes: '19:00' }).success).toBe(false);
  });

  it('rechaza una hora inválida', () => {
    expect(dayHoursInputSchema.safeParse({ opens: '19:00', closes: '24:30' }).success).toBe(false);
  });
});

describe('dayHoursSchema (como se guarda)', () => {
  it.each([
    { opens: 1440, closes: 1500 },
    { opens: 1140, closes: 1140 },
    { opens: 1140, closes: 1140 + 1441 },
    { opens: -1, closes: 60 },
  ])('rechaza %o', (hours) => {
    expect(dayHoursSchema.safeParse(hours).success).toBe(false);
  });
});

describe('carouselSettingsSchema', () => {
  it('usa "ambos" y "tira" por defecto', () => {
    expect(carouselSettingsSchema.parse({})).toEqual({ display: 'ambos', firstView: 'tira' });
  });

  it.each([{ display: 'carrusel' }, { display: 'ambos', firstView: 'ambos' }, { firstView: 'mosaico' }])(
    'rechaza un valor fuera de la lista: %o',
    (value) => {
      expect(carouselSettingsSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('noticeSchema', () => {
  it('acepta "hoy no abrimos" para todas las sucursales', () => {
    expect(
      noticeSchema.parse({
        message: 'Hoy no abrimos',
        startsOn: '2026-12-24',
        endsOn: '2026-12-25',
        effect: 'closed',
      }),
    ).toMatchObject({ effect: 'closed', locationId: null });
  });

  it('pide el horario cuando el aviso lo cambia', () => {
    expect(
      noticeSchema.safeParse({
        message: 'Hoy abrimos a las 8',
        startsOn: '2026-12-24',
        endsOn: '2026-12-24',
        effect: 'hours',
      }).success,
    ).toBe(false);
  });

  it('rechaza que termine antes de empezar', () => {
    expect(
      noticeSchema.safeParse({
        message: 'Vacaciones',
        startsOn: '2026-12-26',
        endsOn: '2026-12-24',
        effect: 'closed',
      }).success,
    ).toBe(false);
  });

  it('rechaza fechas que no existen', () => {
    expect(
      noticeSchema.safeParse({
        message: 'Aviso',
        startsOn: '2026-02-30',
        endsOn: '2026-03-01',
        effect: 'none',
      }).success,
    ).toBe(false);
  });
});

describe('eventPackageSchema', () => {
  it('rechaza un precio negativo en una cantidad', () => {
    expect(
      eventPackageSchema.safeParse({ name: 'Paquete 1', includes: 'Lo de la lista', prices: { 60: -2200 } })
        .success,
    ).toBe(false);
  });

  it('pide al menos una cantidad con precio', () => {
    expect(
      eventPackageSchema.safeParse({ name: 'Paquete 1', includes: 'Lo de la lista', prices: {} }).success,
    ).toBe(false);
  });
});

describe('businessSettingsSchema', () => {
  const base = {
    name: "Hot Dog's El Gustito",
    tagline: '¡Date un Gustito!',
    instagram: 'hotdogselgustito_',
    logoKey: 'seed/logo',
  };

  it('deja el WhatsApp listo para wa.me', () => {
    expect(businessSettingsSchema.parse({ ...base, whatsapp: '662 173 1333' }).whatsapp).toBe('526621731333');
  });

  it('rechaza un WhatsApp incompleto', () => {
    expect(businessSettingsSchema.safeParse({ ...base, whatsapp: '173 1333' }).success).toBe(false);
  });

  it('el enlace de Facebook solo puede ser https: nada de javascript: ni data:', () => {
    const conFacebook = (facebook: string) =>
      businessSettingsSchema.safeParse({ ...base, whatsapp: '6621731333', facebook }).success;
    expect(conFacebook('https://www.facebook.com/hotdogselgustito')).toBe(true);
    for (const malo of ['javascript:alert(1)', 'data:text/html,hola', 'http://www.facebook.com/x']) {
      expect(conFacebook(malo), malo).toBe(false);
    }
  });
});

describe('reviewSchema', () => {
  it('el enlace a la reseña solo puede ser https', () => {
    const conEnlace = (sourceUrl: string) =>
      reviewSchema.safeParse({ author: 'Ana', rating: 5, body: 'Muy ricos', sourceUrl }).success;
    expect(conEnlace('https://maps.google.com/x')).toBe(true);
    expect(conEnlace('javascript:alert(1)')).toBe(false);
  });
});

describe('menuSettingsSchema', () => {
  it('sin ajuste no hay fotos, y una foto no es recorte si no se dice', () => {
    expect(menuSettingsSchema.parse({})).toEqual({ photos: {} });
    expect(menuSettingsSchema.parse({ photos: { dogos: { key: 'seed/dogo' } } })).toEqual({
      photos: { dogos: { key: 'seed/dogo', cutout: false } },
    });
  });

  it('rechaza slugs y claves de archivo inválidos', () => {
    expect(menuSettingsSchema.safeParse({ photos: { Dogos: { key: 'seed/dogo' } } }).success).toBe(false);
    expect(menuSettingsSchema.safeParse({ photos: { dogos: { key: '../fuera' } } }).success).toBe(false);
  });
});
