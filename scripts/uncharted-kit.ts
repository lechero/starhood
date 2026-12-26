// Run with node --import tsx scripts/uncharted-kit.ts <what>
// The port kit of /uncharted: its drawings, its pictures and sheets to look at.
// The numbers are those of src/lib/uncharted/port-kit.ts, and the rules a
// picture is held to are in port-kit-export.ts. docs/UNCHARTED-ART.md says how
// the pictures are painted.
//
//   --templates        write the drawings of the kit to docs/uncharted-art, as
//                      SVG and PNG. A test fails while they and the table
//                      differ, so run this after any change there.
//   --from=<folder>    size the masters in <folder> into public/uncharted: the
//                      full and the small WebP of each. A master is a PNG at the
//                      picture's size or larger, filed as the picture is:
//                      <folder>/posts/core-bar.png, <folder>/grounds/highport-wide.png.
//                      A picture that breaks a rule is refused by name and not
//                      written. The same masters give the same bytes.
//   --review=<folder>  write sheets to look at: each painted port put together,
//                      wide and tall, and each kind of picture side by side on
//                      white and on navy.
//   --only=<names>     with --from or --review, a part: a folder (posts), a
//                      name (core-bar), both (posts/core-bar), and for a review
//                      a port (highport). Several with commas.
//   --to=<folder>      the folder of finished pictures, in place of public/uncharted
//   --out=<folder>     where the drawings go, in place of docs/uncharted-art
//
// Needs cwebp and dwebp (brew install webp) and rsvg-convert (brew install librsvg).
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { dresses, figureOf, fillerOf, framings, groundOf, kitFiles, placesOf, postOf, propNames, propOf, roomOf, type KitFile } from '../src/lib/uncharted/port-kit';
import { asked, faults, masterOf, nameOf, pngSize, qualities, readPam, sizesOf } from '../src/lib/uncharted/port-kit-export';
import { lineUp, sheets, street, type Picture } from '../src/lib/uncharted/port-kit-sheets';
import { keepers, type KeeperId } from '../src/lib/uncharted/towns';
import { townIds } from '../src/lib/uncharted/types';

const words = process.argv.slice(2);
const option = (name: string) => words.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);
const only = (option('only') ?? '').split(',').filter(Boolean);
const to = resolve(option('to') ?? 'public/uncharted');
const onDisk = (file: string) => join(to, file.replace(/^\/uncharted\//, ''));
const kB = (bytes: number) => Math.ceil(bytes / 1000) + ' kB';

// Homebrew's folder is not on every shell's path.
const env = { ...process.env, PATH: `${process.env.PATH ?? ''}:/opt/homebrew/bin:/usr/local/bin` };
const has = (tool: string) => spawnSync(tool, ['-version'], { env, stdio: 'ignore' }).error === undefined;
function need(...tools: string[]) {
  const lacking = tools.filter((tool) => !has(tool));
  if (!lacking.length) return;
  console.error(`Not installed: ${lacking.join(', ')}. cwebp and dwebp come with "brew install webp", rsvg-convert with "brew install librsvg".`);
  process.exit(2);
}
function run(tool: string, args: string[]) {
  const done = spawnSync(tool, args, { env, encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`${tool} failed: ${(done.stderr || done.error?.message || '').trim()}`);
}

function templates() {
  const out = resolve(option('out') ?? 'docs/uncharted-art');
  mkdirSync(out, { recursive: true });
  let pictures = 0;
  for (const [name, draw] of Object.entries(sheets)) {
    const file = join(out, name + '.svg');
    writeFileSync(file, draw());
    if (spawnSync('rsvg-convert', ['-o', join(out, name + '.png'), file], { env, stdio: 'ignore' }).status === 0) pictures += 1;
  }
  const count = Object.keys(sheets).length;
  console.log(`${count} drawings written to ${out} as SVG` + (pictures === count ? ' and PNG.' : `, ${pictures} of them as PNG too. Install rsvg-convert for the rest.`));
}

/** Writes one size of a picture at the best quality that fits its weight. Says which, or nothing when none fits. */
function write(master: string, [width, height]: [number, number], clear: boolean, limit: number, out: string): number | undefined {
  for (const quality of qualities) {
    run('cwebp', ['-quiet', '-q', String(quality), '-m', '6', '-resize', String(width), String(height), ...(clear ? ['-alpha_q', '100'] : ['-noalpha']), master, '-o', out]);
    if (statSync(out).size <= limit) return quality;
  }
  return undefined;
}

function size(from: string, work: string) {
  need('cwebp', 'dwebp');
  const refused = new Map<string, string[]>();
  let written = 0;
  let waiting = 0;
  for (const one of kitFiles().filter((row) => asked(row, only))) {
    const name = nameOf(one);
    const master = join(from, masterOf(one));
    if (!existsSync(master)) {
      waiting += 1;
      continue;
    }
    const refuse = (...why: string[]) => void refused.set(name, why);
    const drawn = pngSize(readFileSync(master));
    if (!drawn) {
      refuse('is not a PNG');
      continue;
    }
    const sizes = sizesOf(one, drawn);
    if (typeof sizes === 'string') {
      refuse(sizes);
      continue;
    }
    const full = join(work, 'full.webp');
    const small = join(work, 'small.webp');
    const quality = write(master, sizes.full, one.clear, one.limit, full);
    if (!quality) {
      refuse(`weighs ${kB(statSync(full).size)} at its lowest quality, and may weigh ${kB(one.limit)}`);
      continue;
    }
    // What is checked is the picture as written, read back: it is what the page will show.
    const pam = join(work, 'full.pam');
    run('dwebp', ['-quiet', full, '-pam', '-o', pam]);
    const pixels = readPam(readFileSync(pam));
    const wrong = pixels ? faults(one, pixels) : ['could not be read back'];
    if (wrong.length) {
      refuse(...wrong);
      continue;
    }
    const less = write(master, sizes.small, one.clear, one.smallLimit, small);
    if (!less) {
      refuse(`weighs ${kB(statSync(small).size)} small at its lowest quality, and may weigh ${kB(one.smallLimit)}`);
      continue;
    }
    mkdirSync(dirname(onDisk(one.file)), { recursive: true });
    copyFileSync(full, onDisk(one.file));
    copyFileSync(small, onDisk(one.small));
    written += 1;
    console.log(`${name}  ${sizes.full.join(' × ')}  ${kB(statSync(full).size)} at quality ${quality}, small ${kB(statSync(small).size)} at ${less}`);
  }
  for (const [name, why] of refused) for (const line of why) console.error(`Refused: ${name} ${line}`);
  console.log(`${written} paintings written to ${to} (${written * 2} files), ${refused.size} refused, ${waiting} with no master in ${from}.`);
  if (refused.size) process.exitCode = 1;
}

function review(out: string, work: string) {
  need('dwebp', 'rsvg-convert');
  mkdirSync(out, { recursive: true });
  // A picture goes into a sheet as a PNG inside the sheet itself, so the sheet needs no file beside it.
  const read = new Map<string, string | undefined>();
  const picture: Picture = (file) => {
    if (!read.has(file)) {
      const png = join(work, 'part.png');
      const there = existsSync(onDisk(file));
      if (there) run('dwebp', ['-quiet', onDisk(file), '-o', png]);
      read.set(file, there ? 'data:image/png;base64,' + readFileSync(png).toString('base64') : undefined);
    }
    return read.get(file);
  };
  let made = 0;
  const sheet = (name: string, drawing: string) => {
    const svg = join(work, 'sheet.svg');
    writeFileSync(svg, drawing);
    run('rsvg-convert', ['--unlimited', '-o', join(out, name + '.png'), svg]);
    made += 1;
    console.log(join(out, name + '.png'));
  };
  const wanted = (...names: string[]) => !only.length || names.some((name) => only.includes(name));

  // Each port whose ground is painted, put together as the page will.
  for (const id of townIds)
    for (const framing of framings) if (wanted(id) && picture(groundOf(id, framing).file)) sheet(`${id}-${framing}`, street(id, framing, picture));

  // Each kind side by side. A kind with nothing painted yet is left out.
  const kinds: [string, KitFile[]][] = [
    ['grounds-wide', townIds.map((id) => groundOf(id, 'wide'))],
    ['grounds-tall', townIds.map((id) => groundOf(id, 'tall'))],
    ['posts', dresses.flatMap((dress) => [...placesOf(dress).map((place) => postOf(dress, place)), fillerOf(dress)])],
    ['keepers', (Object.keys(keepers) as KeeperId[]).map(figureOf)],
    ['props', propNames.map(propOf)],
    ['rooms', dresses.flatMap((dress) => placesOf(dress).map((place) => roomOf(dress, place)))],
  ];
  for (const [name, files] of kinds) if (wanted(name, name.split('-')[0]) && files.some((file) => picture(file.file))) sheet(name, lineUp(files, picture));

  console.log(made ? `${made} sheets written to ${out}.` : `Nothing is painted in ${to} yet, so there is nothing to look at.`);
}

const work = mkdtempSync(join(tmpdir(), 'uncharted-kit-'));
try {
  const from = option('from');
  const sheetsTo = option('review');
  if (words.includes('--templates')) templates();
  if (from) size(resolve(from), work);
  if (sheetsTo) review(resolve(sheetsTo), work);
  if (!words.includes('--templates') && !from && !sheetsTo) console.log('Nothing to do. Pass --templates, --from=<folder> or --review=<folder>: see the top of scripts/uncharted-kit.ts.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
