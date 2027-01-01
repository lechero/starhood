import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { equatorBasis } from '../../lib/astro/frames';
import type { Vec3 } from '../../lib/astro/kepler';
import { jdFromUnixMs } from '../../lib/astro/time';
import { sampleCourse } from '../../lib/flight/navigation';
import { Propagator, subtract } from '../../lib/flight/propagator';
import { flightSystem } from '../../lib/flight/ship-belt';
import { massOf, newGame } from '../../lib/uncharted/game';
import { crossing } from '../../lib/uncharted/job-route';
import { livingSol } from '../../lib/world/system';
import { ShipSession } from '../ship-session';
import { shipOrbit } from '../ship-transit';
import { arcAt } from './earth-ring';
import {
  JOINT,
  JOINTS,
  RING_ASIDE,
  RING_DEEP,
  RING_RADIUS,
  RING_TALL,
  ringEye,
  ringPlace,
  underRing,
} from './ring-place';

const day = jdFromUnixMs(Date.UTC(2026, 11, 26));
const at = (place: ReturnType<typeof ringPlace>) => new Vector3(...place.from);

describe('the Ring round the Earth', () => {
  it('closes on itself, with a great tower at each of eight berths', () => {
    expect(JOINT * JOINTS).toBeCloseTo(2 * Math.PI * RING_RADIUS, 3);
    expect(JOINTS % 8).toBe(0);
    const [along, inward] = arcAt(Math.PI * RING_RADIUS);
    expect(along / RING_RADIUS).toBeCloseTo(0, 9);
    expect(inward / RING_RADIUS).toBeCloseTo(2, 9);
  });

  it('lies in one place, whether a station tells where or the clock does', () => {
    const s = new ShipSession(() => {}, day, 1000).snapshot(true);
    const near = s.local!;
    expect(near.port.slot).toBeNull();
    const told = ringPlace(s, near),
      reckoned = ringPlace(s);
    expect(told.yard && reckoned.yard).toBe(true);
    expect([told.joint, reckoned.joint]).toEqual([0, 0]);
    const tower = at(told)
      .addScaledVector(new Vector3(...told.inward), RING_ASIDE.inward)
      .addScaledVector(new Vector3(...told.pole), RING_ASIDE.north);
    expect(tower.distanceTo(at(reckoned))).toBeLessThan(30);
    expect(underRing(s)).toBe(true);
  });

  it('stands over her and the Earth under her, at every berth', () => {
    const { layout } = new Propagator(livingSol, day);
    const [x, y, z] = equatorBasis(layout.nodes[layout.indexOf('earth')].axis).map((v) => new Vector3(...v));
    const places = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return { inward: x.clone().multiplyScalar(-Math.cos(a)).addScaledVector(y, -Math.sin(a)), pole: z };
    });
    for (const { inward, pole } of [...places, { inward: new Vector3(1, 0, 0), pole: new Vector3(0, 0, 1) }]) {
      const eye = ringEye(inward.toArray() as Vec3);
      const look = shipOrbit(eye.azimuth, eye.polar, new Quaternion()).invert();
      const earth = inward.clone().applyQuaternion(look);
      const ring = inward
        .clone()
        .multiplyScalar(RING_ASIDE.inward)
        .addScaledVector(pole, RING_ASIDE.north)
        .applyQuaternion(look);
      expect(earth.z).toBeLessThan(0);
      expect(earth.y).toBeLessThan(-0.2);
      expect(ring.y).toBeGreaterThan(200);
    }
  });

  // Of 1,404 flights between the Earth and seven ports, over two years, 18 came through it: one of the 763 for the Moon.
  it.each([
    ['highport', 'shackleton', null],
    ['highport', 'shackleton', 3],
    ['shackleton', 'highport', 5],
  ] as const)('leaves the way free from %s to %s, berth %s', (from, to, slot) => {
    const mass = massOf(newGame(1));
    for (const after of [0, 29]) {
      const c = crossing(day + after, from, to, slot, { at: 0, drive: 1 } as Parameters<typeof crossing>[4], mass, 0);
      const gravity = new Propagator(flightSystem(c), day + after),
        earth = gravity.layout.indexOf('earth');
      const [x, y, z] =
        from === 'highport' && slot === null
          ? [
              [1, 0, 0],
              [0, 1, 0],
              [0, 0, 1],
            ]
          : equatorBasis(gravity.layout.nodes[earth].axis);
      const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      for (let t = 0; t <= 600; t += 1) {
        const when = from === 'highport' ? c.departure + t : c.arrival - t;
        gravity.seek(when);
        const she = subtract(sampleCourse(c, when).position, gravity.position(3 * earth));
        const deep = Math.hypot(dot(she, x), dot(she, y)) * 1000 - (RING_RADIUS - RING_ASIDE.inward),
          tall = dot(she, z) * 1000 - RING_ASIDE.north;
        // Further off than its edge and her own length.
        expect(
          Math.abs(deep) < RING_DEEP / 2 + 140 && Math.abs(tall) < RING_TALL / 2 + 140,
          `${after} days, ${t} s`,
        ).toBe(false);
      }
    }
  });
});
