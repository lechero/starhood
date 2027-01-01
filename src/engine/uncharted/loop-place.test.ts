import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { jdFromIso } from '../../lib/astro/time';
import { lagrangePoints, voyageSol } from '../../lib/flight/lagrange';
import { stationOrbitAt } from '../../lib/flight/navigation';
import { Propagator, subtract } from '../../lib/flight/propagator';
import { hullPose } from '../../lib/flight/steering';
import { designFor, facilitiesFor } from '../facilities';
import { BEAM_DEPTH, COLLIDER, LOOP_RADIUS } from './loop-place';

const epoch = jdFromIso('2027-01-01T04:45:30Z');
/** A station at its berth: where it is, and how the view turns it. */
function berth(gravity: Propagator, id: string, slot: number, elapsed: number) {
  const { position, orbitalVelocity } = stationOrbitAt(gravity, id, elapsed, [0, 0, 0], slot);
  const at = new Vector3(...subtract(position, gravity.position(3 * gravity.layout.indexOf(id))));
  const [x, y, z] = orbitalVelocity;
  return { at, turn: hullPose(Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y)), new Quaternion()) };
}

it('runs one ring of 136 km through the middle of all eight halls', () => {
  expect((2 * Math.PI * LOOP_RADIUS) / 1000).toBeCloseTo(136, 0);
  expect(facilitiesFor(COLLIDER).map(designFor)).toEqual(Array(8).fill('collider'));
  const gravity = new Propagator(voyageSol, epoch);
  for (const elapsed of [0, 90_000])
    for (let slot = 0; slot < 8; slot++) {
      const { at, turn } = berth(gravity, COLLIDER, slot, elapsed);
      const beam = new Vector3(0, BEAM_DEPTH, 0).applyQuaternion(turn).addScaledVector(at, 1000);
      expect(beam.length(), 'hall ' + slot).toBeCloseTo(LOOP_RADIUS, 1);
      expect(Math.abs(beam.z)).toBeLessThan(1e-3);
      // The barrel lies along the ring there.
      expect(Math.abs(new Vector3(1, 0, 0).applyQuaternion(turn).dot(beam.normalize()))).toBeLessThan(1e-6);
    }
});

it('keeps the Sun square to the shaft that farms and telescopes turn on', () => {
  const gravity = new Propagator(voyageSol, epoch);
  for (const { id } of lagrangePoints) {
    const { turn } = berth(gravity, id, 3, 0);
    const point = new Vector3(...gravity.position(3 * gravity.layout.indexOf(id)));
    const sun = point.negate().normalize().applyQuaternion(turn.invert());
    // The shaft is the station's own Z. Nothing out here leaves the plane of the worlds by much.
    expect(Math.abs(sun.z), id).toBeLessThan(0.1);
  }
});
