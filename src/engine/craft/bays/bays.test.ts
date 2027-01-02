import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { craftBays } from '../../../lib/fitting/components/craft-bays';
import { partModel } from '../../fitting/parts';
import { HullBuilder } from '../../aurora/mesh';
import { coarse } from '../../aurora/surfaces';
import { leafMatrix, shutDoors } from '../bay-kit';
import type { WeaponBay } from '../types';
import { DEEP, leafGeometry, leafPose, leavesOf, onLeaf, leafWidth } from './doors';
import { bayFrame, roomOf } from './frame';
import { RIB, roomGeometry } from './room';
import { bedBays, bedGeometry, bedMetres, withDoors } from './test-bed';
import {
  BAY_SECONDS,
  CEASE,
  DOORS_OPEN,
  DOORS_SHUT,
  FIRE,
  MODULE_IN,
  MODULE_OUT,
  READY,
  bayAt,
  calmBay,
} from './timeline';
import { footAt, headroom, legsAt } from './trapeze';

const kinds = ['split', 'fold', 'slide'] as const;
const every = bedBays.flatMap((bay) => kinds.map((doors) => withDoors(bay, doors)));
const named = every.map((bay) => [`${bay.id}, ${bay.doors}`, bay] as const);
const steps = Array.from({ length: 41 }, (_, i) => i / 40);
const boxOf = (geometry: BufferGeometry) => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

describe('the clock of a bay', () => {
  it('opens, brings the module out, fires, takes it in and shuts, in that order', () => {
    const times = [
      0,
      ...DOORS_OPEN.slice(1),
      ...MODULE_OUT,
      READY,
      FIRE,
      CEASE,
      ...MODULE_IN,
      ...DOORS_SHUT,
      BAY_SECONDS,
    ];
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect([0, 0.5, 1.5, 2.1, 3, 6, 7, 8].map((t) => bayAt(t).phase)).toEqual([
      'shut',
      'opening',
      'out',
      'ready',
      'firing',
      'in',
      'closing',
      'shut',
    ]);
    expect(bayAt(READY)).toMatchObject({ doors: 1, out: 1 });
    expect(bayAt(BAY_SECONDS)).toMatchObject({ doors: 0, out: 0 });
  });

  it('never moves the module behind doors that are not wide open', () => {
    for (let t = 0; t <= BAY_SECONDS; t += 0.01) {
      const { doors, out } = bayAt(t);
      if (out > 0) expect(doors, `at ${t}`).toBe(1);
      expect(doors).toBeGreaterThanOrEqual(0);
      expect(doors).toBeLessThanOrEqual(1);
    }
  });

  it('is the same however one comes to a moment, and stays inside its ends', () => {
    expect(bayAt(3.2)).toEqual(bayAt(3.2));
    expect(bayAt(-5)).toEqual(bayAt(0));
    expect(bayAt(99)).toEqual(bayAt(BAY_SECONDS));
  });

  it('shows stills to somebody who asked for less motion', () => {
    const seen = new Set<number>();
    for (let t = 0; t <= BAY_SECONDS; t += 0.05) seen.add(calmBay(t, 3.4));
    expect(seen.size).toBe(6);
    for (const still of seen) {
      const { doors, out } = bayAt(still);
      // Nothing is ever caught halfway.
      expect([0, 1], `doors at ${still}`).toContain(doors);
      expect([0, 1], `module at ${still}`).toContain(out);
    }
  });
});

describe.each(named)('the doors of %s', (_, bay) => {
  const room = roomOf(bay),
    wide = leafWidth(bay.doors, room);
  /** The corners of a leaf, and points along its edges. */
  const points = (open: number) =>
    leavesOf(bay.doors).flatMap((leaf) => {
      const pose = leafPose(bay.doors, room, leaf, open);
      return [0, 0.25, 0.5, 0.75, 1].flatMap((k) =>
        [0, -DEEP].map((h) => ({ side: leaf.side, panel: leaf.panel, at: onLeaf(pose, k * wide, h) })),
      );
    });

  it('never cut into the skin round the opening', () => {
    for (const open of steps)
      for (const { at } of points(open))
        if (Math.abs(at[0]) > room.w / 2 + 1e-6) expect(at[1], `open ${open}`).toBeGreaterThan(-1e-6);
  });

  it('never cut into the leaf across from them', () => {
    for (const open of steps)
      for (const { side, at } of points(open)) expect(side * at[0], `open ${open}`).toBeGreaterThan(-0.001);
  });

  it('leave the whole way free for the module', () => {
    for (const { at } of points(1)) expect(Math.abs(at[0])).toBeGreaterThan(room.w / 2 - 0.15);
  });

  it('lie flush when they are shut', () => {
    for (const { at } of points(0)) {
      expect(at[1]).toBeLessThanOrEqual(0.0201);
      expect(Math.abs(at[0])).toBeLessThan(room.w / 2);
    }
    const shut = leavesOf(bay.doors).map((leaf) =>
      boxOf(leafGeometry(bay).applyMatrix4(leafMatrix(leafPose(bay.doors, room, leaf, 0)))),
    );
    const all = shut.reduce((sum, box) => sum.union(box), new Box3());
    // Together they fill the opening, but for the seams.
    expect(all.max.y - all.min.y).toBeGreaterThan(room.w - 0.06);
    expect(all.max.x - all.min.x).toBeGreaterThan(room.l - 0.06);
  });
});

describe('a module on its trapeze', () => {
  const pairs = every.flatMap((bay) =>
    craftBays
      .filter((part) => part.size === bay.size)
      .map((part) => [`${part.id} in ${bay.id}, ${bay.doors}`, part, bay] as const),
  );
  it.each(pairs)('%s comes out between the doors and touches nothing', (_, part, bay) => {
    const room = roomOf(bay),
      /** Meters of the bay to a real one. */
      real = 1 / (bedMetres * room.grain);
    const box = boxOf(partModel(part).geometry.clone().scale(real, real, real));
    expect(box.max.x - box.min.x).toBeLessThan(room.l - 0.2);
    expect(box.max.z).toBeLessThan(headroom(room));
    const wide = Math.max(box.max.y, -box.min.y);
    // Between the frames of the room, and between the doors when they stand open.
    expect(wide).toBeLessThan(room.w / 2 - RIB - 0.02);
    const open = leavesOf(bay.doors).map((leaf) =>
      boxOf(leafGeometry(bay).applyMatrix4(leafMatrix(leafPose(bay.doors, room, leaf, 1)))),
    );
    for (const out of steps) {
      const foot = footAt(room, out),
        here = box.clone().translate(new Vector3(0, 0, foot));
      for (const door of open) expect(here.intersectsBox(door), `out ${out}`).toBe(false);
      expect(here.min.z).toBeGreaterThan(-room.d);
    }
    // Under shut doors it lies below every frame of them.
    const shut = leavesOf(bay.doors).map((leaf) =>
      boxOf(leafGeometry(bay).applyMatrix4(leafMatrix(leafPose(bay.doors, room, leaf, 0)))),
    );
    for (const door of shut)
      expect(
        box
          .clone()
          .translate(new Vector3(0, 0, footAt(room, 0)))
          .intersectsBox(door),
      ).toBe(false);
  });

  it('stands on legs that keep their length and stay in the room', () => {
    for (const bay of bedBays) {
      const room = roomOf(bay);
      const long = steps.map((out) => {
        for (const { from, to } of legsAt(room, out))
          for (const [x, z] of [from, to]) {
            expect(Math.abs(x)).toBeLessThan(room.l / 2 - 0.1);
            expect(z).toBeGreaterThanOrEqual(-room.d);
          }
        const [{ from, to }] = legsAt(room, out);
        return Math.hypot(to[0] - from[0], to[1] - from[1]);
      });
      for (const l of long) expect(l).toBeCloseTo(long[0], 9);
    }
  });
});

describe('the room and the hull', () => {
  it('stays inside the opening and the depth that the plan gives it', () => {
    for (const bay of every) {
      const { l, w, d } = roomOf(bay),
        box = boxOf(roomGeometry(bay));
      expect(box.max.x).toBeLessThanOrEqual(l / 2 + 1e-4);
      expect(box.max.y).toBeLessThanOrEqual(w / 2 + 1e-4);
      expect(box.min.z).toBeGreaterThanOrEqual(-d - 1e-4);
      expect(box.max.z).toBeLessThanOrEqual(0.02);
    }
  });

  it('shuts a hole in the hull, or leaves it open', () => {
    const skin = new MeshBasicMaterial({ side: DoubleSide });
    const [open, shut] = [true, false].map((openBays) => new Mesh(bedGeometry({ openBays }), skin));
    for (const { at, out } of bedBays) {
      const way = new Vector3(...out),
        ray = new Raycaster(new Vector3(...at).addScaledVector(way, 1), way.clone().negate());
      // Off the seam, so that the ray meets a leaf.
      ray.ray.origin.add(new Vector3(0.3, out[2] ? 0.1 : 0, out[2] ? 0 : 0.1));
      expect(ray.intersectObject(shut)[0].distance).toBeCloseTo(1, 1);
      expect(ray.intersectObject(open)[0]?.distance ?? Infinity).toBeGreaterThan(1.5);
    }
  });

  it('has plain doors in a parked row, as large and as flush as the real ones', () => {
    for (const bay of bedBays)
      for (const doors of ['split', 'fold', 'slide'] as const) {
        const near = new HullBuilder(),
          far = new HullBuilder();
        shutDoors(near, withDoors(bay, doors));
        coarse(0.4, () => shutDoors(far, withDoors(bay, doors)));
        const [one, other] = [near, far].map((b) => b.geometry());
        expect(other.index!.count / 3, doors).toBeLessThan(40);
        expect(other.index!.count * 8, doors).toBeLessThan(one.index!.count);
        for (const g of [one, other]) g.computeBoundingBox();
        for (const end of ['min', 'max'] as const)
          expect(other.boundingBox![end].distanceTo(one.boundingBox![end]), doors).toBeLessThan(0.02);
      }
  });

  it('turns every bay so that it opens outwards and looks to the bow', () => {
    for (const bay of every) {
      const m = bayFrame(bay),
        size = roomOf(bay).grain;
      const [x, , z] = [0, 1, 2].map((i) => new Vector3().setFromMatrixColumn(m, i).divideScalar(size));
      expect(x.x).toBeCloseTo(1);
      expect(z.distanceTo(new Vector3(...bay.out))).toBeLessThan(1e-9);
      expect(m.determinant()).toBeGreaterThan(0);
      expect(new Vector3().applyMatrix4(m).distanceTo(new Vector3(...bay.at))).toBeLessThan(1e-9);
    }
    const sloped: WeaponBay = { ...bedBays[0], out: [0.2, 0.7, -0.6] };
    expect(new Matrix4().copy(bayFrame(sloped)).determinant()).toBeGreaterThan(0);
  });
});
