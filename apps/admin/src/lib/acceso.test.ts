import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { blindar, leerConfig, origenValido, verificarToken, type AccessConfig } from './acceso';

const config: AccessConfig = {
  teamDomain: 'https://prueba.cloudflareaccess.com',
  audience: 'a'.repeat(64),
};

// Un par de llaves propio hace de Cloudflare Access: firmamos tokens como lo haría el equipo.
let llavePrivada: CryptoKey;
let llaves: JWTVerifyGetKey;
let llavesAjenas: JWTVerifyGetKey;

beforeAll(async () => {
  const par = await generateKeyPair('RS256', { extractable: true });
  llavePrivada = par.privateKey;
  llaves = createLocalJWKSet({ keys: [{ ...(await exportJWK(par.publicKey)), kid: 'k1', alg: 'RS256' }] });
  const otro = await generateKeyPair('RS256', { extractable: true });
  llavesAjenas = createLocalJWKSet({
    keys: [{ ...(await exportJWK(otro.publicKey)), kid: 'k1', alg: 'RS256' }],
  });
});

interface Opciones {
  email?: string | null;
  aud?: string;
  iss?: string;
  expira?: string | number;
}

function firmar({
  email = 'dueno@ejemplo.com',
  aud = config.audience,
  iss = config.teamDomain,
  expira = '10m',
}: Opciones = {}) {
  const claims = email === null ? {} : { email };
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject('usuario-1')
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(expira)
    .sign(llavePrivada);
}

describe('leerConfig', () => {
  it('acepta el dominio del equipo y la etiqueta AUD', () => {
    expect(leerConfig({ ACCESS_TEAM_DOMAIN: config.teamDomain, ACCESS_AUD: config.audience })).toEqual(
      config,
    );
  });

  it('limpia espacios y la diagonal final que se cuelan al pegar', () => {
    expect(
      leerConfig({
        ACCESS_TEAM_DOMAIN: ' https://prueba.cloudflareaccess.com/ ',
        ACCESS_AUD: ` ${config.audience}\n`,
      }),
    ).toEqual(config);
  });

  it.each([
    ['sin nada', {}],
    ['sin AUD', { ACCESS_TEAM_DOMAIN: config.teamDomain }],
    ['sin dominio', { ACCESS_AUD: config.audience }],
    ['AUD vacía', { ACCESS_TEAM_DOMAIN: config.teamDomain, ACCESS_AUD: '   ' }],
    [
      'dominio con http',
      { ACCESS_TEAM_DOMAIN: 'http://prueba.cloudflareaccess.com', ACCESS_AUD: config.audience },
    ],
    ['dominio ajeno', { ACCESS_TEAM_DOMAIN: 'https://prueba.ejemplo.com', ACCESS_AUD: config.audience }],
    [
      'dominio con ruta',
      { ACCESS_TEAM_DOMAIN: 'https://prueba.cloudflareaccess.com/x', ACCESS_AUD: config.audience },
    ],
    ['valores que no son texto', { ACCESS_TEAM_DOMAIN: 1, ACCESS_AUD: true }],
  ])('queda cerrado (null) %s', (_caso, vars) => {
    expect(leerConfig(vars)).toBeNull();
  });
});

describe('verificarToken', () => {
  it('devuelve el correo de un token válido', async () => {
    await expect(verificarToken(await firmar(), config, llaves)).resolves.toEqual({
      email: 'dueno@ejemplo.com',
    });
  });

  it('rechaza la falta de token', async () => {
    await expect(verificarToken(null, config, llaves)).resolves.toBeNull();
    await expect(verificarToken('', config, llaves)).resolves.toBeNull();
  });

  it('rechaza basura', async () => {
    await expect(verificarToken('no.es.jwt', config, llaves)).resolves.toBeNull();
  });

  it('rechaza un token firmado con otra llave', async () => {
    await expect(verificarToken(await firmar(), config, llavesAjenas)).resolves.toBeNull();
  });

  it('rechaza un token de otra aplicación (AUD distinta)', async () => {
    await expect(verificarToken(await firmar({ aud: 'b'.repeat(64) }), config, llaves)).resolves.toBeNull();
  });

  it('rechaza un token de otro equipo (emisor distinto)', async () => {
    const ajeno = await firmar({ iss: 'https://otro.cloudflareaccess.com' });
    await expect(verificarToken(ajeno, config, llaves)).resolves.toBeNull();
  });

  it('rechaza un token vencido', async () => {
    const vencido = await firmar({ expira: Math.floor(Date.now() / 1000) - 120 });
    await expect(verificarToken(vencido, config, llaves)).resolves.toBeNull();
  });

  it('rechaza un token sin correo (por ejemplo, de un token de servicio)', async () => {
    await expect(verificarToken(await firmar({ email: null }), config, llaves)).resolves.toBeNull();
  });

  it('rechaza un token sin firma (alg none)', async () => {
    const [, cuerpo] = (await firmar()).split('.');
    const cabecera = btoa(JSON.stringify({ alg: 'none' })).replace(/=+$/, '');
    await expect(verificarToken(`${cabecera}.${cuerpo}.`, config, llaves)).resolves.toBeNull();
  });
});

describe('origenValido', () => {
  const url = 'https://gustito-admin.ejemplo.dev/api/menu';

  it('deja pasar lecturas sin revisar el origen', () => {
    expect(origenValido(new Request(url))).toBe(true);
    expect(origenValido(new Request(url, { method: 'HEAD' }))).toBe(true);
  });

  it('acepta escrituras desde el mismo panel', () => {
    const request = new Request(url, {
      method: 'POST',
      headers: { origin: 'https://gustito-admin.ejemplo.dev' },
    });
    expect(origenValido(request)).toBe(true);
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('rechaza %s desde otro sitio o sin origen', (method) => {
    expect(origenValido(new Request(url, { method, headers: { origin: 'https://malo.ejemplo.com' } }))).toBe(
      false,
    );
    expect(origenValido(new Request(url, { method }))).toBe(false);
  });
});

describe('blindar', () => {
  it('pone las cabeceras de un panel privado sin perder las de la respuesta', async () => {
    const respuesta = blindar(
      new Response('hola', { status: 201, headers: { 'content-type': 'text/plain' } }),
    );
    expect(respuesta.status).toBe(201);
    expect(await respuesta.text()).toBe('hola');
    expect(Object.fromEntries(respuesta.headers)).toMatchObject({
      'content-type': 'text/plain',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    });
    expect(respuesta.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  });

  it('funciona con respuestas de cabeceras inmutables (redirecciones)', () => {
    const respuesta = blindar(Response.redirect('https://gustito-admin.ejemplo.dev/', 302));
    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get('location')).toBe('https://gustito-admin.ejemplo.dev/');
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
  });
});
