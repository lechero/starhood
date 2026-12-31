import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { availableDeltaV, DRY_MASS, EXHAUST_SPEED, fuelAt, fuelFor, propellant, TANK_CAPACITY } from './fuel';
import { norm, planCourse } from './navigation';
import { FlightClock, FlightSimulation } from './simulation';

describe('propellant budget', () => {
  it('uses the rocket equation with wet mass and a fixed exhaust velocity', () => {
    expect(availableDeltaV(0)).toBe(0);
    expect(availableDeltaV(TANK_CAPACITY)).toBeCloseTo(
      EXHAUST_SPEED * Math.log((DRY_MASS + TANK_CAPACITY) / DRY_MASS),
      10,
    );
    expect(propellant(1000, availableDeltaV(1000))).toBeCloseTo(1000, 9);
    expect(propellant(TANK_CAPACITY, 5)).toBeGreaterThan(propellant(1000, 5));
  });

  it('reserves the capture burn and rejects a trip that can only afford departure', () => {
    const ship = new FlightSimulation(sol, 'earth', J2000);
    const order = ship.order('moon', 1);
    const plan = planCourse(sol, order);
    const first = norm(plan.outbound) * (plan.cutoff - plan.departure);
    const last = norm(plan.inbound) * (plan.arrival - plan.brake);
    expect(plan.deltaV).toBeCloseTo(first + last, 8);
    const short = DRY_MASS * Math.expm1((first + 0.05) / EXHAUST_SPEED);
    expect(availableDeltaV(short)).toBeGreaterThan(first);
    expect(availableDeltaV(short)).toBeLessThan(plan.deltaV);
    expect(() => planCourse(sol, { ...order, parkingPeriod: undefined, fuel: short })).toThrow('Insufficient fuel');
    expect(ship.fuel).toBe(TANK_CAPACITY);
    expect(ship.execute({ ...plan, startFuel: short })).toBe(false);
    expect(ship.execute({ ...plan, deltaV: availableDeltaV(ship.fuel) + 1 })).toBe(false);
  });

  // Eight departures fit in one parking orbit, and each costs her something
  // else. What the first one costs is what a tank without a bottom buys.
  const trip = (from: string, to: string) => {
    const order = { ...new FlightSimulation(sol, from, 2461401.5).order(to, 1), constantDrive: true };
    const deep = { dryKg: DRY_MASS, tankKg: 1e6, cargoKg: 0 };
    return { order, first: planCourse(sol, { ...order, fuel: deep.tankKg, mass: deep }) };
  };

  it('gives up after one departure on a world no other departure brings in reach', () => {
    const { order, first } = trip('earth', 'mercury');
    // A later one is cheaper, 143.9 km/s, but still far more than she has.
    expect(first.deltaV).toBeGreaterThan(150);
    expect(() => planCourse(sol, { ...order, fuel: 1000 })).toThrow('Insufficient fuel. Need ' + first.deltaV.toFixed(1) + ' km/s');
  });

  it('tries the other departures where one of them may still fit', () => {
    // Jupiter's berths go round at 29 km/s, so when she casts off matters most there.
    const { order, first } = trip('jupiter', 'mars');
    expect(first.deltaV).toBeGreaterThan(170);
    const fuel = DRY_MASS * Math.expm1(110 / EXHAUST_SPEED);
    const later = planCourse(sol, { ...order, fuel });
    expect(later.deltaV).toBeLessThan(110);
    expect(later.departure).toBeGreaterThan(first.departure);
  });

  it('charges only during powered arcs, even when the clock jumps past both burns', () => {
    const a = new FlightSimulation(sol, 'earth', 2461392.517);
    const b = new FlightSimulation(sol, 'earth', 2461392.517);
    const c = planCourse(sol, a.order('mars', 1));
    expect(fuelAt(c, c.departure)).toBe(TANK_CAPACITY);
    const reserve = fuelAt(c, c.cutoff);
    expect(reserve).toBeLessThan(c.startFuel);
    expect(fuelAt(c, c.flip)).toBe(reserve);
    expect(fuelAt(c, c.brake)).toBe(reserve);
    expect(fuelAt(c, c.arrival)).toBeCloseTo(c.startFuel - c.fuelUsed, 8);
    expect(reserve).toBeGreaterThan(fuelAt(c, c.arrival));
    a.execute(c);
    b.execute(c);
    a.clock.rate = 1e9;
    a.clock.advance(0.1);
    for (let i = 0; i < 500 && !b.clock.paused; i++) b.clock.advance(0.1);
    expect(b.phase).toBe('arrived');
    expect(a.fuel).toBeCloseTo(b.fuel, 8);
    expect(a.fuel).toBeCloseTo(c.startFuel - c.fuelUsed, 8);
    expect(a.order('earth', 1).fuel).toBe(a.fuel);
  });

  it('keeps fuel per ship across a replan and allows a docked refill that survives later ticks', () => {
    const clock = new FlightClock();
    const a = new FlightSimulation(sol, 'earth', J2000, clock);
    const b = new FlightSimulation(sol, 'earth', J2000, clock);
    const c = planCourse(sol, a.order('moon', 1));
    b.execute(planCourse(sol, b.order('mars', 1)), true);
    a.execute(c);
    clock.rate = c.cutoff * 10;
    clock.advance(0.1);
    const partial = a.fuel;
    expect(a.refuel()).toBe(false);
    expect(partial).toBeLessThan(TANK_CAPACITY);
    clock.paused = true;
    const revised = planCourse(sol, a.order('moon', 2));
    expect(revised.startFuel).toBe(partial);
    expect(a.fuel).toBe(partial);
    a.execute(revised);
    clock.rate = revised.arrival * 10;
    clock.advance(0.1);
    expect(a.phase).toBe('arrived');
    expect(a.fuel).toBeCloseTo(partial - revised.fuelUsed, 7);
    const peer = b.fuel;
    expect(a.refuel()).toBe(true);
    expect(b.fuel).toBe(peer);
    clock.advance(0.1);
    expect(a.fuel).toBe(TANK_CAPACITY);
    expect(a.refuel()).toBe(false);
  });

  it('can trade time for a lower delta-v and a different intercept', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const fast = planCourse(sol, sim.order('mars', 1));
    const slow = planCourse(sol, sim.order('mars', 1, true));
    expect(slow.arrival).toBeGreaterThan(fast.arrival);
    expect(slow.fuelUsed).toBeLessThan(fast.fuelUsed);
    expect(slow.originPath.at(-1)).not.toEqual(fast.originPath.at(-1));
    expect(slow.targetPath.at(-1)).not.toEqual(fast.targetPath.at(-1));
  });
});

it('asks for exactly the fuel that a flight burns down to an empty tank', () => {
  const mass = { dryKg: 60_000, tankKg: 12_000, cargoKg: 8_000 };
  for (const [deltaV, drive] of [[7.3, 0.05], [26, 0.05], [43, 1], [400, 3]]) {
    const fuel = fuelFor(deltaV, mass, drive);
    expect(availableDeltaV(fuel, mass, drive)).toBeCloseTo(deltaV, 9);
    expect(propellant(fuel, deltaV, mass, drive)).toBeCloseTo(fuel, 6);
  }
});
