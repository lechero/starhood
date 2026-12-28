import { expect, it } from 'vitest';
import { captainOf } from './captains';
import { dismiss, hires } from './crew';
import { cameAboard, castOffHold, tick, wentAshore } from './game';
import { greeting, standing } from './reputation';
import { readGame } from './save';
import { tradePods, tradeQuote } from './shipboard';
import { launchShuttle, shuttleHold, shuttleOffers } from './shuttle';
import { roster, runsOf } from './shuttle-roster';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, townIds, type Game, type TownId } from './types';
import { buyCraft, sellCraft } from './yard';

function fleet(town: TownId, pilots = 2): Game {
  const port = lying(town);
  const hired = hires.filter((p) => p.station === 'pilot').slice(0, pilots)
    .map(({ id, name, station, wage, skill }) => ({ id, name, station, wage, skill, work: 0 }));
  return {
    ...port, crew: [...port.crew, ...hired], upgrades: { cradles: 1 },
    craft: ['One', 'Two', 'Three'].map((name) => ({ kind: 'wren', name: 'Wren ' + name })),
  };
}
const send = (game: Game, now = game.at) => ok(launchShuttle(game, shuttleOffers(game)[0].id, now));
const restore = (g: Game) => readGame(JSON.parse(JSON.stringify(g)))!;

it.each(townIds)('assigns independent pilots, costs and manifests to three Wrens at %s', (town) => {
  const start = fleet(town);
  const offers = shuttleOffers(start);
  expect(offers.map((r) => r.kind)).toEqual(['Fare', 'Freight', 'Fare']);
  expect(offers.map((r) => r.inbound)).toMatchObject([true, expect.any(Boolean), false]);
  const freight = offers[1];
  const stock = (g: Game) => tradeQuote(g, freight.captain, freight.cargo!.goods)!.left;
  const first = send(start);
  expect(refusal(launchShuttle(first, offers[0].id, 0))).toMatch(/changed/);
  const out = restore(send(send(first)));
  const runs = runsOf(out);
  expect(runs.map((r) => r.cradle)).toEqual([0, 1, 2]);
  expect(runs.map((r) => r.pilot)).toEqual(['ezekiel-moto', 'pavo-lindahl', undefined]);
  expect(runs.map((r) => r.until)).toEqual([Math.round(HOUR / 1.3), HOUR / 1.2, HOUR]);
  expect(stock(out)).toBe(stock(start) - freight.cargo!.pods);
  expect(shuttleOffers(out)).toEqual([]);
  expect(out.purse).toBe(start.purse);
  expect(refusal(dismiss(out, town, 'pavo-lindahl'))).toMatch(/flying/);
  const port = (at: number) => facts(at, start.world!, 'parked');
  const landed = restore(wentAshore(out));
  expect(landed.contacts).toBeUndefined();
  const partial = tick(landed, port(runs[0].until));
  expect(Object.keys(partial.contacts!)).toEqual([offers[0].captain.to]);
  expect(standing(partial, offers[0].captain).points).toBe(1);
  expect(partial.purse).toBe(start.purse + offers[0].net);
  expect(runsOf(partial).map((r) => r.cradle)).toEqual([1, 2]);
  expect(castOffHold(partial)).toMatch(/shuttles/);
  expect(refusal(sellCraft(partial, town, 0))).toMatch(/shuttle/);
  const home = cameAboard(tick(restore(partial), port(HOUR)));
  expect(home.tally.shuttleRuns).toBe(3);
  expect(home.crew.slice(-2).map((p) => p.work)).toEqual([1, 1]);
  expect(home.purse).toBe(start.purse + offers.reduce((sum, r) => sum + r.net, 0));
  expect(home.purse).toBe(balance(home));
  expect(home.shuttle?.receipts).toHaveLength(3);
  for (const { captain } of offers) {
    const jobs = offers.filter((o) => o.captain.to === captain.to);
    expect(standing(home, captain)).toMatchObject({ points: jobs.length, memory: { deliveries: jobs.length } });
    expect(greeting(home, captain)).toContain(jobs.at(-1)!.load.toLowerCase());
  }
  expect(home.ledger.slice(0, 6).map((r) => r.kind)).toEqual(['Fuel', 'Shuttle', 'Fuel', 'Shuttle', 'Fuel', 'Shuttle']);
  expect(tick(restore(home), port(HOUR + 1)).purse).toBe(home.purse);
  const jump = tick(out, port(HOUR));
  expect(jump.purse).toBe(home.purse);
  expect(jump.shuttle).toEqual(home.shuttle);
  expect(restore(jump).contacts).toEqual(home.contacts);
  expect(jump.owed).toBeCloseTo(home.owed);
});

it('keeps trade trust and awards each Wren once at the same captain, including a reload mid-flight', () => {
  const captain = captainOf('fleet/wayfarer')!;
  const start = { ...fleet('highport'), inPort: false, call: undefined };
  let game = ok(tradePods(start, captain, 'propellant', 3));
  for (let i = 0; i < 3; i++) {
    const offer = shuttleOffers(game, captain)[0];
    game = ok(launchShuttle(game, offer.id, game.at, captain));
  }
  const [first, second, last] = runsOf(game);
  const orbit = (at: number) => ({ ...facts(at, 'earth', 'parked'), withShip: true });
  expect(standing(game, captain)).toMatchObject({ points: 3, priority: false });
  const one = tick(restore(game), orbit(first.until));
  expect(standing(one, captain)).toMatchObject({ points: 4, priority: false });
  const two = tick(restore(one), orbit(second.until));
  expect(standing(two, captain)).toMatchObject({ points: 5, priority: true });
  const home = tick(restore(two), orbit(last.until));
  expect(standing(home, captain)).toMatchObject({ points: 6, tradePoints: 3, memory: { deliveries: 3, pods: 3 } });
  expect(greeting(home, captain)).toContain(last.load.toLowerCase());
  expect(tick(restore(home), orbit(last.until + HOUR)).contacts).toEqual(home.contacts);
  expect(tick(game, orbit(last.until)).contacts).toEqual(home.contacts);
});

it('limits departures by free craft and crew, including mining assignments', () => {
  const base = fleet('highport', 0);
  expect(roster(base).capacity).toBe(1);
  expect(shuttleHold(send(base))).toMatch(/pilots/);
  const two = fleet('highport', 1);
  expect(roster(two).capacity).toBe(2);
  expect(shuttleHold(send(send(two)))).toMatch(/pilots/);
  expect(roster({ ...two, craft: two.craft.slice(0, 1) }).capacity).toBe(1);
  const mining = fleet('occator');
  mining.craft[0].away = { site: 'haulani-rim', since: 0, until: DAY, pods: 0, goods: 'ice', pilot: 'ezekiel-moto' };
  const working = restore(send(send(mining)));
  expect(runsOf(working).map((r) => r.cradle)).toEqual([1, 2]);
  expect(runsOf(working).map((r) => r.pilot)).toEqual(['pavo-lindahl', undefined]);
  expect(refusal(dismiss(working, 'occator', 'ezekiel-moto'))).toMatch(/mining/);
});

it('keeps new-day bookings when yesterday’s flights return', () => {
  const late = send(send(fleet('shackleton'), DAY - 1), DAY - 1);
  const today = tick(late, facts(DAY, 'moon'));
  const early = send(today);
  const partial = tick(early, facts(DAY + 3000, 'moon'));
  expect(runsOf(partial)).toHaveLength(1);
  expect(early.shuttle!.served).toEqual(partial.shuttle!.served);
  expect(shuttleOffers(partial).map((q) => q.slot)).not.toContain('shackleton/Fare');
  const back = tick(partial, facts(DAY + HOUR, 'moon'));
  expect(back.tally.shuttleRuns).toBe(3);
  expect(runsOf(back)).toHaveLength(0);
});

it('migrates the single-run book and rejects conflicting reservations', () => {
  const game = send(fleet('highport'));
  const { day, served, runs: [trip] } = game.shuttle!;
  const migrated = readGame({ ...game, shuttle: { day, served, active: { ...trip, pilot: undefined } } })!;
  expect(runsOf(migrated)).toEqual([trip]);
  const early = readGame({ ...game, shuttle: { day, served, active: { ...trip, manifest: undefined } } })!;
  const arrived = tick(early, facts(trip.until, 'earth'));
  expect(arrived.contacts?.[trip.manifest!.captain]).toMatchObject({ trust: 1, deliveries: 1 });
  const saved = (runs: unknown[]) => readGame({ ...game, shuttle: { day, served, runs } });
  expect(saved([trip, { ...trip, pilot: undefined }])).toBeUndefined();
  expect(saved([trip, { ...trip, cradle: 1 }])).toBeUndefined();
  expect(saved([{ ...trip, pilot: 'junia-vale' }])).toBeUndefined();
  const old = readGame({ ...game, shuttle: { day, served, receipt: 'Returned' } })!;
  expect(old.shuttle?.receipts).toEqual(['Returned']);
});

it('keeps the names on the camera controls unique after a sale', () => {
  const start = ok(buyCraft(lying(), 'highport', 'wren'));
  const replaced = ok(buyCraft(ok(sellCraft(start, 'highport', 0)), 'highport', 'wren'));
  expect(replaced.craft.map((c) => c.name)).toEqual(['Wren Two', 'Wren One']);
});
