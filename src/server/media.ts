import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Servizio media.
 *
 * Ordine di risoluzione:
 * 1. `split-manifest.json` → volumi 7z (`*.7z.001`, …) con i byte-range già
 *    calcolati in build;
 * 2. layout legacy `<corso>/_split/<cartella>/<video>_parts/<video>.mp4.partNNN`;
 * 3. file intero;
 * 4. fallback GitHub raw (repo `MEDIA_GH_REPO`, ref `MEDIA_GH_REF`).
 *
 * Ogni sorgente è descritta come una sequenza di slice contigue: il range
 * richiesto viene mappato sulle slice e streammato senza bufferizzare il
 * file. I volumi 7z sono creati con `-mx0` (store), quindi i byte del video
 * stanno subito dopo l'header di 32 byte del primo volume.
 */

export interface MediaRequestInput {
  readonly relPath: string;
  readonly rangeHeader: string | null;
  readonly method: string;
}

export interface MediaSlice {
  /** Percorso assoluto (fs) o relativo alla radice media (GitHub). */
  readonly ref: string;
  /** Offset dei dati del video dentro il file referenziato. */
  readonly offset: number;
  /** Byte del video contenuti nel file referenziato. */
  readonly size: number;
}

export interface MediaSource {
  readonly location: 'fs' | 'github';
  readonly totalSize: number;
  readonly slices: readonly MediaSlice[];
}

interface ManifestVolume {
  readonly path: string;
  readonly offset: number;
  readonly size: number;
}

interface ManifestEntry {
  readonly totalSize: number;
  readonly volumes: readonly ManifestVolume[];
}

interface SplitManifest {
  readonly version: number;
  readonly entries: Readonly<Record<string, ManifestEntry>>;
}

interface GhEntry {
  readonly name: string;
  readonly path: string;
  readonly type: 'file' | 'dir';
  readonly size: number;
}

const SIGNATURE_HEADER = 32;
const TRUNCATED_STEM = 36;
const PART_PATTERN = /\.part\d+$/;

// ── ambiente ──────────────────────────────────────────────────────────

function env(name: string): string | null {
  const value = process.env[name];
  return value === undefined || value === '' ? null : value;
}

function mediaRoot(): string {
  return resolve(process.cwd(), env('MEDIA_DIR') ?? 'media');
}

function githubRepo(): string {
  return env('MEDIA_GH_REPO') ?? 'OtterCloud00/Canopy';
}

function githubRef(): string {
  return env('MEDIA_GH_REF') ?? 'main';
}

function hasGithub(): boolean {
  return env('MEDIA_GH_REPO') !== null || env('GH_TOKEN') !== null;
}

function ghHeaders(range?: string): Record<string, string> {
  const headers: Record<string, string> = { 'user-agent': 'orchard-media' };
  const token = env('GH_TOKEN');
  if (token !== null) headers['authorization'] = `Bearer ${token}`;
  if (range !== undefined) headers['range'] = range;
  return headers;
}

function encodePath(relPath: string): string {
  return relPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function rawUrl(relPath: string): string {
  return `https://raw.githubusercontent.com/${githubRepo()}/${githubRef()}/${encodePath(relPath)}`;
}

// ── path ──────────────────────────────────────────────────────────────

/**
 * Decodifica i segmenti di un percorso media e rifiuta traversal e path
 * vuoti. Restituisce `null` quando il percorso non è servibile.
 */
export function decodeMediaPath(raw: string): string | null {
  const segments = raw.split('/').filter((segment) => segment !== '');
  const decoded: string[] = [];

  for (const segment of segments) {
    let value: string;
    try {
      value = decodeURIComponent(segment);
    } catch {
      value = segment;
    }
    if (value === '' || value === '.' || value === '..') return null;
    if (value.includes('/') || value.includes('\\')) return null;
    decoded.push(value);
  }

  return decoded.length === 0 ? null : decoded.join('/');
}

interface RelParts {
  readonly dir: string;
  readonly file: string;
  readonly stem: string;
}

function relParts(relPath: string): RelParts | null {
  const index = relPath.lastIndexOf('/');
  if (index <= 0) return null;
  const file = relPath.slice(index + 1);
  if (file === '') return null;
  const dot = file.lastIndexOf('.');
  return {
    dir: relPath.slice(0, index),
    file,
    stem: dot > 0 ? file.slice(0, dot) : file,
  };
}

/** Nome accorciato secondo la convenzione Canopy (36 caratteri). */
function truncateStem(stem: string): string {
  return stem.trim().slice(0, TRUNCATED_STEM).trimEnd().toLowerCase();
}

interface LegacyLayout {
  readonly dir: string;
  readonly wanted: string;
}

function legacyLayout(relPath: string): LegacyLayout | null {
  const parts = relParts(relPath);
  if (parts === null) return null;
  const segments = parts.dir.split('/');
  const course = segments[0];
  if (course === undefined || segments.length < 2) return null;
  const folder = segments.slice(1).join('/');
  return {
    dir: `${course}/_split/${folder}`,
    wanted: truncateStem(parts.stem),
  };
}

// ── manifest ──────────────────────────────────────────────────────────

let manifestCache: SplitManifest | null | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function readVolume(value: unknown): ManifestVolume | null {
  if (!isRecord(value)) return null;
  const path = value['path'];
  const offset = asNumber(value['offset']);
  const size = asNumber(value['size']);
  if (typeof path !== 'string' || path === '' || offset === null || size === null) return null;
  return { path, offset, size };
}

function readEntry(value: unknown): ManifestEntry | null {
  if (!isRecord(value)) return null;
  const totalSize = asNumber(value['totalSize']);
  const volumes = value['volumes'];
  if (totalSize === null || !Array.isArray(volumes)) return null;
  const parsed = volumes.map(readVolume);
  if (parsed.some((volume) => volume === null)) return null;
  return {
    totalSize,
    volumes: parsed.filter((volume): volume is ManifestVolume => volume !== null),
  };
}

function readManifest(value: unknown): SplitManifest | null {
  if (!isRecord(value) || !isRecord(value['entries'])) return null;
  const entries: Record<string, ManifestEntry> = {};
  for (const [key, raw] of Object.entries(value['entries'])) {
    const entry = readEntry(raw);
    if (entry !== null && entry.volumes.length > 0) entries[key] = entry;
  }
  return { version: asNumber(value['version']) ?? 1, entries };
}

function loadManifest(): SplitManifest | null {
  if (manifestCache !== undefined) return manifestCache;

  const candidates = [
    env('SPLIT_MANIFEST'),
    join(process.cwd(), 'public', 'split-manifest.json'),
    join(process.cwd(), 'dist', 'analog', 'public', 'split-manifest.json'),
  ].filter((candidate): candidate is string => candidate !== null);

  for (const candidate of candidates) {
    try {
      manifestCache = readManifest(JSON.parse(readFileSync(candidate, 'utf8')) as unknown);
      if (manifestCache !== null) return manifestCache;
    } catch {
      // manifest assente o corrotto: si prova il candidato successivo
    }
  }

  manifestCache = null;
  return manifestCache;
}

function findManifestEntry(entries: Readonly<Record<string, ManifestEntry>>, relPath: string): ManifestEntry | null {
  const exact = entries[relPath];
  if (exact !== undefined) return exact;

  const target = relParts(relPath);
  if (target === null) return null;
  const wanted = truncateStem(target.stem);

  for (const [key, entry] of Object.entries(entries)) {
    const other = relParts(key);
    if (other === null) continue;
    if (other.dir.toLowerCase() !== target.dir.toLowerCase()) continue;
    if (truncateStem(other.stem) === wanted) return entry;
  }

  return null;
}

// ── GitHub ────────────────────────────────────────────────────────────

async function ghHeadSize(relPath: string): Promise<number | null> {
  try {
    const response = await fetch(rawUrl(relPath), { method: 'HEAD', headers: ghHeaders() });
    if (!response.ok) return null;
    const length = response.headers.get('content-length');
    const size = length === null ? Number.NaN : Number(length);
    return Number.isFinite(size) ? size : null;
  } catch {
    return null;
  }
}

function isGhEntry(value: unknown): value is GhEntry {
  if (!isRecord(value)) return false;
  const name = value['name'];
  const path = value['path'];
  const type = value['type'];
  const size = value['size'];
  return (
    typeof name === 'string' &&
    typeof path === 'string' &&
    (type === 'file' || type === 'dir') &&
    typeof size === 'number'
  );
}

async function ghList(relDir: string): Promise<readonly GhEntry[]> {
  try {
    const url = `https://api.github.com/repos/${githubRepo()}/contents/${encodePath(relDir)}?ref=${encodeURIComponent(githubRef())}`;
    const response = await fetch(url, { headers: ghHeaders() });
    if (!response.ok) return [];
    const data = (await response.json()) as unknown;
    return Array.isArray(data) ? data.filter(isGhEntry) : [];
  } catch {
    return [];
  }
}

// ── sorgenti ──────────────────────────────────────────────────────────

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function slicesFromManifest(entry: ManifestEntry, root: string | null): readonly MediaSlice[] {
  return entry.volumes.map((volume) => ({
    ref: root === null ? volume.path : join(root, volume.path),
    offset: volume.offset,
    size: volume.size,
  }));
}

async function manifestSource(relPath: string): Promise<MediaSource | null> {
  const manifest = loadManifest();
  if (manifest === null) return null;

  const entry = findManifestEntry(manifest.entries, relPath);
  if (entry === null) return null;

  const first = entry.volumes[0];
  if (first === undefined) return null;

  const root = mediaRoot();
  if (isFile(join(root, first.path))) {
    return {
      location: 'fs',
      totalSize: entry.totalSize,
      slices: slicesFromManifest(entry, root),
    };
  }

  if (!hasGithub()) return null;
  if ((await ghHeadSize(first.path)) === null) return null;

  return {
    location: 'github',
    totalSize: entry.totalSize,
    slices: slicesFromManifest(entry, null),
  };
}

function legacySourceFs(relPath: string): MediaSource | null {
  const layout = legacyLayout(relPath);
  if (layout === null) return null;

  const dirAbs = join(mediaRoot(), layout.dir);
  let entries: Dirent[];
  try {
    entries = readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return null;
  }

  const partsDir = entries.find(
    (entry) =>
      entry.isDirectory() &&
      entry.name.endsWith('_parts') &&
      truncateStem(entry.name.slice(0, -'_parts'.length)) === layout.wanted,
  );
  if (partsDir === undefined) return null;

  const partsAbs = join(dirAbs, partsDir.name);
  let names: string[];
  try {
    names = readdirSync(partsAbs).filter((name) => PART_PATTERN.test(name)).sort();
  } catch {
    return null;
  }
  if (names.length === 0) return null;

  const slices: MediaSlice[] = [];
  let totalSize = 0;
  for (const name of names) {
    const abs = join(partsAbs, name);
    try {
      const size = statSync(abs).size;
      if (size <= 0) continue;
      slices.push({ ref: abs, offset: 0, size });
      totalSize += size;
    } catch {
      // parte illeggibile: la concatenazione sarebbe incompleta
      return null;
    }
  }

  return slices.length === 0 ? null : { location: 'fs', totalSize, slices };
}

async function legacySourceGithub(relPath: string): Promise<MediaSource | null> {
  if (!hasGithub()) return null;
  const layout = legacyLayout(relPath);
  if (layout === null) return null;

  const entries = await ghList(layout.dir);
  const partsDir = entries.find(
    (entry) =>
      entry.type === 'dir' &&
      entry.name.endsWith('_parts') &&
      truncateStem(entry.name.slice(0, -'_parts'.length)) === layout.wanted,
  );
  if (partsDir === undefined) return null;

  const files = (await ghList(partsDir.path))
    .filter((entry) => entry.type === 'file' && PART_PATTERN.test(entry.name))
    .sort((left, right) => left.name.localeCompare(right.name));
  if (files.length === 0) return null;

  const slices: MediaSlice[] = [];
  let totalSize = 0;
  for (const file of files) {
    if (file.size <= 0) continue;
    slices.push({ ref: file.path, offset: 0, size: file.size });
    totalSize += file.size;
  }

  return slices.length === 0 ? null : { location: 'github', totalSize, slices };
}

async function exactSource(relPath: string): Promise<MediaSource | null> {
  const abs = join(mediaRoot(), relPath);
  if (isFile(abs)) {
    const size = statSync(abs).size;
    return {
      location: 'fs',
      totalSize: size,
      slices: [{ ref: abs, offset: 0, size }],
    };
  }

  if (!hasGithub()) return null;
  const size = await ghHeadSize(relPath);
  if (size === null) return null;
  return {
    location: 'github',
    totalSize: size,
    slices: [{ ref: relPath, offset: 0, size }],
  };
}

export async function getMediaSource(relPath: string): Promise<MediaSource | null> {
  return (
    (await manifestSource(relPath)) ??
    legacySourceFs(relPath) ??
    (await exactSource(relPath)) ??
    (await legacySourceGithub(relPath)) ??
    null
  );
}

// ── range e streaming ─────────────────────────────────────────────────

export type ParsedRange =
  | { readonly kind: 'none' }
  | { readonly kind: 'ok'; readonly start: number; readonly end: number }
  | { readonly kind: 'invalid' };

export function parseRange(header: string | null, total: number): ParsedRange {
  if (header === null) return { kind: 'none' };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  const first = match?.[1] ?? '';
  const second = match?.[2] ?? '';
  if (match === null || (first === '' && second === '')) return { kind: 'invalid' };

  let start: number;
  let end: number;
  if (first === '') {
    const suffix = Number(second);
    if (suffix === 0) return { kind: 'invalid' };
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(first);
    end = second === '' ? total - 1 : Math.min(total - 1, Number(second));
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return { kind: 'invalid' };
  if (start > end || start >= total) return { kind: 'invalid' };
  return { kind: 'ok', start, end };
}

interface StreamSlice {
  readonly ref: string;
  readonly start: number;
  readonly end: number;
}

function streamSlices(source: MediaSource, start: number, end: number): readonly StreamSlice[] {
  const output: StreamSlice[] = [];
  let filePosition = 0;

  for (const slice of source.slices) {
    const sliceStart = filePosition;
    const sliceEnd = filePosition + slice.size;
    const from = Math.max(start, sliceStart);
    const to = Math.min(end + 1, sliceEnd);

    if (to > from) {
      output.push({
        ref: slice.ref,
        start: slice.offset + (from - sliceStart),
        end: slice.offset + (to - sliceStart) - 1,
      });
    }

    filePosition = sliceEnd;
    if (filePosition > end) break;
  }

  return output;
}

function readableFromGenerator(generator: AsyncGenerator<Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await generator.next();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await generator.return(undefined as never).catch(() => undefined);
    },
  });
}

async function* streamSource(source: MediaSource, slices: readonly StreamSlice[]): AsyncGenerator<Uint8Array> {
  if (source.location === 'fs') {
    for (const slice of slices) {
      const stream = createReadStream(slice.ref, { start: slice.start, end: slice.end });
      for await (const chunk of stream) {
        yield chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      }
    }
    return;
  }

  for (const slice of slices) {
    const response = await fetch(rawUrl(slice.ref), {
      headers: ghHeaders(`bytes=${slice.start}-${slice.end}`),
    });
    if (!response.ok || response.body === null) {
      throw new Error(`GitHub ${response.status} per ${slice.ref}`);
    }
    const reader = response.body.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value !== undefined) yield value;
    }
  }
}

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.swift': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function contentTypeFor(relPath: string): string {
  const dot = relPath.lastIndexOf('.');
  const extension = dot === -1 ? '' : relPath.slice(dot).toLowerCase();
  return CONTENT_TYPES[extension] ?? 'application/octet-stream';
}

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

export async function serveMedia(input: MediaRequestInput): Promise<Response> {
  const source = await getMediaSource(input.relPath);
  if (source === null) return textResponse('Media non trovato.', 404);

  const range = parseRange(input.rangeHeader, source.totalSize);
  if (range.kind === 'invalid') {
    return new Response('Intervallo richiesto non valido.', {
      status: 416,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-range': `bytes */${source.totalSize}`,
      },
    });
  }

  const start = range.kind === 'ok' ? range.start : 0;
  const end = range.kind === 'ok' ? range.end : Math.max(0, source.totalSize - 1);
  const status = range.kind === 'ok' ? 206 : 200;
  const length = source.totalSize === 0 ? 0 : end - start + 1;

  const headers = new Headers({
    'content-type': contentTypeFor(input.relPath),
    'accept-ranges': 'bytes',
    'cache-control': 'private, max-age=3600',
    'content-length': String(length),
  });
  if (status === 206) headers.set('content-range', `bytes ${start}-${end}/${source.totalSize}`);

  if (input.method === 'HEAD' || source.totalSize === 0) {
    return new Response(null, { status, headers });
  }

  const slices = streamSlices(source, start, end);
  return new Response(readableFromGenerator(streamSource(source, slices)), { status, headers });
}

/** Offset dell'header 7z, esportato per i test e per lo script del manifest. */
export const SEVEN_ZIP_SIGNATURE_HEADER = SIGNATURE_HEADER;
