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
}

const pedir = (worker: Worker, ruta: string, { method = 'GET', headers = {} }: Pedido = {}) =>
  worker.fetch(`${PANEL}${ruta}`, { method, headers, redirect: 'manual' });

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
