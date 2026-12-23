// Run with node --import tsx scripts/jung-views.ts <output directory> [class ...] [view ...].
// Draws Jung hulls square-on from above, from port, from the bow and from the
// stern, then from off the port bow and from under the starboard quarter. A
// class is the name of its file in src/engine/jung, such as battleship.
// Each muzzle a class exports is checked the way the weapons range test does:
// nothing ahead of it, and the gun within 4 units behind it.
// The second line printed for a class is its chart outline, ready to paste
// into jungFleet: half beam, crown and keel at eleven stations, in thousandths.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { jungMetres } from '../src/engine/jung-fleet';
import { slice } from '../src/engine/station-slice';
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
if (!folder)
  throw new Error('Usage: node --import tsx scripts/jung-views.ts <output directory> [class ...] [view ...]');
await mkdir(folder, { recursive: true });
const angles = asked.filter((a) => a in views),
  classes = asked.filter((a) => !(a in views));
for (const name of classes.length ? classes : Object.keys(jungMetres).map((hull) => hull.replace('jung-', ''))) {
  const file = await import(`../src/engine/jung/${name}.ts`);
  const mesh: BufferGeometry = file[name + 'Geometry']();
  const target = new Mesh(mesh, new MeshBasicMaterial({ side: DoubleSide }));
  const guns: [number, number, number][] = file[name + 'Muzzles'] ?? [];
  const clear = guns.filter(([gx, gy, gz]) => {
    const origin = new Vector3(gx + 0.2, gy, gz),
      ray = new Raycaster(origin, new Vector3(1, 0, 0), 0.04);
    if (ray.intersectObject(target).length) return false;
    ray.set(origin, new Vector3(-1, 0, 0));
    return (ray.intersectObject(target)[0]?.distance ?? 9) < 4;
  });
  for (const view of angles.length ? angles : Object.keys(views))
    await writeFile(join(folder, `jung-${name}-${view}.png`), draw(mesh, views[view], [], 7, 12));
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  console.log(
    `${name}: ${mesh.index!.count / 3} triangles, x ${min.x.toFixed(2)} to ${max.x.toFixed(2)}, y ${min.y.toFixed(2)} to ${max.y.toFixed(2)}, z ${min.z.toFixed(2)} to ${max.z.toFixed(2)}, ${clear.length} of ${guns.length} muzzles clear`,
  );
  const outline = Array.from({ length: 11 }, (_, i) => {
    const x = i === 0 ? 199.2 : i === 10 ? -199.2 : 200 - i * 40 + 0.03;
    return `[${slice(mesh, x)
      .map((v) => Math.round(v / 0.4))
      .join(', ')}]`;
  });
  console.log(`  outline: [${outline.join(', ')}],`);
  mesh.dispose();
}
