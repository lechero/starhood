// Run with node --import tsx scripts/part-views.ts <output directory> [part or family ...] [fixed] [far].
// Draws each part of the catalog from off the bow and square from port, about
// 500 pixels wide. One picture for each family then shows all its parts from
// off the bow, every part at the same width. "fixed" draws the fixed mount of
// a gun that has two, and "far" the simple model.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partModel } from '../src/engine/fitting/parts';
import { components, type Component } from '../src/lib/fitting/components';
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
const bow = oblique(0.75, 0.48);

const [folder, ...rest] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node --import tsx scripts/part-views.ts <output directory> [part or family ...]');
const flags = new Set(['fixed', 'far']);
const asked = rest.filter((a) => !flags.has(a)),
  fixed = rest.includes('fixed'),
  detail = rest.includes('far') ? 'far' : 'near';
const chosen = components.filter((c) => !asked.length || asked.includes(c.id) || asked.includes(c.family));
if (!chosen.length) throw new Error(`No part or family of the catalog is called ${asked.join(' or ')}.`);

/** The extent of a model on one axis of the screen. */
function span(geometry: BufferGeometry, axis: Vector3) {
  const at = geometry.attributes.position,
    v = new Vector3();
  let [lo, hi] = [Infinity, -Infinity];
  for (let i = 0; i < at.count; i++) {
    const d = v.fromBufferAttribute(at, i).dot(axis);
    [lo, hi] = [Math.min(lo, d), Math.max(hi, d)];
  }
  return [lo, hi];
}
const model = (part: Component) => {
  const mount = fixed && part.mounts.includes('fixed') ? 'fixed' : part.mounts.find((m) => m !== 'fixed')!;
  return partModel(part, mount, detail);
};
const picture = (geometry: BufferGeometry, view: View, pixels: number) => {
  const [lo, hi] = span(geometry, view.right);
  const margin = (hi - lo) * 0.03;
  // The picture is drawn at twice its size and halved.
  return draw(geometry, view, [], (2 * pixels) / (hi - lo + 2 * margin), margin);
};

await mkdir(folder, { recursive: true });
for (const part of chosen) {
  const { geometry, muzzles } = model(part);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const size = max.clone().sub(min);
  for (const [name, view] of Object.entries({ bow, port: square.port }))
    await writeFile(join(folder, `${part.id}-${name}.png`), picture(geometry, view, 500));
  console.log(
    `${part.id}: ${geometry.index!.count / 3} triangles, ${size
      .toArray()
      .map((v) => v.toFixed(1))
      .join(' x ')} m ` +
      `for ${part.length} m, height ${min.z.toFixed(2)} to ${max.z.toFixed(2)}, ${muzzles.length} muzzles`,
  );
}

const families = [...new Set(chosen.map((c) => c.family))];
for (const family of families) {
  // Scaled to one width and laid out in rows of three on the screen.
  const tiles = chosen
    .filter((c) => c.family === family)
    .map((part, i) => {
      const tile = model(part).geometry.clone();
      const [left, right] = span(tile, bow.right);
      const unit = 1 / (right - left);
      tile.scale(unit, unit, unit);
      const [x0] = span(tile, bow.right),
        [, top] = span(tile, bow.up);
      const move = bow.right.clone().multiplyScalar((i % 3) * 1.08 - x0);
      move.addScaledVector(bow.up, -Math.floor(i / 3) * 0.8 - top);
      return tile.translate(...move.toArray());
    });
  const sheet = mergeGeometries(tiles);
  await writeFile(join(folder, `sheet-${family}.png`), picture(sheet, bow, Math.min(3, tiles.length) * 400));
}
