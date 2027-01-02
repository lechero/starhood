import { expect, it } from 'vitest';
import { captainOf } from './captains';
import { dismiss, hires } from './crew';
import { nearTownIds } from './far-ports';
import { cameAboard, castOffHold, tick, wentAshore } from './game';
import { greeting, standing } from './reputation';
import { readGame } from './save';
import { tradePods, tradeQuote } from './shipboard';
import { launchShuttle, runHold, shuttleHold, shuttleOffers } from './shuttle';
import { roster, runsOf, shoreBoat } from './shuttle-roster';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game, type TownId } from './types';
import { buyCraft, craftSale, sellCraft } from './yard';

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

it.each(nearTownIds)('assigns independent pilots, costs and manifests to three Wrens at %s', (town) => {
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
  const sale = craftSale(partial, town, 0);
  expect(sale.hold).toMatch(/shuttle/);
  expect(refusal(sellCraft(partial, town, 0))).toBe(sale.hold);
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
  const port = lying();
  const start = ok(buyCraft({ ...port, craft: port.craft.slice(0, 1) }, 'highport', 'wren'));
  const replaced = ok(buyCraft(ok(sellCraft(start, 'highport', 0)), 'highport', 'wren'));
  expect(replaced.craft.map((c) => c.name)).toEqual(['Wren Two', 'Wren One']);
});

it('dispatches the shore boat with the watch and brings the captain back by port launch', () => {
  const start = wentAshore(lying('shackleton'));
  expect(start.call?.portLaunch).toBe(false);
  const choice = { cradle: 0, ashore: true };
  const offer = shuttleOffers(start, undefined, choice)[0];
  const out = restore(ok(launchShuttle(start, offer.id, start.at, undefined, choice)));
  expect(out.call?.portLaunch).toBe(true);
  const aboard = cameAboard(out);
  expect(aboard.tally.shuttleRuns).toBe(0);
  expect(runsOf(aboard)).toHaveLength(1);
  const home = tick(aboard, facts(offer.seconds, 'moon'));
  expect(home.tally.shuttleRuns).toBe(1);
  expect(home.purse).toBe(start.purse + offer.net);
  expect(standing(home, offer.captain).points).toBe(offer.trust + offer.gain);
  expect(home.shuttle?.receipts[0]).toContain(offer.captain.name + ' +1 trust');
});

it('quotes a named pilot and craft, preserves them across a return and credits their own work', () => {
  const shore = wentAshore(fleet('shackleton'));
  const first = { cradle: 2, pilot: 'ezekiel-moto', ashore: true };
  const next = { cradle: 1, pilot: 'pavo-lindahl', ashore: true };
  const [posting] = shuttleOffers(shore, undefined, first);
  const out = ok(launchShuttle(shore, posting.id, 0, undefined, first));
  expect(roster(out).freeCradles).toEqual([0, 1]);
  expect(roster(out).freePilots.map((m) => m?.id)).toEqual(['pavo-lindahl', undefined]);
  const quote = shuttleOffers(out, undefined, next).find((q) => q.slot.endsWith('/Outbound'))!;
  expect(quote.seconds).toBe(3000);
  const returned = tick(restore(out), facts(posting.seconds, 'moon'));
  const sent = restore(ok(launchShuttle(returned, quote.id, returned.at, undefined, next)));
  expect(runsOf(sent)[0]).toMatchObject({ cradle: 1, pilot: 'pavo-lindahl', until: returned.at + quote.seconds });
  const home = cameAboard(tick(sent, facts(returned.at + quote.seconds, 'moon')));
  expect(home.crew.slice(-2).map((mate) => mate.work)).toEqual([1, 1]);
  expect(home.tally.shuttleRuns).toBe(2);
});

it('keeps the ship’s watch selectable and refuses busy, invalid or mining assignments without reassigning them', () => {
  const shore = wentAshore(fleet('occator'));
  const watch = { cradle: 1, ashore: true };
  const [first, second] = shuttleOffers(shore, undefined, watch);
  expect(first.seconds).toBe(HOUR);
  const out = ok(launchShuttle(shore, first.id, 0, undefined, watch));
  expect(runsOf(out)[0].pilot).toBeUndefined();
  const book = (cradle: number, pilot?: string) => launchShuttle(out, second.id, out.at, undefined, { cradle, pilot, ashore: true });
  expect(refusal(book(1, 'pavo-lindahl'))).toMatch(/shuttle/);
  expect(refusal(book(-1, 'pavo-lindahl'))).toMatch(/shuttle/);
  expect(refusal(book(2))).toMatch(/pilot/);
  expect(refusal(book(0, 'junia-vale'))).toMatch(/pilot/);
  const mining = restore(out);
  mining.craft[0].away = { site: 'haulani-rim', since: 0, until: DAY, pods: 0, goods: 'ice', pilot: 'ezekiel-moto' };
  expect(shuttleHold(mining, { cradle: 0, pilot: 'pavo-lindahl' })).toMatch(/shuttle/);
  expect(shuttleHold(mining, { cradle: 2, pilot: 'ezekiel-moto' })).toMatch(/pilot/);
  const paid = ok(book(2, 'pavo-lindahl'));
  expect(refusal(launchShuttle(paid, first.id, 0, undefined, { cradle: 0, pilot: 'pavo-lindahl' }))).toMatch(/pilot/);
  expect(shuttleHold({ ...out, call: undefined }, { cradle: 0, pilot: 'pavo-lindahl', ashore: true })).toMatch(/berth/);
  expect(out.shuttle?.served).toEqual([first.slot]);
});

it('shows only this captain’s pending trust and pays the quoted amount when the last flight lands', () => {
  const captain = captainOf('fleet/wayfarer')!;
  const start = { ...fleet('highport'), inPort: false, call: undefined };
  let game = ok(tradePods(start, captain, 'propellant', 3));
  let credits = game.purse;
  for (const [i, pilot] of [undefined, 'pavo-lindahl', 'ezekiel-moto'].entries()) {
    const choice = { cradle: 2 - i, pilot };
    const offer = shuttleOffers(game, captain, choice)[0];
    expect(offer).toMatchObject({ trust: 3, pendingTrust: i, gain: 1 });
    credits += offer.net;
    game = restore(ok(launchShuttle(game, offer.id, 0, captain, choice)));
  }
  const home = tick(game, { ...facts(HOUR, 'earth', 'parked'), withShip: true });
  expect(standing(home, captain).points).toBe(6);
  expect(home.purse).toBe(credits);
  expect(home.crew.slice(-2).map((mate) => mate.work)).toEqual([1, 1]);
});

it('sends a Lark with people and a Wren with pods, unless the captain says otherwise', () => {
  const pavo = hires.find((p) => p.id === 'pavo-lindahl')!;
  const port = lying('shackleton');
  const start: Game = { ...port, crew: [...port.crew, { id: pavo.id, name: pavo.name, station: 'pilot', wage: 9, skill: 2, work: 0 }] };
  const [wren, lark] = [0, 1];
  expect(start.craft.map((c) => c.kind)).toEqual(['wren', 'lark']);
  const [fare, freight] = shuttleOffers(start);
  expect([fare.kind, fare.cradle, freight.kind, freight.cradle]).toEqual(['Fare', lark, 'Freight', wren]);
  // With a cabin of her own she is back a fifth sooner.
  expect(fare.seconds / freight.seconds).toBeCloseTo(0.8, 3);
  // Both at once: two boats, the watch and one pilot.
  const both = restore(ok(launchShuttle(ok(launchShuttle(start, fare.id, 0)), freight.id, 0)));
  expect(runsOf(both).map((r) => r.cradle).sort()).toEqual([wren, lark]);
  // A captain may hang a cabin on the Wren, but nobody can hang a pod on a Lark.
  const byWren = { cradle: wren }, byLark = { cradle: lark };
  expect(shuttleOffers(start, undefined, byWren).map((r) => r.cradle)).toEqual([wren, wren]);
  const offers = shuttleOffers(start, undefined, byLark);
  expect(offers.map((r) => r.cradle)).toEqual([lark, -1]);
  expect(runHold(start, offers[0], byLark)).toBeUndefined();
  expect(runHold(start, offers[1], byLark)).toBe('Lark One takes no pods. Choose a Wren.');
  expect(refusal(launchShuttle(start, freight.id, 0, undefined, byLark))).toBe('Lark One takes no pods. Choose a Wren.');
  // With the Wren out there is nobody for the pods, and the board still shows them.
  const out = ok(launchShuttle(start, fare.id, 0, undefined, byWren));
  const left = shuttleOffers(out);
  expect(left.map((r) => [r.kind, r.cradle])).toEqual([['Freight', -1]]);
  expect(runHold(out, left[0])).toBe('Freight needs a Wren. Ours is out.');
  // No save puts pods on a Lark.
  const { day, served, runs } = both.shuttle!;
  const swapped = runs.map((r) => ({ ...r, cradle: r.cradle === wren ? lark : wren }));
  expect(readGame({ ...both, shuttle: { day, served, runs: swapped } })).toBeUndefined();
});

it('takes the captain ashore in the Lark, and leaves the Wren in her cradle', () => {
  const port = lying('shackleton');
  expect(shoreBoat(port)).toBe(1);
  expect(shoreBoat({ craft: port.craft.slice(0, 1) })).toBe(0);
  expect(shoreBoat({ craft: [] })).toBe(-1);
  const away = { site: 'region/shallows', since: 0, until: 9, pods: 0, goods: 'ice' as const, task: 'survey' as const };
  const out = (i: number) => ({ ...port, craft: port.craft.map((c, j) => (i === j ? { ...c, away } : c)) });
  expect(wentAshore(port).call?.portLaunch).toBe(false);
  expect(wentAshore(out(0)).call?.portLaunch).toBe(false);
  expect(wentAshore(out(1)).call?.portLaunch).toBe(true);
});

it('opens a save from before the Lark as it was: one Wren for every run', () => {
  const port = lying('highport');
  const old = restore({ ...port, hold: [], craft: [{ kind: 'wren', name: 'Wren One' }] });
  expect(old.craft).toHaveLength(1);
  expect(shuttleOffers(old).map((r) => r.cradle)).toEqual([0, 0]);
  const run = shuttleOffers(old)[0];
  const home = tick(ok(launchShuttle(old, run.id, 0)), facts(run.seconds, 'earth'));
  expect(home.purse).toBe(old.purse + run.net);
});
