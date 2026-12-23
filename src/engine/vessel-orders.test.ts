import { afterEach, describe, expect, it } from 'vitest';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { fleetBook } from '../lib/vessel/fleet-book';
import type { Plan, Ring } from '../lib/vessel/orders';
import { fleetPositions } from './capitals';
import { charted } from './vessel-roster';

// A flat Earth ring: 13,700 km out, in the x–y plane, turning with the yard.
const radius = 13_700;
const period = 15_950;
const measure: Ring = { period, speed: (TAU * radius) / period, radius };
const epoch = 2_461_398.5;
type Sky = Parameters<typeof fleetPositions>[0];
type RingView = Parameters<typeof fleetPositions>[1];
function ringAt(elapsed: number) {
  const turned = (TAU * elapsed) / period;
  const slot = (n: number): Vec3 => {
    const a = turned + (TAU * n) / 8;
    return [radius * Math.cos(a), radius * Math.sin(a), 0];
  };
  return { host: { id: 'earth' }, period, slots: Array.from({ length: 8 }, (_, n) => slot(n)) } as unknown as RingView;
}
const sky = (elapsed: number) => ({ state: { elapsed }, jd: epoch + elapsed / 86_400 }) as Sky;
const place = (hull: string, elapsed: number) =>
  fleetPositions(sky(elapsed), ringAt(elapsed)).find((p) => p.ship.hull === hull)!;
const length = (v: Vec3) => Math.hypot(...v);
const chart = charted('earth');
function order(hull: string, plan: Parameters<typeof fleetBook.quote>[1], now: number) {
  const quote = fleetBook.quote(hull, plan, now, measure, chart);
  if (!quote.ok) throw new Error(quote.reason);
  fleetBook.issue(hull, quote, now, epoch);
  return quote as Plan;
}

afterEach(() => fleetBook.clear());

describe('fleet placement with orders', () => {
  it('does not move a ship at the moment she is ordered', () => {
    const before = place('vigil', 4000);
    order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const after = place('vigil', 4000);
    for (let i = 0; i < 3; i++) expect(after.offset[i]).toBeCloseTo(before.offset[i], 5);
    // She has already made the first burn, so she is faster along the same line.
    expect(length(after.tangent) / after.period).toBeGreaterThan(length(before.tangent) / before.period);
  });

  it('leaves every other ship on her charted orbit', () => {
    const before = place('defender', 9000);
    order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    expect(place('defender', 9000)).toEqual(before);
  });

  it('carries her out to the new orbit and keeps her there', () => {
    const plan = order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const mid = place('vigil', (plan.depart + plan.arrive) / 2);
    expect(length(mid.offset)).toBeGreaterThan(1.13 * radius);
    expect(length(mid.offset)).toBeLessThan(1.6 * radius);
    for (const later of [1, 50_000]) {
      const held = place('vigil', plan.arrive + later);
      expect(length(held.offset)).toBeCloseTo(1.6 * radius, 3);
      // Circular speed at the new height, in km/s.
      expect((length(held.tangent) * TAU) / held.period).toBeCloseTo(measure.speed / Math.sqrt(1.6), 6);
    }
  });

  it('brings a rendezvous in beside its target', () => {
    const plan = order('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100);
    const ours = place('wayfarer', plan.arrive + 30);
    const theirs = place('karuzara', plan.arrive + 30);
    expect(length(ours.offset.map((x, i) => x - theirs.offset[i]) as Vec3)).toBeLessThan(1);
  });

  it('returns the fleet to the chart when the flight is reset', () => {
    order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const fresh = { state: { elapsed: 0 }, jd: epoch + 12 } as Sky;
    const reset = fleetPositions(fresh, ringAt(0)).find((p) => p.ship.hull === 'vigil')!;
    expect(length(reset.offset)).toBeCloseTo(1.13 * radius, 6);
    expect(fleetBook.all()).toEqual([]);
  });
});
