import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { QUIET_SECONDS, beginSweep, huntAt } from '../lib/flight/ship-hunts';
import { account } from '../lib/flight/ship-economy';
import { facilitiesFor } from '../lib/flight/ship-stations';
import { reportLine } from '../lib/vessel/raid-report';
import { standing } from '../lib/vessel/security';
import { fleetBook } from '../lib/vessel/fleet-book';
import { dispatchIntercept } from './fleet-intercepts';
import { harbour, quietRaiders } from './harbour';
import { raidReports, worldWork } from './raid-watch';
import { ShipSession } from './ship-session';
import { threatWorlds } from './space-operations';
import { threatPicture } from './threat-picture';

// The session starts a course solver. Nothing here asks it for a course.
class Idle {
  postMessage() {}
  terminate() {}
}
beforeEach(() => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
  vi.stubGlobal('Worker', Idle);
});
afterEach(() => {
  quietRaiders({});
  fleetBook.clear();
  vi.unstubAllGlobals();
});

function deck() {
  const session = new ShipSession(() => {}, J2000);
  session.toggleOrbit();
  session.advance(3_600);
  return session;
}
const reportsOf = (session: ShipSession) => raidReports(session.snapshot(), session.fleet);
const at = (session: ShipSession, world: string) => reportsOf(session).find((report) => report.world === world)!;

describe('what the local forces report', () => {
  it('is one report for each world the raiders keep a haven at', () => {
    const reports = reportsOf(deck());
    expect(reports.map((report) => report.world)).toEqual(['jupiter', 'saturn']);
    const [jupiter, saturn] = reports;
    expect(jupiter.haven).toBe('Carme Roost');
    expect(saturn.haven).toBe('Phoebe Deep');
    expect(jupiter.raiders.map((raider) => raider.name)).toEqual(['Black Kestrel', 'Cinder Jack']);
    expect(saturn.raiders).toHaveLength(3);
    for (const report of reports) for (const raider of report.raiders) expect(raider.doing).not.toBe('');
  });

  it('comes from the cutter at Jupiter and from a company’s own watch at Saturn', () => {
    const [jupiter, saturn] = reportsOf(deck());
    expect(jupiter.cutters).toEqual(['Outrider']);
    expect(jupiter.reporter).toMatchObject({ name: 'Outrider', kind: 'guard', force: 'Orbital Guard' });
    expect(reportLine(jupiter)).toBe('Orbital Guard cutter Outrider reports 2 raiders working Jupiter from Carme Roost.');
    expect(saturn.cutters).toEqual([]);
    expect(saturn.reporter.kind).toBe('company');
    expect(saturn.reporter.name).toBe('Selene security');
  });

  it('counts the trade they prey on: the stations’ books and the freighters that call', () => {
    const [jupiter, saturn] = reportsOf(deck());
    expect(jupiter.stake.stations).toBe(facilitiesFor('jupiter').length);
    expect(jupiter.stake.takings).toBeGreaterThan(0);
    expect(jupiter.shipping).toEqual(expect.arrayContaining(['Galilean Star', 'Amalthea Run']));
    expect(saturn.shipping).toContain('Ringward');
    // Three hulls and the richer trade: Saturn's bounty is the larger.
    expect(saturn.bounty).toBeGreaterThan(jupiter.bounty);
    expect(jupiter.bounty).toBeGreaterThan(2 * 1200);
  });
});

describe('a contract through the session', () => {
  it('is signed from anywhere, and waits for her to reach the world', () => {
    const session = deck();
    const report = at(session, 'jupiter');
    expect(session.signHunt(report)).toBe(true);
    expect(session.signHunt(report)).toBe(false);
    const hunt = huntAt(session.fleet.hunts, 'jupiter')!;
    expect(hunt.bounty).toBe(report.bounty);
    expect(hunt.signed).toBe(session.ship.clock.elapsed);
    // She lies at Earth: no sweep from there.
    expect(session.here).toBe('earth');
    expect(session.sweep('jupiter', report.cutters.length)).toBe(false);
    expect(session.dropHunt('jupiter')).toBe(true);
    expect(session.fleet.hunts.open).toHaveLength(0);
  });

  it('pays through the account when the crews are brought in, and empties the haven', () => {
    const session = deck();
    const report = at(session, 'jupiter');
    session.signHunt(report);
    const before = account(session.fleet, session.mining).balance;
    expect(session.subdueRaiders('jupiter', 'all', 'Aurora')).toBe(true);
    expect(account(session.fleet, session.mining).balance - before).toBe(report.bounty);
    expect(session.fleet.hunts.done).toBe(1);
    expect(session.fleet.exchange.history[0].kind).toBe('Bounty');

    const s = session.snapshot();
    const port = harbour(s);
    expect(port.sightings.some((seen) => seen.kind === 'pirate' && seen.host === 'jupiter')).toBe(false);
    expect(port.sightings.some((seen) => seen.kind === 'pirate' && seen.host === 'saturn')).toBe(true);
    expect(port.muster('jupiter')).toEqual({ police: 1 });
    // One cutter and nobody to chase: watched, where it was contested.
    expect(standing(port.muster('jupiter'))).toBe('watched');
    expect(port.muster('saturn')).toEqual({ pirate: 3 });
    // Off the threat board and off the threat map.
    const board = threatPicture(s, undefined, raidReports(s, session.fleet));
    expect(board.groups.some((group) => group.world === 'jupiter')).toBe(false);
    expect(threatWorlds(s).map((world) => world.id)).not.toContain('jupiter');
    // The report stands: nobody at large, and when the haven is worked again.
    const after = at(session, 'jupiter');
    expect(after.raiders).toEqual([]);
    expect(after.hulls).toBe(0);
    expect(after.quiet).toBe(session.ship.clock.elapsed + QUIET_SECONDS);
    expect(session.signHunt(after)).toBe(false);
  });

  it('counts a raider a ship of the fleet brings in, with or without a contract', () => {
    const session = deck();
    expect(session.subdueRaiders('saturn', ['raider/long-knife'], 'Defender')).toBe(true);
    expect(session.fleet.hunts.done).toBe(0);
    const saturn = at(session, 'saturn');
    expect(saturn.raiders.map((raider) => raider.name)).toEqual(['Ragged Sal', 'Grinning Moon']);
    expect(harbour(session.snapshot()).muster('saturn')).toEqual({ pirate: 2 });
    // The bounty on offer is for the crews still at large.
    expect(saturn.hulls).toBe(2);
    session.signHunt(saturn);
    expect(huntAt(session.fleet.hunts, 'saturn')!.quarry).toHaveLength(2);
    session.subdueRaiders('saturn', ['raider/ragged-sal'], 'Vigil');
    expect(huntAt(session.fleet.hunts, 'saturn')!.quarry.find((ship) => ship.name === 'Ragged Sal')!.by).toBe('Vigil');
    expect(session.fleet.hunts.done).toBe(0);
    session.subdueRaiders('saturn', ['raider/grinning-moon'], 'Vigil');
    expect(session.fleet.hunts.done).toBe(1);
    expect(session.fleet.hunts.earned).toBe(saturn.bounty);
  });

  it('calls home the ships of the fleet still after a crew she has brought in herself', () => {
    const session = deck();
    session.signHunt(at(session, 'saturn'));
    const s = session.snapshot(true);
    const [first, second] = threatWorlds(s).find((world) => world.id === 'saturn')!.ships;
    expect(dispatchIntercept(s, 'saturn', first.id, 'defender')).toBe(true);
    const other = threatWorlds(s).find((world) => world.id === 'jupiter')!.ships[0];
    expect(dispatchIntercept(s, 'jupiter', other.id, 'intrepid')).toBe(true);
    session.advance(7_200);
    const now = session.ship.clock.elapsed;
    expect(session.subdueRaiders('saturn', 'all', 'Aurora')).toBe(true);
    // Defender turns back with nothing to her name. The ship at Jupiter keeps her orders.
    expect(fleetBook.intercept('defender', now)!.returnLeg).toMatchObject({ depart: now, outcome: undefined });
    expect(fleetBook.intercept('intrepid', now)!.returnLeg).toBeUndefined();
    // Saturn stays on the map, with the raider she was sent after struck off, until she is home.
    const after = session.snapshot(true);
    const saturn = threatWorlds(after).find((world) => world.id === 'saturn')!;
    expect(saturn.detail).toBe('Raiders subdued');
    expect(saturn.ships).toEqual([{ id: first.id, name: first.name, detail: 'Neutralized', ship: undefined }]);
    expect(second.id).not.toBe(first.id);
    expect(dispatchIntercept(after, 'saturn', second.id, 'wayfarer')).toBe(false);
  });

  it('gives up a sweep with the world it was made at', () => {
    const session = deck();
    session.signHunt(at(session, 'jupiter'));
    expect(session.huntGround).toBe('earth');
    // A fix made at Jupiter is no good to a ship that lies at Earth.
    session.fleet = beginSweep(session.fleet, 'jupiter', 'jupiter', session.ship.clock.elapsed, 1);
    expect(huntAt(session.fleet.hunts, 'jupiter')!.sweep).toBeDefined();
    session.snapshot();
    const hunt = huntAt(session.fleet.hunts, 'jupiter')!;
    expect(hunt.sweep).toBeUndefined();
    // The contract itself stands.
    expect(hunt.quarry).toHaveLength(2);
    expect(session.loseFix('jupiter')).toBe(false);
  });

  it('brings the raiders back when the haven is worked again', () => {
    const session = deck();
    session.subdueRaiders('jupiter', ['raider/black-kestrel', 'raider/cinder-jack'], 'Defender');
    const s = session.snapshot();
    const later = { ...s, state: { ...s.state, elapsed: s.state.elapsed + QUIET_SECONDS + 60 } };
    const port = harbour(later);
    expect(port.muster('jupiter')).toEqual({ police: 1, pirate: 2 });
    expect(raidReports(later, session.fleet).find((report) => report.world === 'jupiter')!.raiders).toHaveLength(2);
  });
});

describe('what else a world offers while she hunts', () => {
  it('lists the ground to work, the cargo to move and the stations to buy into', () => {
    const session = deck();
    const s = session.snapshot();
    const work = worldWork('jupiter', session.industry, session.fleet, s.state.elapsed);
    expect(work.sites.map((site) => site.name)).toEqual(['Europa ice', 'Himalia group', 'Io plume fall']);
    const proven = work.sites.filter((site) => site.proven);
    expect(proven.length).toBeGreaterThan(0);
    for (const site of proven) {
      expect(site.material).toBeTruthy();
      expect(site.haul).toBeGreaterThan(0);
    }
    expect(work.jobs.count).toBeGreaterThan(0);
    expect(work.jobs.best).toBeGreaterThan(0);
    expect(work.jobs.pay).toBeGreaterThanOrEqual(work.jobs.best);
    expect(work.stations).toEqual({ count: facilitiesFor('jupiter').length, held: 0, dividends: 0 });
    expect(work.craftOut).toBe(0);
  });
});
