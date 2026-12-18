import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { G, MAX_THRUST, launchable } from './controls';
import { FLIP_SECONDS, norm, planCourse, sampleCourse, stationAt } from './navigation';
import { Propagator, subtract } from './propagator';
import { FlightSimulation } from './simulation';

describe('powered rendezvous', () => {
  it.each([
    [J2000, 'moon', 1],
    [2461392.517, 'mars', 1],
    [J2000, 'jupiter', 1.5],
    [2461401, 'neptune', 3],
    [2461401, 'venus', 2],
  ] as const)('closes both gaps from epoch %d to %s at %d G', (epoch, id, drive) => {
    const sim = new FlightSimulation(sol, 'earth', epoch);
    const start = structuredClone(sim.state);
    const course = planCourse(sol, sim.order(id, drive));
    expect(sim.state).toEqual(start);
    expect(course.brake - course.flip).toBeCloseTo(FLIP_SECONDS);
    expect(course.altitude).toBeGreaterThan(0);
    expect(course.targetPath[0]).not.toEqual(course.targetPath.at(-1));
    expect(norm(course.outbound)).toBeLessThanOrEqual(drive * G);
    expect(norm(course.inbound)).toBeLessThanOrEqual(drive * G);
    expect(norm(course.outbound)).toBeGreaterThan(0.8 * drive * G);
    expect(course.outbound.reduce((a, x, i) => a + x * course.inbound[i], 0)).toBeLessThan(0);
    const gravity = sim.gravity;
    // Independently fly forward through the entire turn, including the half
    // the planner solved backwards. No velocity correction at arrival.
    for (const point of course.samples.slice(1)) {
      const dt = point.elapsed - start.elapsed;
      expect(dt).toBeGreaterThan(0);
      if (start.elapsed < course.departure - 1e-6) {
        while (start.elapsed < point.elapsed && !start.impact)
          gravity.step(start, Math.min(20, point.elapsed - start.elapsed));
      } else if (start.elapsed < course.flip - 1e-6) gravity.step(start, dt, ...course.outbound);
      else if (start.elapsed < course.brake - 1e-6) gravity.step(start, dt);
      else gravity.step(start, dt, ...course.inbound);
      expect(start.impact).toBeNull();
    }
    const end = course.samples.at(-1)!;
    expect(norm(subtract(start.position, end.position))).toBeLessThan(0.02);
    expect(norm(subtract(start.velocity, end.velocity))).toBeLessThan(1e-5);
    const index = gravity.layout.indexOf(id);
    const offset = subtract(end.position, gravity.position(index * 3));
    expect(norm(offset) - gravity.layout.nodes[index].body.radiusKm).toBeCloseTo(course.altitude, 3);
    const relative = subtract(end.velocity, gravity.velocity(index * 3, course.arrival));
    expect(norm(relative)).toBeCloseTo(course.spinSpeed, 6);
    expect(offset.reduce((sum, x, i) => sum + x * relative[i], 0)).toBeCloseTo(0, 3);
  });

  it('respects the pole and direction of a retrograde station', () => {
    const g = new Propagator(sol, J2000);
    const initial = stationAt(g, 'venus', 0, [0, 0, 0]);
    const later = stationAt(g, 'venus', 1, [0, 0, 0], initial.longitude);
    expect(norm(subtract(subtract(later.state.position, initial.state.position), initial.state.velocity))).toBeLessThan(
      0.002,
    );
    const i = g.layout.indexOf('venus');
    const r = subtract(later.state.position, g.position(3 * i));
    const v = subtract(later.state.velocity, g.velocity(3 * i, 1));
    expect(r[0] * v[1] - r[1] * v[0]).toBeLessThan(0);
  });

  it('waits for a clear departure when Earth blocks the burn', () => {
    const sim = new FlightSimulation(sol, 'earth', 2461392.517);
    const p = planCourse(sol, sim.order('mars', 1));
    expect(p.departure).toBeGreaterThan(0);
    expect(p.departure).toBeLessThan(sim.period);
    expect(sampleCourse(p, p.departure).impact).toBeNull();
    expect(() => planCourse(sol, { ...sim.order('mars', 1), parkingPeriod: undefined })).toThrow('No clear course');
  });

  it('makes a shorter lunar trip at the sustainable ceiling', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const normal = planCourse(sol, sim.order('moon', 1));
    const fast = planCourse(sol, sim.order('moon', 3));
    expect(fast.arrival).toBeLessThan(normal.arrival);
    expect(fast.samples.at(-1)!.position).not.toEqual(normal.samples.at(-1)!.position);
    expect(MAX_THRUST).toBeCloseTo(0.02941995, 8);
    expect(norm(fast.inbound)).toBeLessThanOrEqual(MAX_THRUST);
  });

  it('starts braking earlier when a faster drive is ordered late in transit', () => {
    const sim = new FlightSimulation(sol, 'earth', 2461392.517);
    const original = planCourse(sol, sim.order('mars', 1));
    sim.execute(original);
    sim.state = sampleCourse(original, original.arrival * 0.75);
    sim.paused = true;
    const updated = planCourse(sol, sim.order('mars', 2));
    expect(updated.flip - updated.departure).toBeLessThan(updated.arrival - updated.brake);
    expect(updated.arrival).toBeLessThan(original.arrival);
    expect(updated.outbound.reduce((a, x, i) => a + x * updated.inbound[i], 0)).toBeLessThan(0);
    expect(norm(updated.inbound)).toBeLessThanOrEqual(2 * G);
  });

  it('refuses invalid burns or destinations', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    for (const drive of [-2, 0, 3.01, NaN]) expect(() => planCourse(sol, sim.order('moon', drive))).toThrow('drive');
    for (const id of ['earth', 'sun', 'none']) expect(() => planCourse(sol, sim.order(id, 1))).toThrow('different');
  });

  it('plans from every supported launch site', () => {
    for (const body of sol.bodies.filter(launchable)) {
      const sim = new FlightSimulation(sol, body.id, 2461392);
      const course = planCourse(sol, sim.order(body.id === 'earth' ? 'moon' : 'earth', 1));
      expect(course.samples[0].position).toEqual(sim.state.position);
      expect(course.samples.length).toBeLessThan(1200);
      expect(course.samples.every((p) => p.position.every(Number.isFinite))).toBe(true);
    }
  });
});
