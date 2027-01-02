// The pictures of freight that are built in three dimensions, not painted.
//   node --import tsx scripts/uncharted-freight.ts [--only=glass,bits] [--out=public/uncharted/freight]
//   node --import tsx scripts/uncharted-freight.ts --details   the things on the quays of the far ports, in `details`
//
// Draws every piece of `uncharted-freight-page.js` in a headless Chrome of its
// own and writes it in the two sizes the boards ask for (`freightOf`).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { build } from 'vite';

const option = (name: string) => process.argv.find((word) => word.startsWith('--' + name + '='))?.split('=')[1];
const details = process.argv.includes('--details');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const out = resolve(option('out') ?? (details ? 'public/uncharted/details' : 'public/uncharted/freight')), folder = mkdtempSync(join(tmpdir(), 'uncharted-freight-'));
try {
  const made = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: resolve('scripts/uncharted-freight-page.js'), formats: ['iife'], name: 'freight' } } });
  const [{ output }] = made as unknown as { output: { code: string }[] }[];
  const page = join(folder, 'page.html');
  writeFileSync(page, '<!doctype html><body><script>' + output[0].code.replaceAll('</script', '<\\/script') + '</script>');
  const run = spawnSync(chrome, ['--headless=new', '--user-data-dir=' + join(folder, 'profile'), '--no-first-run', '--enable-unsafe-swiftshader', '--virtual-time-budget=20000', '--dump-dom', 'file://' + page + '#only=' + (option('only') ?? '') + (details ? '&details' : '')], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const drawn = [...run.stdout.matchAll(/<pre id="([\w-]+)">([^<]*)/g)];
  if (!drawn.length) throw new Error('Chrome drew nothing. ' + run.stderr.slice(0, 400));
  mkdirSync(out, { recursive: true });
  for (const [, name, data] of drawn) {
    if (!data.startsWith('data:')) throw new Error(name + ': ' + data);
    const png = Buffer.from(data.split(',')[1], 'base64');
    for (const [size, tail, quality] of [[384, '', 86], [192, '-small', 74]] as const)
      await sharp(png).resize(size, size, { kernel: 'lanczos3' }).webp({ quality, alphaQuality: 90, effort: 6 }).toFile(join(out, name + tail + '.webp'));
    console.log(name);
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
