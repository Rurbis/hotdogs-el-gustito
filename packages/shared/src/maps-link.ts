/**
 * El pin del mapa a partir de lo que el dueño pega desde Google Maps:
 * - un link largo: ".../maps/place/Nombre/@29.08,-110.96,17z/data=...!3d29.0891!4d-110.9612";
 * - un link con el punto en la búsqueda: "?q=29.08,-110.96" (o query, ll, destination, daddr);
 * - las coordenadas tal cual, como las copia Google Maps: "29.0891, -110.9612".
 *
 * Los links cortos (maps.app.goo.gl) no traen el punto: hay que ver a dónde redirigen, y eso lo
 * hace el servidor del panel (`linkCorto` dice cuáles son).
 */

export interface Punto {
  readonly lat: number;
  readonly lng: number;
}

const NUMERO = String.raw`([+-]?\d{1,3}(?:\.\d+)?)`;
const PAR = new RegExp(String.raw`^\s*(?:loc:)?${NUMERO}\s*,\s*\+?${NUMERO}\s*$`);
/** El pin del lugar en el parámetro `data` (`!3d` latitud, `!4d` longitud). */
const PIN_DATA = new RegExp(String.raw`!3d${NUMERO}!4d${NUMERO}`, 'g');
/** El centro de la vista: "/@29.08,-110.96,17z". Es lo menos exacto: va al último. */
const CENTRO = new RegExp(String.raw`/@${NUMERO},${NUMERO}(?:,|/|$)`);

const GOOGLE = /^(?:(?:www|maps|consent)\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/i;
/** Parámetros que nombran el punto buscado, en orden de preferencia. */
const PARAMETROS_PUNTO = ['destination', 'daddr', 'q', 'query', 'll'] as const;
/** Parámetros que traen otro link adentro (pantalla de cookies de Google, links de Maps Go). */
const PARAMETROS_LINK = ['continue', 'link'] as const;

/** 6 decimales: unos 10 cm, de sobra para un carrito. */
const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

function punto(lat: number, lng: number): Punto | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat: redondear(lat), lng: redondear(lng) };
}

/** "29.0891, -110.9612" → el punto. */
function par(texto: string): Punto | null {
  const encontrado = PAR.exec(texto);
  return encontrado ? punto(Number(encontrado[1]), Number(encontrado[2])) : null;
}

function comoUrl(texto: string): URL | null {
  const limpio = texto.trim();
  if (!limpio || /\s/.test(limpio)) return null;
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(limpio) ? limpio : `https://${limpio}`);
  } catch {
    return null;
  }
}

const esGoogle = (url: URL) => GOOGLE.test(url.hostname);
const esDeMapas = (url: URL) =>
  esGoogle(url) && (url.hostname.startsWith('maps.') || url.pathname.startsWith('/maps'));

function sinCodificar(texto: string): string {
  try {
    return decodeURIComponent(texto.replace(/\+/g, ' '));
  } catch {
    return texto;
  }
}

function puntoDeUrl(url: URL, profundidad: number): Punto | null {
  if (profundidad > 2) return null;
  if (esGoogle(url)) {
    for (const nombre of PARAMETROS_LINK) {
      const adentro = url.searchParams.get(nombre);
      const dentro = adentro ? comoUrl(adentro) : null;
      const encontrado = dentro ? puntoDeUrl(dentro, profundidad + 1) : null;
      if (encontrado) return encontrado;
    }
  }
  if (!esDeMapas(url)) return null;

  for (const nombre of PARAMETROS_PUNTO) {
    const valor = url.searchParams.get(nombre);
    const encontrado = valor ? par(valor) : null;
    if (encontrado) return encontrado;
  }

  const ruta = sinCodificar(url.pathname);
  const pines = [...ruta.matchAll(PIN_DATA)];
  const ultimo = pines.at(-1);
  if (ultimo) {
    const encontrado = punto(Number(ultimo[1]), Number(ultimo[2]));
    if (encontrado) return encontrado;
  }

  // "/maps/place/29.0891,-110.9612/…" o "/maps/search/29.0891,+-110.9612"
  for (const pedazo of ruta.split('/')) {
    const encontrado = pedazo.startsWith('@') ? null : par(pedazo);
    if (encontrado) return encontrado;
  }

  const centro = CENTRO.exec(ruta);
  return centro ? punto(Number(centro[1]), Number(centro[2])) : null;
}

/** El punto de un link de Google Maps o de unas coordenadas pegadas. null si no trae ninguno. */
export function puntoDeLink(texto: string): Punto | null {
  const directo = par(texto);
  if (directo) return directo;
  const url = comoUrl(texto);
  return url ? puntoDeUrl(url, 0) : null;
}

/**
 * Si es un link corto de Google Maps, el link limpio para preguntarle a Google a dónde lleva
 * (sin `?g_st=…` y demás que agrega el cel). null si no es uno.
 */
export function linkCorto(texto: string): string | null {
  const url = comoUrl(texto);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const id = url.pathname.split('/').filter(Boolean);
  const valido = (pedazo: string | undefined) =>
    pedazo && /^[A-Za-z0-9_-]{4,64}$/.test(pedazo) ? pedazo : null;

  if (host === 'maps.app.goo.gl' && id.length === 1) {
    const codigo = valido(id[0]);
    return codigo ? `https://maps.app.goo.gl/${codigo}` : null;
  }
  if ((host === 'goo.gl' || host === 'app.goo.gl') && id.length === 2 && id[0] === 'maps') {
    const codigo = valido(id[1]);
    return codigo ? `https://${host}/maps/${codigo}` : null;
  }
  return null;
}

/**
 * El link de la ficha del negocio en Google Maps, listo para un <a href>. "Compartir" en el cel
 * copia el nombre y abajo el link: de lo pegado se toma el link. null si no es de Google Maps.
 */
export function linkDeFicha(texto: string): string | null {
  const url = comoUrl(/https?:\/\/\S+/i.exec(texto)?.[0] ?? texto);
  if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  const corto = linkCorto(url.href);
  if (corto) return corto;
  const host = url.hostname.toLowerCase();
  const conRuta = url.pathname.length > 1;
  const esFicha =
    (esDeMapas(url) && (url.search !== '' || /^\/maps\/./.test(url.pathname))) ||
    ((host === 'g.page' || host === 'share.google') && conRuta) ||
    (host === 'g.co' && url.pathname.startsWith('/kgs/'));
  if (!esFicha) return null;
  url.protocol = 'https:';
  return url.href;
}

/** El mapa que se mete en la página: con pin si lo hay, si no, lo que se busca. */
export function mapaEmbebido(consulta: string, zoom = 16): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(consulta)}&z=${zoom}&output=embed`;
}
