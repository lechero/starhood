// Run with node --import tsx scripts/new-species-views.ts <output directory> [hull ...] [view ...].
// Draws a hull of The New Species with her standard parts on, square-on from
// above, from port, from the bow and from the stern, then from off the port
// bow and from under the starboard quarter. A hull is the name of her file in
// src/engine/new-species, such as valor. Add "bare" to leave the parts off,
// and "near" for a closer look at the bow half and the stern half.
// It then runs the survey: size, mounts, muzzles, loadout and outline.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partsGeometry } from '../src/engine/fitting/mount';
import { isNewSpecies } from '../src/engine/new-species-fleet';
import type { HullSpec } from '../src/engine/new-species/spec';
import { survey } from '../src/engine/new-species/survey';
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
const views: Record<string, View> = { ...square, quarter: oblique(0.62, 0.5), under: oblique(-2.5, -0.42) };

const [folder, ...asked] = process.argv.slice(2);
const flags = new Set(['bare', 'near']);
const angles = asked.filter((a) => a in views),
  hulls = asked.filter((a) => !(a in views) && !flags.has(a));
if (!folder || !hulls.length)
  throw new Error('Usage: node --import tsx scripts/new-species-views.ts <output directory> <hull ...> [view ...]');
await mkdir(folder, { recursive: true });
for (const name of hulls) {
  const id = 'tns-' + name;
  if (!isNewSpecies(id)) throw new Error(`${id} is not in src/engine/new-species-fleet.ts`);
  const mesh: BufferGeometry = (await import(`../src/engine/new-species/${name}.ts`)).geometry();
  const spec: HullSpec = (await import(`../src/engine/new-species/${name}.data.ts`)).spec;
  const { problems, frame, standard, outline, triangles, across } = survey(id, mesh, spec);
  const parts = asked.includes('bare') ? undefined : partsGeometry(frame, standard);
  const whole = parts ? mergeGeometries([mesh, parts]) : mesh;
  for (const view of angles.length ? angles : Object.keys(views))
    await writeFile(
      join(folder, `${name}-${view}.png`),
      draw(whole, views[view], [], asked.includes('near') ? 14 : 7, 12),
    );
  const fitted = Object.keys(standard.fit).length;
  console.log(
    `${name}: ${triangles} triangles in the hull and ${parts ? parts.index!.count / 3 : 0} in the parts, ` +
      `${across.beam.toFixed(1)} m beam, ${across.height.toFixed(1)} m high, ` +
      `${frame.hardpoints.length} mounts with ${fitted} filled, power ${frame.power}, cooling ${frame.cooling}, ${frame.mass} t`,
  );
  console.log(`  outline: [${outline.map((row) => `[${row.join(', ')}]`).join(', ')}],`);
  if (problems.length) console.log(problems.map((p) => '  PROBLEM ' + p).join('\n'));
  else console.log('  The survey found no problems.');
}
