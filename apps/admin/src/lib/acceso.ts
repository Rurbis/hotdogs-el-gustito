import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

/**
 * Acceso al panel con Cloudflare Access (ver docs/decisions/0002-access.md).
 *
 * Access pide el código por correo antes de dejar pasar a alguien y manda la identidad en el JWT
 * de la cabecera Cf-Access-Jwt-Assertion. Aquí se verifica ese JWT (firma, emisor, audiencia y
 * vigencia), como pide la documentación de Cloudflare: si Access se apagara por error, el panel
 * sigue cerrado.
 */

/** Lo que hace falta para verificar el JWT. Llega de los secretos del Worker, no del repo. */
export interface AccessConfig {
  /** https://<equipo>.cloudflareaccess.com: emite los JWT y publica sus llaves. */
  readonly teamDomain: string;
  /** Etiqueta AUD de la aplicación de Access del panel. */
  readonly audience: string;
}

/** Quién está usando el panel. */
export interface Usuario {
  readonly email: string;
}

/** Nombre de la cabecera donde Access manda el JWT. */
export const CABECERA_JWT = 'cf-access-jwt-assertion';

const DOMINIO_EQUIPO = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;

/**
 * Lee la configuración de Access de las variables del Worker.
 * Devuelve null si falta algo o no tiene la forma esperada: el panel queda cerrado.
 */
export function leerConfig(vars: Readonly<Record<string, unknown>>): AccessConfig | null {
  const { ACCESS_TEAM_DOMAIN: dominio, ACCESS_AUD: aud } = vars;
  if (typeof dominio !== 'string' || typeof aud !== 'string') return null;

  const teamDomain = dominio.trim().replace(/\/+$/, '');
  const audience = aud.trim();
  if (!DOMINIO_EQUIPO.test(teamDomain) || !audience) return null;
  return { teamDomain, audience };
}

// Una sola instancia por dominio: jose guarda las llaves en memoria y solo vuelve a pedirlas
// cuando llega un token firmado con una llave nueva (Cloudflare las rota cada cierto tiempo).
const llavesPorDominio = new Map<string, JWTVerifyGetKey>();

function llavesDelEquipo(teamDomain: string): JWTVerifyGetKey {
  let llaves = llavesPorDominio.get(teamDomain);
  if (!llaves) {
    llaves = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', teamDomain));
    llavesPorDominio.set(teamDomain, llaves);
  }
  return llaves;
}

/**
 * Verifica el JWT de Access y devuelve al usuario, o null si no vale por cualquier motivo
 * (no hay, está mal formado, otra llave, otra aplicación, otro equipo, vencido o sin correo).
 * `llaves` solo se cambia en las pruebas.
 */
export async function verificarToken(
  token: string | null,
  config: AccessConfig,
  llaves: JWTVerifyGetKey = llavesDelEquipo(config.teamDomain),
): Promise<Usuario | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, llaves, {
      issuer: config.teamDomain,
      audience: config.audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub', 'email'],
      clockTolerance: 30,
    });
    return typeof payload.email === 'string' && payload.email ? { email: payload.email } : null;
  } catch {
    return null;
  }
}

const LECTURAS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Las escrituras solo valen si vienen del propio panel (cabecera Origin igual a la del panel).
 * Así otra página no puede mandar cambios aprovechando la sesión de Access del navegador.
 */
export function origenValido(request: Request): boolean {
  if (LECTURAS.has(request.method)) return true;
  return request.headers.get('origin') === new URL(request.url).origin;
}

/** Cabeceras de un panel privado: sin caché, sin Google y sin abrirse dentro de otra página. */
const CABECERAS_PRIVADAS: Readonly<Record<string, string>> = {
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-frame-options': 'DENY',
  'content-security-policy': "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
};

/** Copia la respuesta (algunas traen cabeceras inmutables) y le pone las cabeceras privadas. */
export function blindar(respuesta: Response): Response {
  const copia = new Response(respuesta.body, respuesta);
  for (const [nombre, valor] of Object.entries(CABECERAS_PRIVADAS)) copia.headers.set(nombre, valor);
  return copia;
}
