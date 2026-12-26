import { afterEach, describe, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { fleetBook } from '../lib/vessel/fleet-book';
import { OrderBook } from '../lib/vessel/orders';
import { fleetKey, fleetPositions, orbitalFleet } from './capitals';
import { dispatchIntercept, escortRoster, interceptOptions, interceptTime } from './fleet-intercepts';
import { fleetObserver } from './fleet-observer';
import { ShipSession } from './ship-session';
import { operationsLayer, threatWorlds } from './space-operations';

function launch(world = 'jupiter') {
  const session = new ShipSession(() => {}, J2000);
  const s = session.snapshot(true);
  const { ships } = threatWorlds(s).find((w) => w.id === world)!;
  const [target, other] = ships;
  expect(dispatchIntercept(s, world, target.id, 'wayfarer')).toBe(true);
  const order = fleetBook.intercept('wayfarer', 0)!;
  return { session, order, other, target, s };
}

afterEach(() => fleetBook.clear());

describe('Admiral intercepts', () => {
  it('keeps the posted escort home and shows each member of a returning pair once', () => {
    const { session, order, target, s } = launch();
    expect(dispatchIntercept(s, 'jupiter', target.id, ['defender', 'vigil'])).toBe(false);
    expect(dispatchIntercept(s, 'jupiter', target.id, 'defender')).toBe(true);
    const roster = () => escortRoster(session.snapshot(true));
    expect(roster().map(v => v.ship.hull)).toEqual(['vigil','wayfarer','defender','intrepid']);
    expect(roster()[0].hold).toBe('Posted to Aurora');
    expect(roster()[2].hold).toContain('En route');
    session.toggleOrbit();
    const partner = fleetBook.intercept('defender', 0)!;
    session.advance(partner.arrive + 1);
    expect(roster()[1].hold).toContain('Intercepting');
    expect(fleetBook.finishIntercept(order, partner.arrive + 1, 'cleared', ['defender:0'])).toBe(true);
    fleetBook.restore(fleetBook.save());
    expect(roster().slice(1,3).map(v => v.hold)).toEqual(['Returning to Earth', 'Disabled · recovering']);
    session.advance(partner.arrive + 2);
    expect(roster().filter(v => !v.hold)).toHaveLength(3);
  });
  it('uses the selected ship’s drive, rejects stale contacts and permits reinforcements from free ships', () => {
    const { session, order, other, target, s } = launch();
    const options = interceptOptions(s);
    expect(options.map((v) => v.ship.hull)).toEqual(['wayfarer', 'defender', 'intrepid']);
    expect(options[0].hold).toBeTruthy();
    expect(interceptTime(s, 'jupiter', options[1].drive).seconds).toBeGreaterThan(order.arrive);
    expect(dispatchIntercept(s, 'jupiter', target.id, 'defender')).toBe(true);
    expect(fleetBook.recall('defender', 0)).toBe(true);
    expect(dispatchIntercept(s, 'jupiter', other.id, 'wayfarer')).toBe(false);
    expect(dispatchIntercept(s, 'jupiter', other.id, 'vigil')).toBe(false);
    expect(dispatchIntercept(s, 'jupiter', other.id, 'karuzara')).toBe(false);
    expect(dispatchIntercept(s, 'saturn', other.id, 'defender')).toBe(false);
    expect(dispatchIntercept(s, 'jupiter', 'fleet/vigil', 'defender')).toBe(false);
    expect(dispatchIntercept(s, 'jupiter', other.id, 'defender')).toBe(true);
    const layer = operationsLayer(session.snapshot(true), 'threats', 'jupiter', other.id);
    expect(layer.mode === 'threats' && layer.patrol?.ship.hull).toBe('defender');
    expect(fleetBook.recall('wayfarer', 0)).toBe(true);
    expect(interceptOptions(s)[0].hold).toBeUndefined();
  });

  it('updates Aurora’s passage offers immediately and protects her selected destination', () => {
    const session = new ShipSession(() => {}, J2000);
    const key = 'fleet/wayfarer';
    const available = () => session.snapshot().offers.some((v) => v.to === key);
    const world = threatWorlds(session.snapshot()).find((w) => w.id === 'jupiter')!;
    const send = () => dispatchIntercept(session.snapshot(), world.id, world.ships[0].id, 'wayfarer');
    expect(available()).toBe(true);
    expect(session.plotPassage(key)).toBe(true);
    expect(send()).toBe(false);
    session.nav.plan('moon', 1);
    expect(send()).toBe(true);
    expect(available()).toBe(false);
    expect(fleetBook.recall('wayfarer', 0)).toBe(true);
    expect(available()).toBe(true);
  });

  it.each(['jupiter', 'neptune', 'saturn', 'uranus'])(
    'leaves Earth, shadows a moving contact at %s and comes home',
    (world) => {
      const { session, order } = launch(world);
      const atHome = () => orbitalFleet('earth', session.snapshot(true)).some((v) => fleetKey(v) === 'fleet/wayfarer');
      expect(atHome()).toBe(false);
      session.toggleOrbit();
      session.advance(order.arrive / 2);
      const halfway = session.snapshot(true).patrols[0];
      expect(halfway.phase).toBe('outbound');
      expect(halfway.progress).toBeCloseTo(0.5);
      session.advance(order.arrive / 2);
      const here = session.snapshot(true);
      const [patrol] = here.patrols;
      expect(patrol.phase).toBe('shadowing');
      const station = patrol.station!;
      expect(Math.hypot(...station.offset)).toBeGreaterThan(0);
      const ships = fleetPositions(here, here.orbitFor(world));
      expect(ships.find((p) => fleetKey(p.ship) === 'fleet/wayfarer')?.offset).toEqual(station.offset);
      expect(fleetObserver(here, patrol.ship)?.ship.id).toBe(world);
      session.advance(60);
      const later = session.snapshot(true);
      expect(later.patrols[0].station!.offset).not.toEqual(station.offset);
      expect(fleetBook.recall(order.hull, later.state.elapsed)).toBe(true);
      const back = session.snapshot(true).patrols[0];
      expect(back.phase).toBe('returning');
      expect(back.station).toBeUndefined();
      expect(atHome()).toBe(false);
      session.advance(back.remaining);
      expect(session.snapshot(true).patrols).toEqual([]);
      expect(atHome()).toBe(true);
    },
  );

  it('preserves partial return legs through a save and releases the ship on a different voyage', () => {
    const { session } = launch();
    session.toggleOrbit();
    session.advance(7200);
    const before = session.snapshot(true).patrols[0];
    expect(fleetBook.recall('wayfarer', 7200)).toBe(true);
    const after = session.snapshot(true).patrols[0];
    expect(after.progress).toBeCloseTo(before.progress, 10);
    expect(after.remaining).toBe(7200);
    const other = new OrderBook();
    other.restore(fleetBook.save());
    expect(other.intercepts(7200)).toEqual([after.order]);
    expect(other.intercepts(14400)).toEqual([]);
    other.sight(J2000 + 1);
    expect(other.intercepts(7200)).toEqual([]);
  });
});
