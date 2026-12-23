import { describe, expect, it } from 'vitest';
import { TAU } from '../astro/constants';
import { burns, fix, locate, phasingWait, transfer, transferTime, turnRate, type Circle } from './track';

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
