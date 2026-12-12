// Fetches a public Google Drive folder (and subfolders), resizes the photos into public/gallery/
// and writes src/data/gallery.json for the gallery pages. Runs before `astro build`.
import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const API = process.env.DRIVE_API_BASE ?? 'https://www.googleapis.com/drive/v3';
const KEY = process.env.GOOGLE_API_KEY;
const ROOT = process.env.GALLERY_FOLDER_ID;
const RESOURCE_KEY = process.env.GALLERY_RESOURCE_KEY; // only needed if Drive says "not found" for a link-shared folder
const RETRY_MS = Number(process.env.GALLERY_RETRY_MS ?? 1000);
const OUT_DIR = 'public/gallery';
const MANIFEST = 'src/data/gallery.json';
const FULL_W = 1600, THUMB_W = 480, CONCURRENCY = 4, MAX_DEPTH = 6;

const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'album';
const exists = (p) => access(p).then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stats = { downloaded: 0, cached: 0, skipped: 0 };

async function writeManifest(albums) {
  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, JSON.stringify({ generatedAt: new Date().toISOString(), albums }, null, 2));
}

async function api(url, { binary = false } = {}) {
  const headers = RESOURCE_KEY ? { 'X-Goog-Drive-Resource-Keys': `${ROOT}/${RESOURCE_KEY}` } : {};
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers });
    if (res.ok) return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === 4) {
      const body = (await res.text()).slice(0, 200);
      throw new Error(`Drive API returned ${res.status} for ${url.replace(KEY, '***')}: ${body}`);
    }
    await sleep(RETRY_MS * 2 ** attempt);
  }
}

async function listChildren(folderId) {
  const files = [];
  let pageToken;
  do {
    const p = new URLSearchParams({
      key: KEY,
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,md5Checksum,imageMediaMetadata(time))',
      pageSize: '1000',
    });
    if (pageToken) p.set('pageToken', pageToken);
    const data = await api(`${API}/files?${p}`);
    files.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return files;
}

const isFolder = (f) => f.mimeType === 'application/vnd.google-apps.folder';
const isImage = (f) => f.mimeType?.startsWith('image/') && f.md5Checksum;
// Photos with a capture time come first, in time order; the rest follow, sorted by name.
const photoOrder = (a, b) => {
  const ta = a.imageMediaMetadata?.time ?? '~', tb = b.imageMediaMetadata?.time ?? '~';
  return ta === tb ? natural.compare(a.name, b.name) : ta < tb ? -1 : 1;
};

async function walk(folderId, title, slug, parent, depth) {
  if (depth > MAX_DEPTH) throw new Error(`Gallery folders are nested more than ${MAX_DEPTH} levels deep.`);
  const items = await listChildren(folderId);
  const node = { slug, title, parent, images: items.filter(isImage).sort(photoOrder), children: [] };
  const used = new Set();
  for (const f of items.filter(isFolder).sort((a, b) => natural.compare(a.name, b.name))) {
    let seg = slugify(f.name), n = 2;
    while (used.has(seg)) seg = `${slugify(f.name)}-${n++}`;
    used.add(seg);
    node.children.push(await walk(f.id, f.name, slug ? `${slug}/${seg}` : seg, slug, depth + 1));
  }
  return node;
}

// Downloads one photo and writes a full-size and a thumbnail WebP. Files are named by Drive id + checksum,
// so unchanged photos are never downloaded again. Resizing also strips EXIF data (including GPS location).
async function processImage(f, keep) {
  const base = `${f.id}-${f.md5Checksum.slice(0, 8)}`;
  const names = [`${base}-full.webp`, `${base}-thumb.webp`, `${base}.json`];
  const [fullName, thumbName, metaName] = names;
  if (await exists(path.join(OUT_DIR, metaName))) {
    names.forEach((n) => keep.add(n));
    stats.cached++;
    return JSON.parse(await readFile(path.join(OUT_DIR, metaName), 'utf8'));
  }
  const input = await api(`${API}/files/${f.id}?alt=media&key=${KEY}`, { binary: true }); // network errors fail the build
  try {
    const img = sharp(input, { failOn: 'none' }).rotate();
    const { data: full, info } = await img.clone().resize({ width: FULL_W, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const thumb = await img.clone().resize({ width: THUMB_W, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    const meta = { full: `gallery/${fullName}`, thumb: `gallery/${thumbName}`, width: info.width, height: info.height };
    await writeFile(path.join(OUT_DIR, fullName), full);
    await writeFile(path.join(OUT_DIR, thumbName), thumb);
    await writeFile(path.join(OUT_DIR, metaName), JSON.stringify(meta));
    names.forEach((n) => keep.add(n));
    stats.downloaded++;
    return meta;
  } catch (err) {
    console.warn(`gallery: skipping "${f.name}" (${err.message}). HEIC photos are not supported.`);
    stats.skipped++;
    return null;
  }
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) { const i = next++; results[i] = await fn(items[i]); }
  }));
  return results;
}

function finalize(node, photos, out) {
  const images = node.images.map((f) => photos.get(f.id)).filter(Boolean);
  const kids = node.children.map((c) => finalize(c, photos, out)).filter(Boolean);
  const count = images.length + kids.reduce((sum, k) => sum + k.count, 0);
  if (count === 0 && node.parent !== null) return null; // drop empty albums
  const album = {
    slug: node.slug, title: node.title, parent: node.parent, children: kids.map((k) => k.slug),
    count, cover: images[0] ?? kids[0]?.cover ?? null, images,
  };
  out.push(album);
  return album;
}

async function main() {
  if (!KEY || !ROOT) {
    console.warn('gallery: GOOGLE_API_KEY or GALLERY_FOLDER_ID is not set, so the gallery will be empty.');
    await writeManifest([]);
    return;
  }
  if (!/^[\w-]+$/.test(ROOT)) throw new Error('GALLERY_FOLDER_ID should be just the folder id, not a URL.');
  await mkdir(OUT_DIR, { recursive: true });
  const tree = await walk(ROOT, 'Photo gallery', '', null, 0);

  const all = new Map();
  (function collect(n) { n.images.forEach((f) => all.set(f.id, f)); n.children.forEach(collect); })(tree);
  const keep = new Set();
  const list = [...all.values()];
  const metas = await pool(list, CONCURRENCY, (f) => processImage(f, keep));
  const photos = new Map(list.map((f, i) => [f.id, metas[i]]));

  const albums = [];
  finalize(tree, photos, albums);
  await writeManifest(albums);
  for (const file of await readdir(OUT_DIR)) if (!keep.has(file)) await rm(path.join(OUT_DIR, file), { force: true });
  console.log(`gallery: ${albums.length} album(s), ${stats.downloaded + stats.cached} photo(s) (${stats.downloaded} downloaded, ${stats.cached} cached, ${stats.skipped} skipped)`);
}

main().catch((err) => { console.error(`gallery: ${err.message}`); process.exit(1); });
