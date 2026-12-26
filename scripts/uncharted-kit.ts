// Run with node --import tsx scripts/uncharted-kit.ts --templates
// Writes the drawings of the port kit of /uncharted to docs/uncharted-art: the
// lots of a wide and of a tall ground, the canvas of a post and of a figure,
// and the sheet of colours. Each comes as SVG, and as PNG beside it when
// `rsvg-convert` is installed (brew install librsvg). The numbers are those of
// src/lib/uncharted/port-kit.ts, and a test fails while the files and that
// table differ, so run this after any change there.
//
//   --templates        write the drawings
//   --out=<folder>     where they go, in place of docs/uncharted-art
//
// Sizing the paintings themselves is still to come: K16 on the board.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sheets } from '../src/lib/uncharted/port-kit-sheets';

const words = process.argv.slice(2);
const option = (name: string) => words.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);

if (!words.includes('--templates')) {
  console.log('Nothing to do. Pass --templates to write the drawings of the port kit.');
  process.exit(0);
}

const out = resolve(option('out') ?? 'docs/uncharted-art');
mkdirSync(out, { recursive: true });
let pictures = 0;
for (const [name, draw] of Object.entries(sheets)) {
  const file = join(out, name + '.svg');
  writeFileSync(file, draw());
  const made = spawnSync('rsvg-convert', ['-o', join(out, name + '.png'), file], { stdio: 'ignore' });
  if (made.status === 0) pictures += 1;
}
const count = Object.keys(sheets).length;
console.log(`${count} drawings written to ${out} as SVG` + (pictures === count ? ' and PNG.' : `, ${pictures} of them as PNG too. Install rsvg-convert for the rest.`));
