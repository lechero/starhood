import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Runs beside the production server (scripts/keep-pictures.ts puts it there).

/** A picture that was here before is shown at once, and asked about behind it. */
const kept = 'public, max-age=60, stale-while-revalidate=2592000';
const asked = 'public, max-age=0, must-revalidate';
const picture = /\.(webp|avif|jpe?g|png|svg|ico)$/i;

// Named after what is in the file, so a new build of the same picture is still the same picture.
const tags = new Map();
async function tagOf(file, { size, mtimeMs }) {
  const known = tags.get(file);
  if (known && known.size === size && known.mtimeMs === mtimeMs) return known.tag;
  const tag = 'W/"' + createHash('sha1').update(await readFile(file)).digest('base64url') + '"';
  tags.set(file, { size, mtimeMs, tag });
  return tag;
}

/** Says how long a public file may be kept. True when the visitor has this very file, and the answer is sent. */
export async function unchanged(req, res, file, stats) {
  const tag = await tagOf(file, stats);
  res.setHeader('Cache-Control', picture.test(file) ? kept : asked);
  res.setHeader('ETag', tag);
  if (!(req.headers['if-none-match'] ?? '').split(/\s*,\s*/).includes(tag)) return false;
  res.statusCode = 304;
  for (const name of ['Content-Type', 'Content-Length', 'Content-Encoding']) res.removeHeader(name);
  res.end();
  return true;
}
