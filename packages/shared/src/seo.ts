/**
 * Lo que leen los buscadores: título, descripción y los datos del negocio en JSON-LD. Todo sale de
 * lo que el dueño captura en el panel; lo que falta no se inventa, simplemente no va.
 *
 * Reglas de Google: https://developers.google.com/search/docs/appearance/structured-data/local-business
 * Las reseñas no van aquí a propósito: Google no acepta estrellas que un negocio publica de sí mismo.
 */
import type { MenuCategory, SiteContent } from './content.ts';
import { ICONO_GRANDE, variantKey } from './media.ts';
import { formatPesos } from './money.ts';
import { addDays, type BranchSchedule, type DayHours, type HoursChange, type Weekday } from './schedule.ts';

const CIUDAD = { addressLocality: 'Hermosillo', addressRegion: 'Sonora', addressCountry: 'MX' } as const;
const DIAS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const SEMANA: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const DIA = 24 * 60;
/** Lo que Google alcanza a enseñar de la descripción, más o menos. */
const LARGO_DESCRIPCION = 160;
const FOTOS = 3;

/** Así dice Google "cerrado todo el día". */
const CERRADO = { opens: '00:00', closes: '00:00' } as const;

export interface HorarioDeGoogle {
  readonly '@type': 'OpeningHoursSpecification';
  readonly dayOfWeek?: readonly string[];
  readonly opens: string;
  readonly closes: string;
  readonly validFrom?: string;
  readonly validThrough?: string;
}

const reloj = (minutos: number) =>
  [Math.floor(minutos / 60) % 24, minutos % 60].map((n) => String(n).padStart(2, '0')).join(':');

/** Si cierra de madrugada, `closes` es la hora del día siguiente; 24 horas va de 00:00 a 23:59. */
const turno = ({ opens, closes }: DayHours) =>
  closes - opens >= DIA
    ? { opens: '00:00', closes: '23:59' }
    : { opens: reloj(opens), closes: reloj(closes) };

/** Las fechas de un aviso que ningún aviso posterior cambia: en la página, si se enciman, gana el último. */
function fechasQueCuentan(cambio: HoursChange, posteriores: readonly HoursChange[]) {
  let tramos = [{ from: cambio.from, until: cambio.until }];
  for (const otro of posteriores) {
    tramos = tramos.flatMap(({ from, until }) =>
      otro.until < from || otro.from > until
        ? [{ from, until }]
        : [
            { from, until: addDays(otro.from, -1) },
            { from: addDays(otro.until, 1), until },
          ].filter((tramo) => tramo.from <= tramo.until),
    );
  }
  return tramos;
}

/** El horario de una sucursal con los avisos que lo cambian. Sin ningún día capturado, []. */
export function horarioParaGoogle({ weekly, changes = [] }: BranchSchedule): HorarioDeGoogle[] {
  if (SEMANA.every((dia) => !weekly[dia])) return [];
  type Grupo = { dias: string[]; horas: { opens: string; closes: string } };
  const porTurno = new Map<string, Grupo>();
  for (const dia of SEMANA) {
    const del = weekly[dia];
    const horas = del ? turno(del) : CERRADO;
    const clave = `${horas.opens}-${horas.closes}`;
    const grupo: Grupo = porTurno.get(clave) ?? { dias: [], horas };
    grupo.dias.push(DIAS[dia]);
    porTurno.set(clave, grupo);
  }
  return [
    ...[...porTurno.values()].map(({ dias, horas }) => ({
      '@type': 'OpeningHoursSpecification' as const,
      dayOfWeek: dias,
      ...horas,
    })),
    ...changes.flatMap((cambio, i) =>
      fechasQueCuentan(cambio, changes.slice(i + 1)).map(({ from, until }) => ({
        '@type': 'OpeningHoursSpecification' as const,
        ...(cambio.closed ? CERRADO : turno(cambio.hours)),
        validFrom: from,
        validThrough: until,
      })),
    ),
  ];
}

/** "$15-$140 MXN", del artículo más barato al más caro del menú. null si no hay precios. */
export function rangoDePrecios(menu: readonly Pick<MenuCategory, 'items'>[]): string | null {
  const precios = menu.flatMap((c) => c.items.map((articulo) => articulo.price)).filter((p) => p > 0);
  if (precios.length === 0) return null;
  const rango = [...new Set([Math.min(...precios), Math.max(...precios)])];
  return `${rango.map(formatPesos).join('-')} MXN`;
}

/**
 * El JSON-LD del inicio: el sitio, el negocio y una ficha por sucursal.
 * `sitio` es la dirección pública sin diagonal al final (https://ejemplo.com).
 */
export function datosEstructurados(
  { business, locations, menu, media }: SiteContent,
  sitio: string,
): Record<string, unknown> {
  const negocio = { '@id': `${sitio}/#negocio` };
  const archivo = (key: string) => `${sitio}/media/${key}`;
  const redes = [
    business.instagram && `https://www.instagram.com/${business.instagram}/`,
    business.facebook,
    business.tiktok && `https://www.tiktok.com/@${business.tiktok}`,
    business.googleMaps,
  ].filter((red) => !!red);
  const fotos = media
    .filter((m) => m.kind === 'photo' && m.inCarousel)
    .slice(0, FOTOS)
    .map((m) => archivo(m.r2Key));
  const precios = rangoDePrecios(menu);
  const telefono = `+${business.whatsapp}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${sitio}/#sitio`,
        name: business.name,
        url: `${sitio}/`,
        inLanguage: 'es-MX',
        publisher: negocio,
      },
      {
        '@type': 'Organization',
        ...negocio,
        name: business.name,
        url: `${sitio}/`,
        logo: archivo(variantKey(business.logoKey, ICONO_GRANDE)),
        telephone: telefono,
        ...(redes.length > 0 && { sameAs: redes }),
      },
      ...locations.map((l) => {
        const horario = horarioParaGoogle(l.schedule);
        return {
          '@type': 'FastFoodRestaurant',
          '@id': `${sitio}/#${l.slug}`,
          name: `${business.name} ${l.name}`,
          url: `${sitio}/#ubicaciones`,
          parentOrganization: negocio,
          address: { '@type': 'PostalAddress', streetAddress: l.address, ...CIUDAD },
          ...(l.lat !== null &&
            l.lng !== null && { geo: { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng } }),
          telephone: telefono,
          servesCuisine: 'Hot dogs estilo Sonora',
          ...(precios && { priceRange: precios, menu: `${sitio}/#menu` }),
          ...(horario.length > 0 && { openingHoursSpecification: horario }),
          ...(fotos.length > 0 && { image: fotos }),
        };
      }),
    ],
  };
}

/** JSON listo para ir dentro de un <script>: ningún texto del panel puede cerrar la etiqueta. */
export const jsonParaHtml = (datos: unknown): string => JSON.stringify(datos).replace(/</g, '\\u003c');

/** Como lo busca la gente: "dogos", el estilo y la ciudad. */
export const tituloInicio = (nombre: string): string => `${nombre} · Dogos estilo Sonora en Hermosillo`;

/** El texto del hero y, si cabe completo, lo que se encuentra en la página. */
export function descripcionInicio(heroText: string): string {
  const texto = heroText.trim();
  const completa = `${/[.!?…]$/.test(texto) ? texto : `${texto}.`} Menú con precios, horarios, ubicaciones y pedidos por WhatsApp.`;
  return completa.length <= LARGO_DESCRIPCION ? completa : texto;
}
