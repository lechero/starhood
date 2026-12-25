import { Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { partById, type Component } from '../../lib/fitting/components';
import type { Frame, Hardpoint, Loadout } from '../../lib/fitting/hardpoints';
import { capModel, partModel } from './parts';
import type { Detail } from './shapes';

// Puts the parts of a loadout on a hull. Hulls are 400 units long whatever
// their true size, so a part is drawn at 400 / length units to the metre and
// an 8 m gun is the same 8 m on a frigate and on a battleship.
export type Body = Pick<Frame, 'length' | 'hardpoints'>;
export type Barrel = { point: Hardpoint; part: Component; at: Vec3; facing: Vec3 };
export const unitsPerMetre = (length: number) => 400 / length;

/** Base ring to hull: +X along the facing, +Z out of the surface. */
export function seat(point: Hardpoint, scale: number) {
  const up = new Vector3(...point.up).normalize(),
    facing = new Vector3(...point.facing);
  // A turret on a sloped plate looks along the plate.
  const x = facing.addScaledVector(up, -facing.dot(up));
  if (x.lengthSq() < 1e-6) x.set(up.z, 0, -up.x);
  x.normalize();
  const y = up.clone().cross(x);
  return new Matrix4()
    .makeBasis(x, y, up)
    .scale(new Vector3(scale, scale, scale))
    .setPosition(...point.at);
}

/** What the hull's own mesh does not show already. */
export const drawn = (point: Hardpoint) => !point.builtIn && point.mount !== 'internal';
const detailFor = (part: Component, scale: number): Detail => (part.length * scale < 5 ? 'far' : 'near');

/** Every barrel aboard, where its shots leave and the way they go, in hull units. */
export function barrels(body: Body, loadout: Loadout): Barrel[] {
  const scale = unitsPerMetre(body.length);
  return body.hardpoints.flatMap((point) => {
    const part = partById(loadout.fit[point.id] ?? '');
    if (!part || !(drawn(point) || (point.builtIn && ['turret', 'fixed'].includes(point.mount)))) return [];
    // A turret that is part of the hull is noted where its shots leave.
    if (point.builtIn && point.mount === 'turret') return [{ point, part, at: point.at, facing: point.facing }];
    const matrix = seat(point, scale),
      { muzzles, hatches } = partModel(part, point.mount, detailFor(part, scale));
    // A barrel shoots the way its part looks, and a missile cell straight out of its door.
    const leaving = (points: Vec3[], axis: number) =>
      points.map((from) => ({
        point,
        part,
        at: new Vector3(...from).applyMatrix4(matrix).toArray() as Vec3,
        facing: new Vector3().setFromMatrixColumn(matrix, axis).normalize().toArray() as Vec3,
      }));
    return [...leaving(muzzles, 0), ...leaving(hatches, 2)];
  });
}

type Batch = { geometry: BufferGeometry; matrices: Matrix4[]; ids: string[]; name: string };
function batches(body: Body, loadout: Loadout, caps: boolean): Batch[] {
  const scale = unitsPerMetre(body.length);
  const all = new Map<BufferGeometry, Batch>();
  for (const point of body.hardpoints) {
    if (!drawn(point)) continue;
    const part = partById(loadout.fit[point.id] ?? '');
    if (!part && (!caps || point.mount === 'fixed')) continue;
    const geometry = part ? partModel(part, point.mount, detailFor(part, scale)).geometry : capModel(point.size);
    let batch = all.get(geometry);
    if (!batch) all.set(geometry, (batch = { geometry, matrices: [], ids: [], name: part?.name ?? 'Free mount' }));
    batch.matrices.push(seat(point, scale));
    batch.ids.push(point.id);
  }
  return [...all.values()];
}

/** The parts as instanced meshes: one draw call for each kind of part. */
export function mountParts(body: Body, loadout: Loadout, material: Material, { caps = true } = {}) {
  const root = new Group();
  root.name = 'Parts';
  for (const { geometry, matrices, ids, name } of batches(body, loadout, caps)) {
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    mesh.name = name;
    mesh.userData.ids = ids;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
  }
  return {
    root,
    /** Frees the instances. The part models themselves are shared. */
    dispose() {
      for (const mesh of root.children) (mesh as InstancedMesh).dispose();
      root.clear();
    },
  };
}

/** The same parts as one plain mesh, for scripts, tests and exports. */
export function partsGeometry(body: Body, loadout: Loadout, { caps = true } = {}): BufferGeometry | undefined {
  const pieces = batches(body, loadout, caps).flatMap(({ geometry, matrices }) =>
    matrices.map((m) => geometry.clone().applyMatrix4(m)),
  );
  return pieces.length ? mergeGeometries(pieces) : undefined;
}
