/**
 * Genera public/split-manifest.json per i video spezzati in volumi 7z.
 *
 * La route media non parla 7z a runtime: legge i byte-range indicati dal
 * manifest e li concatena. Il manifest mappa ogni video originale sui volumi
 * `*.7z.001`, `.002`, ... creati con `7z a -v50m -mx0`.
 *
 * Prerequisiti:
 * - `MEDIA_DIR` (o `.env.local` / `.env`) punta alla cartella media;
 * - `7z` nel PATH per leggere la dimensione originale (`7z l -slt`).
 *   Se manca, il manifest resta vuoto e la route usa il fallback legacy.
 *
 * Uso: npm run manifest (agganciato a prebuild)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const SIGNATURE_HEADER = 32;

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const rawLine of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const dotenv = {
  ...readEnvFile(join(process.cwd(), '.env')),
  ...readEnvFile(join(process.cwd(), '.env.local')),
};
const env = (name) => process.env[name] ?? dotenv[name];

const mediaDir = resolve(process.cwd(), env('MEDIA_DIR') ?? 'media');
const outputPath = join(process.cwd(), 'public', 'split-manifest.json');

mkdirSync(dirname(outputPath), { recursive: true });

function writeManifest(entries) {
  writeFileSync(outputPath, JSON.stringify({ version: 1, entries }, null, 2) + '\n');
}

if (!existsSync(mediaDir)) {
  console.log(`split-manifest: MEDIA_DIR non trovata (${mediaDir}), manifest vuoto.`);
  writeManifest({});
  process.exit(0);
}

/** Dimensione del file originale dentro l'archivio 7z. */
function originalSize(archive) {
  try {
    const output = execFileSync('7z', ['l', '-slt', archive], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let currentPath = null;
    for (const line of output.split(/\r?\n/)) {
      if (line.startsWith('Path = ')) {
        currentPath = line.slice('Path = '.length);
        continue;
      }
      if (line.startsWith('Size = ') && currentPath !== null) {
        const size = Number(line.slice('Size = '.length));
        if (Number.isFinite(size) && size > 0) return size;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function volumesFor(firstVolume) {
  const dir = dirname(firstVolume);
  const base = basename(firstVolume).replace(/\.001$/, '');
  const volumes = [];
  for (let index = 1; index <= 999; index += 1) {
    const name = `${base}.${String(index).padStart(3, '0')}`;
    const full = join(dir, name);
    if (!existsSync(full)) break;
    volumes.push({ name, full });
  }
  return volumes;
}

const entries = {};
let scanned = 0;
let skipped = 0;

for (const dirent of readdirSync(mediaDir, { recursive: true, withFileTypes: true })) {
  if (!dirent.isFile() || !dirent.name.endsWith('.7z.001')) continue;
  const firstVolume = join(dirent.parentPath, dirent.name);
  const relativeFirst = relative(mediaDir, firstVolume).split('\\').join('/');
  if (!relativeFirst.includes('/_split/')) continue;

  const totalSize = originalSize(firstVolume);
  if (totalSize === null) {
    skipped += 1;
    continue;
  }

  const volumes = volumesFor(firstVolume);
  let remaining = totalSize;
  const mapped = [];
  for (const [index, volume] of volumes.entries()) {
    if (remaining <= 0) break;
    const volumeSize = readFileSync(volume.full).length;
    const capacity = index === 0 ? volumeSize - SIGNATURE_HEADER : volumeSize;
    if (capacity <= 0) continue;
    const size = Math.min(remaining, capacity);
    mapped.push({
      path: relative(mediaDir, volume.full).split('\\').join('/'),
      offset: index === 0 ? SIGNATURE_HEADER : 0,
      size,
    });
    remaining -= size;
  }

  if (remaining !== 0) {
    skipped += 1;
    continue;
  }

  const key = relativeFirst.replace('/_split/', '/').replace(/\.7z\.001$/, '');
  entries[key] = { totalSize, volumes: mapped };
  scanned += 1;
}

writeManifest(entries);
console.log(
  `split-manifest.json generato: ${scanned} video, ${skipped} saltati (7z assente o layout inatteso).`,
);
