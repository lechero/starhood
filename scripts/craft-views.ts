// Run with node --import tsx scripts/craft-views.ts <output directory>.
// Draws the Jung fighter square-on from above, from port, from the bow and
// from the stern. The two long views carry the figures measured from the
// published sheet in red: the body stations, and the corners of the wing,
// canard and fin. The drawing itself stays on the author's site.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { jungFighter, type Surface } from '../src/engine/canon-craft';
import { jungFighterGeometry, jungFrame } from '../src/engine/jung-fighter';
import { draw, views } from './model-views';

const { unit, origin, waterline } = jungFrame;
const at = (s: number, y: number, z: number) => [(origin - s) * unit, y * unit, (z - waterline) * unit];
const { stations, wing, canard, fin, kink } = jungFighter;
// Leading edge out to the tip, across it, and back along the trailing edge.
const edge = ([rootLe, rootTe, tipLe, tipTe]: Surface) => [rootLe, tipLe, tipTe, rootTe];
const high = Math.max(...wing.map((c) => c[2]));
const lines = {
  top: [1, -1].flatMap((side) => [
    stations.map(([half], i) => at(i * 25, side * half, 200)),
    ...[wing, canard].map((surface) => edge(surface).map(([s, y]) => at(s, side * y, 200))),
    edge(fin).map(([s, y]) => at(s, side * y, 400)),
  ]),
  port: [
    ...[1, 2].map((column) => stations.map((row, i) => at(i * 25, 600, row[column]))),
    edge(fin).map(([s, , z]) => at(s, 600, z)),
  ],
  stern: [1, -1].map((side) => [
    at(1100, side * wing[0][1], wing[0][2]),
    at(1100, side * kink[0], kink[1]),
    at(1100, side * wing[2][1], high),
  ]),
};

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node --import tsx scripts/craft-views.ts <output directory>');
await mkdir(folder, { recursive: true });
const model = jungFighterGeometry();
for (const [name, view] of Object.entries(views))
  await writeFile(
    join(folder, `jung-fighter-${name}.png`),
    draw(model, view, lines[name as keyof typeof lines], 150, 0.5),
  );
console.log('Four views written to ' + folder);
