import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { PORT_SECONDS, PORT_ACCEL } from './terminal';
import { G } from './controls';
import { burnDeltaV, fuelAt } from './fuel';
import { FlightSimulation, driveAt } from './simulation';
import { norm, planCourse, stationAt } from './navigation';
import { Propagator, subtract } from './propagator';

it.each([
  ['moon', 1],
  ['moon', 2],
  ['mars', 1],
  ['venus', 3],
] as const)('holds %s transfer thrust at %i G and intercepts the moving port', (target, drive) => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, { ...sim.order(target, drive), constantDrive: true });
  expect(driveAt(c, c.departure) * G).toBeCloseTo(PORT_ACCEL, 10);
  expect(driveAt(c, c.arrival - 5) * G).toBeCloseTo(PORT_ACCEL, 10);
  expect(burnDeltaV(c, c.arrival) - burnDeltaV(c, c.arrival - 10)).toBeCloseTo(10 * PORT_ACCEL, 9);
  for (const t of [c.departure + PORT_SECONDS, c.brake]) {
    expect(driveAt(c, t)).toBeCloseTo(drive, 10);
    expect(burnDeltaV(c, t + 10) - burnDeltaV(c, t)).toBeCloseTo(10 * drive * G, 9);
  }
  for (const t of [c.cutoff, c.flip, c.brake - 0.01]) {
    expect(driveAt(c, t)).toBe(0);
    expect(fuelAt(c, t)).toBe(fuelAt(c, c.cutoff));
  }
  const gravity = new Propagator(sol, J2000);
  const portAt = (t: number) => stationAt(gravity, target, t, [0, 0, 0], c.slot).state;
  const end = c.samples.at(-1)!;
  const port = portAt(c.arrival);
  expect(norm(subtract(port.position, portAt(c.brake).position))).toBeGreaterThan(100);
  expect(norm(subtract(end.position, port.position))).toBeLessThan(0.001);
  expect(norm(subtract(end.velocity, port.velocity))).toBeLessThan(1e-7);
  expect(burnDeltaV(c, c.arrival)).toBeCloseTo(c.deltaV);
});

it('measures acceleration from the integrated velocities against a free-falling ship', () => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, { ...sim.order('moon', 1), constantDrive: true });
  const gravity = new Propagator(sol, J2000);
  const measured = (begin: number, end: number) => {
    const i = c.samples.findIndex((p) => p.elapsed >= (begin + end) / 2);
    const a = c.samples[i],
      b = c.samples[i + 1];
    const dt = b.elapsed - a.elapsed;
    expect(b.elapsed).toBeLessThan(end);
    const free = structuredClone({ ...a, impact: null });
    gravity.seek(a.elapsed);
    gravity.step(free, dt);
    return (1000 * norm(subtract(b.velocity, free.velocity))) / dt;
  };
  expect(measured(c.departure, c.departure + PORT_SECONDS)).toBeCloseTo(0.2, 3);
  expect(measured(c.departure + PORT_SECONDS, c.cutoff)).toBeCloseTo(9.80665, 3);
  expect(measured(c.cutoff, c.flip)).toBeCloseTo(0, 5);
  expect(measured(c.brake, c.arrival - PORT_SECONDS)).toBeCloseTo(9.80665, 3);
  expect(measured(c.arrival - PORT_SECONDS, c.arrival)).toBeCloseTo(0.2, 3);
});
