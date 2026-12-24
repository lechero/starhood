import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { flightSystem } from '../lib/flight/ship-belt';
import { account, shiftMs } from '../lib/flight/ship-economy';
import { away } from '../lib/flight/ship-freight';
import { charterId, haulBoard } from '../lib/flight/ship-hauls';
import { holdingAt, incomeOf } from '../lib/flight/ship-holdings';
import { localSites } from '../lib/flight/ship-sites';
import { planCourse, type Order, type Result } from '../lib/flight/navigation';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { ShipSession } from './ship-session';

class Solver {
  static active: Solver;
  order!: Order;
  onmessage!: (event: { data: Result }) => void;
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
beforeEach(() => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
  vi.stubGlobal('Worker', Solver);
});
afterEach(() => vi.unstubAllGlobals());

const now = 1_800_000_000_000;
const open = () => {
  const session = new ShipSession(() => {}, J2000, now);
  session.fleet = { ...session.fleet, exchange: { ...session.fleet.exchange, rewards: 100_000 } };
  return session;
};
const reopen = (session: ShipSession, at: number) =>
  new ShipSession(
    () => {},
    parseShipSave(
      saveShip(
        session.ship,
        session.nav,
        now,
        false,
        session.mining,
        session.systems,
        session.fleet,
        session.jobs,
        session.docks,
        session.industry,
      ),
    ),
    at,
  );
const jobs = (session: ShipSession) =>
  haulBoard('earth', session.fleet.haulage, session.fleet.exchange.shift).filter((o) => !o.terms.material);
const balance = (session: ShipSession) => account(session.fleet, session.mining).balance;
const key = 'station/earth/3';

it('works only the world she circles, and none on the way to another', () => {
  const session = open();
  expect(session.here).toBe('earth');
  const [site] = localSites('earth');
  expect(session.collect({ craft: 'harvester', site: localSites('mars')[0].id })).toBe(false);
  expect(session.tradeShare('station/mars/0', 10)).toBe(false);
  expect(session.collect({ craft: 'harvester', site: site.id, repeat: true })).toBe(true);
  session.nav.plan('moon', 1);
  Solver.active.solve();
  expect(session.nav.execute()).toBe(true);
  session.advance(0.1);
  expect(session.snapshot().here).toBeUndefined();
  // The run in hand follows her home. The standing order ends with the stay.
  expect(session.industry.local.runs).toMatchObject([{ site: site.id }]);
  expect(session.industry.local.runs[0].repeat).toBeUndefined();
  expect(session.collect({ craft: 'scout', site: site.id })).toBe(false);
  expect(session.tradeShare(key, 10)).toBe(false);
  expect(session.sendCargo({ offer: jobs(session)[0], crew: [charterId('earth')] }, now)).toBe(false);
});

it('will not leave a Petrel behind on a job, but lets a charter finish without her', () => {
  const session = open();
  const [first, second] = jobs(session);
  expect(session.sendCargo({ offer: first, crew: ['petrel/0'] }, now)).toBe(true);
  expect(session.sendCargo({ offer: second, crew: [charterId('earth')] }, now)).toBe(true);
  session.nav.plan('moon', 1);
  Solver.active.solve();
  expect(session.nav.execute()).toBe(false);
  expect(session.dropCargo(first.id)).toBe(true);
  expect(session.fleet.shuttles.some(away)).toBe(false);
  expect(session.nav.execute()).toBe(true);
  const before = balance(session);
  const [run] = session.fleet.haulage.runs;
  expect(session.syncMarkets(run.end)).toBe(true);
  expect(balance(session)).toBe(before + second.terms.pay - run.fee);
});

it('finishes jobs, pays dividends and keeps shares while the save is closed', () => {
  const session = open();
  expect(session.tradeShare(key, 60)).toBe(true);
  const [offer] = jobs(session);
  expect(session.sendCargo({ offer, crew: ['petrel/1'] }, now)).toBe(true);
  const before = balance(session);
  const income = incomeOf(session.fleet.exchange.holdings);
  const restored = reopen(session, now + 3 * shiftMs + 1);
  expect(restored.fleet.haulage.runs).toHaveLength(0);
  expect(restored.fleet.shuttles.some(away)).toBe(false);
  expect(holdingAt(restored.fleet.exchange.holdings, key).share).toBe(60);
  expect(balance(restored)).toBe(before + offer.terms.pay + 3 * income);
  // Reading it again pays nothing twice.
  expect(restored.syncMarkets(now + 3 * shiftMs + 2)).toBe(false);
});

it('leaves money alone however fast the voyage clock runs', () => {
  const session = open();
  session.tradeShare(key, 60);
  const before = balance(session);
  session.ship.clock.paused = false;
  session.ship.clock.rate = 4_320_000;
  session.advance(10);
  session.snapshot();
  session.syncMarkets(now + 1);
  expect(balance(session)).toBe(before);
});

it('keeps local work going through a restore in orbit', () => {
  const session = open();
  const [site] = localSites('earth');
  session.collect({ craft: 'harvester', site: site.id, repeat: true });
  const restored = reopen(session, now);
  expect(restored.here).toBe('earth');
  restored.snapshot();
  expect(restored.industry.local.runs[0].repeat).toBe(true);
});
