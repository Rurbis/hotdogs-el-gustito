/**
 * Prueba de integración del contenido: aplica la migración real y el seed a un SQLite en memoria
 * (el mismo motor que D1) y lo lee con getSiteContent, como lo hará el sitio.
 */
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { getSiteContent, type D1Like, type D1StatementLike } from '../../packages/shared/src/content.ts';
import { getBranchStatus } from '../../packages/shared/src/schedule.ts';
import { seedData } from './data.ts';
import { peorCaso, sqlPeorCaso } from './peor-caso.ts';
import { buildSeedSql } from './sql.ts';

const MIGRATION = readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const SEED = buildSeedSql(seedData, () => ({ contentType: 'image/webp', bytes: 1000 }));
const TODAY = '2026-12-11';

class Statement implements D1StatementLike {
  constructor(
    readonly sql: string,
    readonly params: SQLInputValue[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new Statement(this.sql, values as SQLInputValue[]);
  }
}

/** D1 de mentira sobre node:sqlite: misma forma que el binding real para lo que usa el sitio. */
function asD1(db: DatabaseSync): D1Like {
  return {
    prepare: (query) => new Statement(query),
    batch: async <T>(statements: D1StatementLike[]) =>
      statements.map((statement) => {
        const { sql, params } = statement as Statement;
        return { results: db.prepare(sql).all(...params) as T[] };
      }),
  };
}

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(MIGRATION);
  db.exec(SEED);
});

const count = (table: string) => (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('seed', () => {
  it('deja los 27 productos del menú en sus 5 categorías', async () => {
    expect(count('menu_items')).toBe(27);
    const { menu } = await getSiteContent(asD1(db), TODAY);
    expect(menu.map((c) => [c.slug, c.items.length])).toEqual([
      ['dogos', 13],
      ['papas', 7],
      ['boneless', 2],
      ['ensalada', 1],
      ['bebidas', 4],
    ]);
  });

  it('guarda el precio con papas solo en los dogos que lo tienen', async () => {
    const { menu } = await getSiteContent(asD1(db), TODAY);
    const dogos = menu.find((c) => c.slug === 'dogos')?.items ?? [];
    expect(dogos.find((i) => i.name === 'Sencillo')).toMatchObject({ price: 60, priceWithFries: 70 });
    expect(dogos.find((i) => i.name === 'Winie rosarito')).toMatchObject({ price: 15, priceWithFries: null });
    expect(menu.find((c) => c.slug === 'boneless')?.extras).toContain('Mango habanero');
  });

  it('deja los 3 paquetes con sus 5 cantidades', async () => {
    const { eventPackages } = await getSiteContent(asD1(db), TODAY);
    expect(eventPackages).toHaveLength(3);
    for (const eventPackage of eventPackages) {
      expect(Object.keys(eventPackage.prices).map(Number)).toEqual([60, 80, 100, 150, 200]);
    }
    expect(eventPackages[2]?.prices[200]).toBe(8600);
  });

  it('deja las 2 sucursales: San Javier con horario y Los Viñedos por confirmar', async () => {
    const { locations } = await getSiteContent(asD1(db), TODAY);
    expect(locations.map((l) => l.name)).toEqual(['San Javier', 'Los Viñedos']);

    const [sanJavier, vinedos] = locations;
    expect(Object.keys(sanJavier?.schedule.weekly ?? {})).toHaveLength(7);
    expect(sanJavier?.schedule.weekly[5]).toEqual({ opens: 1140, closes: 1440 });
    expect(vinedos?.hoursNote).toBe('Pregunta el horario por WhatsApp');
    expect(getBranchStatus(vinedos?.schedule ?? { weekly: {} }, new Date()).kind).toBe('unknown');
  });

  it('deja el carrusel en "ambos" empezando por la tira, con 12 fotos', async () => {
    const content = await getSiteContent(asD1(db), TODAY);
    expect(content.carousel).toEqual({ display: 'ambos', firstView: 'tira' });
    expect(content.media.filter((m) => m.inCarousel)).toHaveLength(12);
    expect(content.media[0]).toMatchObject({ r2Key: 'seed/dogo-papas-vapor', contentType: 'image/webp' });
  });

  it('esconde los productos no disponibles; una categoría sin ninguno queda vacía', async () => {
    db.exec("UPDATE menu_items SET is_available = 0 WHERE name = 'Sencillo'");
    db.exec(
      "UPDATE menu_items SET is_available = 0 WHERE category_id = (SELECT id FROM menu_categories WHERE slug = 'ensalada')",
    );
    const { menu } = await getSiteContent(asD1(db), TODAY);
    const dogos = menu.find((c) => c.slug === 'dogos');
    expect(dogos?.items.map((i) => i.name)).not.toContain('Sencillo');
    expect(dogos?.items).toHaveLength(12);
    // El componente del menú no saca pestaña para una categoría vacía.
    expect(menu.find((c) => c.slug === 'ensalada')?.items).toEqual([]);
  });

  it('le da foto a cada pestaña del menú, y todas existen en la biblioteca', async () => {
    const content = await getSiteContent(asD1(db), TODAY);
    const keys = new Set(content.media.map((m) => m.r2Key));
    expect(Object.keys(content.menuPhotos)).toEqual(content.menu.map((c) => c.slug));
    for (const photo of Object.values(content.menuPhotos)) expect(keys.has(photo.key)).toBe(true);
    expect(content.menuPhotos.dogos).toEqual({ key: 'seed/dogo-recorte', cutout: true });
  });

  it('la foto de la barra existe y no trae preguntas inventadas', async () => {
    const { eventSettings, media } = await getSiteContent(asD1(db), TODAY);
    expect(eventSettings.photoKey).toBe('seed/barra-toppings');
    expect(media.some((m) => m.r2Key === eventSettings.photoKey)).toBe(true);
    expect(eventSettings.faq).toEqual([]);
  });

  it('da crédito al fotógrafo en las 10 fotos de la sesión del evento', async () => {
    const content = await getSiteContent(asD1(db), TODAY);
    expect(content.media.filter((m) => m.credit === 'byFelixJR')).toHaveLength(10);
    expect(content.media.find((m) => m.r2Key === 'seed/boneless-papas')?.credit).toBeNull();
  });

  it('trae los ajustes del negocio y las listas de eventos, y ninguna reseña inventada', async () => {
    const content = await getSiteContent(asD1(db), TODAY);
    expect(content.business).toMatchObject({ whatsapp: '526621731333', logoKey: 'seed/logo' });
    expect(content.texts.menuNote).toMatch(/Precios en pesos/);
    expect(content.eventLists.bar).toHaveLength(18);
    expect(content.eventLists.occasion).toContain('Graduaciones');
    expect(content.reviews).toEqual([]);
  });

  it('se puede correr dos veces y queda igual', () => {
    db.exec(SEED);
    expect(count('menu_items')).toBe(27);
    expect(count('event_package_prices')).toBe(15);
    expect(count('location_hours')).toBe(7);
  });
});

describe('avisos', () => {
  const addNotice = (row: string) =>
    db.exec(
      `INSERT INTO notices (location_id, message, starts_on, ends_on, effect, opens, closes) VALUES ${row};`,
    );

  it('un "hoy no abrimos" para todas cierra San Javier ese día', async () => {
    addNotice(`(NULL, 'Hoy no abrimos', '${TODAY}', '${TODAY}', 'closed', NULL, NULL)`);
    const { locations, notices } = await getSiteContent(asD1(db), TODAY);
    expect(notices).toHaveLength(1);

    const status = getBranchStatus(
      locations[0]?.schedule ?? { weekly: {} },
      new Date(`${TODAY}T20:00:00-07:00`),
    );
    expect(status).toMatchObject({ kind: 'closed', reason: 'notice' });
  });

  it('un aviso vencido ya no llega', async () => {
    addNotice(`(NULL, 'Antier no abrimos', '2026-12-09', '2026-12-09', 'closed', NULL, NULL)`);
    const { notices, locations } = await getSiteContent(asD1(db), TODAY);
    expect(notices).toEqual([]);
    expect(locations[0]?.schedule.changes).toEqual([]);
  });

  it('el de ayer ya no se anuncia, pero su turno de madrugada sigue contando hoy temprano', async () => {
    addNotice(`(NULL, 'Abrimos hasta la 1', '2026-12-10', '2026-12-10', 'hours', 1200, 1500)`);
    const { notices, locations } = await getSiteContent(asD1(db), TODAY);
    expect(notices).toEqual([]);
    const status = getBranchStatus(
      locations[0]?.schedule ?? { weekly: {} },
      new Date(`${TODAY}T00:30:00-07:00`),
    );
    expect(status).toMatchObject({ kind: 'open', closesAt: 1500 });
  });

  it('un aviso de una sucursal no toca a la otra', async () => {
    addNotice(`(2, 'Hoy abrimos a las 8', '${TODAY}', '${TODAY}', 'hours', 1200, 1440)`);
    const { locations } = await getSiteContent(asD1(db), TODAY);
    expect(locations[0]?.schedule.changes).toEqual([]);
    expect(locations[1]?.schedule.changes).toEqual([
      { from: TODAY, until: TODAY, closed: false, hours: { opens: 1200, closes: 1440 } },
    ]);
  });
});

describe('reglas de la base', () => {
  it.each([
    ["INSERT INTO menu_items (category_id, name, price) VALUES (1, 'Mal', -5)", 'precio negativo'],
    ['INSERT INTO location_hours (location_id, weekday, opens, closes) VALUES (2, 7, 1140, 1380)', 'día 7'],
    [
      'INSERT INTO location_hours (location_id, weekday, opens, closes) VALUES (2, 1, 1140, 1000)',
      'cierra antes',
    ],
    [`INSERT INTO settings (key, value) VALUES ('roto', '{no es json')`, 'JSON roto'],
    [
      "INSERT INTO notices (message, starts_on, ends_on, effect) VALUES ('x', '2026-12-10', '2026-12-09', 'closed')",
      'aviso al revés',
    ],
    [
      "INSERT INTO notices (message, starts_on, ends_on, effect) VALUES ('x', '2026-12-10', '2026-12-10', 'hours')",
      'sin horario',
    ],
  ])('rechaza %s (%s)', (statement) => {
    expect(() => db.exec(statement)).toThrow();
  });
});

describe('peor caso (npm run seed -- --peor-caso)', () => {
  it('entra a la base con todos sus extremos y el sitio lo lee', async () => {
    const peor = new DatabaseSync(':memory:');
    peor.exec('PRAGMA foreign_keys = ON');
    peor.exec(MIGRATION);
    peor.exec(buildSeedSql(peorCaso, () => ({ contentType: 'image/webp', bytes: 1000 })));
    peor.exec(sqlPeorCaso(TODAY));

    const content = await getSiteContent(asD1(peor), TODAY);
    // La sucursal oculta no sale; el aviso vencido tampoco.
    expect(content.locations.map((l) => l.slug)).toEqual([
      'colosio-y-reforma',
      'pitic',
      'los-vinedos',
      'san-javier',
    ]);
    expect(content.notices.map((n) => n.message)).not.toContain('Aviso vencido');
    expect(content.menu.map((c) => c.items.length)).toContain(0);
    expect(content.eventPackages).toHaveLength(6);
    expect(content.reviews).toHaveLength(9);
  });
});
