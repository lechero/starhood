// Run with node --import tsx scripts/navy-views.ts <output directory> [id ...] [view ...].
// Draws the second flight of the Earth Navy: from above, below, port, the bow and
// the stern, and from three corners. `scale` draws her with the ship of the sea that
// she comes from, both as long as they are, and `flight` the model of the harbor.
// An id is one of src/lib/world/space-navy.ts. With none it draws them all.
// Add `near=x,y,z,r` to look at a piece of her: a middle and a radius in units of the
// hull, which is 240 long with its middle at 0. Every view then shows that piece.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spaceNavyGeometry } from '../src/engine/space-navy/hulls';
import { navyGeometry } from '../src/engine/uncharted/navy-ships';
import { everySpaceNavyId, spaceNavy, type SpaceNavyId } from '../src/lib/world/space-navy';
import { paint, png, views as square, type View } from './model-views';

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
  bottom: { right: new Vector3(-1, 0, 0), up: new Vector3(0, 1, 0), toward: new Vector3(0, 0, -1) },
  quarter: oblique(0.62, 0.42),
  aft: oblique(2.55, 0.36),
  under: oblique(-0.75, -0.42),
};

/** The triangles of a shape that come near a spot. */
function piece(shape: BufferGeometry, [x, y, z, r]: number[]) {
  const { position } = shape.attributes,
    old = shape.index!.array,
    kept: number[] = [];
  for (let t = 0; t < old.length; t += 3)
    if ([0, 1, 2].every((k) => Math.hypot(position.getX(old[t + k]) - x, position.getY(old[t + k]) - y, position.getZ(old[t + k]) - z) < r))
      kept.push(old[t], old[t + 1], old[t + 2]);
  // Only what is used, because a picture is as large as all the points in it.
  const used = [...new Set(kept)],
    place = new Map(used.map((i, n) => [i, n]));
  const cut = new BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(shape.attributes) as [string, BufferAttribute][])
    cut.setAttribute(name, new BufferAttribute(new Float32Array(used.flatMap((i) => [...array.slice(i * itemSize, (i + 1) * itemSize)])), itemSize));
  return cut.setIndex(kept.map((i) => place.get(i)!));
}
async function save(file: string, shape: BufferGeometry, view: View, wide: number) {
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  const corners = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))));
  const across = corners.map((p) => p.dot(view.right));
  const span = Math.max(...across) - Math.min(...across);
  // Twice as fine as the picture, which is then averaged.
  const { width, height, rgb } = paint(shape, view, [], (2 * wide) / span, span * 0.02, 0.6, 0.012);
  await writeFile(file, png(width, height, rgb));
}

const [folder, ...asked] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node --import tsx scripts/navy-views.ts <output directory> [id ...] [view ...]');
const near = asked.find((a) => a.startsWith('near='))?.slice(5).split(',').map(Number);
const ids = asked.filter((a): a is SpaceNavyId => a in spaceNavy),
  angles = asked.filter((a) => a in views),
  unknown = asked.filter((a) => !(a in spaceNavy) && !(a in views) && !['scale', 'flight'].includes(a) && !a.startsWith('near='));
if (unknown.length) throw new Error('Not a ship and not a view: ' + unknown.join(', '));
await mkdir(folder, { recursive: true });
for (const id of ids.length ? ids : everySpaceNavyId) {
  const { metres, before } = spaceNavy[id],
    unit = metres / 240;
  const whole = spaceNavyGeometry(id, asked.includes('flight') ? 'flight' : 'display');
  whole.computeBoundingBox();
  const { min, max } = whole.boundingBox!;
  const m = (v: number) => v.toFixed(metres < 100 ? 1 : 0);
  console.log(
    `${id}: ${whole.index!.count / 3} triangles, ${m(max.x - min.x)} m long of ${metres}, ${m(max.y - min.y)} m across, ` +
      `${m(max.z)} m up and ${m(-min.z)} m down. Her room is ${Object.values(spaceNavy[id].room).join(', ')}.`,
  );
  const shape = near ? piece(whole, near.map((v) => v * unit)) : whole;
  if (!shape.index!.count) throw new Error('Nothing of her is near that spot.');
  const only = asked.includes('scale') && !angles.length;
  for (const view of angles.length ? angles : only ? [] : Object.keys(views))
    await save(join(folder, `${id}-${view}.png`), shape, views[view], view === 'bow' || view === 'stern' ? 700 : 1500);
  if (!before || near || (angles.length && !asked.includes('scale'))) continue;
  // The ship of the sea at her side, as long as she is.
  const old = navyGeometry(before);
  old.computeBoundingBox();
  const gap = metres * 0.06;
  old.translate(0, max.y - old.boundingBox!.min.y + gap, 0);
  const pair = mergeGeometries([whole, old]);
  for (const view of ['top', 'quarter', 'bow']) await save(join(folder, `${id}-scale-${view}.png`), pair, views[view], view === 'bow' ? 1000 : 1500);
}
