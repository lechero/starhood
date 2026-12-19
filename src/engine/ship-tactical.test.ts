import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PD_RANGE } from '../lib/flight/defense';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { equipment } from '../lib/flight/shipyard';
import { dialRadius, HULL_RANGE, rings, smooth, tacticalProjection, toward, vega } from './ship-tactical';
import { overheadPose, shipOrbit } from './ship-transit';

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

it.each([0, 1])('enlarges the hull inside point defense without losing the heading arrow (linear=%i)', (linear) => {
  const radius = dialRadius(393, 635);
  let length = 0;
  for (const range of [linear ? QUIET_RANGE : PULSE_RANGE, 16000, PD_RANGE, 1800, 800, HULL_RANGE]) {
    const dial = tacticalProjection(radius, range, 0.77, linear);
    expect(dial.shipSize).toBeGreaterThan(length);
    expect(dial.inner).toBeGreaterThan(dial.shipSize / 2);
    expect(dial.arrow).toBeGreaterThan(dial.inner);
    expect(dial.arrow + 4).toBeLessThan(radius);
    expect(dial.toPixels(range)).toBeCloseTo(radius);
    length = dial.shipSize;
  }
  expect(length).toBeGreaterThan(1.5 * radius);
});

it('shows the dorsal face with the nose on the same bearing at dial and hull scale', () => {
  const up = new Vector3(0, 0, 1);
  const heading = -2.13;
  for (const rotation of [0, 0.77, Math.PI, -8]) {
    const camera = shipOrbit(rotation, 0, new Quaternion());
    expect(camera.angleTo(new Quaternion().setFromAxisAngle(up, rotation))).toBeLessThan(1e-6);
    const screen = camera.invert().multiply(overheadPose(heading, new Quaternion()));
    const nose = new Vector3(1, 0, 0).applyQuaternion(screen);
    expect(up.clone().applyQuaternion(screen).z).toBeCloseTo(1);
    for (const range of [PULSE_RANGE, PD_RANGE, HULL_RANGE]) {
      const dial = tacticalProjection(180, range, rotation, 0);
      const point = dial.project([Math.cos(heading) * range, Math.sin(heading) * range, 0]);
      expect(point.x).toBeCloseTo(nose.x * dial.radius);
      expect(point.y).toBeCloseTo(-nose.y * dial.radius);
    }
  }
});

it('tilts away from the pole without rolling the ecliptic horizon', () => {
  const up = new Vector3(0, 0, 1);
  for (const angle of [0, -0.5, 2.8, 8]) {
    for (const polar of [0, 0.1, 0.92, Math.PI / 2, 2]) {
      const camera = shipOrbit(angle, polar, new Quaternion());
      const horizon = up.clone().applyQuaternion(camera.invert());
      expect(horizon.x).toBeCloseTo(0);
      expect(horizon.y).toBeCloseTo(Math.sin(polar));
      expect(horizon.z).toBeCloseTo(Math.cos(polar));
    }
  }
});

it('reverses the camera from its current progress and settles exactly at either end', () => {
  const halfway = toward(0, 1, 0.5);
  expect(smooth(halfway)).toBe(0.5);
  expect(toward(halfway, 0, 0.25)).toBe(0.25);
  expect(smooth(toward(halfway, 0, 0.8))).toBe(0);
  expect(smooth(toward(halfway, 1, 0.8))).toBe(1);
});
