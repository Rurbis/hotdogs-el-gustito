/**
 * Llena D1 y R2 con el contenido provisional (npm run seed).
 *
 *   npm run seed                      → base y fotos locales (wrangler dev / astro dev)
 *   npm run seed -- --remote --force  → la base de Cloudflare. Borra lo que haya: solo para arrancar.
 *   npm run seed -- --peor-caso       → la base local con datos extremos (peor-caso.ts), para probar
 *                                       que nada se rompa. `npm run seed` la deja como estaba.
 *   npm run seed -- --demo            → la base local con dibujos, aunque estén las fotos reales.
 *   … --persist-to <carpeta>          → otra base local (la usan las pruebas de e2e/).
 *
 * En local crea las tablas si faltan: en un clon nuevo basta con `npm run seed`.
 *
 * Las fotos reales viven fuera del repo, en design/_ref/v2. Si no están (por ejemplo, en un
 * clon del repo público), se suben dibujos de demostración con el mismo nombre (demo.ts).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { getPlatformProxy } from 'wrangler';
import { TARJETA, fondoDeTarjeta } from '../../packages/shared/src/compartir.ts';
import { ANCHO_COMPARTIR, ICON_SIZES, mediaWidths, variantKey } from '../../packages/shared/src/media.ts';
import { getLocalTime } from '../../packages/shared/src/schedule.ts';
import { seedData } from './data.ts';
import { fotoDeDemo, logoDeDemo } from './demo.ts';
import { peorCaso, sqlPeorCaso } from './peor-caso.ts';
import { buildSeedSql, seedKey } from './sql.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const WEB = join(ROOT, 'apps/web');
const PHOTOS = join(ROOT, 'design/_ref/v2');
const DATABASE = 'gustito-db';
const BUCKET = 'gustito-media';

const args = process.argv.slice(2);
const remote = args.includes('--remote');
if (remote && !args.includes('--force')) {
  console.error(
    'Esto borra y reescribe la base de Cloudflare. Si es lo que quieres: npm run seed -- --remote --force',
  );
  process.exit(1);
}
const extremo = args.includes('--peor-caso');
if (extremo && remote) {
  console.error('El peor caso es solo para la base local: nunca va a Cloudflare.');
  process.exit(1);
}
const data = extremo ? peorCaso : seedData;
const soloDemo = args.includes('--demo');
if (soloDemo && remote) {
  console.error('Los dibujos de demostración son solo para la base local.');
  process.exit(1);
}
const carpeta = args.includes('--persist-to') ? args[args.indexOf('--persist-to') + 1] : undefined;
const ESTADO = carpeta ? resolve(carpeta) : join(WEB, '.wrangler/state');

const wranglerBin = join(
  dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),
  'bin/wrangler.js',
);
const wrangler = (...wranglerArgs: string[]) =>
  execFileSync(process.execPath, [wranglerBin, ...wranglerArgs], {
    cwd: WEB,
    stdio: ['ignore', 'ignore', 'inherit'],
  });

/** Lo único que se usa del R2 local. */
interface CubetaLocal {
  put(key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
}

const workDir = mkdtempSync(join(tmpdir(), 'gustito-seed-'));
const uploads = new Map<string, { path: string; contentType: string; bytes: number }>();
let demos = 0;

const recortes = new Set(
  Object.values(data.menuPhotos)
    .filter((foto) => foto.cutout)
    .map((foto) => foto.file),
);
const files = [
  { file: data.business.logoFile, width: 480, height: 480 },
  ...data.media.map(({ file, width, height }) => ({ file, width, height })),
];
for (const [turno, { file, width, height }] of files.entries()) {
  const photo = join(PHOTOS, `${file}.webp`);
  if (!soloDemo && existsSync(photo)) {
    uploads.set(file, { path: photo, contentType: 'image/webp', bytes: statSync(photo).size });
  } else {
    const path = join(workDir, `${file}.svg`);
    const medida = { width, height };
    writeFileSync(
      path,
      file === data.business.logoFile ? logoDeDemo(medida) : fotoDeDemo(medida, turno, recortes.has(file)),
    );
    uploads.set(file, { path, contentType: 'image/svg+xml', bytes: statSync(path).size });
    demos++;
  }
}

// Los tamaños más chicos de cada foto real (`seed/<foto>@<ancho>`) para el srcset. Las imágenes de
// demostración no los necesitan: si falta un tamaño, /media sirve el original.
const variants: { key: string; path: string; contentType: string }[] = [];
for (const media of data.media) {
  const upload = uploads.get(media.file);
  if (upload?.contentType !== 'image/webp') continue;
  for (const width of mediaWidths(media.width).slice(0, -1)) {
    const path = join(workDir, `${media.file}@${width}.webp`);
    await sharp(upload.path).resize({ width }).webp({ quality: 78 }).toFile(path);
    variants.push({ key: variantKey(seedKey(media.file), width), path, contentType: 'image/webp' });
    // media.bytes cuenta todos los tamaños, como al subir desde el panel (tope de 2 GB).
    upload.bytes += statSync(path).size;
  }
}

// Los íconos del logo (pestaña, iPhone y Android), como los saca el panel al subir uno nuevo:
// PNG cuadrados; el del iPhone con fondo naranja y margen, porque iOS pinta de negro lo transparente.
const logo = uploads.get(data.business.logoFile);
if (logo) {
  for (const size of ICON_SIZES) {
    const margin = size === 180 ? 14 : 0;
    const inner = await sharp(logo.path)
      .resize(size - margin * 2, size - margin * 2, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    const icon = margin
      ? sharp(inner)
          .extend({ top: margin, bottom: margin, left: margin, right: margin, background: '#f88f21' })
          .flatten({ background: '#f88f21' })
      : sharp(inner);
    const path = join(workDir, `logo@${size}.png`);
    // Con paleta: igual a la vista y pesa la cuarta parte (el de 512 baja de 330 a 84 KB).
    await icon.png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 }).toFile(path);
    variants.push({
      key: variantKey(seedKey(data.business.logoFile), size),
      path,
      contentType: 'image/png',
    });
  }

  // La imagen para compartir el link, igual que la que arma el panel (lib/logo.ts).
  const { x, y, lado } = TARJETA.logo;
  const encima = await sharp(logo.path)
    .resize(lado, lado, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const path = join(workDir, 'logo-compartir.jpg');
  await sharp(Buffer.from(fondoDeTarjeta()))
    .composite([{ input: encima, left: x, top: y }])
    .flatten({ background: '#f88f21' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path);
  variants.push({
    key: variantKey(seedKey(data.business.logoFile), ANCHO_COMPARTIR),
    path,
    contentType: 'image/jpeg',
  });
}

// Un dibujo no lleva el crédito del fotógrafo.
const sinCreditosAjenos = {
  ...data,
  media: data.media.map((m) =>
    uploads.get(m.file)?.contentType === 'image/svg+xml' ? { ...m, credit: null } : m,
  ),
};

const sqlPath = join(workDir, 'seed.sql');
writeFileSync(
  sqlPath,
  buildSeedSql(sinCreditosAjenos, (file) => {
    const upload = uploads.get(file);
    if (!upload) throw new Error(`Falta el archivo ${file}`);
    return { contentType: upload.contentType, bytes: upload.bytes };
  }) + (extremo ? sqlPeorCaso(getLocalTime(new Date()).date) : ''),
);

console.log(
  `Base ${DATABASE} (${remote ? 'Cloudflare' : 'local'}): ${readFileSync(sqlPath, 'utf8').split('\n').length} líneas de SQL…`,
);
const target = remote ? ['--remote'] : ['--local', '--persist-to', ESTADO];
if (!remote) wrangler('d1', 'migrations', 'apply', DATABASE, ...target);
wrangler('d1', 'execute', DATABASE, ...target, '--file', sqlPath, '--yes');

console.log(
  `Fotos a R2 ${BUCKET}: ${uploads.size} (${demos} de demostración) y ${variants.length} tamaños chicos…`,
);
const objects = [...[...uploads].map(([file, upload]) => ({ key: seedKey(file), ...upload })), ...variants];
if (remote) {
  for (const { key, path, contentType } of objects) {
    wrangler(
      ...['r2', 'object', 'put', `${BUCKET}/${key}`, '--file', path],
      ...['--content-type', contentType, '--remote'],
    );
  }
} else {
  // En local se escribe directo en el R2 de Miniflare: abrir Wrangler por cada archivo tarda un segundo.
  const { env, dispose } = await getPlatformProxy<{ MEDIA: CubetaLocal }>({
    configPath: join(WEB, 'wrangler.jsonc'),
    persist: { path: join(ESTADO, 'v3') },
  });
  for (const { key, path, contentType } of objects) {
    await env.MEDIA.put(key, new Uint8Array(readFileSync(path)), { httpMetadata: { contentType } });
  }
  await dispose();
}

console.log('Listo.');
