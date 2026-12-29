/**
 * Prueba de integración del acceso al panel: corre el Worker COMPILADO (dist/, el mismo que se
 * publica) en Miniflare con `unstable_startWorker` de Wrangler. `npm test -w apps/admin` compila
 * antes de correrla.
 *
 * Cloudflare Access se simula con un par de llaves propio: las llamadas del Worker a
 * https://prueba.cloudflareaccess.com/cdn-cgi/access/certs las contesta `outboundService`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unstable_startWorker } from 'wrangler';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const CONFIG = join(RAIZ, 'dist/server/wrangler.json');
const EQUIPO = 'https://prueba.cloudflareaccess.com';
const AUD = 'c'.repeat(64);
const PANEL = 'https://gustito-admin.prueba.dev';

type Worker = Awaited<ReturnType<typeof unstable_startWorker>>;

let llavePrivada: CryptoKey;
let jwks: { keys: JWK[] };
let conAccess: Worker;
let sinConfigurar: Worker;

function texto(valor: string) {
  return { type: 'plain_text' as const, value: valor };
}

async function iniciar(bindings: Record<string, ReturnType<typeof texto>>): Promise<Worker> {
  const worker = await unstable_startWorker({
    config: CONFIG,
    bindings,
    dev: {
      server: { hostname: '127.0.0.1', port: 0 },
      inspector: false,
      persist: false,
      watch: false,
      logLevel: 'none',
      // Lo único que el Worker pide afuera son las llaves de Access.
      outboundService: (request) =>
        request.url === `${EQUIPO}/cdn-cgi/access/certs`
          ? Response.json(jwks)
          : new Response('sin red en la prueba', { status: 502 }),
    },
  });
  await worker.ready;
  return worker;
}

function token({ aud = AUD, email = 'dueno@ejemplo.com' } = {}) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256', kid: 'llave-1' })
    .setSubject('usuario-1')
    .setIssuer(EQUIPO)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(llavePrivada);
}

interface Pedido {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

const pedir = (worker: Worker, ruta: string, { method = 'GET', headers = {}, body }: Pedido = {}) =>
  worker.fetch(`${PANEL}${ruta}`, {
    method,
    headers,
    redirect: 'manual',
    ...(body === undefined ? {} : { body }),
  });

beforeAll(async () => {
  const par = await generateKeyPair('RS256', { extractable: true });
  llavePrivada = par.privateKey;
  jwks = { keys: [{ ...(await exportJWK(par.publicKey)), kid: 'llave-1', alg: 'RS256', use: 'sig' }] };

  // ACCESS_BYPASS=local va a propósito: en el Worker compilado no debe abrir nada.
  [conAccess, sinConfigurar] = await Promise.all([
    iniciar({ ACCESS_TEAM_DOMAIN: texto(EQUIPO), ACCESS_AUD: texto(AUD), ACCESS_BYPASS: texto('local') }),
    iniciar({ ACCESS_BYPASS: texto('local') }),
  ]);
});

afterAll(async () => {
  await Promise.all([conAccess?.dispose(), sinConfigurar?.dispose()]);
});

describe('API del panel', () => {
  it('responde 401 sin JWT, aunque ACCESS_BYPASS=local esté puesto', async () => {
    const respuesta = await pedir(conAccess, '/api/yo');
    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ error: 'no-autorizado' });
  });

  it('responde 401 con un JWT falso', async () => {
    const respuesta = await pedir(conAccess, '/api/yo', { headers: { 'cf-access-jwt-assertion': 'a.b.c' } });
    expect(respuesta.status).toBe(401);
  });

  it('responde 401 con un JWT de otra aplicación de Access', async () => {
    const ajeno = await token({ aud: 'd'.repeat(64) });
    const respuesta = await pedir(conAccess, '/api/yo', { headers: { 'cf-access-jwt-assertion': ajeno } });
    expect(respuesta.status).toBe(401);
  });

  it('con un JWT válido dice quién entró', async () => {
    const respuesta = await pedir(conAccess, '/api/yo', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ email: 'dueno@ejemplo.com' });
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
  });

  it('rechaza escrituras que vienen de otro sitio (403), aun con JWT válido', async () => {
    const respuesta = await pedir(conAccess, '/api/yo', {
      method: 'POST',
      headers: { 'cf-access-jwt-assertion': await token(), origin: 'https://malo.ejemplo.com' },
    });
    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toMatchObject({ error: 'origen-no-permitido' });
  });

  it('sin configurar Access, responde 403 a todo aunque llegue un JWT', async () => {
    const respuesta = await pedir(sinConfigurar, '/api/yo', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toMatchObject({ error: 'panel-cerrado' });
  });
});

describe('páginas del panel', () => {
  it('sin JWT no muestran el panel (403) y no se guardan en caché', async () => {
    const respuesta = await pedir(conAccess, '/');
    expect(respuesta.status).toBe(403);
    const html = await respuesta.text();
    expect(html).toContain('Este panel es privado');
    expect(html).not.toContain('¿Qué cambiamos hoy?');
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
    expect(respuesta.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it('las fotos de R2 también piden acceso', async () => {
    expect((await pedir(conAccess, '/media/seed/logo')).status).toBe(403);
  });

  it('con un JWT válido abre el inicio del panel', async () => {
    const respuesta = await pedir(conAccess, '/', { headers: { 'cf-access-jwt-assertion': await token() } });
    expect(respuesta.status).toBe(200);
    const html = await respuesta.text();
    expect(html).toContain('¿Qué cambiamos hoy?');
    expect(html).toContain('dueno@ejemplo.com');
    expect(respuesta.headers.get('x-frame-options')).toBe('DENY');
  });

  it('sin configurar Access, la página dice que el panel está cerrado', async () => {
    const respuesta = await pedir(sinConfigurar, '/');
    expect(respuesta.status).toBe(403);
    expect(await respuesta.text()).toContain('El panel está cerrado');
  });
});

describe('API del menú', () => {
  // En esta prueba D1 está vacía (sin tablas): lo que se revisa es lo que pasa antes de llegar a la base.
  const escribir = async (ruta: string, cuerpo: unknown, cabeceras: Record<string, string> = {}) =>
    pedir(conAccess, ruta, {
      method: 'PUT',
      headers: {
        'cf-access-jwt-assertion': await token(),
        origin: PANEL,
        'content-type': 'application/json',
        ...cabeceras,
      },
      body: JSON.stringify(cuerpo),
    });

  it('sin JWT no deja cambiar un precio (401)', async () => {
    const respuesta = await pedir(conAccess, '/api/menu/productos/1', {
      method: 'PUT',
      headers: { origin: PANEL, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sencillo', price: 1 }),
    });
    expect(respuesta.status).toBe(401);
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await escribir(
      '/api/menu/productos/1',
      { name: 'Sencillo', price: 1 },
      {
        origin: 'https://malo.ejemplo.com',
      },
    );
    expect(respuesta.status).toBe(403);
  });

  it('solo acepta JSON (un formulario de otro sitio no pasa)', async () => {
    const respuesta = await escribir('/api/menu/productos/1', 'x', { 'content-type': 'text/plain' });
    expect(respuesta.status).toBe(415);
  });

  it('explica en español qué está mal, campo por campo', async () => {
    const respuesta = await escribir('/api/menu/productos/1', { name: '', price: 60.5 });
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({
      error: 'datos-invalidos',
      mensaje: 'Revisa lo que está marcado.',
      campos: { name: 'No puede quedar vacío', price: 'Sin centavos, solo pesos enteros' },
    });
  });

  it('un id que no es número es como si no existiera (404)', async () => {
    const respuesta = await escribir('/api/menu/productos/abc', { name: 'Sencillo', price: 60 });
    expect(respuesta.status).toBe(404);
  });

  it('si la base falla, responde 500 sin enseñar detalles internos', async () => {
    const respuesta = await pedir(conAccess, '/api/menu', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(500);
    const cuerpo = JSON.stringify(await respuesta.json());
    expect(cuerpo).toContain('Algo falló');
    expect(cuerpo).not.toMatch(/D1|SQL|table/i);
  });

  it('la página del menú pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/menu')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/menu', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer el menú');
  });
});

describe('API de fotos', () => {
  // Igual que arriba: D1 y R2 vacías. Se revisa todo lo que pasa antes de guardar.
  const LIMITE = 'gustito-prueba';
  const formulario = (partes: Record<string, string>) =>
    Object.entries(partes)
      .map(
        ([nombre, contenido]) =>
          `--${LIMITE}\r\nContent-Disposition: form-data; name="${nombre}"` +
          (nombre === 'datos' ? '' : `; filename="${nombre}"\r\nContent-Type: image/webp`) +
          `\r\n\r\n${contenido}\r\n`,
      )
      .join('') + `--${LIMITE}--\r\n`;
  const subir = async (cuerpo: string, cabeceras: Record<string, string> = {}) =>
    pedir(conAccess, '/api/fotos', {
      method: 'POST',
      headers: {
        'cf-access-jwt-assertion': await token(),
        origin: PANEL,
        'content-type': `multipart/form-data; boundary=${LIMITE}`,
        ...cabeceras,
      },
      body: cuerpo,
    });
  const pdf = formulario({ datos: '{"alt":"Dogo con tocino"}', original: '%PDF-1.7 no soy foto' });

  it('sin JWT no deja ver ni subir fotos (401)', async () => {
    expect((await pedir(conAccess, '/api/fotos')).status).toBe(401);
    const respuesta = await pedir(conAccess, '/api/fotos', {
      method: 'POST',
      headers: { origin: PANEL, 'content-type': `multipart/form-data; boundary=${LIMITE}` },
      body: pdf,
    });
    expect(respuesta.status).toBe(401);
  });

  it('con JWT pero desde otro sitio, tampoco (403): un formulario ajeno no pasa', async () => {
    expect((await subir(pdf, { origin: 'https://malo.ejemplo.com' })).status).toBe(403);
    expect((await subir(pdf, { origin: '' })).status).toBe(403);
  });

  it('solo acepta el formulario de subida', async () => {
    expect((await subir('{"alt":"x"}', { 'content-type': 'application/json' })).status).toBe(415);
  });

  it('rechaza en español lo que no es foto, aunque diga que sí', async () => {
    const respuesta = await subir(pdf);
    expect(respuesta.status).toBe(415);
    expect(await respuesta.json()).toEqual({
      error: 'no-es-foto',
      mensaje: 'Ese archivo no es una foto. Sube una foto JPG, PNG o WebP.',
    });
  });

  it('pide que diga qué se ve en la foto', async () => {
    const respuesta = await subir(formulario({ datos: '{"alt":""}', original: 'x' }));
    expect(respuesta.status).toBe(400);
    expect(((await respuesta.json()) as { campos: unknown }).campos).toEqual({
      alt: 'No puede quedar vacío',
    });
  });

  it('un id que no es número es como si no existiera (404)', async () => {
    const respuesta = await pedir(conAccess, '/api/fotos/abc', {
      method: 'DELETE',
      headers: { 'cf-access-jwt-assertion': await token(), origin: PANEL },
    });
    expect(respuesta.status).toBe(404);
  });

  it('la página de fotos pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/fotos')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/fotos', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer las fotos');
  });
});

describe('API de videos', () => {
  // D1 y R2 vacías: se revisa lo que pasa antes de guardar, con el Worker compilado de verdad.
  const LIMITE = 'gustito-prueba';
  const formulario = (datos: string) =>
    `--${LIMITE}\r\nContent-Disposition: form-data; name="datos"\r\n\r\n${datos}\r\n--${LIMITE}--\r\n`;
  const subir = async (datos: string, cabeceras: Record<string, string> = {}) => {
    const cabeza = formulario(datos);
    return pedir(conAccess, '/api/videos', {
      method: 'POST',
      headers: {
        'cf-access-jwt-assertion': await token(),
        origin: PANEL,
        'content-type': 'application/octet-stream',
        'x-formulario': String(cabeza.length),
        'x-formulario-tipo': `multipart/form-data; boundary=${LIMITE}`,
        ...cabeceras,
      },
      body: `${cabeza}aquí iría el video`,
    });
  };

  it('sin JWT (401) o desde otro sitio (403) no recibe nada', async () => {
    const sinPermiso = await pedir(conAccess, '/api/videos', {
      method: 'POST',
      headers: { origin: PANEL, 'content-type': 'application/octet-stream' },
      body: 'x',
    });
    expect(sinPermiso.status).toBe(401);
    expect((await subir('{}', { origin: 'https://malo.ejemplo.com' })).status).toBe(403);
  });

  it('separa el formulario del video y revisa lo que escribió el dueño', async () => {
    const respuesta = await subir('{"alt":""}');
    expect(respuesta.status).toBe(400);
    expect(((await respuesta.json()) as { campos: unknown }).campos).toEqual({
      alt: 'No puede quedar vacío',
    });
  });

  it('pide la miniatura', async () => {
    const respuesta = await subir('{"alt":"Preparando un dogo"}');
    expect(respuesta.status).toBe(415);
  });

  it('solo acepta su formato y completo', async () => {
    expect((await subir('{}', { 'content-type': 'text/plain' })).status).toBe(415);
    const cortado = await subir('{}', { 'x-formulario': '99999' });
    expect(cortado.status).toBe(400);
    expect(await cortado.json()).toEqual({
      error: 'video-incompleto',
      mensaje: 'El video llegó incompleto. Intenta otra vez.',
    });
  });
});

describe('API del carrusel', () => {
  const poner = async (ruta: string, cuerpo: unknown, cabeceras: Record<string, string> = {}) =>
    pedir(conAccess, ruta, {
      method: 'PUT',
      headers: {
        'cf-access-jwt-assertion': await token(),
        origin: PANEL,
        'content-type': 'application/json',
        ...cabeceras,
      },
      body: JSON.stringify(cuerpo),
    });

  it('sin JWT no deja ver ni cambiar el carrusel (401)', async () => {
    expect((await pedir(conAccess, '/api/carrusel')).status).toBe(401);
    const respuesta = await pedir(conAccess, '/api/carrusel/ajuste', {
      method: 'PUT',
      headers: { origin: PANEL, 'content-type': 'application/json' },
      body: JSON.stringify({ display: 'tira', firstView: 'tira' }),
    });
    expect(respuesta.status).toBe(401);
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await poner('/api/carrusel/fotos', { ids: [] }, { origin: 'https://malo.ejemplo.com' });
    expect(respuesta.status).toBe(403);
  });

  it('rechaza en español una forma que no existe', async () => {
    const respuesta = await poner('/api/carrusel/ajuste', { display: 'circulo', firstView: 'tira' });
    expect(respuesta.status).toBe(400);
    const cuerpo = (await respuesta.json()) as { error: string; campos: Record<string, string> };
    expect(cuerpo.error).toBe('datos-invalidos');
    expect(Object.keys(cuerpo.campos)).toEqual(['display']);
  });

  it('no acepta la misma foto dos veces', async () => {
    const respuesta = await poner('/api/carrusel/fotos', { ids: [3, 3] });
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ campos: { ids: 'Hay una foto repetida' } });
  });

  it('la página del carrusel pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/carrusel')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/carrusel', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer las fotos del inicio');
  });
});

describe('API del negocio', () => {
  const LIMITE = 'gustito-logo';
  const conJwt = async (cabeceras: Record<string, string> = {}) => ({
    'cf-access-jwt-assertion': await token(),
    origin: PANEL,
    ...cabeceras,
  });

  it('sin JWT no deja ver ni cambiar los datos ni el logo (401)', async () => {
    expect((await pedir(conAccess, '/api/negocio')).status).toBe(401);
    const logo = await pedir(conAccess, '/api/negocio/logo', {
      method: 'POST',
      headers: { origin: PANEL, 'content-type': `multipart/form-data; boundary=${LIMITE}` },
      body: `--${LIMITE}--\r\n`,
    });
    expect(logo.status).toBe(401);
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await pedir(conAccess, '/api/negocio/logo', {
      method: 'POST',
      headers: await conJwt({
        origin: 'https://malo.ejemplo.com',
        'content-type': `multipart/form-data; boundary=${LIMITE}`,
      }),
      body: `--${LIMITE}--\r\n`,
    });
    expect(respuesta.status).toBe(403);
  });

  it('explica en español un WhatsApp incompleto y un Facebook que no es https', async () => {
    const respuesta = await pedir(conAccess, '/api/negocio', {
      method: 'PUT',
      headers: await conJwt({ 'content-type': 'application/json' }),
      body: JSON.stringify({
        name: "Hot Dog's El Gustito",
        tagline: '¡Date un Gustito!',
        heroText: 'Hot dogs estilo Sonora.',
        menuNote: 'Precios en pesos.',
        deliveryText: 'Área limitada.',
        whatsapp: '662 173',
        instagram: '',
        tiktok: '',
        facebook: 'javascript:alert(1)',
      }),
    });
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({
      campos: {
        whatsapp: 'El WhatsApp debe tener 10 dígitos',
        facebook: expect.stringContaining('https://'),
      },
    });
  });

  it('un logo que no es imagen se rechaza en español', async () => {
    const respuesta = await pedir(conAccess, '/api/negocio/logo', {
      method: 'POST',
      headers: await conJwt({ 'content-type': `multipart/form-data; boundary=${LIMITE}` }),
      body:
        `--${LIMITE}\r\nContent-Disposition: form-data; name="logo"; filename="logo"\r\n` +
        `Content-Type: image/png\r\n\r\n<svg onload="alert(1)"/>\r\n--${LIMITE}--\r\n`,
    });
    expect(respuesta.status).toBe(415);
    expect(await respuesta.json()).toMatchObject({ error: 'no-es-logo' });
  });

  it('la página de logo y datos pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/negocio')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/negocio', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer los datos del negocio');
  });
});

describe('API de sucursales', () => {
  const conJwt = async () => ({
    'cf-access-jwt-assertion': await token(),
    origin: PANEL,
    'content-type': 'application/json',
  });

  it('sin JWT no deja ver, cambiar ni sacar el pin (401)', async () => {
    expect((await pedir(conAccess, '/api/sucursales')).status).toBe(401);
    for (const [ruta, metodo] of [
      ['/api/sucursales/1', 'PUT'],
      ['/api/sucursales/1', 'DELETE'],
      ['/api/sucursales/orden', 'PUT'],
      ['/api/sucursales/pin', 'POST'],
    ] as const) {
      const respuesta = await pedir(conAccess, ruta, {
        method: metodo,
        headers: { origin: PANEL, 'content-type': 'application/json' },
        body: metodo === 'DELETE' ? undefined : '{}',
      });
      expect(respuesta.status, `${metodo} ${ruta}`).toBe(401);
    }
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await pedir(conAccess, '/api/sucursales/pin', {
      method: 'POST',
      headers: { ...(await conJwt()), origin: 'https://malo.ejemplo.com' },
      body: JSON.stringify({ link: '29.08, -110.96' }),
    });
    expect(respuesta.status).toBe(403);
  });

  it('el pin sale de unas coordenadas o de un link largo sin tocar la base', async () => {
    const respuesta = await pedir(conAccess, '/api/sucursales/pin', {
      method: 'POST',
      headers: await conJwt(),
      body: JSON.stringify({ link: 'https://www.google.com/maps/@29.0892,-110.9613,17z' }),
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ lat: 29.0892, lng: -110.9613 });
  });

  it('un link que no es de Google Maps se explica en español y no sale a internet', async () => {
    const respuesta = await pedir(conAccess, '/api/sucursales/pin', {
      method: 'POST',
      headers: await conJwt(),
      body: JSON.stringify({ link: 'http://169.254.169.254/latest/meta-data' }),
    });
    expect(respuesta.status).toBe(422);
    expect(await respuesta.json()).toMatchObject({
      error: 'no-es-mapa',
      campos: { link: expect.any(String) },
    });
  });

  it('la página de sucursales pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/sucursales')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/sucursales', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer las sucursales');
  });
});

describe('API de reseñas', () => {
  const rutas = [
    ['/api/resenas', 'POST'],
    ['/api/resenas/1', 'PUT'],
    ['/api/resenas/1', 'DELETE'],
    ['/api/resenas/orden', 'PUT'],
    ['/api/resenas/ficha', 'PUT'],
  ] as const;
  const mandar = (ruta: string, metodo: string, headers: Record<string, string>, cuerpo: unknown = {}) =>
    pedir(conAccess, ruta, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...headers },
      body: metodo === 'DELETE' ? undefined : JSON.stringify(cuerpo),
    });

  it('sin JWT (401) o desde otro sitio (403) no deja tocar nada', async () => {
    expect((await pedir(conAccess, '/api/resenas')).status).toBe(401);
    const jwt = { 'cf-access-jwt-assertion': await token() };
    for (const [ruta, metodo] of rutas) {
      expect((await mandar(ruta, metodo, { origin: PANEL })).status, `${metodo} ${ruta}`).toBe(401);
      const deOtro = await mandar(ruta, metodo, { ...jwt, origin: 'https://malo.ejemplo.com' });
      expect(deOtro.status, `${metodo} ${ruta}`).toBe(403);
    }
  });

  it('una reseña mal llenada se explica en español, campo por campo', async () => {
    const headers = { 'cf-access-jwt-assertion': await token(), origin: PANEL };
    const respuesta = await mandar('/api/resenas', 'POST', headers, {
      author: '',
      body: 'Texto de prueba',
      source: 'google',
      sourceUrl: '',
    });
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({
      error: 'datos-invalidos',
      campos: { author: 'No puede quedar vacío' },
    });
  });

  it('la página de reseñas pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/resenas')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/resenas', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer las reseñas');
  });
});

describe('API de avisos', () => {
  const conJwt = async () => ({
    'cf-access-jwt-assertion': await token(),
    origin: PANEL,
    'content-type': 'application/json',
  });

  it('sin JWT no deja ver, poner ni quitar avisos (401)', async () => {
    expect((await pedir(conAccess, '/api/avisos')).status).toBe(401);
    for (const [ruta, metodo] of [
      ['/api/avisos', 'POST'],
      ['/api/avisos/1', 'DELETE'],
    ] as const) {
      const respuesta = await pedir(conAccess, ruta, {
        method: metodo,
        headers: { origin: PANEL, 'content-type': 'application/json' },
        body: metodo === 'DELETE' ? undefined : '{}',
      });
      expect(respuesta.status, `${metodo} ${ruta}`).toBe(401);
    }
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await pedir(conAccess, '/api/avisos', {
      method: 'POST',
      headers: { ...(await conJwt()), origin: 'https://malo.ejemplo.com' },
      body: JSON.stringify({
        effect: 'closed',
        message: 'No abrimos',
        startsOn: '2026-12-11',
        endsOn: '2026-12-11',
      }),
    });
    expect(respuesta.status).toBe(403);
  });

  it('un aviso mal llenado se explica en español, campo por campo', async () => {
    const respuesta = await pedir(conAccess, '/api/avisos', {
      method: 'POST',
      headers: await conJwt(),
      body: JSON.stringify({
        effect: 'hours',
        message: 'Abrimos tarde',
        startsOn: '2026-12-11',
        endsOn: '2026-12-10',
      }),
    });
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({
      error: 'datos-invalidos',
      campos: {
        hours: 'Pon la hora en que abres y la hora en que cierras',
        endsOn: 'Termina antes de empezar',
      },
    });
  });

  it('la página de avisos pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/avisos')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/avisos', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer los avisos');
  });
});

describe('API de eventos', () => {
  const conJwt = async () => ({
    'cf-access-jwt-assertion': await token(),
    origin: PANEL,
    'content-type': 'application/json',
  });
  const paquete = (name: string) => ({ id: null, name, includes: 'Lo de la lista', prices: { '100': 3300 } });

  it('sin JWT no deja ver ni cambiar nada de eventos (401)', async () => {
    expect((await pedir(conAccess, '/api/eventos')).status).toBe(401);
    for (const ruta of [
      '/api/eventos/paquetes',
      '/api/eventos/listas/bar',
      '/api/eventos/texto',
      '/api/eventos/foto',
      '/api/eventos/preguntas',
    ]) {
      const respuesta = await pedir(conAccess, ruta, {
        method: 'PUT',
        headers: { origin: PANEL, 'content-type': 'application/json' },
        body: '[]',
      });
      expect(respuesta.status, ruta).toBe(401);
    }
  });

  it('con JWT pero desde otro sitio, tampoco (403)', async () => {
    const respuesta = await pedir(conAccess, '/api/eventos/paquetes', {
      method: 'PUT',
      headers: { ...(await conJwt()), origin: 'https://malo.ejemplo.com' },
      body: JSON.stringify([paquete('Paquete 1')]),
    });
    expect(respuesta.status).toBe(403);
  });

  it('explica en español una tabla de precios mal llenada', async () => {
    const repetido = await pedir(conAccess, '/api/eventos/paquetes', {
      method: 'PUT',
      headers: await conJwt(),
      body: JSON.stringify([paquete('Paquete 1'), paquete('paquete 1')]),
    });
    expect(repetido.status).toBe(400);
    expect(await repetido.json()).toMatchObject({
      error: 'datos-invalidos',
      campos: { name: 'Ya hay un paquete que se llama «paquete 1»' },
    });

    const preguntas = Array.from({ length: 13 }, (_, i) => ({ question: `¿Pregunta ${i}?`, answer: 'Sí' }));
    const muchas = await pedir(conAccess, '/api/eventos/preguntas', {
      method: 'PUT',
      headers: await conJwt(),
      body: JSON.stringify(preguntas),
    });
    expect(muchas.status).toBe(400);
    expect(await muchas.json()).toMatchObject({ campos: { preguntas: 'Máximo 12 preguntas' } });
  });

  it('una lista que no existe responde 404 en español', async () => {
    const respuesta = await pedir(conAccess, '/api/eventos/listas/postres', {
      method: 'PUT',
      headers: await conJwt(),
      body: '["Pay de queso"]',
    });
    expect(respuesta.status).toBe(404);
    expect(await respuesta.json()).toMatchObject({ mensaje: expect.stringContaining('Esa lista') });
  });

  it('la página de eventos pide acceso y, sin base, lo dice en español', async () => {
    expect((await pedir(conAccess, '/eventos')).status).toBe(403);
    const respuesta = await pedir(conAccess, '/eventos', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toContain('No pude leer los eventos');
  });
});

describe('instalar el panel (manifest)', () => {
  it('sin JWT no se entrega (403): ni el nombre del negocio sale sin sesión', async () => {
    const respuesta = await pedir(conAccess, '/manifest.webmanifest');
    expect(respuesta.status).toBe(403);
    expect(await respuesta.text()).not.toContain('"display"');
  });

  it('con JWT es un manifest instalable, aun sin base (sin logo)', async () => {
    const respuesta = await pedir(conAccess, '/manifest.webmanifest', {
      headers: { 'cf-access-jwt-assertion': await token() },
    });
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('content-type')).toBe('application/manifest+json');
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
    const manifest = (await respuesta.json()) as { shortcuts: { url: string }[] };
    expect(manifest).toMatchObject({
      name: 'Panel de El Gustito',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      lang: 'es-MX',
      icons: [],
    });
    expect(manifest.shortcuts.map((atajo) => atajo.url)).toEqual(['/avisos', '/menu', '/eventos']);
  });

  it('el panel lo pide con la sesión de Access (crossorigin="use-credentials")', async () => {
    const html = await (
      await pedir(conAccess, '/', { headers: { 'cf-access-jwt-assertion': await token() } })
    ).text();
    expect(html).toMatch(/<link[^>]*rel="manifest"[^>]*crossorigin="use-credentials"/);
  });
});

describe('Worker compilado', () => {
  it('no trae el atajo de desarrollo (ACCESS_BYPASS)', () => {
    const servidor = join(RAIZ, 'dist/server');
    const archivos = readdirSync(servidor, { recursive: true, encoding: 'utf8' }).filter((archivo) =>
      archivo.endsWith('.mjs'),
    );
    expect(archivos.length).toBeGreaterThan(0);
    for (const archivo of archivos) {
      const codigo = readFileSync(join(servidor, archivo), 'utf8');
      expect(codigo, archivo).not.toContain('ACCESS_BYPASS');
      expect(codigo, archivo).not.toContain('desarrollo@local');
    }
  });
});
