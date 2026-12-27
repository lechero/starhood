// node --import tsx scripts/uncharted-kit.ts --from=<masters> --review=<folder>
// See docs/UNCHARTED-ART.md for source layout, --only and --templates.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { figureCanvas, paintings, postCanvas, type KitFile } from '../src/lib/uncharted/port-kit';
import { misplaced } from '../src/lib/uncharted/port-kit-check';
import { sheets } from '../src/lib/uncharted/port-kit-sheets';
import { review } from './uncharted-review';

const words = process.argv.slice(2);
const option = (name: string) => words.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);
const from = option('from');
const folder = option('review');
const only = option('only')?.split(',').map((name) => name.trim());
const out = resolve(option('out') ?? 'public/uncharted');
const relative = (file: string) => file.slice('/uncharted/'.length);
const files = paintings();
const matches = (one: KitFile, name: string) =>
  basename(one.file, '.webp') === name || relative(one.file).replace(/\.webp$/, '') === name;

async function templates() {
  const dir = resolve(option('out') ?? 'docs/uncharted-art');
  mkdirSync(dir, { recursive: true });
  for (const [name, draw] of Object.entries(sheets)) {
    const file = join(dir, name + '.svg');
    const png = join(dir, name + '.png');
    writeFileSync(file, draw());
    const made = spawnSync('rsvg-convert', ['-o', png, file], { stdio: 'inherit' });
    if (made.status !== 0) throw new Error('Install rsvg-convert (brew install librsvg) to draw ' + png);
    if (name === 'sheet') await sharp(png).webp({ lossless: true }).toFile(join(dir, 'sheet.webp'));
  }
}

async function checkMaster(source: string, one: KitFile) {
  const image = sharp(source);
  const { width, height, format, hasAlpha } = await image.metadata();
  if (format !== 'png' || height < one.height || (one.width && width * one.height !== height * one.width))
    throw new Error('expected a PNG on the template at full size or larger');
  if (one.kind === 'keeper' && width * one.height > height * figureCanvas.wide)
    throw new Error('figure wider than the template');
  if (!hasAlpha) {
    if (one.clear) throw new Error('missing transparency');
    return;
  }
  const pixels = await image.extractChannel('alpha').raw().toBuffer();
  if (!one.clear) {
    if (pixels.some((a) => a !== 255)) throw new Error('unexpected transparency');
    return;
  }
  if ([0, width - 1, pixels.length - width, pixels.length - 1].some((i) => pixels[i] !== 0))
    throw new Error('expected four clear corners');
  if (!pixels.some((a) => a >= 128)) throw new Error('empty silhouette');
  const wrong = misplaced(one, pixels, width);
  if (wrong) throw new Error(wrong);
  if (one.kind !== 'post' && !one.file.endsWith('-filler.webp')) return;
  const [left, top, right, bottom] = postCanvas.solid;
  const scale = height / postCanvas.side;
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue;
    const x = (i % width) / scale;
    const y = Math.floor(i / width) / scale;
    if (pixels[i] >= 128 && (x < left || x >= right || y < top || y >= bottom))
      throw new Error(`solid outside post box at ${x}, ${y}`);
    if (y >= postCanvas.shadow) throw new Error('shadow below the template');
  }
}

async function encode(source: string, one: KitFile, small: boolean) {
  const limit = small ? one.smallLimit : one.limit;
  const image = sharp(source).resize({ height: one.height / (small ? 2 : 1) });
  if (!one.clear) image.removeAlpha();
  for (let quality = 90; quality >= 10; quality -= 4) {
    const bytes = await image.clone().webp({ quality, alphaQuality: 70, effort: 5, smartSubsample: true }).toBuffer();
    if (bytes.length <= limit) return bytes;
  }
  throw new Error(`${small ? one.small : one.file} exceeds ${limit} bytes`);
}

if (words.includes('--templates')) await templates();
else if (!from && !folder) throw new Error('Pass --templates, --from=<folder> or --review=<folder>');
if (from || folder) {
  const selected = files.filter((one) => !only || only.some((name) => matches(one, name)));
  for (const name of only ?? []) {
    if (!files.some((one) => matches(one, name))) throw new Error('Unknown painting: ' + name);
  }
  if (from) {
    for (const one of selected) {
      const file = relative(one.file);
      const source = join(from, file.replace(/\.webp$/, '.png'));
      try {
        await checkMaster(source, one);
        const [full, small] = await Promise.all([encode(source, one, false), encode(source, one, true)]);
        mkdirSync(join(out, dirname(file)), { recursive: true });
        writeFileSync(join(out, file), full);
        writeFileSync(join(out, relative(one.small)), small);
        console.log(file, full.length, small.length);
      } catch (error) {
        throw new Error(source + ': ' + (error as Error).message);
      }
    }
  }
  if (folder) await review(out, resolve(folder), selected);
}
