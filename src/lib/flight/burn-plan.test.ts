import { describe, expect, it } from 'vitest';
import { livingSol } from '../world/system';
import type { Vec3 } from '../astro/kepler';
import { Planner, type FlightPlan } from './burn-plan';
import { Propagator, type State } from './propagator';

const epoch = 2_461_400;
const g = 9.80665e-3;
const gravity = new Propagator(livingSol, epoch);
const earth = 3 * gravity.layout.indexOf('earth');
const mu = gravity.mu[earth / 3];
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A circular orbit about Earth, in km and radians.
function circling(radius: number, angle: number, elapsed = 0): State {
  gravity.seek(elapsed);
  const p = gravity.position(earth);
  const v = gravity.velocity(earth, elapsed);
  const speed = Math.sqrt(mu / radius);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return {
    position: [p[0] + radius * c, p[1] + radius * s, p[2]],
    velocity: [v[0] - speed * s, v[1] + speed * c, v[2]],
    elapsed,
    impact: null,
  };
}
const goalOf = (radius: number, angle: number) => {
  const rate = Math.sqrt(mu / radius ** 3);
  return (t: number) => circling(radius, angle + rate * t, t);
};

describe('burn plans', () => {
  const planner = new Planner(livingSol, epoch);
  const started = performance.now();
  const plan = planner.plan(circling(13_698, 0), goalOf(24_000, 1.2), 0.95 * g, 24) as FlightPlan;
  const cost = performance.now() - started;

  it('climbs to a higher orbit and settles into it', () => {
    expect(typeof plan).toBe('object');
    expect(plan.burns).toHaveLength(2);
    expect(plan.deltaV).toBeLessThan(24);
    if (process.env.COST) console.log('plan', cost.toFixed(1) + ' ms', plan.arrive.toFixed(0) + ' s', plan.deltaV.toFixed(2));
    // Fly the same burns with much finer steps.
    const end = planner.fly(circling(13_698, 0), plan.burns, plan.arrive, 5);
    const goal = goalOf(24_000, 1.2)(plan.arrive);
    expect(distance(end.position, goal.position)).toBeLessThan(0.1);
    expect(distance(end.velocity, goal.velocity)).toBeLessThan(1e-4);
    for (const burn of plan.burns) expect(Math.hypot(...burn.thrust)).toBeLessThanOrEqual(0.95 * g * 1.001);
  });

  it('goes round Earth, or says that it cannot', () => {
    const over = planner.plan(circling(13_698, 0), goalOf(13_698, Math.PI), 0.95 * g, 24);
    if (typeof over === 'object') expect(over.lowest).toBeGreaterThan(50);
    else expect(over).toBe('The way there runs through a world');
  });

  it('refuses what the tank cannot pay for', () => {
    expect(planner.plan(circling(13_698, 0), goalOf(24_000, 1.2), 0.95 * g, 0.2)).toBe('Too far for the Δv left');
  });

  it('gives up a long search when told to', () => {
    // Climbing away fast from low down, after a ship that is hard to match.
    const from = circling(8000, 0);
    const middle = circling(1e-6, 0).position;
    const up = distance(from.position, middle);
    from.velocity = from.velocity.map((v, k) => v + (16 * (from.position[k] - middle[k])) / up) as Vec3;
    const search = (patience?: number) => {
      const before = planner.flown;
      planner.plan(from, goalOf(13_698, 5), 0.95 * g, 16, true, 16, patience);
      return planner.flown - before;
    };
    const full = search();
    expect(full).toBeGreaterThan(10_000);
    // The pass it is on when patience runs out is still flown.
    expect(search(3000)).toBeLessThan(0.6 * full);
  });

  it('takes long steps far out and still arrives where it said', () => {
    const goal = goalOf(13_698, 3.5);
    const from = circling(90_000, 0);
    const before = planner.flown;
    const back = planner.plan(from, goal, 0.95 * g, 5) as FlightPlan;
    expect(typeof back).toBe('object');
    // Eight hours of flight, flown again with steps of 20 s.
    expect(back.arrive).toBeGreaterThan(25_000);
    expect(distance(planner.fly(from, back.burns, back.arrive, 20).position, goal(back.arrive).position)).toBeLessThan(0.5);
    expect(planner.flown - before).toBeLessThan(15_000);
  });

  it('leads a target and bends the shot under gravity', () => {
    const ship = circling(13_698, 0);
    const target = circling(60_000, 0.3);
    const shot = planner.aim(ship, target, 420, 130)!;
    expect(shot.miss).toBeLessThan(0.05);
    expect(shot.seconds).toBeCloseTo(distance(ship.position, target.position) / 420, -1);
    const end = planner.coast(target, shot.seconds, 5);
    const slug = planner.coast({ ...ship, velocity: shot.velocity }, shot.seconds, 5);
    expect(distance(end.position, slug.position)).toBeLessThan(0.1);
  });
});
