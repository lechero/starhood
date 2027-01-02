// Run with node --import tsx scripts/craft-views.ts <output directory> [craft ...].
// Names after the folder draw only those craft. Any id of src/engine/craft
// works, finished or not.
// Draws each small craft square-on from above, from port, from the bow and
// from the stern, with the figures taken from its source in red.
// The Jung fighter carries the stations and the corners of the wing, canard
// and fin measured from the published sheet. The Seiiki has no sheet, so she
// carries the decks the author describes, and a fifth view from the angle of
// the one cover that shows her. The drawings stay on the author's site.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Vector3, type BufferGeometry } from 'three';
import { coverView, jungFighter, seiiki, type Surface } from '../src/engine/canon-craft';
import { craftGeometry } from '../src/engine/craft/hulls';
import { craftIds, craftPlans } from '../src/engine/craft/plans';
import { jungFighterGeometry, jungFrame } from '../src/engine/jung-fighter';
import { seiikiFrame, seiikiGeometry, seiikiLines, seiikiPlan } from '../src/engine/seiiki';
import { draw, views, type View } from './model-views';

type Lines = Partial<Record<string, number[][][]>>;

function jungLines(): Lines {
  const { unit, origin, waterline } = jungFrame;
  const at = (s: number, y: number, z: number) => [(origin - s) * unit, y * unit, (z - waterline) * unit];
  const { stations, wing, canard, fin, kink } = jungFighter;
  // Leading edge out to the tip, across it, and back along the trailing edge.
  const edge = ([rootLe, rootTe, tipLe, tipTe]: Surface) => [rootLe, tipLe, tipTe, rootTe];
  const high = Math.max(...wing.map((c) => c[2]));
  return {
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
}

// The main deck inside the hull, with the square cargo bay that carries the
// suite, and the level of the floor.
function seiikiDecks(): Lines {
  const { unit, origin } = seiikiFrame;
  const at = (s: number, y: number, z: number) => [(origin - s) * unit, y * unit, z * unit];
  const { fore, aft, floor, wall, bay } = seiikiPlan.cabin;
  const run = Array.from({ length: Math.ceil((aft - fore) / 12) + 1 }, (_, i) => Math.min(aft, fore + i * 12));
  const side = (sign: number) => run.map((s) => at(s, sign * (seiikiLines.flankAt(s, floor) - wall), 300));
  return {
    top: [
      [...side(1), ...side(-1).reverse(), side(1)[0]],
      [
        [aft - bay, bay / 2],
        [aft, bay / 2],
        [aft, -bay / 2],
        [aft - bay, -bay / 2],
        [aft - bay, bay / 2],
      ].map(([s, y]) => at(s, y, 300)),
    ],
    port: [[at(fore, 600, floor), at(aft, 600, floor)]],
  };
}

// The cover's own angle: off the port bow and above the deck.
function fromCover(): View {
  const { azimuth, elevation } = coverView(seiiki);
  const toward = new Vector3(
      Math.cos(elevation) * Math.sin(azimuth),
      Math.cos(elevation) * Math.cos(azimuth),
      Math.sin(elevation),
    ),
    right = new Vector3(-Math.cos(azimuth), Math.sin(azimuth), 0);
  return { right, up: new Vector3().crossVectors(toward, right), toward };
}

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node --import tsx scripts/craft-views.ts <output directory>');
await mkdir(folder, { recursive: true });
type Sheet = { name: string; model: () => BufferGeometry; lines: Lines; scale: number; extra: Record<string, View> };
const sheets: Sheet[] = [
  { name: 'jung-fighter', model: jungFighterGeometry, lines: jungLines(), scale: 150, extra: {} },
  { name: 'seiiki', model: seiikiGeometry, lines: seiikiDecks(), scale: 90, extra: { cover: fromCover() } },
  ...craftIds.map((id) => ({
    name: id,
    model: () => craftGeometry(id),
    lines: {},
    // The same width of picture for every craft, whatever unit her builder uses.
    scale: 1500 / craftPlans[id].mesh,
    extra: {},
  })),
];
const wanted = process.argv.slice(3);
const unknown = wanted.filter((id) => !sheets.some((sheet) => sheet.name === id));
if (unknown.length) throw new Error('No craft named ' + unknown.join(', '));
let count = 0;
for (const { name, model, lines, scale, extra } of sheets.filter((s) => !wanted.length || wanted.includes(s.name))) {
  const hull = model();
  for (const [view, pose] of Object.entries({ ...views, ...extra })) {
    await writeFile(join(folder, `${name}-${view}.png`), draw(hull, pose, lines[view], scale, 0.5));
    count++;
  }
}
console.log(count + ' views written to ' + folder);
