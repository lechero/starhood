// Run with node --import tsx scripts/hull-check.ts <ship id> [...]. Says what the
// finish makes of a hull: how long the shade map and the structures take, how
// many things stand on her, and how large they are in meters.
import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { clutter } from '../src/engine/finish/clutter';
import { hollows } from '../src/engine/finish/hollows';
import { mountParts } from '../src/engine/fitting/mount';
import { libraryHull } from '../src/engine/library-hulls';

for (const id of process.argv.slice(2)) {
  const hull = libraryHull(id);
  if (!hull?.coat?.clutter) throw new Error('No hull with a coat called ' + id);
  const skin = new MeshBasicMaterial(),
    root = new Group(),
    geometry = (await hull.load()).geometry();
  root.add(mountParts(hull.ship.frame, hull.ship.standard, skin).root, new Mesh(geometry, skin));
  const start = performance.now(),
    map = hollows(root, skin),
    mapped = performance.now(),
    group = clutter(geometry, map, hull.metres, hull.coat.clutter, skin),
    end = performance.now();
  const sizes: number[] = [],
    at = new Matrix4();
  let triangles = 0;
  for (const mesh of group.children as InstancedMesh[]) {
    triangles += (mesh.count * (mesh.geometry.index?.count ?? 0)) / 3;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, at);
      sizes.push((at.getMaxScaleOnAxis() * hull.metres) / 400);
    }
  }
  sizes.sort((a, b) => b - a);
  const metres = (n: number) => n.toFixed(n < 10 ? 1 : 0);
  console.log(
    `${id}: map ${Math.round(mapped - start)} ms, structures ${Math.round(end - mapped)} ms, ${sizes.length} things of ${Math.round(triangles)} triangles on ${geometry.index!.count / 3}. Largest ${sizes.slice(0, 5).map(metres).join(', ')} m, middle ${metres(sizes[sizes.length >> 1] ?? 0)} m, smallest ${metres(sizes.at(-1) ?? 0)} m.`,
  );
}
