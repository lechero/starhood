import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { berthAt } from '../lib/flight/ship-belt';
import { solve, type Ask } from '../lib/flight/solve';
import { ShipStore } from '../components/ship/ship-store';
import { placeCount, placesAt } from './places';
import { ShipSession } from './ship-session';

// A course that ends at a station or a ship of the player's choosing. The
// lone worker is answered here until the course asked for is worked out.
class Solver {
  static active: Solver;
  static refuse: (ask: Ask) => boolean = () => false;
  static until(done: () => unknown) {
    for (let guard = 0; guard < 60 && !done(); guard++) Solver.active.solve();
    expect(done()).toBeTruthy();
  }
  ask!: Ask;
  onmessage!: (event: { data: ReturnType<typeof solve> }) => void;
  constructor() {
    Solver.active = this;
  }
  postMessage(ask: Ask) {
    this.ask = ask;
  }
  terminate() {}
  solve() {
    this.onmessage({ data: Solver.refuse(this.ask) ? { error: 'No clear course' } : solve(this.ask) });
  }
}
beforeEach(() => {
  Solver.refuse = () => false;
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
  vi.stubGlobal('Worker', Solver);
});
afterEach(() => vi.unstubAllGlobals());

const lunar = (slot: number) => 'station/moon/' + slot;
/** Plot the Moon and one place there, and work both transfers out. */
function plotted(call: string) {
  const session = new ShipSession(() => {}, J2000);
  const { nav } = session;
  Solver.until(() => nav.course);
  const nearest = nav.course!.slot;
  nav.plan('moon', 1, false, call);
  Solver.until(() => nav.course);
  return { session, nav, nearest };
}
function flown(session: ShipSession) {
  expect(session.nav.execute()).toBe(true);
  session.ship.clock.paused = false;
  session.ship.clock.rate = 43200000;
  session.advance(0.1);
  expect(session.ship.phase).toBe('arrived');
}

describe('a berth picked at a world', () => {
  it('knows which places a transfer can end at', () => {
    expect(berthAt('moon', lunar(3))).toBe(3);
    expect(berthAt('mars', lunar(3))).toBeUndefined();
    expect(berthAt('moon', 'station/moon/tycho')).toBeUndefined();
    expect(berthAt('moon', undefined)).toBeUndefined();
    // A belt world is approached at its mining port and nowhere else.
    const ports = [0, 1, 2, 3, 4, 5, 6, 7].filter((slot) => berthAt('ceres', 'station/ceres/' + slot) !== undefined);
    expect(ports).toHaveLength(1);
  });

  it('ends the transfer at that berth and leaves the nearest one to the plain pick', () => {
    const { session, nav, nearest } = plotted(lunar(0));
    const other = nearest === 0 ? 4 : 0;
    nav.plan('moon', 1, false, lunar(other));
    Solver.until(() => nav.course);
    expect(nav.course?.slot).toBe(other);
    expect(nav.snapshot().call).toBe(lunar(other));
    expect(nav.snapshot().onward).toBeUndefined();
    // An empty name lets go of the pick.
    nav.plan('moon', 1, false, '');
    expect(nav.course?.slot).toBe(nearest);
    nav.plan('moon', 1, false, lunar(other));
    expect(nav.course?.slot).toBe(other);
    flown(session);
    expect(session.berth?.slot).toBe(other);
    expect(session.takeOnward()).toBeUndefined();
  });

  it('forgets the pick when another world is plotted', () => {
    const { nav } = plotted(lunar(2));
    nav.plan('mars', 1);
    expect(nav.call).toBeUndefined();
  });

  it('docks at the nearest berth first when the one picked has no clear course', () => {
    const { nearest } = plotted(lunar(0));
    const other = (nearest! + 3) % 8;
    Solver.refuse = (ask) => 'destinationSlot' in ask && ask.destinationSlot === other;
    const { session, nav } = plotted(lunar(other));
    expect(nav.course?.slot).toBe(nearest);
    expect(nav.snapshot().onward).toMatchObject({ world: 'moon', to: lunar(other) });
    flown(session);
    expect(session.takeOnward()).toMatchObject({ to: lunar(other), hold: undefined });
  });
});

describe('a place no transfer can end at', () => {
  const named = () =>
    placesAt('moon', new ShipSession(() => {}, J2000).snapshot(true)).find(
      (place) => place.kind === 'station' && !place.direct,
    )!;

  it('is reached by a last leg from the berth, told once', () => {
    const place = named();
    const { session, nav, nearest } = plotted(place.to);
    expect(nav.course?.slot).toBe(nearest);
    expect(nav.snapshot().onward).toEqual({ world: 'moon', to: place.to, name: place.name });
    expect(session.takeOnward()).toBeUndefined();
    flown(session);
    expect(session.snapshot().onward?.to).toBe(place.to);
    expect(session.takeOnward()).toMatchObject({ to: place.to, name: place.name, hold: undefined });
    expect(session.takeOnward()).toBeUndefined();
    expect(session.plotPassage(place.to)).toBe(true);
    Solver.until(() => nav.course);
    expect(nav.execute()).toBe(true);
    expect(session.snapshot().passage?.to).toBe(place.to);
  });

  it('keeps the pick and the last leg through a save', () => {
    let raw: string | null = null;
    const storage = { getItem: () => raw, setItem: (_: string, value: string) => void (raw = value) };
    const store = () => new ShipStore(vi.fn(), () => storage);
    const place = named();

    const first = store();
    const session = first.open(() => {}, 1000);
    Solver.until(() => session.nav.course);
    session.nav.plan('moon', 1, false, place.to);
    first.write(session, 1000);
    const again = store();
    const planned = again.open(() => {}, 1000);
    expect(planned.nav.call).toBe(place.to);
    Solver.until(() => planned.nav.course);
    expect(planned.nav.execute()).toBe(true);
    again.write(planned, 1000);
    expect(JSON.parse(raw!).onward).toEqual({ world: 'moon', to: place.to, name: place.name });
    const underWay = store().open(() => {}, 1000);
    expect(underWay.snapshot().onward?.to).toBe(place.to);

    // One that does not read back is dropped, and the flight is kept.
    raw = JSON.stringify({ ...JSON.parse(raw!), onward: { world: 'nowhere' } });
    const lost = store().open(() => {}, 1000);
    expect(lost.ship.course?.target).toBe('moon');
    expect(lost.snapshot().onward).toBeUndefined();
  });
});

it('is still at that world when a flight that ended off a station is opened again', () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_: string, value: string) => void (raw = value) };
  const store = () => new ShipStore(vi.fn(), () => storage);
  const first = store();
  const session = first.open(() => {}, 1000);
  Solver.until(() => session.nav.course);
  const place = placesAt('moon', session.snapshot(true)).find((p) => p.kind === 'station' && !p.direct)!;
  flown(session);
  expect(session.plotPassage(place.to)).toBe(true);
  Solver.until(() => session.nav.course);
  expect(session.nav.execute()).toBe(true);
  session.ship.clock.paused = false;
  session.ship.clock.rate = 3600;
  for (let i = 0; i < 200 && session.ship.phase !== 'parked'; i++) session.advance(60);
  expect(session.here).toBe('moon');
  session.ship.clock.paused = true;
  first.write(session, 1000);
  const again = store().open(() => {}, 1000);
  expect(again.here).toBe('moon');
  expect(again.snapshot().passage).toMatchObject({ to: place.to, state: 'keeping' });
});

it('lists the stations and the ships of a world, and counts them', () => {
  const status = new ShipSession(() => {}, J2000).snapshot(true);
  const moon = placesAt('moon', status);
  expect(moon.filter((place) => place.direct)).toHaveLength(8);
  expect(moon.some((place) => place.kind === 'ship')).toBe(true);
  expect(new Set(moon.map((place) => place.to)).size).toBe(moon.length);
  expect(moon.every((place) => place.name && place.note && place.about)).toBe(true);
  expect(placeCount([{ kind: 'station' }, { kind: 'station' }, { kind: 'ship' }])).toBe('2 stations · 1 ship');
  expect(placeCount([{ kind: 'ship' }, { kind: 'ship' }])).toBe('2 ships');
});
