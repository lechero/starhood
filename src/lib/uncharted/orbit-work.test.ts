import { describe, expect, it } from 'vitest';
import { captainOf } from './captains';
import { fares } from './fares';
import { tick } from './game';
import { clientOf, liftLoad, liftPeriod, liftsAt, liftsPosted } from './orbit-work';
import { ownerTrust } from './procurement';
import { standing } from './reputation';
import { readGame } from './save';
import { wren } from './ship';
import { homePort } from './shipboard';
import { launchShuttle, liftOffers, localRuns, shuttleOffers } from './shuttle';
import { runsOf } from './shuttle-roster';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { visitorStanding } from './partners';
import { stations } from './stations';
import { towns } from './towns';
import { isFarTown } from './far-ports';
import { DAY, farTownIds, HOUR, townIds, type Game, type TownId } from './types';
import { stationNamed, townAt, visitorOf } from './visitors';

const days = Array.from({ length: 24 }, (_, n) => n * 3 * DAY);
const every = (town: TownId, seed = 7) => days.flatMap((at) => liftsAt(lying(town, seed), town, at));
const restore = (g: Game) => readGame(JSON.parse(JSON.stringify(g)))!;
/** A moment at which this port has a lift of a kind, and the lift. */
function find(kind: 'captain' | 'visitor' | 'station', flights = 1, town: TownId = 'highport') {
  for (const at of days) {
    const game = tick(lying(town), facts(at, towns[town].world, 'parked'));
    const run = liftOffers(game).find((r) => r.client.kind === kind && r.left === flights);
    if (run) return { game, run };
  }
  throw new Error('No such lift in ' + days.length + ' supply runs');
}

describe('work between the ships and stations of an orbit', () => {
  it.each(townIds)('stays in the orbit of %s, and one boat can carry every flight', (town) => {
    const lifts = every(town);
    expect(lifts.length).toBeGreaterThan(days.length * (liftsPosted(town) - 1));
    for (const lift of lifts) {
      expect(lift.from.at).not.toBe(lift.to.at);
      for (const end of [lift.from, lift.to]) {
        const captain = captainOf(end.at);
        expect(captain ? homePort(captain) : townAt(end.at)).toBe(town);
      }
      expect([lift.from.key, lift.to.key]).toContain(lift.client);
      expect(!!lift.party).toBe(!lift.goods);
      expect(lift.heads).toBeLessThanOrEqual(wren.seats);
      expect(lift.pods).toBeLessThanOrEqual(wren.pods);
      expect(lift.heads + lift.pods).toBeGreaterThan(0);
      if (lift.party) expect(lift.heads).toBeGreaterThanOrEqual(fares[lift.party].heads[0]);
      expect(lift.flights).toBeGreaterThanOrEqual(1);
      expect(lift.flights).toBeLessThanOrEqual(3);
      expect(lift.hours).toBeGreaterThanOrEqual(1);
      expect(lift.hours).toBeLessThanOrEqual(2);
      expect(lift.why).toMatch(/\.$/);
      expect(clientOf(lift.client)).toBeDefined();
      expect(lift.from.name + ' → ' + lift.to.name).not.toMatch(/undefined/);
    }
  });

  it('asks for all kinds of clients, and says what each of them lacks', () => {
    const lifts = townIds.flatMap((town) => every(town));
    for (const kind of ['captain', 'visitor', 'station']) expect(lifts.filter((l) => clientOf(l.client)!.kind === kind).length).toBeGreaterThan(50);
    expect(new Set(lifts.map((l) => l.why)).size).toBeGreaterThan(25);
    expect(lifts.some((l) => captainOf(l.from.at) && captainOf(l.to.at))).toBe(true);
    expect(lifts.some((l) => stationNamed(l.from.at) && stationNamed(l.to.at))).toBe(true);
  });

  it('pays by the hour about what the runs of the port pay', () => {
    const rate = (runs: { net: number; hours: number }[]) => runs.reduce((n, r) => n + r.net / r.hours, 0) / runs.length;
    const usual: number[] = [];
    for (const town of townIds) {
      const games = days.map((at) => ({ ...lying(town), at }));
      const lifts = games.flatMap((g) => liftOffers(g));
      expect(Math.min(...lifts.map((r) => r.net))).toBeGreaterThan(20);
      const runs = games.flatMap((g) => shuttleOffers(g));
      // No captains live in the far orbits, so those ports have no runs of their own to compare with.
      expect(runs.length > 0).toBe(!isFarTown(town));
      if (runs.length) usual.push(rate(runs));
      const ratio = rate(lifts) / (runs.length ? rate(runs) : usual.reduce((a, b) => a + b) / usual.length);
      expect(ratio).toBeGreaterThan(0.7);
      expect(ratio).toBeLessThan(1.3);
    }
  });

  it('is the same after a reload, and posted afresh with the next supply run', () => {
    const game = lying();
    expect(liftsAt(restore(game), 'highport')).toEqual(liftsAt(game, 'highport'));
    const ids = (at: number) => liftsAt(game, 'highport', at).map((l) => l.id);
    expect(ids(2.9 * DAY)).toEqual(ids(0));
    expect(ids(3 * DAY)).not.toEqual(ids(0));
    expect(liftPeriod(3 * DAY)).toBe(1);
  });

  it('is offered beside a captain too, and nowhere else than where we are', () => {
    const game = lying();
    const captain = captainOf('fleet/vigil')!;
    const beside = tick(game, { ...facts(HOUR, 'earth', 'parked'), withShip: true });
    expect(liftOffers(beside, captain).map((r) => r.id)).toEqual(liftOffers(game).map((r) => r.id));
    expect(liftOffers(beside)).toEqual([]);
    expect(liftOffers(game, captain)).toEqual([]);
  });

  it('is flown, paid and thanked for once: captains, docked captains and station owners', () => {
    for (const kind of ['captain', 'visitor', 'station'] as const) {
      const { game, run } = find(kind);
      const out = restore(ok(launchShuttle(game, run.id, game.at)));
      expect(runsOf(out)[0]).toMatchObject({ route: run.route, manifest: { captain: run.client.key, from: run.lift!.from.at, to: run.lift!.to.at } });
      expect(refusal(launchShuttle(out, run.id, out.at))).toBeDefined();
      const home = tick(out, facts(runsOf(out)[0].until, 'earth', 'parked'));
      expect(home.purse).toBe(game.purse + run.net);
      expect(home.purse).toBe(balance(home));
      expect(localRuns(home).some((r) => r.slot === run.slot)).toBe(false);
      const points = kind === 'captain' ? standing(home, captainOf(run.client.key)!).points
        : kind === 'visitor' ? visitorStanding(home, run.client.key).points
        : ownerTrust(home, stations.find((s) => s.key === run.client.key)!.owner.id);
      expect(points).toBe(run.trust + 1);
      expect(home.shuttle!.receipts[0]).toContain(run.client.name + ' +1 trust');
    }
  });

  it.each(farTownIds)('has work for a Wren at %s, where no captain lives', (town) => {
    const game = { ...lying(town), at: days[0] };
    const [run] = localRuns(game);
    const out = restore(ok(launchShuttle(game, run.id, game.at)));
    const home = tick(out, facts(runsOf(out)[0].until, game.world!, 'parked'));
    expect(home.purse).toBe(game.purse + run.net);
    expect(run.net).toBeGreaterThan(20);
  });

  it('flies a big lot in parts and is thanked for the last of them', () => {
    const { game, run } = find('captain', 2);
    const captain = captainOf(run.client.key)!;
    expect(run.gain).toBe(0);
    let now = ok(launchShuttle(game, run.id, game.at));
    expect(runsOf(now)[0].manifest).toMatchObject({ part: 1, parts: 2 });
    now = tick(now, facts(runsOf(now)[0].until, 'earth', 'parked'));
    expect(standing(now, captain).points).toBe(run.trust);
    expect(now.shuttle!.receipts[0]).toContain('1 of 2');
    const second = liftOffers(now).find((r) => r.slot === run.slot)!;
    expect(second).toMatchObject({ left: 1, gain: 1, gross: run.gross });
    now = ok(launchShuttle(now, second.id, now.at));
    expect(liftOffers(now).some((r) => r.slot === run.slot)).toBe(false);
    now = tick(now, facts(runsOf(now)[0].until, 'earth', 'parked'));
    expect(standing(now, captain).points).toBe(run.trust + 1);
  });

  it('keeps no list of old flights', () => {
    const { game, run } = find('station');
    let now = ok(launchShuttle(game, run.id, game.at));
    expect(now.lifts).toEqual([run.slot]);
    now = tick(now, facts(now.at + 4 * DAY, 'earth', 'parked'));
    const next = liftOffers(now)[0];
    expect(ok(launchShuttle(now, next.id, now.at)).lifts).toEqual([next.slot]);
  });

  it('names people and goods, and a docked captain by name', () => {
    expect(liftLoad({ goods: 'food' })).toBe('Food');
    expect(liftLoad({ party: 'clerk' })).toBe(fares.clerk.name);
    const { run } = find('visitor');
    expect(run.client.name).toBe(visitorOf(run.client.key)!.name);
    expect(clientOf('nobody')).toBeUndefined();
  });
});
