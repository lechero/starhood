// Run with node --import tsx scripts/class-views.ts <output directory> [class ...] [view ...] [detail] [fit ...].
// Draws the class hulls square-on from above, from port, from the bow and
// from the stern, then from off the port bow and from under the starboard
// quarter. A class is the name of its file in src/engine/classes, such as
// bulk-freighter, and the file exports its builder under the same name in
// camel case. The detail is symbol, flight or display (the default).
// Each hull is drawn with its default fit and a full hold. A fit changes
// that: battery=torpedo, module=Screen, load=3 (containers of eight), or
// bare for the class alone, as an unidentified contact is drawn.
// The size is checked against the box the chart symbols are framed on.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Vector3 } from 'three';
import { HullBuilder } from '../src/engine/aurora/mesh';
import { quality, type Built, type Ctx } from '../src/engine/classes/kit';
import { classes, displayDesign, registry } from '../src/lib/flight/registry';
import { racks, type Detail } from '../src/lib/flight/ship-model';
import type { Battery, Module } from '../src/lib/flight/shipyard';
import { draw, views as square, type View } from './model-views';

const oblique = (azimuth: number, elevation: number): View => {
  const toward = new Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
  );
  const right = new Vector3(0, 0, 1).cross(toward).normalize();
  return { toward, right, up: toward.clone().cross(right) };
};
const views: Record<string, View> = {
  ...square,
  quarter: oblique(0.62, 0.5),
  under: oblique(-2.5, -0.42),
  astern: oblique(2.6, 0.38),
};
const details = ['symbol', 'flight', 'display'];
const slug = (name: string) => name.toLowerCase().replace(/ /g, '-');
const camel = (name: string) => name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase());

const [folder, ...asked] = process.argv.slice(2);
if (!folder)
  throw new Error(
    'Usage: node --import tsx scripts/class-views.ts <output directory> [class ...] [view ...] [detail] [fit ...]',
  );
await mkdir(folder, { recursive: true });
const fit = Object.fromEntries(asked.filter((a) => a.includes('=')).map((a) => a.split('=')));
const bare = asked.includes('bare');
const plain = asked.filter((a) => !a.includes('=') && a !== 'bare');
const angles = plain.filter((a) => a in views),
  detail = (plain.find((a) => details.includes(a)) ?? 'display') as Detail,
  wanted = plain.filter((a) => !(a in views) && !details.includes(a));
const tag = [detail === 'display' ? '' : detail, bare ? 'bare' : '', ...Object.values(fit)].filter(Boolean).join('-');
for (const hull of classes) {
  const name = slug(hull);
  if (wanted.length && !wanted.includes(name)) continue;
  const file = await import(`../src/engine/classes/${name}.ts`).catch((error: Error) => {
    if (wanted.length) console.log(`${hull}: no builder (${error.message.split('\n')[0]})`);
  });
  const build: ((c: Ctx) => Built) | undefined = file?.[camel(name)];
  if (!build) continue;
  const spec = registry[hull],
    design = bare ? { hull } : displayDesign(hull, spec.hold);
  const b = new HullBuilder();
  const { engines, lights } = build({
    ...quality(detail),
    b,
    paint: parseInt((bare ? '#ff737c' : spec.paint).slice(1), 16),
    battery: (fit.battery ?? design.battery) as Battery | undefined,
    module: (fit.module ?? design.module) as Module | undefined,
    racks: fit.load ? Number(fit.load) : racks(design),
  });
  const geometry = b.geometry();
  for (const view of angles.length ? angles : Object.keys(views))
    await writeFile(
      join(folder, `${[name, tag, view].filter(Boolean).join('-')}.png`),
      draw(geometry, views[view], [], 8, 8),
    );
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const inside = min.x >= -121 && max.x <= 121 && Math.max(-min.y, max.y) <= 56 && Math.max(-min.z, max.z) <= 34;
  console.log(
    `${hull} (${detail}${tag && detail === 'display' ? ' ' + tag : ''}): ${geometry.index!.count / 3} triangles, x ${min.x.toFixed(1)} to ${max.x.toFixed(1)}, y ${min.y.toFixed(1)} to ${max.y.toFixed(1)}, z ${min.z.toFixed(1)} to ${max.z.toFixed(1)}, ${inside ? 'inside' : 'OUTSIDE'} the symbol box, engines ${engines.join(' ')}, ${lights.length} lights`,
  );
  geometry.dispose();
}
