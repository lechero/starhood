import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../lib/astro/kepler';
import { partById } from '../../../lib/fitting/components';
import { batteryFor } from '../../battle-loadout';
import { craftGeometry } from '../hulls';
import { craftPlans, craftIds } from '../plans';
import { actionOf, arrives, roundAt } from './actions';
import { modulesFor, standardModule } from './desk';
import { bayFrame, roomOf } from './frame';
import { trueMeters } from './rig';
import { skylineOf } from './skyline';

// Every craft that is ready and has weapons bays. There is none yet on the
// branch that made the modules, and this needs no change when they come.

const bays = craftIds.flatMap((id) =>
  craftPlans[id].ready ? craftPlans[id].bays.map((bay) => ({ id, bay, name: `${id} · ${bay.id}` })) : [],
);

/** The triangles of a hull that come near a set of points, in a mesh of their own. */
function near(hull: BufferGeometry, points: Vector3[]) {
  const low = new Vector3(Infinity, Infinity, Infinity),
    high = low.clone().negate();
  for (const p of points) {
    low.min(p);
    high.max(p);
  }
  const { array } = hull.getAttribute('position'),
    index = hull.index?.array,
    count = index?.length ?? array.length / 3,
    found: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map((k) => 3 * (index ? index[i + k] : i + k));
    if (
      [low.x, low.y, low.z].every((v, axis) => corners.some((c) => array[c + axis] >= v)) &&
      [high.x, high.y, high.z].every((v, axis) => corners.some((c) => array[c + axis] <= v))
    )
      for (const c of corners) found.push(array[c], array[c + 1], array[c + 2]);
  }
  const part = new BufferGeometry();
  part.setAttribute('position', new BufferAttribute(new Float32Array(found), 3));
  return new Mesh(part, new MeshBasicMaterial({ side: DoubleSide }));
}

describe('the weapons bays of every ready craft', () => {
  it('have ids of their own', () => {
    for (const id of craftIds) {
      const names = craftPlans[id].bays.map((bay) => bay.id);
      expect(new Set(names).size, id).toBe(names.length);
    }
  });

  it('leave the live battles alone', () => {
    for (const { id, name } of bays) expect(batteryFor(id).tubes, name).toBe(false);
  });

  it.each(bays.length ? bays : [{ name: 'none yet' } as (typeof bays)[number]])('$name', ({ id, bay }) => {
    if (!bay) return;
    const plan = craftPlans[id],
      module = partById(standardModule(bay))!;
    expect(module.size, 'her own module fits').toBe(bay.size);
    // A station as large as modules are made for, to a tenth, or the picture draws them smaller than they are.
    expect(plan.mesh / plan.metres / roomOf(bay).grain, 'room for a module in its true size').toBeLessThan(1.1);

    const frame = bayFrame(bay),
      hull = craftGeometry(id, { openBays: true }),
      ahead = skylineOf(hull, bay);
    for (const { id: load, name: title } of modulesFor(bay)) {
      const { rounds, beams } = actionOf(load, bay.size, roomOf(bay).lanes, trueMeters(bay, plan), ahead);
      const ways = [
        ...rounds.map((r) =>
          Array.from({ length: 13 }, (_, i) => roundAt(r, r.start + 0.001 + ((arrives(r) - r.start) * i) / 12)),
        ),
        ...beams.map(({ from, to }): Vec3[] => [from, to]),
      ].map((way) => way.map((at) => new Vector3(...at).applyMatrix4(frame)));
      const body = near(hull, ways.flat()),
        ray = new Raycaster(),
        step = new Vector3();
      for (const way of ways)
        for (let i = 1; i < way.length; i++) {
          step.subVectors(way[i], way[i - 1]);
          ray.far = step.length();
          ray.set(way[i - 1], step.normalize());
          const [hit] = ray.intersectObject(body);
          expect(
            hit?.point.toArray().map((v) => +v.toFixed(2)),
            `${title} hits her own hull`,
          ).toBeUndefined();
        }
    }
  });
});
