import { Color, Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { partById, type Component } from '../../lib/fitting/components';
import type { Frame, Hardpoint, Loadout } from '../../lib/fitting/hardpoints';
import { CLEAR } from '../craft/bays/trapeze';
import { capModel, partModel, turningModel, type Turning } from './parts';
import type { Detail } from './shapes';

// Puts the parts of a loadout on a hull. Hulls are 400 units long whatever
// their true size, so a part is drawn at 400 / length units to the metre and
// an 8 m gun is the same 8 m on a frigate and on a battleship.
export type Body = Pick<Frame, 'length' | 'hardpoints' | 'coat'>;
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

/** What the hull's own mesh does not show already. A module behind doors is drawn by craft/bays/rig.ts. */
export const drawn = (point: Hardpoint) => !point.builtIn && !point.indoors && point.mount !== 'internal';
/** A module fires from outside the doors, where its trapeze holds it. */
const lowered = (point: Hardpoint, scale: number): Hardpoint =>
  point.indoors ? { ...point, at: point.at.map((v, k) => v + point.up[k] * CLEAR * scale) as Vec3 } : point;
/** A few guns get their full model on any hull, since the camera can go right up to them. Rows of
 * small ones on a giant get the cheap one. */
const FEW = 12;
const detailFor = (part: Component, scale: number, count: number): Detail =>
  part.length * scale < 5 && count > FEW ? 'far' : 'near';

/** Every barrel aboard, where its shots leave and the way they go, in hull units. */
export function barrels(body: Body, loadout: Loadout): Barrel[] {
  const scale = unitsPerMetre(body.length);
  return body.hardpoints.flatMap((point) => {
    const part = partById(loadout.fit[point.id] ?? '');
    if (!part || !(drawn(point) || point.indoors || (point.builtIn && ['turret', 'fixed'].includes(point.mount)))) return [];
    // A turret that is part of the hull is noted where its shots leave.
    if (point.builtIn && point.mount === 'turret') return [{ point, part, at: point.at, facing: point.facing }];
    const matrix = seat(lowered(point, scale), scale),
      // Both models of a part have their muzzles in the same places.
      { muzzles, hatches } = partModel(part, point.mount, 'far');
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

type Batch = { geometry: BufferGeometry; matrices: Matrix4[]; ids: string[]; name: string; turns?: Turning };
function batches(body: Body, loadout: Loadout, caps: boolean): Batch[] {
  const scale = unitsPerMetre(body.length);
  const all = new Map<BufferGeometry, Batch>(),
    counts = new Map<string, number>();
  for (const point of body.hardpoints) {
    const id = drawn(point) && loadout.fit[point.id];
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  for (const point of body.hardpoints) {
    if (!drawn(point)) continue;
    const part = partById(loadout.fit[point.id] ?? '');
    if (!part && (!caps || point.mount === 'fixed')) continue;
    const detail = part && detailFor(part, scale, counts.get(part.id) ?? 0);
    const geometry = part ? partModel(part, point.mount, detail).geometry : capModel(point.size);
    let batch = all.get(geometry);
    if (!batch) {
      const turns = part && point.mount !== 'fixed' && detail === 'near' ? turningModel(part) : undefined;
      all.set(geometry, (batch = { geometry, matrices: [], ids: [], name: part?.name ?? 'Free mount', turns }));
    }
    batch.matrices.push(seat(point, scale));
    batch.ids.push(point.id);
  }
  return [...all.values()];
}

// Turns a second at full speed, and the seconds a gun takes to reach it, to run and to stop.
const SPEED = 3,
  GATHER = 0.3,
  RUN = 1.4,
  SLOW = 0.9;
/** How far barrels have turned so long after the gun opened fire, in radians. They stop where they began. */
export function barrelTurn(time: number) {
  const t = Math.min(Math.max(0, time), GATHER + RUN + SLOW);
  const gather = Math.min(t, GATHER),
    run = Math.min(Math.max(0, t - GATHER), RUN),
    slow = Math.max(0, t - GATHER - RUN);
  return 2 * Math.PI * SPEED * (gather ** 2 / (2 * GATHER) + run + slow - slow ** 2 / (2 * SLOW));
}

/** The parts as instanced meshes: one draw call for each kind of part, and one more for barrels that turn. */
export function mountParts(body: Body, loadout: Loadout, material: Material, { caps = true } = {}) {
  const root = new Group();
  root.name = 'Parts';
  const coat = body.coat === undefined ? undefined : new Color(body.coat);
  /** Small turrets with the way out of the hull, for a ship that pulls them in. */
  const small = new Map(
    body.hardpoints.flatMap((point) => {
      const part = partById(loadout.fit[point.id] ?? '');
      const deep =
        part && point.mount === 'turret' && point.size === 'S' && 1.3 * part.length * unitsPerMetre(body.length);
      return deep ? [[point.id, new Vector3(...point.up).normalize().multiplyScalar(-deep)] as const] : [];
    }),
  );
  const sinking: { mesh: InstancedMesh; seats: { by: Vector3; at: Matrix4 }[] }[] = [];
  const rotors: { mesh: InstancedMesh; seats: { id: string; at: Matrix4 }[] }[] = [];
  const add = (geometry: BufferGeometry, matrices: Matrix4[], name: string) => {
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    mesh.name = name;
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (coat) mesh.setColorAt(i, coat);
    });
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    return mesh;
  };
  for (const { geometry, matrices, ids, name, turns } of batches(body, loadout, caps)) {
    const mesh = add(turns?.still ?? geometry, matrices, name);
    mesh.userData.ids = ids;
    if (ids.some((id) => small.has(id)))
      sinking.push({ mesh, seats: ids.map((id, i) => ({ by: small.get(id) ?? new Vector3(), at: matrices[i] })) });
    if (!turns) continue;
    const seats = matrices.flatMap((m, i) =>
      turns.at.map((at) => ({ id: ids[i], at: m.clone().multiply(new Matrix4().makeTranslation(...at)) })),
    );
    const places = seats.map((seat) => seat.at);
    rotors.push({ mesh: add(turns.barrels, places, `${name}, barrels`), seats });
  }
  const turned = new Matrix4(),
    place = new Matrix4();

  return {
    root,
    /** Turn the barrels of the chain guns to where the clock of the salvo puts them. */
    turn(time: number, starts: Record<string, number>) {
      for (const { mesh, seats } of rotors) {
        seats.forEach(({ id, at }, i) =>
          mesh.setMatrixAt(i, place.multiplyMatrices(at, turned.makeRotationX(barrelTurn(time - (starts[id] ?? 0))))),
        );
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    /** Pull her small turrets into the hull: 0 is out, 1 is gone. */
    sink(amount: number) {
      for (const { mesh, seats } of sinking) {
        seats.forEach(({ by, at }, i) =>
          mesh.setMatrixAt(i, turned.makeTranslation(by.x * amount, by.y * amount, by.z * amount).multiply(at)),
        );
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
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
