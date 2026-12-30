/**
 * Abre el sitio y el panel YA COMPILADOS (los mismos archivos que se publican) sobre una base nueva
 * con dibujos de demostración. Lo usan Playwright y Lighthouse; nunca toca Cloudflare.
 *
 *   node e2e/servidores.ts                → el sitio como está hoy (sin indexar) y el panel
 *   node e2e/servidores.ts --lanzamiento  → solo el sitio, abierto a los buscadores, para medir el SEO
 *
 * El panel pide su JWT de Cloudflare Access como en producción: aquí se firma uno con llaves de un
 * solo uso, y las llaves públicas se contestan en `outboundService`, como en apps/admin/test.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { unstable_startWorker } from 'wrangler';
import { ESTADO, PANEL, PASE, SITIO } from './direcciones.ts';

const RAIZ = join(import.meta.dirname, '..');
const EQUIPO = 'https://prueba.cloudflareaccess.com';
const AUD = 'e'.repeat(64);
const lanzamiento = process.argv.includes('--lanzamiento');

const texto = (value: string) => ({ type: 'plain_text' as const, value });

function configDe(app: 'web' | 'admin'): string {
  const config = join(RAIZ, 'apps', app, 'dist/server/wrangler.json');
  if (!existsSync(config)) {
    console.error(`Falta compilar apps/${app}: corre \`npm run build\` primero.`);
    process.exit(1);
  }
  return config;
}

function abrir(
  app: 'web' | 'admin',
  direccion: string,
  variables: Record<string, string>,
  afuera: (request: { url: string }) => Response = () =>
    new Response('sin red en la prueba', { status: 502 }),
) {
  return unstable_startWorker({
    config: configDe(app),
    bindings: Object.fromEntries(Object.entries(variables).map(([nombre, v]) => [nombre, texto(v)])),
    dev: {
      server: { hostname: 'localhost', port: Number(new URL(direccion).port) },
      inspector: false,
      persist: ESTADO,
      watch: false,
      logLevel: 'error',
      outboundService: afuera,
    },
  });
}

/**
 * Espera a que el Worker ya haya leído la base. Los dos usan el mismo archivo de SQLite: si se abren a
 * la vez recién llenado, uno lo encuentra ocupado y se cae. Uno por uno no pasa.
 */
async function yaLeyoLaBase(direccion: string, headers: Record<string, string> = {}) {
  const respuesta = await fetch(direccion, { headers });
  await respuesta.arrayBuffer();
  if (!respuesta.ok) throw new Error(`${direccion} contestó ${respuesta.status}`);
}

rmSync(ESTADO, { recursive: true, force: true });
mkdirSync(ESTADO, { recursive: true });
execFileSync(process.execPath, [join(RAIZ, 'db/seed/seed.ts'), '--demo', '--persist-to', ESTADO], {
  cwd: RAIZ,
  stdio: 'inherit',
});

const abiertos: Awaited<ReturnType<typeof abrir>>[] = [];

if (!lanzamiento) {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const llaves = { keys: [{ ...(await exportJWK(publicKey)), kid: 'e2e', alg: 'RS256', use: 'sig' }] };
  const pase = await new SignJWT({ email: 'dueno@ejemplo.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'e2e' })
    .setSubject('e2e')
    .setIssuer(EQUIPO)
    .setAudience(AUD)
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(privateKey);
  writeFileSync(PASE, pase);

  const panel = await abrir(
    'admin',
    PANEL,
    { SITIO_URL: SITIO, ACCESS_TEAM_DOMAIN: EQUIPO, ACCESS_AUD: AUD },
    ({ url }) =>
      url === `${EQUIPO}/cdn-cgi/access/certs` ? Response.json(llaves) : new Response(null, { status: 502 }),
  );
  await panel.ready;
  await yaLeyoLaBase(`${PANEL}/api/negocio`, { 'cf-access-jwt-assertion': pase });
  abiertos.push(panel);
}

const sitio = await abrir('web', SITIO, { SITIO_URL: SITIO, INDEXAR: lanzamiento ? 'si' : 'no' });
await sitio.ready;
await yaLeyoLaBase(SITIO);
abiertos.push(sitio);
console.log(`Listo: ${SITIO}${lanzamiento ? ' (abierto a los buscadores)' : ` y ${PANEL}`}`);

async function cerrar() {
  await Promise.all(abiertos.map((worker) => worker.dispose()));
  process.exit(0);
}
process.on('SIGINT', () => void cerrar());
process.on('SIGTERM', () => void cerrar());
