import { describe, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { availableDeltaV, TANK_CAPACITY } from '../lib/flight/fuel';
import { planCourse } from '../lib/flight/navigation';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { Propagator, subtract } from '../lib/flight/propagator';
import { fleetObserver } from './fleet-observer';
import { fleetFor } from './capitals';
import { vesselFlight } from './vessel-flight';
import { ShipSession } from './ship-session';
import { AdmiralClock } from './admiral-clock';
import { AdmiralOrbit } from './admiral-orbit';
import { orbitTrack } from './orbit-track';
import { localField } from './battle-field';
import { rangeTo, VesselBattle } from './vessel-battle';

function patrol(session = new ShipSession(() => {}, J2000)) {
  const { ship } = session;
  const orbit = new AdmiralOrbit(session.snapshot(), ship);
  const game = new VesselBattle('eagle', orbit, true);
  game.assemble();
  const clock = new AdmiralClock();
  const step = (seconds: number) => {
    const before = game.now;
    game.advance(seconds);
    clock.step(session, game.now - before);
  };
  return {
    session,
    ship,
    game,
    orbit,
    step,
    orders: game.commands!,
    flag: game.flag,
    escort: game.units[1],
    standDown: () => {
      expect(game.standDown()).toBe(true);
      clock.release(session);
    },
  };
}

describe('Admiral orbital orders', () => {
  it('burns the voyage tank, leaves the actual yard and coasts from the last fix after stand down', () => {
    const { session, ship, game, flag, orders, orbit, step, standDown } = patrol();
    const start = orbitTrack(orbit)!;
    expect(flag.deltaV).toBeCloseTo(availableDeltaV(TANK_CAPACITY) * 1000);
    orders.select([flag.id]);
    expect(orders.issue({ kind: 'Move', point: [1800, -500, 0] })).toBe(true);
    step(8);
    expect(ship.clock.elapsed).toBeCloseTo(8);
    expect(ship.state).toEqual(orbit.state(flag, game.origin));
    expect(session.berth).toBeUndefined();
    expect(session.snapshot().local?.range).toBeGreaterThan(0.08);
    expect(ship.fuel).toBeLessThan(TANK_CAPACITY);
    expect(availableDeltaV(ship.fuel) * 1000).toBeCloseTo(flag.deltaV, 6);
    expect(vesselFlight(session.snapshot()).used).toBeCloseTo(
      availableDeltaV(TANK_CAPACITY) - availableDeltaV(ship.fuel),
      7,
    );
    expect(session.snapshot().burn).toBeCloseTo(flag.load, 7);
    const changed = orbitTrack(localField(session.snapshot(), ship.gravity))!;
    expect(changed.apo).toBeGreaterThan(start.apo + 50);
    expect(orbitTrack(orbit, flag, game.origin)!.apo).toBeCloseTo(changed.apo, 5);
    const fuel = ship.fuel;
    const g = new Propagator(ship.gravity.layout.system, ship.epoch);
    const expected = g.coast(structuredClone(ship.state), 68);
    orders.issue({ kind: 'Coast' });
    step(15);
    standDown();
    expect(session.nav.planning).toBe(false);
    session.toggleOrbit();
    session.advance(45);
    expect(ship.state.elapsed).toBeCloseTo(68);
    expect(Math.hypot(...subtract(ship.state.position, expected.position))).toBeLessThan(0.00001);
    expect(Math.hypot(...subtract(ship.state.velocity, expected.velocity))).toBeLessThan(1e-7);
    expect(ship.fuel).toBeCloseTo(fuel, 8);
    expect(ship.order('moon', 1).parkingPeriod).toBeUndefined();
  });

  it('changes only the commanded ship and resumes its own orbit and reserve from a save', () => {
    const { session, ship, game, escort, orders, step, standDown, orbit } = patrol();
    orders.select([escort.id]);
    orders.issue({ kind: 'Move', point: [0, 1420, 430] });
    step(10);
    expect(ship.phase).toBe('parked');
    expect(ship.fuel).toBe(TANK_CAPACITY);
    expect(escort.deltaV).toBeLessThan(24_000);
    const state = orbit.state(escort, game.origin);
    expect(ship.escort?.state).toEqual(state);
    const vigil = fleetFor('earth').find((s) => s.hull === 'vigil')!;
    const chart = fleetObserver(session.snapshot(true), vigil)!;
    expect(chart.status.state.position).toEqual(state.position);
    expect(Math.hypot(...subtract(chart.status.state.velocity, state.velocity))).toBeLessThan(1e-12);
    expect(chart.speed).toBeCloseTo(orbit.track(escort, game.origin).speed, 7);
    standDown();
    const saved = parseShipSave(saveShip(ship, session.nav, 0));
    const next = patrol(new ShipSession(() => {}, saved, 0));
    expect(next.escort.deltaV).toBe(escort.deltaV);
    expect(next.orbit.state(next.escort, next.game.origin)).toEqual(state);
    expect(next.escort.velocity[0]).toBeGreaterThan(10);
  });

  it('keeps gravity and real fuel for both deck craft on launch, drift, recovery and re-launch', () => {
    const { game, session, orders, orbit, step, standDown } = patrol();
    const deck = game.deck!;
    const fighter = deck.launch('eagles', false)!;
    const shuttle = deck.launch('petrels', false)!;
    step(40);
    orders.select([fighter.id, shuttle.id]);
    expect(orders.issue({ kind: 'Move', point: [-3000, 3500, 100] })).toBe(true);
    step(2);
    expect([fighter.deck?.stage, shuttle.deck?.stage]).toEqual(['Under orders', 'Under orders']);
    expect(orders.issue({ kind: 'Coast' })).toBe(true);
    const fixes = [fighter, shuttle].map((u) => ({
      u,
      dv: u.deltaV,
      preview: orders.coast(u),
      state: orbit.state(u, game.origin),
    }));
    step(30);
    for (const { u, dv, preview, state } of fixes) {
      expect(u.deltaV, u.name + ' ' + u.deck?.stage).toBeCloseTo(dv, 6);
      expect(Math.hypot(...subtract(preview.path.at(-1)!, u.position))).toBeLessThan(0.02);
      const g = new Propagator(session.ship.gravity.layout.system, session.ship.epoch);
      const coast = g.coast(state, state.elapsed + 30);
      const now = orbit.state(u, game.origin);
      expect(Math.hypot(...subtract(coast.velocity, now.velocity))).toBeLessThan(1e-7);
    }
    // Launch sends a whole flight down the four tubes. Bring the other
    // three pilots home with the two craft that received the order.
    deck.recall(deck.active.map((slot) => slot.unit!));
    step(220);
    expect(deck.active.length).toBe(0);
    standDown();
    const saved = parseShipSave(saveShip(session.ship, session.nav, 0));
    const next = patrol(new ShipSession(() => {}, saved, 0));
    expect(next.game.deck!.slots[0].fuel).toBe(fighter.deltaV);
    expect(next.game.deck!.slots.at(-2)!.fuel).toBe(shuttle.deltaV);
  });

  it('continues the same burn through combat without resetting the tank or course', () => {
    const { game, ship, orders, step, flag } = patrol();
    orders.issue({ kind: 'Move', point: [1800, -500, 0] });
    step(3);
    const previous = ship.fuel;
    game.engage();
    step(2);
    expect(ship.fuel).toBeLessThan(previous);
    expect(ship.clock.elapsed).toBeCloseTo(5);
    expect(availableDeltaV(ship.fuel) * 1000).toBeCloseTo(flag.deltaV, 6);
    // The raid starts where raiders come from, and not at her side.
    for (const raider of game.hostiles) expect(rangeTo(raider, flag)).toBeGreaterThan(30e6);
    expect(orders.tasks.get(flag.id)?.kind).toBe('Move');
  });

  it('keeps the Petrel reserves separate when a saved interceptor wing is replaced with Eagles', () => {
    const { session, ship, orbit } = patrol();
    const deck = new VesselBattle('corinari', orbit, true).deck!;
    deck.slots[0].fuel = 3700;
    deck.slots.at(-2)!.fuel = 930;
    deck.slots.at(-1)!.fuel = 870;
    deck.saveReserves();
    const saved = parseShipSave(saveShip(ship, session.nav, 0));
    const next = patrol(new ShipSession(() => {}, saved, 0)).game.deck!;
    expect(next.slots[0].fuel).toBe(3700);
    expect(next.slots[deck.plan.seats.length].fuel).toBe(next.slots[1].fuel);
    expect(next.slots.slice(-2).map((slot) => slot.fuel)).toEqual([930, 870]);
  });

  it('continues tracking an Earth escort independently when Aurora arrives at the Moon', () => {
    const first = patrol();
    first.orders.select([first.escort.id]);
    first.orders.issue({ kind: 'Coast' });
    first.step(1);
    first.standDown();
    const { session, ship } = first;
    session.nav.discard();
    const course = planCourse(ship.gravity.layout.system, ship.order('moon', 1));
    expect(ship.execute(course)).toBe(true);
    ship.clock.elapsed = course.arrival;
    ship.sync();
    const next = patrol(session);
    next.step(1);
    expect(next.orbit.track(next.flag, next.game.origin).reference).toBe('moon');
    expect(next.orbit.track(next.escort, next.game.origin).reference).toBe('earth');
    expect(orbitTrack(next.orbit, next.escort, next.game.origin)?.name).toBe('Earth');
    expect(next.escort.deltaV).toBe(first.escort.deltaV);
  });

  it('stops fleet time at the surface just as an unpowered voyage does', () => {
    const session = new ShipSession(() => {}, J2000);
    session.nav.discard();
    const { ship } = session;
    const earth = ship.gravity.layout.indexOf('earth') * 3;
    const position = ship.gravity.position(earth);
    const velocity = ship.gravity.velocity(earth, 0);
    position[0] += ship.reference.radiusKm + 0.25;
    velocity[0] -= 1;
    ship.setFlight({ position, velocity, elapsed: 0, impact: null }, ship.fuel);
    const { step, game } = patrol(session);
    step(2);
    expect(ship.state.impact).toBe('Earth');
    expect(game.operating).toBe(false);
    expect(ship.state.elapsed).toBeCloseTo(0.25, 1);
    expect(ship.clock.paused).toBe(true);
  });

  it('breaks a transfer on command and plots the next leg from the saved inertial state and fuel', () => {
    const session = new ShipSession(() => {}, J2000);
    session.nav.discard();
    const { ship } = session;
    const course = planCourse(ship.gravity.layout.system, ship.order('moon', 1));
    expect(ship.execute(course)).toBe(true);
    ship.clock.elapsed = course.departure + 120;
    ship.sync();
    const { flag, orders, step, standDown } = patrol(session);
    step(2);
    expect(ship.course).toBe(course);
    expect(flag.deltaV).toBeCloseTo(availableDeltaV(ship.fuel) * 1000, 4);
    orders.select([flag.id]);
    orders.issue({ kind: 'Move', point: [1800, -500, 0] });
    step(3);
    standDown();
    expect(ship.course).toBeNull();
    expect(ship.state.elapsed).toBeCloseTo(course.departure + 125);
    expect(ship.route).toHaveLength(0);
    ship.clock.paused = true;
    const saved = parseShipSave(saveShip(ship, session.nav, 0));
    const restored = new ShipSession(() => {}, saved, 0).ship;
    expect(restored.state).toEqual(ship.state);
    expect(restored.fuel).toBe(ship.fuel);
    const next = planCourse(restored.gravity.layout.system, restored.order('moon', 1));
    expect(next.samples[0].position).toEqual(ship.state.position);
    expect(next.samples[0].velocity).toEqual(ship.state.velocity);
    expect(next.startFuel).toBe(ship.fuel);
    expect(restored.execute(next)).toBe(true);
    expect(restored.freeFlight).toBeUndefined();
  });
});
