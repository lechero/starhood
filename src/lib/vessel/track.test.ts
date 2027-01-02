import { describe, expect, it } from 'vitest';
import { TAU } from '../astro/constants';
import { burns, fix, lapsOf, locate, phasing, phasingWait, soonestPhasing, transfer, transferTime, turnRate, type Circle } from './track';

// Earth's station ring: about 13,700 km out, one turn in 4.43 hours.
const ring = 15_950;
const circle = (radius: number, angle = 0, from = 0): Circle => ({ kind: 'circle', from, radius, angle });
const gravity = (TAU / ring) ** 2;
const speed = (f: { radial: number; along: number }) => Math.hypot(f.radial, f.along);
const turn = (angle: number) => ((angle % TAU) + TAU) % TAU;

describe('circular orbits', () => {
  it('turn slower the higher they are', () => {
    expect(turnRate(1, ring)).toBeCloseTo(TAU / ring, 12);
    expect(fix(circle(1.44), 0, ring).period).toBeCloseTo(ring * 1.44 ** 1.5, 6);
  });

  it('carry a ship once around in one period', () => {
    const orbit = circle(1.3, 0.4, 100);
    const { period } = fix(orbit, 100, ring);
    expect(fix(orbit, 100 + period, ring).angle - 0.4).toBeCloseTo(TAU, 9);
    expect(fix(orbit, 100 + period / 4, ring).radial).toBe(0);
  });
});

describe('a transfer between two orbits', () => {
  for (const [r1, r2] of [
    [1.13, 1.8],
    [1.8, 1.13],
  ]) {
    const [ellipse, arrival] = transfer(circle(r1, 1), r2, 500, ring);

    it(`joins ${r1} to ${r2} without a jump`, () => {
      const start = fix(ellipse, 500, ring);
      expect(start.radius).toBeCloseTo(r1, 9);
      expect(start.angle).toBeCloseTo(fix(circle(r1, 1), 500, ring).angle, 9);
      expect(start.radial).toBeCloseTo(0, 12);
      const end = fix(ellipse, ellipse.until, ring);
      expect(end.radius).toBeCloseTo(r2, 9);
      expect(end.angle).toBeCloseTo(fix(arrival, ellipse.until, ring).angle, 9);
      expect(end.angle - start.angle).toBeCloseTo(Math.PI, 9);
    });

    it(`obeys vis-viva from ${r1} to ${r2}`, () => {
      const a = (r1 + r2) / 2;
      for (const part of [0, 0.2, 0.5, 0.8, 1]) {
        const at = fix(ellipse, 500 + part * (ellipse.until - 500), ring);
        expect(speed(at) ** 2).toBeCloseTo(gravity * (2 / at.radius - 1 / a), 14);
      }
    });

    it(`costs the speed difference at each end from ${r1} to ${r2}`, () => {
      const [leave, stay] = burns(r1, r2);
      const start = fix(ellipse, 500, ring);
      const end = fix(ellipse, ellipse.until, ring);
      const unit = TAU / ring;
      expect(leave * unit).toBeCloseTo(Math.abs(start.along - fix(circle(r1), 0, ring).along), 12);
      expect(stay * unit).toBeCloseTo(Math.abs(end.along - fix(circle(r2), 0, ring).along), 12);
    });
  }

  it('takes half the period of the ellipse', () => {
    expect(transferTime(1, 1, ring)).toBeCloseTo(ring / 2, 9);
    expect(transferTime(1.2, 1.6, ring)).toBeCloseTo((ring * 1.4 ** 1.5) / 2, 9);
  });

  it('keeps the ship on the arrival orbit afterwards', () => {
    const legs = [circle(1.2), ...transfer(circle(1.2), 1.5, 1000, ring)];
    expect(locate(legs, 0, ring).radius).toBe(1.2);
    expect(locate(legs, 1000 + transferTime(1.2, 1.5, ring) + 9000, ring).radius).toBe(1.5);
    const mid = locate(legs, 1000 + transferTime(1.2, 1.5, ring) / 2, ring).radius;
    expect(mid).toBeGreaterThan(1.2);
    expect(mid).toBeLessThan(1.5);
  });
});

describe('waiting for a rendezvous window', () => {
  const cases: [Circle, Circle][] = [
    [circle(1.13, -1.84), circle(1.55, 0.68)],
    [circle(1.63, 2.95), circle(1.18, 0.22)],
    [circle(1.42, -0.4, 300), circle(1.8, -2.2, 900)],
  ];
  for (const [chaser, target] of cases) {
    it(`ends ${chaser.radius} beside ${target.radius}`, () => {
      const now = 1200;
      const trail = 0.002;
      const wait = phasingWait(chaser, target, now, ring, trail)!;
      expect(wait).toBeGreaterThanOrEqual(0);
      const synodic = TAU / Math.abs(turnRate(chaser.radius, ring) - turnRate(target.radius, ring));
      expect(wait).toBeLessThan(synodic + 1e-6);
      const [ellipse, arrival] = transfer(chaser, target.radius, now + wait, ring);
      const gap = fix(target, ellipse.until, ring).angle - fix(arrival, ellipse.until, ring).angle;
      expect(Math.min(turn(gap - trail), TAU - turn(gap - trail))).toBeLessThan(1e-9);
    });
  }

  it('waits further turns until the target has reached that orbit', () => {
    const [chaser, target] = cases[0];
    const first = phasingWait(chaser, target, 0, ring)!;
    const later = phasingWait(chaser, target, 0, ring, 0, first + transferTime(1.13, 1.55, ring) + 1)!;
    const synodic = TAU / Math.abs(turnRate(1.13, ring) - turnRate(1.55, ring));
    expect(later - first).toBeCloseTo(synodic, 6);
  });

  it('has no window between orbits that turn in step', () => {
    expect(phasingWait(circle(1.4), circle(1.4, 2), 0, ring)).toBeUndefined();
  });
});

describe('phasing orbits', () => {
  const home = circle(1.4, 0.3);
  it.each([
    ['gains ground on shorter laps', 0.9, 2],
    ['loses ground on longer laps', -1.2, 3],
  ])('%s and comes back to the orbit she left', (_, shift, laps) => {
    const [ellipse, after] = phasing(home, shift, laps, 500, ring);
    const legs = [home, ellipse, after];
    // No jump at either burn.
    const leaving = fix(ellipse, 500, ring);
    expect(leaving.radius).toBeCloseTo(1.4, 9);
    expect(leaving.radial).toBeCloseTo(0, 9);
    expect(turn(leaving.angle - fix(home, 500, ring).angle)).toBeCloseTo(0, 9);
    const back = fix(ellipse, ellipse.until, ring);
    expect(back.radius).toBeCloseTo(1.4, 7);
    expect(turn(back.angle - after.angle + 1) - 1).toBeCloseTo(0, 7);
    // She ends `shift` ahead of a twin that never burned.
    const twin = fix(home, ellipse.until, ring).angle;
    expect(turn(locate(legs, ellipse.until, ring).angle - twin - shift + 1) - 1).toBeCloseTo(0, 7);
    // Shorter laps dip below the orbit, longer ones swing above it.
    expect(Math.sign(ellipse.r2 - 1.4)).toBe(-Math.sign(shift));
    expect(ellipse.until - 500).toBeCloseTo((laps - shift / TAU) * ring * 1.4 ** 1.5, 5);
    expect(lapsOf(legs, ring)).toBe(laps);
    // Energy holds along the way.
    const mid = fix(ellipse, 500 + (ellipse.until - 500) * 0.37, ring);
    expect(speed(mid) ** 2 / 2 - gravity / mid.radius).toBeCloseTo(-gravity / (1.4 + ellipse.r2), 12);
  });

  it('counts no laps on the half ellipse between two orbits', () => {
    expect(lapsOf([circle(1.13), ...transfer(circle(1.13), 1.55, 0, ring)], ring)).toBe(0);
  });
});

describe('the soonest phasing ellipse', () => {
  const limits = { min: 0.62, max: 2.2, laps: 3 };
  it('is the first back of all that keep within the limits', () => {
    for (const radius of [0.8, 1, 1.44])
      for (let step = 1; step < 40; step++) {
        const gap = (step * TAU) / 40, from = circle(radius, 0.3, 5_000);
        const all = [gap, gap - TAU]
          .flatMap((shift) => [1, 2, 3].map((laps) => phasing(from, shift, laps, 5_000, ring)[0]))
          .filter((leg) => leg.r2 >= limits.min && leg.r2 <= limits.max)
          .sort((a, b) => a.until - b.until);
        const best = soonestPhasing(from, [gap, gap - TAU], limits, 5_000, turnRate(radius, ring));
        expect(best && phasing(from, best.shift, best.laps, 5_000, ring)[0]).toEqual(all[0]);
        expect(best?.until).toBe(all[0]?.until);
      }
  });
});
