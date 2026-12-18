import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { Vector3 } from 'three';
import { J2000 } from '../astro/constants';
import { norm, planCourse, sampleCourse } from './navigation';
import { surfaceCrossing, subtract } from './propagator';
import { FlightSimulation } from './simulation';

const earthFlight = () => new FlightSimulation(sol, 'earth', J2000);

function arrive(sim: FlightSimulation) {
  for (let n = 0; n < 2000 && !sim.clock.paused; n++) sim.clock.advance(0.05);
  expect(sim.phase).toBe('arrived');
  expect(sim.clock.paused).toBe(true);
  expect(sim.burn).toBe(0);
}

describe('command flight', () => {
  it('launches paused and flies only after confirmation', () => {
    const f = earthFlight();
    const before = structuredClone(f.state);
    const plan = planCourse(sol, f.order('moon', 1));
    f.clock.advance(0.1);
    expect(f.state).toEqual(before);
    f.execute(plan);
    f.clock.advance(0.1);
    expect(f.state.elapsed).toBeGreaterThan(0);
    f.clock.paused = true;
    const stopped = structuredClone(f.state);
    f.clock.advance(0.1);
    expect(f.state).toEqual(stopped);
    f.execute(plan);
    expect(f.clock.paused).toBe(true);
  });

  it('turns with the drive off, then burns along the solved orbital capture vector', () => {
    const f = earthFlight();
    const p = planCourse(sol, f.order('moon', 1));
    f.execute(p);
    expect(f.burn).toBeGreaterThan(0);
    for (let i = 0; i < 300 && f.phase !== 'flipping'; i++) f.clock.advance(0.1);
    expect(f.phase).toBe('flipping');
    expect(f.burn).toBe(0);
    const direction = f.attitude.forward.clone();
    const speed = () =>
      norm(subtract(f.state.velocity, f.gravity.velocity(f.gravity.layout.indexOf('moon') * 3, f.state.elapsed)));
    const peak = speed();
    for (let i = 0; i < 20; i++) f.clock.advance(0.1);
    expect(f.phase).toBe('braking');
    expect(f.burn).toBeGreaterThan(0);
    expect(f.attitude.forward.dot(direction)).toBeLessThan(0);
    expect(f.attitude.forward.dot(new Vector3(...p.inbound).normalize())).toBeCloseTo(1, 10);
    expect(speed()).toBeLessThan(peak);
    arrive(f);
    expect(speed()).toBeCloseTo(p.orbitSpeed, 6);
    expect(f.reference.id).toBe('moon');
    expect(f.state.elapsed).toBe(p.arrival);
  });

  it('can change course without teleporting and continue after arrival', () => {
    const sim = earthFlight();
    sim.execute(planCourse(sol, sim.order('moon', 1)));
    // Keep the departure geometry fixed independently of Auto playback easing.
    sim.clock.rate = 67000;
    sim.clock.advance(0.1);
    sim.clock.rate = 0;
    expect(sim.state.elapsed).toBe(6700);
    sim.clock.paused = true;
    const start = structuredClone(sim.state);
    const p = planCourse(sol, sim.order('mars', 2));
    expect(p.samples[0]).toEqual(start);
    sim.execute(p);
    expect(sim.state).toEqual(start);
    arrive(sim);
    expect(sim.refuel()).toBe(true);
    const q = planCourse(sol, sim.order('earth', 1));
    expect(q.samples[0]).toEqual(sim.state);
    sim.execute(q);
    arrive(sim);
    expect(sim.reference.id).toBe('earth');
  });

  it('waits at the orbital station for an unobstructed onward trip', () => {
    const sim = new FlightSimulation(sol, 'earth', 2461401);
    sim.execute(planCourse(sol, sim.order('moon', 1)));
    arrive(sim);
    const p = planCourse(sol, sim.order('mars', 1));
    expect(p.departure).toBeGreaterThan(sim.state.elapsed);
    sim.execute(p);
    expect(sim.phase).toBe('waiting');
    arrive(sim);
  });

  it('uses the preview even at high warp and across different frame rates', () => {
    const a = earthFlight();
    const b = earthFlight();
    const plan = planCourse(sol, a.order('mars', 3));
    for (const f of [a, b]) {
      f.clock.rate = 432000;
      f.execute(plan);
    }
    a.clock.advance(0.1);
    for (let n = 0; n < 10; n++) b.clock.advance(0.01);
    expect(a.state).toEqual(b.state);
    expect(a.state).toEqual(sampleCourse(plan, 43200));
    arrive(a);
    expect(a.state.position).toEqual(plan.samples.at(-1)!.position);
  });

  it('rejects launch sites outside the supported planets and Moon', () => {
    for (const id of ['sun', 'phobos', 'ceres', 'unknown']) {
      expect(() => new FlightSimulation(sol, id, J2000)).toThrow('Choose a planet or the Moon');
    }
  });
});

describe('many-body propagation', () => {
  it('coasts in a stable Earth orbit under gravity', () => {
    const f = earthFlight();
    const initial = f.relativePosition();
    for (let i = 0; i < 1600; i++) f.gravity.step(f.state, f.period / 1600);
    expect(norm(subtract(initial, f.relativePosition()))).toBeLessThan(20);
    expect(f.state.impact).toBeNull();
  });

  it('includes the moving Moon as a gravity source', () => {
    const a = earthFlight();
    const b = new FlightSimulation(
      { ...sol, bodies: sol.bodies.map((body) => (body.id === 'moon' ? { ...body, massKg: undefined } : body)) },
      'earth',
      J2000,
    );
    for (const f of [a, b]) for (let i = 0; i < 360; i++) f.gravity.step(f.state, 10);
    expect(norm(subtract(a.state.position, b.state.position))).toBeGreaterThan(0.01);
  });

  it('detects even a complete pass through a moving sphere between samples', () => {
    expect(surfaceCrossing(-10, 0, 0, 20, 0, 0, 2)).toBeCloseTo(0.4);
    expect(surfaceCrossing(-10, 3, 0, 20, 0, 0, 2)).toBe(Infinity);
  });
});
