import { afterEach, describe, expect, it } from 'vitest';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { showDraft } from '../lib/vessel/draft';
import { fleetBook } from '../lib/vessel/fleet-book';
import type { Plan, Ring } from '../lib/vessel/orders';
import { fleetPositions } from './capitals';
import { draftCourse, orderPlan } from './vessel-orders';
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

afterEach(() => {
  fleetBook.clear();
  showDraft();
});

describe('fleet placement with orders', () => {
  it('gives a hull between burns the way she will fly, not a circle', () => {
    const from = chart('vigil')!.radius;
    const plan = order('vigil', { kind: 'orbit', radius: 1.8 }, 0);
    const mid = (plan.depart + plan.arrive) / 2;
    const flying = place('vigil', mid);
    expect(flying.live).toBe(true);
    const points = flying.orbit!.points;
    expect(points).toHaveLength(97);
    expect(length(points[0].map((x, i) => x - flying.offset[i]) as Vec3)).toBeLessThan(1e-6);
    for (const point of points) {
      expect(length(point) / radius).toBeGreaterThan(from - 1e-9);
      expect(length(point) / radius).toBeLessThan(1.8 + 1e-9);
    }
    // The way ends on the orbit she is bound for.
    expect(length(points.at(-1)!) / radius).toBeCloseTo(1.8, 9);
    // On a circle a view can draw the circle through her.
    expect(place('vigil', plan.arrive + 10).live).toBe(false);
    expect(place('vigil', plan.arrive + 10).orbit).toBeUndefined();
    expect(place('wayfarer', mid).live).toBeUndefined();
  });

  it('does not move a ship at the moment she is ordered', () => {
    const before = place('vigil', 4000);
    order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const after = place('vigil', 4000);
    for (let i = 0; i < 3; i++) expect(after.offset[i]).toBeCloseTo(before.offset[i], 5);
    // The burn is due and not yet made: she still flies her circle, and no
    // view draws her between burns.
    expect(length(after.tangent) / after.period).toBeCloseTo(length(before.tangent) / before.period, 9);
    expect(after.live).toBe(false);
    // The clock moves on and she has burned: faster along the same line.
    const burned = place('vigil', 4001);
    expect(burned.live).toBe(true);
    expect(length(burned.tangent) / burned.period).toBeGreaterThan(length(before.tangent) / before.period);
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

  it('draws the plan from where she is to the orbit she will hold', () => {
    expect(orderPlan('vigil', sky(4000), ringAt(4000))).toBeUndefined();
    const plan = order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const half = (plan.depart + plan.arrive) / 2;
    const drawn = orderPlan('vigil', sky(half), ringAt(half))!;
    const here = place('vigil', half).offset;
    // The path starts under the ship and ends on the new circle, half a turn from the first burn.
    for (let i = 0; i < 3; i++) expect(drawn.path[0][i]).toBeCloseTo(here[i], 5);
    expect(length(drawn.path.at(-1)!)).toBeCloseTo(1.6 * radius, 5);
    expect(drawn.burns).toHaveLength(1);
    expect(drawn.burns[0]).toEqual(drawn.path.at(-1));
    expect(length(drawn.orbit[0])).toBeCloseTo(1.6 * radius, 6);
    // She meets the last drawn point when the transfer ends.
    const end = orderPlan('vigil', sky(plan.arrive - 1), ringAt(plan.arrive - 1))!.path.at(-1)!;
    const arrived = place('vigil', plan.arrive - 1).offset;
    expect(length(end.map((x, i) => x - arrived[i]) as Vec3)).toBeLessThan(10);
    expect(orderPlan('vigil', sky(plan.arrive), ringAt(plan.arrive))).toBeUndefined();
  });

  it('marks both burns while she waits for her window', () => {
    const plan = order('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100);
    expect(plan.depart).toBeGreaterThan(200);
    const drawn = orderPlan('wayfarer', sky(200), ringAt(200))!;
    expect(drawn.burns).toHaveLength(2);
    expect(length(drawn.burns[0])).toBeCloseTo(1.32 * radius, 5);
    expect(length(drawn.burns[1])).toBeCloseTo(1.55 * radius, 5);
    // The first burn is drawn where she will be when the window opens.
    const leaving = place('wayfarer', plan.depart).offset;
    const mark = orderPlan('wayfarer', sky(plan.depart), ringAt(plan.depart))!.path[0];
    for (let i = 0; i < 3; i++) expect(mark[i]).toBeCloseTo(leaving[i], 4);
  });

  it('returns the fleet to the chart when the flight is reset', () => {
    order('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    const fresh = { state: { elapsed: 0 }, jd: epoch + 12 } as Sky;
    const reset = fleetPositions(fresh, ringAt(0)).find((p) => p.ship.hull === 'vigil')!;
    expect(length(reset.offset)).toBeCloseTo(1.13 * radius, 6);
    expect(fleetBook.all()).toEqual([]);
  });
});

describe('an order drafted at a Helm', () => {
  const quoted = (hull: string, plan: Parameters<typeof fleetBook.quote>[1], now: number) => {
    const quote = fleetBook.quote(hull, plan, now, measure, chart);
    if (!quote.ok) throw new Error(quote.reason);
    return quote as Plan;
  };

  it('draws the whole transfer before anything is flown', () => {
    expect(draftCourse(sky(4000), ringAt(4000))).toBeUndefined();
    const before = place('vigil', 4000);
    const plan = quoted('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    showDraft({ hull: 'vigil', plan });
    const drawn = draftCourse(sky(4000), ringAt(4000))!;
    expect(drawn.hull).toBe('vigil');
    expect(drawn.meets).toBe(false);
    // Both burns are still to make: the first under the ship, the second on the new circle.
    expect(drawn.burns).toHaveLength(2);
    for (let i = 0; i < 3; i++) {
      expect(drawn.burns[0][i]).toBeCloseTo(before.offset[i], 5);
      expect(drawn.path[0][i]).toBeCloseTo(before.offset[i], 5);
      expect(drawn.path.at(-1)![i]).toBeCloseTo(drawn.burns[1][i], 5);
    }
    expect(length(drawn.burns[1])).toBeCloseTo(1.6 * radius, 5);
    expect(length(drawn.orbit[0])).toBeCloseTo(1.6 * radius, 5);
    expect(length(drawn.orbit[1])).toBeCloseTo(1.6 * radius, 5);
    // A draft is a picture. The ship flies on as she was and has no order.
    expect(place('vigil', 4000)).toEqual(before);
    expect(place('vigil', (plan.depart + plan.arrive) / 2).live).toBeUndefined();
    expect(orderPlan('vigil', sky(4000), ringAt(4000))).toBeUndefined();
  });

  it('ends a rendezvous draft where the other ship will be', () => {
    const plan = quoted('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100);
    showDraft({ hull: 'wayfarer', plan });
    const drawn = draftCourse(sky(100), ringAt(100))!;
    expect(drawn.meets).toBe(true);
    // The chart turns with the yard, so read both at the arrival it was drawn for.
    const end = draftCourse(sky(plan.arrive - 1e-6), ringAt(plan.arrive - 1e-6))!.burns.at(-1)!;
    const theirs = place('karuzara', plan.arrive).offset;
    expect(length(end.map((x, i) => x - theirs[i]) as Vec3)).toBeLessThan(1);
  });

  it('goes when it is put away or its arrival has passed', () => {
    const plan = quoted('vigil', { kind: 'orbit', radius: 1.6 }, 4000);
    showDraft({ hull: 'vigil', plan });
    expect(draftCourse(sky(plan.arrive + 1), ringAt(plan.arrive + 1))).toBeUndefined();
    expect(draftCourse(sky(4000), ringAt(4000))).toBeDefined();
    showDraft();
    expect(draftCourse(sky(4000), ringAt(4000))).toBeUndefined();
  });
});
