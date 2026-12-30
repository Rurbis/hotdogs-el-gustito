import { describe, expect, it } from 'vitest';
import type { Location, SiteContent } from './content.ts';
import type { BranchSchedule } from './schedule.ts';
import {
  datosEstructurados,
  descripcionInicio,
  horarioParaGoogle,
  jsonParaHtml,
  rangoDePrecios,
  tituloInicio,
} from './seo.ts';

const SITIO = 'https://gustito.test';
const SIETE_PM = 19 * 60;

const sucursal = (cambios: Partial<Location> = {}): Location => ({
  id: 1,
  slug: 'san-javier',
  name: 'San Javier',
  address: 'Paseo de la Vid #687, Col. San Javier',
  reference: null,
  mapsQuery: 'Paseo de la Vid 687',
  lat: null,
  lng: null,
  hoursNote: null,
  schedule: { weekly: { 5: { opens: SIETE_PM, closes: 1440 } } },
  ...cambios,
});

const articulo = (price: number, priceWithFries: number | null = null) => ({
  id: price,
  name: `De ${price}`,
  description: null,
  price,
  priceWithFries,
});

function contenido(cambios: Record<string, unknown> = {}): SiteContent {
  return {
    business: {
      name: "Hot Dog's El Gustito",
      tagline: '¡Date un Gustito!',
      whatsapp: '526621731333',
      instagram: 'hotdogselgustito_',
      facebook: null,
      tiktok: null,
      googleMaps: null,
      logoKey: 'seed/logo',
    },
    texts: { heroText: 'Hot dogs estilo Sonora en Hermosillo.' },
    locations: [sucursal()],
    menu: [{ id: 1, slug: 'dogos', name: 'Dogos', extrasTitle: null, extras: [], items: [articulo(60, 90)] }],
    media: [],
    reviews: [],
    notices: [],
    ...cambios,
  } as unknown as SiteContent;
}

type Nodo = Record<string, unknown>;
const grafo = (content: SiteContent) => datosEstructurados(content, SITIO)['@graph'] as Nodo[];
const locales = (content: SiteContent) => grafo(content).filter((n) => n['@type'] === 'FastFoodRestaurant');

describe('horarioParaGoogle', () => {
  const horario = (schedule: BranchSchedule) => horarioParaGoogle(schedule);

  it('junta los días con el mismo turno y dice cuáles se descansa', () => {
    const turno = { opens: SIETE_PM, closes: 23 * 60 };
    expect(horario({ weekly: { 0: turno, 4: turno, 5: { opens: SIETE_PM, closes: 1500 } } })).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Sunday', 'Thursday'],
        opens: '19:00',
        closes: '23:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Saturday'],
        opens: '00:00',
        closes: '00:00',
      },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Friday'], opens: '19:00', closes: '01:00' },
    ]);
  });

  it('las 12 de la noche son 00:00, y todo el día es de 00:00 a 23:59 (00:00 a 00:00 es cerrado)', () => {
    const [noche] = horario({ weekly: { 5: { opens: SIETE_PM, closes: 1440 } } });
    expect(noche).toMatchObject({
      dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Saturday'],
    });
    expect(horario({ weekly: { 5: { opens: SIETE_PM, closes: 1440 } } })[1]).toMatchObject({
      opens: '19:00',
      closes: '00:00',
    });
    expect(horario({ weekly: { 5: { opens: 0, closes: 1440 } } })[1]).toMatchObject({
      opens: '00:00',
      closes: '23:59',
    });
  });

  it('sin horario capturado no dice nada: no es lo mismo que cerrado', () => {
    expect(horario({ weekly: {} })).toEqual([]);
    expect(horario({ weekly: { 1: null } })).toEqual([]);
  });

  it('agrega los avisos que cambian el horario, con sus fechas', () => {
    const cambios = horario({
      weekly: { 5: { opens: SIETE_PM, closes: 1440 } },
      changes: [
        { from: '2026-12-31', until: '2027-01-01', closed: true },
        { from: '2027-01-02', until: '2027-01-02', closed: false, hours: { opens: 1200, closes: 1380 } },
      ],
    }).slice(2);
    expect(cambios).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        opens: '00:00',
        closes: '00:00',
        validFrom: '2026-12-31',
        validThrough: '2027-01-01',
      },
      {
        '@type': 'OpeningHoursSpecification',
        opens: '20:00',
        closes: '23:00',
        validFrom: '2027-01-02',
        validThrough: '2027-01-02',
      },
    ]);
  });
});

describe('avisos que se enciman', () => {
  const horas = { opens: 1200, closes: 1380 };
  const fechas = (...changes: NonNullable<BranchSchedule['changes']>) =>
    horarioParaGoogle({ weekly: { 5: { opens: SIETE_PM, closes: 1440 } }, changes })
      .slice(2)
      .map((h) => `${h.validFrom} a ${h.validThrough} ${h.opens}`);

  it('gana el último, como en la página: el otro solo cuenta en los días que le quedan', () => {
    expect(
      fechas(
        { from: '2026-12-24', until: '2027-01-05', closed: false, hours: horas },
        { from: '2026-12-31', until: '2027-01-01', closed: true },
      ),
    ).toEqual([
      '2026-12-24 a 2026-12-30 20:00',
      '2027-01-02 a 2027-01-05 20:00',
      '2026-12-31 a 2027-01-01 00:00',
    ]);
  });

  it('si el último lo tapa completo, el primero ya no va', () => {
    expect(
      fechas(
        { from: '2026-12-31', until: '2026-12-31', closed: true },
        { from: '2026-12-31', until: '2027-01-02', closed: false, hours: horas },
      ),
    ).toEqual(['2026-12-31 a 2027-01-02 20:00']);
  });
});

describe('rangoDePrecios', () => {
  const con = (...precios: number[]) =>
    contenido({ menu: [{ items: precios.map((p) => articulo(p)) }] }).menu;
  it('va del más barato al más caro', () => {
    expect(rangoDePrecios(con(60, 15, 1400))).toBe('$15-$1,400 MXN');
  });
  it('con un solo precio no es un rango, y sin menú no hay', () => {
    expect(rangoDePrecios(con(60, 60))).toBe('$60 MXN');
    expect(rangoDePrecios([])).toBeNull();
  });
  it('lo que va gratis no cuenta', () => {
    expect(rangoDePrecios(con(0, 60, 90))).toBe('$60-$90 MXN');
    expect(rangoDePrecios(con(0))).toBeNull();
  });
});

describe('datosEstructurados', () => {
  it('describe cada sucursal con lo que se ve en la página', () => {
    const [local] = locales(contenido());
    expect(local).toMatchObject({
      '@id': `${SITIO}/#san-javier`,
      name: "Hot Dog's El Gustito San Javier",
      url: `${SITIO}/#ubicaciones`,
      telephone: '+526621731333',
      priceRange: '$60 MXN',
      menu: `${SITIO}/#menu`,
      parentOrganization: { '@id': `${SITIO}/#negocio` },
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Paseo de la Vid #687, Col. San Javier',
        addressLocality: 'Hermosillo',
        addressRegion: 'Sonora',
        addressCountry: 'MX',
      },
    });
  });

  it('lo que falta por capturar no sale: ni mapa, ni horario, ni menú', () => {
    const [local] = locales(contenido({ locations: [sucursal({ schedule: { weekly: {} } })], menu: [] }));
    for (const campo of ['geo', 'openingHoursSpecification', 'menu', 'priceRange', 'image']) {
      expect(local).not.toHaveProperty(campo);
    }
  });

  it('pone el pin cuando el dueño ya lo capturó', () => {
    const [local] = locales(contenido({ locations: [sucursal({ lat: 29.0891, lng: -110.9612 })] }));
    expect(local?.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 29.0891, longitude: -110.9612 });
  });

  it('junta el negocio con sus redes y dice cómo se llama el sitio', () => {
    const base = contenido();
    const nodos = grafo(
      contenido({
        business: { ...base.business, tiktok: 'gustito', googleMaps: 'https://maps.app.goo.gl/abc' },
      }),
    );
    expect(nodos.find((n) => n['@type'] === 'Organization')).toMatchObject({
      '@id': `${SITIO}/#negocio`,
      logo: `${SITIO}/media/seed/logo@512`,
      sameAs: [
        'https://www.instagram.com/hotdogselgustito_/',
        'https://www.tiktok.com/@gustito',
        'https://maps.app.goo.gl/abc',
      ],
    });
    expect(nodos.find((n) => n['@type'] === 'WebSite')).toMatchObject({
      name: "Hot Dog's El Gustito",
      url: `${SITIO}/`,
    });
  });

  it('usa hasta tres fotos del carrusel, nunca videos', () => {
    const foto = (r2Key: string, extra = {}) => ({ r2Key, kind: 'photo', inCarousel: true, ...extra });
    const media = [
      foto('v', { kind: 'video' }),
      foto('fuera', { inCarousel: false }),
      ...['a', 'b', 'c', 'd'].map((k) => foto(k)),
    ];
    expect(locales(contenido({ media }))[0]?.image).toEqual(
      ['a', 'b', 'c'].map((k) => `${SITIO}/media/${k}`),
    );
  });

  it('no manda reseñas: Google no acepta las que el negocio pone de sí mismo', () => {
    const reviews = [{ id: 1, author: 'Ana', rating: 5, body: 'Muy buenos', source: 'google' }];
    expect(JSON.stringify(datosEstructurados(contenido({ reviews }), SITIO))).not.toMatch(
      /review|rating|Ana/i,
    );
  });
});

describe('jsonParaHtml', () => {
  it('un texto del panel no puede cerrar el <script>', () => {
    const texto = 'Gustito</script><script>alert(1)</script><!--';
    const json = jsonParaHtml({ texto });
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual({ texto });
  });
});

describe('título y descripción', () => {
  it('el título dice qué es y dónde está', () => {
    expect(tituloInicio("Hot Dog's El Gustito")).toBe(
      "Hot Dog's El Gustito · Dogos estilo Sonora en Hermosillo",
    );
  });
  it('la descripción suma lo que hay en la página solo si cabe completa', () => {
    expect(descripcionInicio('Dogos en Hermosillo.')).toBe(
      'Dogos en Hermosillo. Menú con precios, horarios, ubicaciones y pedidos por WhatsApp.',
    );
    expect(descripcionInicio('Dogos en Hermosillo')).toMatch(/^Dogos en Hermosillo\. Menú/);
    const largo = `${'Dogos '.repeat(20)}ricos.`;
    expect(descripcionInicio(largo)).toBe(largo);
  });
});
