import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { flightSystem, mines } from '../lib/flight/ship-belt';
import { J2000 } from '../lib/astro/constants';
import { TANK_CAPACITY } from '../lib/flight/fuel';
import { planCourse, type Order, type Result } from '../lib/flight/navigation';
import { destinations } from '../lib/flight/reach';
import { saveShip, parseShipSave } from '../lib/flight/ship-save';
import { voyageStep } from '../lib/flight/voyage-pace';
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
    this.onmessage({ data: { course: planCourse(flightSystem(this.order), this.order) } });
  }
}

// Two cores leave one worker, so Solver.active always holds the selected route.
beforeEach(() => vi.stubGlobal('navigator', { hardwareConcurrency: 2 }));
afterEach(() => vi.unstubAllGlobals());

it('keeps the solved Moon course if the worker fails while checking another body', () => {
  vi.stubGlobal('Worker', Solver);
  const { nav } = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  Solver.active.onerror();
  const s = nav.snapshot();
  const list = destinations(s.bodies, s.reference, s.options);
  expect(list.pending).toHaveLength(0);
  expect(list.blocked).toHaveLength(7 + mines.length);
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
  expect(list.pending).toHaveLength(5 + mines.length);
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

it('borrows the clock for a game that asks for a pace, and gives back the rate the captain chose', () => {
  vi.stubGlobal('Worker', Solver);
  let pace: number | undefined;
  const session = new ShipSession(() => {}, J2000, Date.now(), { pace: () => pace });
  const { nav, ship } = session;
  Solver.active.solve();
  expect(nav.execute()).toBe(true);
  ship.clock.paused = false;
  ship.clock.rate = 7200;
  const passed = () => {
    const before = ship.clock.elapsed;
    session.advance(1);
    return ship.clock.elapsed - before;
  };
  const free = passed();
  pace = 600;
  expect(passed()).toBeCloseTo(600, 3);
  expect(ship.clock.rate).toBe(7200);
  pace = undefined;
  expect(passed()).toBeCloseTo(free, 3);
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
  expect(() => planCourse(flightSystem(order), order)).toThrow('Insufficient fuel');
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

it('orbits the Earth parking yard in real time, restores warp and replans from the moving berth', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  const original = session.ship.state;
  const oldCourse = session.nav.course!;
  session.nav.plan('moon', 1.5, true);
  const orbit = session.snapshot().orbit!;
  expect(orbit.period).toBeCloseTo(session.ship.period, 7);
  expect(orbit.speed).toBeCloseTo(5.39, 2);
  session.toggleOrbit();
  expect(session.nav.planning).toBe(false);
  session.advance(1);
  expect(session.ship.state.elapsed).toBe(1);
  session.ship.clock.rate = 3600;
  const saved = parseShipSave(saveShip(session.ship, session.nav, 1000));
  const resumed = new ShipSession(() => {}, saved, 2000);
  expect(resumed.ship.state.elapsed).toBe(3601);
  expect(resumed.nav.planning).toBe(false);
  expect(resumed.nav.drive).toBe(1.5);
  expect(resumed.nav.longCoast).toBe(true);
  expect(resumed.ship.state.position).not.toEqual(original.position);
  expect(resumed.ship.fuel).toBe(TANK_CAPACITY);
  expect(resumed.snapshot().local?.port.name).toBe('Meridian Yard');
  resumed.plot();
  expect(resumed.ship.clock.paused).toBe(true);
  expect(resumed.ship.execute(oldCourse)).toBe(false);
  expect(Solver.active.order.state.elapsed).toBe(3601);
  expect(Solver.active.order.longCoast).toBe(true);
  Solver.active.solve();
  expect(resumed.nav.execute()).toBe(true);
  expect(resumed.snapshot().local?.port.name).toBe('Meridian Yard');
});

it('carries Vega with a numbered port after docking and keeps its remaining fuel when restored', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  expect(session.nav.execute()).toBe(true);
  const { ship, nav } = session;
  session.advance(99);
  const arrived = session.snapshot();
  expect(ship.clock.paused).toBe(true);
  expect(arrived.local?.port.id).toBe('moon');
  expect(arrived.orbit?.slots).toHaveLength(8);
  const slot = arrived.local!.port.slot!;
  session.toggleOrbit();
  session.advance(arrived.orbit!.period / 4);
  const rotated = session.snapshot();
  expect(rotated.destination?.speed).toBeLessThan(1e-6);
  expect(rotated.destination?.range).toBeLessThan(1e-5);
  for (let i = 0; i < 3; i++) {
    expect(rotated.orbit!.slots[slot][i]).toBeCloseTo(arrived.orbit!.slots[(slot + 2) % 8][i], 4);
    expect(rotated.orbit!.slots[slot][i]).toBeCloseTo(-rotated.local!.towardBody[i], 4);
  }
  ship.clock.rate = 600;
  const save = parseShipSave(saveShip(ship, nav, 0));
  const loaded = new ShipSession(() => {}, save, 3500);
  expect(loaded.ship.state.elapsed).toBeCloseTo(ship.state.elapsed + 2100, 6);
  expect(loaded.snapshot().local?.port).toEqual(arrived.local?.port);
  expect(loaded.ship.fuel).toBeCloseTo(arrived.fuel);
  loaded.toggleOrbit();
  const t = loaded.ship.state.elapsed;
  loaded.advance(2);
  expect(loaded.ship.state.elapsed).toBe(t);
  loaded.plot();
  expect(Solver.active.order.stationSlot).toBe(slot);
  expect(Solver.active.order.state.elapsed).toBe(t);
});

it('uses the same variable clock for a live cinematic flip, its preview and offline catch-up', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  Solver.active.solve();
  const c = session.nav.course!;
  session.cinematic = true;
  session.nav.scrub((c.flip - c.samples[0].elapsed) / (c.arrival - c.samples[0].elapsed));
  session.nav.togglePreview();
  session.advance(5);
  const halfway = session.snapshot();
  expect(halfway.preview).toBe('flipping');
  expect(halfway.state.elapsed).toBeCloseTo((c.flip + c.brake) / 2, 4);
  expect(session.ship.state.elapsed).toBe(0);
  session.previewRate = 1;
  session.advance(2);
  expect(session.snapshot().state.elapsed).toBeCloseTo(halfway.state.elapsed + 2, 5);
  expect(session.nav.execute()).toBe(true);
  const { ship, nav } = session;
  ship.clock.elapsed = c.flip;
  ship.sync();
  const save = parseShipSave(saveShip(ship, nav, 1000, true));
  const restored = new ShipSession(() => {}, save, 6000);
  expect(restored.cinematic).toBe(true);
  session.advance(5);
  expect(ship.state.elapsed).toBeCloseTo(halfway.state.elapsed, 5);
  expect(restored.ship.state.elapsed).toBeCloseTo(ship.state.elapsed, 6);
  ship.clock.rate = 1;
  session.advance(1);
  expect(ship.state.elapsed).toBeCloseTo(halfway.state.elapsed + 1, 5);
});

it.each(mines)('rendezvouses with the $id rig and plots a return after refueling', (site) => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const { nav, ship } = session;
  nav.stopWorker();
  nav.plan(site.id, 1);
  expect(Solver.active.order.destinationSlot).toBe(site.slot);
  Solver.active.solve();
  session.seek(1);
  expect(session.snapshot().mine).toBeUndefined();
  expect(session.mine('start')).toBe(false);
  expect(nav.execute()).toBe(true);
  expect(session.mine('start')).toBe(false);
  ship.clock.rate = 4320000;
  session.advance(4);
  expect(session.snapshot().local?.port).toMatchObject({ id: site.id, slot: site.slot, type: 'mining' });
  expect(session.snapshot().mine?.site).toBe(site);
  nav.refuel();
  session.plot();
  expect(Solver.active.order.stationSlot).toBe(site.slot);
  expect(session.mine('sell')).toBe(false);
  Solver.active.solve();
  expect(nav.course?.target).toBe('earth');
  expect(nav.execute()).toBe(true);
  session.advance(5);
  expect(ship.reference.id).toBe('earth');
});

it('catches up a docked rig on the flight clock and restores a completed sale exactly once', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const { nav, ship } = session;
  nav.stopWorker();
  nav.plan('vesta', 1);
  Solver.active.solve();
  expect(nav.execute()).toBe(true);
  ship.clock.rate = 4320000;
  session.advance(4);
  ship.clock.rate = 3600;
  expect(session.mine('start')).toBe(true);
  const save = (s: ShipSession) => parseShipSave(saveShip(s.ship, s.nav, 10000, false, s.mining));
  const resumed = new ShipSession(() => {}, save(session), 11000);
  expect(resumed.snapshot().mine?.stored).toBeCloseTo(100);
  resumed.toggleOrbit();
  resumed.advance(100);
  expect(resumed.snapshot().mine?.stored).toBeCloseTo(100);
  resumed.mine('start');
  resumed.advance(10);
  expect(resumed.snapshot().mine).toMatchObject({ stored: 250, active: false });
  expect(resumed.mine('sell')).toBe(true);
  const restored = new ShipSession(() => {}, save(resumed), 20000);
  expect(restored.snapshot().mine).toMatchObject({ stored: 0, credits: 1500, remaining: 1750 });
  expect(restored.mine('sell')).toBe(false);
  expect(restored.ship.fuel).toBeCloseTo(ship.fuel);
});

it('works the bays and flies a scout on the voyage clock, and stands the bays down with their circuit', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const { clock } = session.ship;
  expect(session.fabricate('missiles')).toBe(true);
  expect(session.prospect({ craft: 'scout', field: 3 })).toBe(true);
  const run = session.industry.sorties[0];
  // She lay at Earth when the scout left.
  expect(Math.hypot(...run.from) / 149_597_870.7).toBeCloseTo(1, 1);
  clock.paused = false;
  clock.rate = 3600;
  // The fabrication circuit is dark for the first two hours.
  session.baysLive = false;
  session.advance(2);
  expect(session.snapshot().industry.bays[0]!.left).toBe(3 * 3600);
  session.baysLive = undefined;
  session.advance(3);
  const worked = session.snapshot();
  expect(worked.industry.magazine.missiles).toBe(108);
  expect(worked.voyage.elapsed).toBe(5 * 3600);
  expect(worked.industry.surveyed).toEqual([]);
  // A jump past the whole run: surveyed, and the scout back aboard.
  clock.rate = 4320000;
  session.advance((2 * run.leg + run.work) / 4320000 + 1);
  const home = session.snapshot().industry;
  expect(home.surveyed).toEqual([3]);
  expect(home.sorties).toEqual([]);
  // A round fired in battle comes out of the magazine she saves.
  expect(session.expendRound('missiles')).toBe(true);
  expect(session.industry.magazine.missiles).toBe(107);
  // And a fighter that does not come home, out of the wing she carries.
  expect(session.loseFighter()).toBe(true);
  expect(session.industry.wings).toEqual({ eagle: 47, corinari: 40, takaran: 40 });
  const saved = parseShipSave(
    saveShip(
      session.ship,
      session.nav,
      0,
      false,
      {},
      session.systems,
      session.fleet,
      session.jobs,
      {},
      session.industry,
    ),
  );
  expect(saved.industry).toEqual(session.industry);
});

it('strikes her own ore down from the hold into the bunkers, and leaves consignment where it is', () => {
  vi.stubGlobal('Worker', Solver);
  const session = new ShipSession(() => {}, J2000);
  const hold = [...session.fleet.hold];
  hold[0] = { source: 'driver', own: true };
  hold[1] = { source: 'driver', own: false };
  hold[2] = { source: 'driver', own: true };
  hold[3] = { source: 'tranquility', own: false };
  session.fleet = { ...session.fleet, hold };
  const metal = session.industry.stores.metal;
  // More than she owns, and goods that are not ore.
  expect(session.bunker('driver', 3)).toBe(false);
  expect(session.bunker('tranquility', 1)).toBe(false);
  expect(session.industry.stores.metal).toBe(metal);
  expect(session.bunker('driver', 2)).toBe(true);
  expect(session.industry.stores.metal).toBe(metal + 100);
  expect(session.fleet.hold.slice(0, 4)).toEqual([
    null,
    { source: 'driver', own: false },
    null,
    { source: 'tranquility', own: false },
  ]);
});

it('stops a clock left running at a berth, on the page and while the page was closed', () => {
  vi.stubGlobal('Worker', Solver);
  const day = 86400;
  const options = { rest: (_: unknown, from: number) => from + day };
  const session = new ShipSession(() => {}, J2000, 1000, options);
  const { nav, ship } = session;
  nav.discard();
  session.toggleOrbit();
  ship.clock.rate = 3600;
  const saved = parseShipSave(saveShip(ship, nav, 1000));
  session.advance(10);
  expect([ship.clock.elapsed, ship.clock.paused, session.rested]).toEqual([36000, false, false]);
  session.advance(3600);
  expect([ship.clock.elapsed, ship.clock.paused, session.rested]).toEqual([day, true, true]);
  // Started again, it gets another day.
  session.toggleOrbit();
  session.advance(3600);
  expect(ship.clock.elapsed).toBe(2 * day);
  const night = 1000 + 8 * 3600 * 1000;
  const away = new ShipSession(() => {}, saved, night, options).ship.clock;
  expect([away.elapsed, away.paused]).toEqual([day, true]);
  // Aurora's game sets no such limit.
  const aurora = new ShipSession(() => {}, saved, night).ship.clock;
  expect([aurora.elapsed, aurora.paused]).toEqual([8 * 3600 * 3600, false]);
});

it('flies a crossing at the pace of the game, and waits for the word before the turn', () => {
  vi.stubGlobal('Worker', Solver);
  const options = { step: voyageStep, turn: () => true };
  const session = new ShipSession(() => {}, J2000, 1000, options);
  const { nav, ship } = session;
  Solver.active.solve();
  expect(nav.execute()).toBe(true);
  const course = ship.course!;
  ship.clock.paused = false;
  ship.clock.rate = 0;
  session.advance(5);
  expect(ship.clock.elapsed).toBeCloseTo(voyageStep(course, course.samples[0].elapsed, 5), 3);
  session.advance(60);
  expect([ship.clock.elapsed, ship.clock.paused]).toEqual([course.flip, true]);
  // The page can be closed on it. She still waits.
  const again = new ShipSession(() => {}, parseShipSave(saveShip(ship, nav, 1000)), 9_000_000, options).ship;
  expect([again.clock.elapsed, again.clock.paused]).toEqual([course.flip, true]);
  ship.clock.paused = false;
  session.advance(2);
  expect(ship.phase).toBe('flipping');
  session.advance(60);
  expect(ship.phase).toBe('arrived');
});

it.each([0, 3600])('never runs past the turn at a rate of %s, and turns by herself when nobody asks', (rate) => {
  vi.stubGlobal('Worker', Solver);
  for (const asks of [true, false]) {
    const session = new ShipSession(() => {}, J2000, 1000, { step: voyageStep, turn: () => asks });
    Solver.active.solve();
    session.nav.execute();
    const { ship } = session;
    ship.clock.paused = false;
    ship.clock.rate = rate;
    session.advance(1e4);
    expect(ship.phase).toBe(asks ? 'flipping' : 'arrived');
    if (asks) expect([ship.clock.elapsed, ship.clock.paused]).toEqual([ship.course!.flip, true]);
  }
});
