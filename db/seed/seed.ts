/**
 * Llena D1 y R2 con el contenido provisional (npm run seed).
 *
 *   npm run seed                      → base y fotos locales (wrangler dev / astro dev)
 *   npm run seed -- --remote --force  → la base de Cloudflare. Borra lo que haya: solo para arrancar.
 *   npm run seed -- --peor-caso       → la base local con datos extremos (peor-caso.ts), para probar
 *                                       que nada se rompa. `npm run seed` la deja como estaba.
 *
 * Las fotos reales viven fuera del repo, en design/_ref/v2. Si no están (por ejemplo, en un
 * clon del repo público), se suben imágenes de demostración en SVG con el mismo nombre.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { TARJETA, fondoDeTarjeta } from '../../packages/shared/src/compartir.ts';
import { ANCHO_COMPARTIR, ICON_SIZES, mediaWidths, variantKey } from '../../packages/shared/src/media.ts';
import { getLocalTime } from '../../packages/shared/src/schedule.ts';
import { seedData } from './data.ts';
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
const target = remote ? '--remote' : '--local';
const extremo = args.includes('--peor-caso');
if (extremo && remote) {
  console.error('El peor caso es solo para la base local: nunca va a Cloudflare.');
  process.exit(1);
}
const data = extremo ? peorCaso : seedData;

const wranglerBin = join(
  dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),
  'bin/wrangler.js',
);
const wrangler = (...wranglerArgs: string[]) =>
  execFileSync(process.execPath, [wranglerBin, ...wranglerArgs], {
    cwd: WEB,
    stdio: ['ignore', 'ignore', 'inherit'],
  });

const escapeXml = (value: string) => value.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Imagen de demostración con los colores de la marca y el texto de la foto. */
function demoSvg(label: string, width: number, height: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="100%" height="100%" fill="#f88f21"/>
<circle cx="50%" cy="45%" r="${Math.min(width, height) / 4}" fill="#4a1003" opacity=".18"/>
<text x="50%" y="88%" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(width / 16)}" fill="#4a1003">${escapeXml(label)}</text>
</svg>`;
}

const workDir = mkdtempSync(join(tmpdir(), 'gustito-seed-'));
const uploads = new Map<string, { path: string; contentType: string; bytes: number }>();
let demos = 0;

const files = [
  { file: data.business.logoFile, label: 'Logo', width: 480, height: 480 },
  ...data.media.map((m) => ({
    file: m.file,
    label: m.caption ?? m.alt,
    width: m.width,
    height: m.height,
  })),
];
for (const { file, label, width, height } of files) {
  const photo = join(PHOTOS, `${file}.webp`);
  if (existsSync(photo)) {
    uploads.set(file, { path: photo, contentType: 'image/webp', bytes: statSync(photo).size });
  } else {
    const path = join(workDir, `${file}.svg`);
    writeFileSync(path, demoSvg(label, width, height));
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

const sqlPath = join(workDir, 'seed.sql');
writeFileSync(
  sqlPath,
  buildSeedSql(data, (file) => {
    const upload = uploads.get(file);
    if (!upload) throw new Error(`Falta el archivo ${file}`);
    return { contentType: upload.contentType, bytes: upload.bytes };
  }) + (extremo ? sqlPeorCaso(getLocalTime(new Date()).date) : ''),
);

console.log(
  `Base ${DATABASE} (${remote ? 'Cloudflare' : 'local'}): ${readFileSync(sqlPath, 'utf8').split('\n').length} líneas de SQL…`,
);
wrangler('d1', 'execute', DATABASE, target, '--file', sqlPath, '--yes');

console.log(
  `Fotos a R2 ${BUCKET}: ${uploads.size} (${demos} de demostración) y ${variants.length} tamaños chicos…`,
);
const objects = [...[...uploads].map(([file, upload]) => ({ key: seedKey(file), ...upload })), ...variants];
for (const { key, path, contentType } of objects) {
  wrangler('r2', 'object', 'put', `${BUCKET}/${key}`, '--file', path, '--content-type', contentType, target);
}

console.log('Listo.');
