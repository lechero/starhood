import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { TANK_CAPACITY } from '../lib/flight/fuel';
import { planCourse, type Order, type Result } from '../lib/flight/navigation';
import { destinations } from '../lib/flight/reach';
import { saveShip, parseShipSave } from '../lib/flight/ship-save';
import { dockingCue } from './ship-transit';
import { ShipSession } from './ship-session';

class Solver {
  static active: Solver;
  order!: Order;
  onmessage!: (event: { data: Result }) => void;
  onerror!: () => void;
  constructor() {
    Solver.active = this;
  }
  postMessage(order: Order) {
    this.order = order;
  }
  terminate() {}
  solve() {
    this.onmessage({ data: { course: planCourse(sol, this.order) } });
  }
}

afterEach(() => vi.unstubAllGlobals());

it('keeps the solved Moon course if the worker fails while checking another body', () => {
  vi.stubGlobal('Worker', Solver);
  const { nav } = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  Solver.active.onerror();
  const s = nav.snapshot();
  const list = destinations(s.bodies, s.reference, s.options);
  expect(list.pending).toHaveLength(0);
  expect(list.blocked).toHaveLength(7);
  expect(s.course?.target).toBe('moon');
});

it('ranks solved transfers by arrival and keeps blocked and pending bodies out of reach', () => {
  vi.stubGlobal('Worker', Solver);
  const { nav } = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  nav.plan('venus', 1);
  const solver = Solver.active;
  const blocked = solver.order.target;
  solver.onmessage({ data: { error: 'Insufficient fuel' } });
  solver.solve();
  const s = nav.snapshot();
  const list = destinations(s.bodies, s.reference, s.options);
  expect(list.reachable.map(({ body }) => body.id)).toEqual(['moon', 'venus']);
  expect(list.blocked.map(({ body }) => body.id)).toEqual([blocked]);
  expect(list.pending).toHaveLength(5);
  nav.plan(blocked, 1);
  expect(nav.execute()).toBe(false);
  nav.plan('moon', 2, true);
  expect(nav.execute()).toBe(false);
  expect(nav.snapshot().options).toEqual({});
});

it('flies from Earth to the lunar berth and replots with the remaining tank, then a refill', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const { nav, ship } = session;
  Solver.active.solve();
  const course = nav.course!;
  session.seek(1);
  expect(nav.snapshot().preview).toBe('arrived');
  expect(ship.state.elapsed).toBe(0);
  expect(ship.fuel).toBe(TANK_CAPACITY);
  expect(nav.execute()).toBe(true);
  session.advance(0.1);
  session.plot();
  nav.plan('mars', 2);
  nav.discard();
  expect(ship.course).toBe(course);
  ship.clock.paused = false;
  ship.clock.rate = 43200000;
  session.advance(0.1);
  expect(ship.phase).toBe('arrived');
  expect(ship.reference.id).toBe('moon');
  expect(ship.fuel).toBeCloseTo(TANK_CAPACITY - course.fuelUsed);
  session.plot();
  expect(Solver.active.order).toMatchObject({
    origin: 'moon',
    target: 'earth',
    stationSlot: course.slot,
    fuel: ship.fuel,
    state: ship.state,
  });
  Solver.active.solve();
  nav.refuel();
  expect(nav.course).toBeNull();
  expect(Solver.active.order.fuel).toBe(TANK_CAPACITY);
});

it('rejects a fuel-starved onward leg at 3 G until the captain refuels', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const { nav, ship } = session;
  ship.clock.rate = 1e9;
  for (const target of ['moon', 'mars']) {
    nav.plan(target, 1);
    Solver.active.solve();
    expect(nav.execute()).toBe(true);
    session.advance(0.1);
    expect(ship.reference.id).toBe(target);
    if (target === 'moon') nav.refuel();
  }
  nav.plan('earth', 3);
  const order = Solver.active.order;
  expect(() => planCourse(sol, order)).toThrow('Insufficient fuel');
  Solver.active.onmessage({ data: { error: 'Insufficient fuel' } });
  expect(nav.execute()).toBe(false);
  nav.refuel();
  Solver.active.solve();
  expect(nav.course?.target).toBe('earth');
  expect(nav.course?.startFuel).toBe(TANK_CAPACITY);
});

it('tracks the chosen berth through approach, preview, offline arrival and the next departure', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, 2461401);
  const { nav, ship } = session;
  expect(session.snapshot().local?.port.name).toBe('Meridian Yard');
  Solver.active.solve();
  const c = nav.course!;
  const destination = session.snapshot().destination!;
  expect(destination.port.slot).toBe(c.slot);
  expect(destination.port.name).toMatch(/^Selene 0[1-8]$/);
  const live = structuredClone(ship.state);
  session.seek(0.5);
  expect(session.snapshot().local).toBeNull();
  session.seek(dockingCue(c));
  const approach = session.snapshot();
  expect(approach.local?.port).toEqual(destination.port);
  expect(approach.local?.range).toBeCloseTo(1, 1);
  expect(approach.destination?.radial).toBeLessThan(0);
  session.seek(1);
  const arrival = session.snapshot();
  expect(arrival.destination?.range).toBeLessThan(0.000001);
  expect(arrival.destination?.speed).toBeLessThan(0.000001);
  expect(arrival.local?.port).toEqual(destination.port);
  expect(ship.state).toEqual(live);
  expect(ship.fuel).toBe(TANK_CAPACITY);
  expect(nav.execute()).toBe(true);
  ship.clock.rate = 4320000;
  const saved = parseShipSave(saveShip(ship, nav, 1000));
  const resumed = new ShipSession(() => {}, saved, 20000000);
  expect(resumed.snapshot().local?.port).toEqual(destination.port);
  expect(resumed.snapshot().fuel).toBeCloseTo(TANK_CAPACITY - c.fuelUsed);
  resumed.nav.plan('mars', 1);
  Solver.active.solve();
  const onward = resumed.snapshot();
  expect(onward.local?.port).toEqual(destination.port);
  expect(onward.destination?.port.name).toMatch(/^Ares /);
  expect(resumed.nav.execute()).toBe(true);
  expect(resumed.snapshot().local?.port).toEqual(destination.port);
  expect(resumed.ship.phase).toBe('waiting');
});

it('does not attach a new departure station to a replan in open space', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, 2461392.517);
  session.nav.plan('mars', 1);
  Solver.active.solve(); // Already solving the default Moon flight.
  Solver.active.solve();
  expect(session.nav.execute()).toBe(true);
  const { ship, nav } = session;
  ship.clock.elapsed = ship.course!.arrival * 0.75;
  ship.sync();
  nav.plan('mars', 2);
  Solver.active.solve();
  expect(nav.execute()).toBe(true);
  expect(session.snapshot().local).toBeNull();
});
