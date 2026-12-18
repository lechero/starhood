import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { PositionLog } from './history';
import { subtract } from './propagator';
import { estimate, meetingPoint, predict } from './prediction';
import { FlightSimulation } from './simulation';
import { planIntercept, holdAt, type Approach } from './intercept';
import { G } from './controls';
import { norm } from './navigation';

describe('motion from sensor history', () => {
  const read = (log: PositionLog) => estimate(log.trail, true, (f) => subtract(f.position, f.earthAtFix));
  it('subtracts the body at each fix and follows a turn across the angle wrap', () => {
    const log = new PositionLog();
    const angle = Math.PI - 0.01;
    for (const t of [0, 5, 10]) {
      const x = 5e6 + t * 25,
        r = 15000 + t;
      log.record(t, [x + r * Math.cos(angle + 0.002 * t), r * Math.sin(angle + 0.002 * t), t * 2], [x, 0, 0], true);
    }
    const p = read(log)!;
    expect(p.angular).toBeCloseTo(0.002, 8);
    expect(p.radial).toBeCloseTo(1, 7);
    expect(p.vertical).toBe(2);
    const future = predict(p, 100);
    expect(future[0]).toBeCloseTo(15110 * Math.cos(angle + 0.22), 5);
    expect(future[2]).toBe(220);
    for (const gap of [3000, -3000]) expect(norm(subtract(future, meetingPoint(p, 100, gap)!))).toBeCloseTo(3000, 6);
    expect(meetingPoint(p, 100, 50000)).toBeNull();
  });
  it('withholds leads for pulses, stale fixes, gaps and recent reacquisitions', () => {
    const log = new PositionLog();
    const fix = (t: number, live = true) => log.record(t, [20000, t, 0], [0, 0, 0], live);
    fix(0, false);
    fix(10);
    expect(read(log)).toBeNull();
    fix(20);
    expect(read(log)).toBeTruthy();
    log.lose();
    expect(estimate(log.trail, false, (f) => f.position)).toBeNull();
    fix(30);
    fix(31);
    expect(read(log)).toBeNull();
    fix(40);
    expect(read(log)).toBeTruthy();
    fix(300);
    expect(read(log)).toBeNull();
  });
});

describe('orbital approach', () => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const g = sim.gravity;
  const body = g.layout.indexOf('earth');
  const radius = sim.launchRadius * 1.3;
  const angular = Math.sqrt(g.mu[body] / radius ** 3);
  const order: Approach = {
    number: 1,
    body,
    drive: 2,
    start: sim.state,
    fuel: sim.fuel,
    slots: [[0, 0, 0]],
    separation: 1000,
    track: { time: 0, span: 10, position: [radius, 0, 0], angular, radial: 0, vertical: 0, speed: angular * radius },
  };
  it('respects thrust and flip limits and joins a continuous holding orbit', () => {
    const result = planIntercept(g, order);
    if ('error' in result) throw new Error(result.error);
    const c = result.course;
    expect(norm(c.inbound)).toBeLessThanOrEqual(order.drive * G);
    expect(norm(c.outbound)).toBeLessThanOrEqual(order.drive * G);
    expect(c.brake - c.flip).toBe(60);
    expect(c.flip).toBeGreaterThanOrEqual(c.cutoff);
    expect(norm(subtract(c.intercept!.radial, predict(order.track, c.arrival)))).toBeCloseTo(order.separation);
    const v = g.velocity(body * 3, c.arrival);
    const hold = holdAt(c, c.arrival, g.position(body * 3), v);
    const end = c.samples.at(-1)!;
    expect(norm(subtract(hold.position, end.position))).toBeLessThan(0.001);
    expect(norm(subtract(hold.velocity, end.velocity))).toBeLessThan(0.0001);
    expect(
      c.samples.every((sample, i) => norm(subtract(sample.position, c.originPath[i])) > sim.reference.radiusKm),
    ).toBe(true);
  });
  it('rejects stale departure states, unsafe wing slots and empty tanks', () => {
    expect(planIntercept(g, { ...order, start: { ...sim.state, elapsed: 1 } })).toHaveProperty('error');
    expect(planIntercept(g, { ...order, slots: [[radius, 0, 0]] })).toHaveProperty('error');
    expect(planIntercept(g, { ...order, fuel: 0 })).toHaveProperty('error', expect.stringContaining('fuel'));
  });
});
