import { expect, it } from 'vitest';
import { PD_RANGE } from '../lib/flight/defense';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { equipment } from '../lib/flight/shipyard';
import { rings, smooth, tacticalProjection, toward, vega } from './ship-tactical';

it('fits all five systems around Vega at the default logarithmic scale', () => {
  const dial = tacticalProjection(250, PULSE_RANGE, 0, 0);
  expect(rings.map((ring) => ring.km)).toEqual([
    PULSE_RANGE,
    MISSILE_RANGE,
    QUIET_RANGE,
    equipment(vega).gun.range,
    PD_RANGE,
  ]);
  const radii = rings.map((ring) => dial.toPixels(ring.km));
  expect(radii[0]).toBeCloseTo(dial.radius);
  expect(radii.at(-1)).toBeGreaterThan(dial.inner);
  for (let i = 1; i < radii.length; i++) expect(radii[i]).toBeLessThan(radii[i - 1]);
});

it('places contacts on their matching rings at every scale and rotation, including out of plane', () => {
  for (const { km } of rings) {
    for (const linear of [0, 0.5, 1]) {
      const dial = tacticalProjection(200, km, Math.PI / 2, linear);
      const p = dial.project([0, km * 0.6, km * 0.8]);
      expect(dial.project([0, km * 0.6, -km * 0.8])).toEqual(p);
      expect(p.km).toBeCloseTo(km);
      expect(p.x).toBeCloseTo(dial.radius);
      expect(p.y).toBeCloseTo(0);
      expect(dial.project([0, 0, 0]).r).toBe(0);
    }
  }
});

it('keeps linear distances proportional and bearings aligned with the overhead camera', () => {
  const dial = tacticalProjection(200, QUIET_RANGE, 0, 1);
  expect(dial.project([0, QUIET_RANGE / 2, 0]).y).toBeCloseTo(-100);
  expect(dial.project([-QUIET_RANGE / 4, 0, 0]).x).toBeCloseTo(-50);
  expect(dial.project([MISSILE_RANGE, 0, 0]).r).toBeGreaterThan(dial.radius);
});

it('reverses the camera from its current progress and settles exactly at either end', () => {
  const halfway = toward(0, 1, 0.5);
  expect(smooth(halfway)).toBe(0.5);
  expect(toward(halfway, 0, 0.25)).toBe(0.25);
  expect(smooth(toward(halfway, 0, 0.8))).toBe(0);
  expect(smooth(toward(halfway, 1, 0.8))).toBe(1);
});
