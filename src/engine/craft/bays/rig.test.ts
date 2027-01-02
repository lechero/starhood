import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Vec3 } from '../../../lib/astro/kepler';
import { craftBays } from '../../../lib/fitting/components/craft-bays';
import { capitals } from '../../capitals';
import { baysOf, inspectionViews } from '../../fleet-inspection';
import type { WeaponBay } from '../types';
import { actionOf, arrives, roundAt } from './actions';
import { leafGeometry } from './doors';
import { bayFrame, madeFor, roomOf } from './frame';
import { galleryBays } from './gallery';
import { bayPose } from './poses';
import { bayRig, trueMeters } from './rig';
import { skylineOf } from './skyline';
import { bedBays, bedGeometry, bedPlan } from './test-bed';
import { BAY_SECONDS, calmBay, FIRE } from './timeline';

const paint = new MeshBasicMaterial();
/** Everything that is seen, with its place to a tenth of a millimeter. */
function picture(root: Object3D) {
  const seen: string[] = [];
  const look = (o: Object3D) => {
    if (!o.visible) return;
    o.updateMatrix();
    const places = o instanceof InstancedMesh ? Array.from(o.instanceMatrix.array.subarray(0, 16 * o.count)) : [];
    if (o instanceof Mesh) seen.push([...o.matrix.elements, ...places].map((v) => v.toFixed(4)).join());
    o.children.forEach(look);
  };
  look(root);
  return seen;
}

describe('the bays as they are drawn', () => {
  it('take every module through the whole clock and give all of it back', () => {
    const hull = bedGeometry({ openBays: true }),
      rig = bayRig(bedPlan, 1, paint, hull);
    let given = 0;
    const shapes = new Set<object>();
    for (const bay of bedBays)
      for (const part of craftBays.filter((p) => p.size === bay.size)) {
        for (let seconds = 0; seconds <= BAY_SECONDS; seconds += 0.4) {
          rig.update({ bay: bay.id, module: part.id, seconds });
          rig.root.traverse((o) => {
            if (!(o instanceof Mesh)) return;
            expect(o.matrix.elements.every(Number.isFinite), `${part.id} at ${seconds}`).toBe(true);
            if (shapes.has(o.geometry)) return;
            shapes.add(o.geometry);
            o.geometry.addEventListener('dispose', () => given++);
          });
        }
        expect(picture(rig.root).length, part.id).toBeGreaterThan(bedBays.length);
      }
    rig.dispose();
    expect(given).toBe(shapes.size);
  });

  it('look the same however one comes to a moment', () => {
    const [bay] = bedBays,
      one = bayRig(bedPlan, 1, paint),
      two = bayRig(bedPlan, 1, paint);
    for (const seconds of [0, 1.4, 2.6, 3.4, 6.9]) one.update({ bay: bay.id, module: 'bay-rack', seconds });
    one.update({ bay: bay.id, module: 'bay-rack', seconds: 2.9 });
    two.update({ bay: bay.id, module: 'bay-rack', seconds: 2.9 });
    expect(picture(one.root)).toEqual(picture(two.root));
  });

  it('hold still for somebody who asked for less motion', () => {
    const [bay] = bedBays,
      rig = bayRig(bedPlan, 1, paint),
      at = (seconds: number) => {
        rig.update({ bay: bay.id, module: 'bay-rack', seconds }, true);
        return picture(rig.root).join('\n');
      };
    const clock = Array.from({ length: 81 }, (_, i) => (BAY_SECONDS * i) / 80);
    // The stills of the clock, and nothing in between.
    const stills = (picture: (seconds: number) => unknown) => new Set(clock.map(picture)).size;
    expect(stills(at)).toBeLessThanOrEqual(stills((s) => calmBay(s, FIRE + actionOf('bay-rack', 'XS').still)));
    expect(stills(at)).toBeGreaterThan(3);
  });

  it('draw a module in its true size, and never larger than its room', () => {
    const [bay] = bedBays,
      wide = { ...bay, length: bay.length * 2, width: bay.width * 2 },
      tight = { ...bay, width: bay.width / 2 };
    expect(trueMeters(bay, bedPlan)).toBeCloseTo(1);
    expect(trueMeters(wide, bedPlan)).toBeCloseTo(0.5);
    expect(trueMeters(tight, bedPlan)).toBeLessThanOrEqual(1.03);
    for (const each of [bay, wide, tight])
      expect(roomOf(each).w / roomOf(each).lanes.length).toBeGreaterThanOrEqual(madeFor.XS[1] - 1e-9);
  });

  it('paint the doors as the plan says, and blue-gray without a word', () => {
    const colors = (bay: WeaponBay) => [...leafGeometry(bay).getAttribute('color').array].join();
    expect(colors({ ...bedBays[0], paint: 0x8a2f24 })).not.toBe(colors(bedBays[0]));
    expect(colors({ ...bedBays[0], paint: undefined })).toBe(colors(bedBays[0]));
  });
});

describe('a hull in the way of a shot', () => {
  const [bay] = bedBays,
    { grain } = roomOf(bay);
  /** A block in the space of the bay, from one corner to the other. */
  const block = (from: Vec3, to: Vec3) =>
    new BoxGeometry(...(to.map((v, i) => v - from[i]) as Vec3))
      .applyMatrix4(new Matrix4().makeTranslation(...(to.map((v, i) => (v + from[i]) / 2) as Vec3)))
      .applyMatrix4(bayFrame(bay));
  const nose: [Vec3, Vec3] = [
      [7, -3, -1],
      [30, 3, 4],
    ],
    wing: [Vec3, Vec3] = [
      [-6, 1, -1],
      [14, 1.4, 12],
    ];
  const inside = ([x, y, z]: Vec3, [a, b]: [Vec3, Vec3]) =>
    x > a[0] && x < b[0] && y > a[1] && y < b[1] && z > a[2] && z < b[2];

  it('is seen from the bay, cell by cell', () => {
    const over = skylineOf(block(...nose), bay);
    expect(over(0, 0)).toBe(-Infinity);
    expect(over(18, 0)).toBeCloseTo(4, 3);
    expect(over(18, 6)).toBe(-Infinity);
    expect(over(1e4, 0)).toBe(-Infinity);
    expect(grain).toBeGreaterThan(0);
  });

  it.each(craftBays.filter((p) => p.size === 'XS').map((p) => p.id))('%s goes round a nose and a wing', (id) => {
    for (const shape of [nose, wing]) {
      const { rounds, targets } = actionOf(id, 'XS', [0], 1, skylineOf(block(...shape), bay));
      for (const r of rounds)
        for (let k = 0; k <= 200; k++)
          expect(inside(roundAt(r, r.start + ((arrives(r) - r.start) * k) / 200), shape), id).toBe(false);
      for (const t of targets) expect(inside(t.at, shape), id).toBe(false);
    }
    // And nothing changes where nothing is in the way.
    expect(actionOf(id, 'XS', [0], 1, () => -Infinity)).toEqual(actionOf(id, 'XS'));
  });
});

describe('the bays of a craft on show', () => {
  it('open, show a module and shut, and leave her as she was', () => {
    const shut = bedGeometry(),
      hull = new Mesh(shut, paint),
      frame = new Group().add(hull),
      wake = vi.fn();
    const show = galleryBays({ id: 'falcon', plan: bedPlan, frame, hull, skin: paint, wake })!;
    expect(show.modules).toHaveLength(craftBays.length);
    expect(hull.geometry).not.toBe(shut);
    const run = () => {
      let steps = 0;
      while (show.update(0.05, false)) steps++;
      return steps;
    };
    const before = picture(frame);
    show.doors(true);
    expect(run()).toBeGreaterThan(20);
    expect(picture(frame)).not.toEqual(before);
    // A size S module goes to the bay that takes it.
    show.choose('bay-lance');
    run();
    show.doors(false);
    run();
    show.doors(false);
    expect(show.update(0.05, false)).toBe(false);
    expect(picture(frame)).toEqual(before);
    expect(wake).toHaveBeenCalledTimes(4);
    show.dispose();
    expect(hull.geometry).toBe(shut);
    expect(frame.children).toEqual([hull]);
    expect(
      galleryBays({ id: 'falcon', plan: { ...bedPlan, bays: [] }, frame, hull, skin: paint, wake }),
    ).toBeUndefined();
  });
});

describe('the view into the bays', () => {
  it('looks from the side that no wing stands on', () => {
    const flank = bedBays[2],
      above = new BoxGeometry(12, 9, 0.2).translate(flank.at[0], flank.at[1] + 4.5, flank.at[2] + 0.8),
      pose = (fires: boolean, hull?: Parameters<typeof bayPose>[3]) => bayPose(flank, 1, fires, hull);
    for (const fires of [true, false]) {
      // The angle from the zenith: under the horizon it is more than a right angle.
      expect(pose(fires)[4]).toBeLessThan(Math.PI / 2);
      expect(pose(fires, skylineOf(above, flank))[4]).toBeGreaterThan(Math.PI / 2);
      expect(pose(fires, () => -Infinity)).toEqual(pose(fires));
    }
  });

  it('is there only for a craft that has some', () => {
    for (const ship of capitals) {
      expect(inspectionViews(ship).includes('Doors'), ship.name).toBe(baysOf(ship).length > 0);
      expect(new Set(inspectionViews(ship)).size, ship.name).toBe(inspectionViews(ship).length);
    }
  });
});
