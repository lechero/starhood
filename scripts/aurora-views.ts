// Run with node --import tsx scripts/aurora-views.ts <output directory>.
// Draws the Aurora and her chart symbol square-on from above, from port,
// from the bow and from the stern, ten pixels to the unit. The two long
// views carry the mould line traced from the published sheets in red, so a
// refit can be judged against the drawings before and after.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { outline, stationX, units } from '../src/engine/aurora/canon';
import { explorerGeometry, explorerSymbol } from '../src/engine/aurora/fittings';
import { draw, views } from './model-views';

const mould = {
  top: [1, -1].map((side) => outline.stations.map(([s, w]) => [stationX(s), side * units(w), 0])),
  port: [2, 3].map((column) => outline.stations.map((row) => [stationX(row[0]), 0, units(row[column])])),
};

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node --import tsx scripts/aurora-views.ts <output directory>');
await mkdir(folder, { recursive: true });
const hull = explorerGeometry(),
  symbol = explorerSymbol();
for (const [name, view] of Object.entries(views))
  await writeFile(join(folder, `aurora-${name}.png`), draw(hull, view, mould[name as keyof typeof mould]));
for (const name of ['top', 'port'] as const) await writeFile(join(folder, `symbol-${name}.png`), draw(symbol, views[name]));
console.log('Six views written to ' + folder);
