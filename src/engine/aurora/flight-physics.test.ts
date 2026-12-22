import { expect, it } from 'vitest';
import { Line, Texture } from 'three';
import { gravity, Maneuver, reelSeconds, timeCompression } from './flight-physics';
import { flightTracks } from './flight-tracks';
import { metresPerUnit } from './profile';
import { advanceFlight, duration, eaglePose, initialFlights, localTime, petrelPose } from './sortie';

it.each(['eagles', 'petrels'] as const)(
  'plays %s in physical seconds without changing the pose on speed changes',
  (craft) => {
    const seconds = craft === 'eagles' ? 66 : 78;
    for (const outbound of [true, false]) {
      const start = { outbound, time: 0, paused: false };
      const stagger = craft === 'eagles' ? 12 : 15;
      const delayed = advanceFlight(start, craft, reelSeconds(stagger, 1));
      expect(localTime(delayed, craft, true)).toBe(0);
      expect(localTime(delayed, craft)).toBeGreaterThan(0);
      const almost = advanceFlight(start, craft, reelSeconds(seconds - 1, 1));
      expect(localTime(almost, craft, true)).toBeLessThan(1);
      expect(advanceFlight(almost, craft, reelSeconds(1, 1)).time).toBeCloseTo(duration[craft]);
      const paused = { ...delayed, paused: true };
      expect(advanceFlight(paused, craft, reelSeconds(10, 6))).toBe(paused);
      const switched = advanceFlight(delayed, craft, reelSeconds(2, 6));
      expect(switched).toEqual(advanceFlight(start, craft, reelSeconds(stagger + 12, 1)));
    }
  },
);

it('integrates the same acceleration, coast and braking profile in metres and keel units', () => {
  for (const metres of [1, metresPerUnit]) {
    const sample = (t: number) => new Maneuver(t, 10, metres).burn(0, 1, 180 / metres, 0, 0).pose();
    expect(sample(0).speed).toBe(0);
    expect(sample(0.2).thrust).toBeGreaterThan(0);
    expect(sample(0.5).speed).toBeCloseTo(5);
    expect(sample(0.5).load).toBe(0);
    expect(sample(0.5).x * metres).toBeCloseTo(90);
    expect(sample(0.8).brake).toBeCloseTo(sample(0.2).thrust);
    expect(sample(1).x * metres).toBeCloseTo(180);
    expect(sample(1).speed).toBe(0);
  }
});

it.each([true, false])(
  'matches measured velocity and acceleration throughout each flight (outbound=%s)',
  (outbound) => {
    for (const side of [-1, 1]) {
      for (const [seconds, sample] of [
        [9, (t: number) => eaglePose(side, true, t, outbound)],
        [9, (t: number) => eaglePose(side, false, t, outbound)],
        [10.5, (t: number) => petrelPose(side, t, outbound)],
      ] as const) {
        const dt = 0.00001;
        const interval = 2 * dt * seconds * timeCompression;
        let velocityError = 0,
          accelerationError = 0,
          peak = 0;
        for (let i = 1; i < 500; i++) {
          const t = i / 500;
          const a = sample(t - dt),
            b = sample(t + dt),
            p = sample(t);
          const speed = (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * metresPerUnit) / interval;
          const load = Math.hypot(b.vx - a.vx, b.vy - a.vy, b.vz - a.vz) / interval / gravity;
          velocityError = Math.max(velocityError, Math.abs(p.speed - speed));
          accelerationError = Math.max(accelerationError, Math.abs(p.load - load));
          peak = Math.max(peak, p.load);
        }
        expect(velocityError).toBeLessThan(0.001);
        expect(accelerationError).toBeLessThan(0.001);
        expect(peak).toBeGreaterThan(0.1);
        expect(peak).toBeLessThan(3);
        for (const t of [0, 1]) {
          const p = sample(t);
          expect(p.speed).toBeCloseTo(0);
          expect(p.load).toBeCloseTo(0);
          expect(p.bank).toBeCloseTo(0);
          expect(p.pitch).toBeCloseTo(0);
          expect(p.yaw).toBeCloseTo(0);
        }
      }
    }
  },
);

it('reconstructs both histories on rewind without ghosting a dispatched Petrel', () => {
  const trails = flightTracks(new Texture());
  const sample = (time: number, away = false) => {
    const flight = { time, paused: true, outbound: true };
    trails.update({ ...initialFlights(), eagles: flight, petrels: flight, petrelAway: away }, 'eagle', 'eagles');
    return trails.root.children.flatMap((c) =>
      c instanceof Line && c.visible ? [Array.from(c.geometry.attributes.position.array)] : [],
    );
  };
  const first = sample(6);
  expect(first).toHaveLength(6);
  expect(sample(7, true)).toHaveLength(5);
  expect(sample(6)).toEqual(first);
  expect(sample(0)).toEqual([]);
  trails.dispose();
});
