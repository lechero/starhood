import { expect, it } from 'vitest';
import { callers } from './captains';
import { wagesPerDay } from './crew';
import { nearTownIds } from './far-ports';
import { cameAboard, castOffHold, tick, wentAshore } from './game';
import { accept, firstOffers, load } from './jobs';
import { readGame } from './save';
import { wren } from './ship';
import { homePort, tradeQuote } from './shipboard';
import { launchShuttle, shuttleOffers } from './shuttle';
import { manifestOf, shuttleFlight } from './shuttle-flight';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, type Game, type TownId } from './types';
import { fitDrill, sellCraft } from './yard';

/** With one Wren and no Lark, as captains of older saves have it. */
const solo = (town?: TownId): Game => {
  const game = lying(town);
  return { ...game, craft: game.craft.slice(0, 1) };
};

it.each(nearTownIds)('serves local passenger and freight demand at %s with one Wren', (town) => {
  let game = solo(town);
  const orbit = (at: number) => facts(at, game.world!, 'parked');
  const offers = shuttleOffers(game);
  expect(offers.map((r) => r.kind)).toEqual(['Fare', 'Freight']);
  expect(offers[0].heads).toBeGreaterThan(0);
  expect(offers[0].heads).toBeLessThanOrEqual(wren.seats);
  expect(offers[1].cargo!.pods).toBeLessThanOrEqual(wren.pods);
  for (const run of offers) {
    expect(homePort(run.captain)).toBe(town);
    const before = game;
    const left = () => tradeQuote(game, run.captain, run.cargo!.goods)!.left;
    const stock = run.cargo ? left() : 0;
    game = ok(launchShuttle(game, run.id, game.at));
    if (run.cargo) expect(left()).toBe(stock - run.cargo.pods);
    expect(game.purse).toBe(before.purse);
    expect(castOffHold(game)).toMatch(/shuttle/);
    expect(refusal(sellCraft(game, town, 0))).toMatch(/shuttle/);
    expect(refusal(fitDrill(game, town, 0))).toMatch(/shuttle/);
    expect(refusal(launchShuttle(game, run.id, game.at))).toMatch(/already/);
    const until = game.shuttle!.runs[0].until;
    game = tick(readGame(JSON.parse(JSON.stringify(game)))!, orbit(until - 1));
    const active = game.shuttle!.runs[0];
    expect(active.manifest).toEqual({ captain: run.captain.to, inbound: run.inbound, heads: run.heads, pods: run.cargo?.pods ?? 0 });
    const legacy = { ...active, manifest: undefined };
    expect(manifestOf(legacy)).toMatchObject({ captain: run.captain.to, inbound: run.inbound });
    expect(shuttleFlight(active, until - 1).phase).toBe('recovery');
    expect(game.purse).toBe(before.purse);
    game = tick(game, orbit(until));
    expect(game.shuttle?.runs).toEqual([]);
    expect(game.purse).toBe(before.purse + run.net);
    expect(game.purse).toBe(balance(game));
    expect(game.ledger.slice(0, 2).map((r) => [r.kind, r.amount])).toEqual([['Fuel', -run.fuel], ['Shuttle', run.gross]]);
    expect(game.tally.shuttleRuns).toBe(before.tally.shuttleRuns + 1);
    expect(game.owed - before.owed).toBeCloseTo(wagesPerDay(game) * run.seconds / DAY);
    expect(game.hold).toEqual(before.hold);
    expect(game.cabins).toEqual(before.cabins);
    expect(game.fuel).toBe(before.fuel);
    expect(tick(readGame(game)!, orbit(until + 1)).purse).toBe(game.purse);
    expect(refusal(launchShuttle(game, run.id, game.at))).toBeTruthy();
  }
  expect(shuttleOffers(game)).toEqual([]);
  game = tick(game, orbit(DAY));
  expect(shuttleOffers(game)).toHaveLength(2);
  expect(refusal(launchShuttle(game, offers[0].id, DAY))).toBeTruthy();
});

it('can take the port launch at Shackleton, even across a reload and the Wren’s return', () => {
  const game = lying('shackleton');
  const offer = shuttleOffers(game)[0];
  const sent = ok(launchShuttle(game, offer.id, 0));
  const landed = readGame(JSON.parse(JSON.stringify(wentAshore(sent))))!;
  expect(landed.call?.portLaunch).toBe(true);
  expect(landed.shuttle).toEqual(sent.shuttle);
  expect(castOffHold(landed)).toMatch(/shuttle/);
  expect(cameAboard(landed).tally.shuttleRuns).toBe(game.tally.shuttleRuns);
  const paid = cameAboard(tick(landed, facts(offer.seconds, 'moon')));
  expect(paid.tally.shuttleRuns).toBe(game.tally.shuttleRuns + 1);
  expect(paid.purse).toBe(game.purse + offer.net);
  expect(wentAshore(paid).call?.portLaunch).toBe(false);
});

it('reserves the same daily slots alongside every captain and at the berth', () => {
  for (const captain of callers) {
    const town = homePort(captain);
    const port = lying(town);
    const orbit = { ...facts(30, captain.ship.id, 'parked'), withShip: true };
    const game = tick(port, orbit);
    expect(shuttleOffers(game)).toEqual([]);
    const offers = shuttleOffers(game, captain);
    expect(offers).toHaveLength(2);
    for (const run of offers) {
      expect(run.captain).toBe(captain);
      const launched = ok(launchShuttle(game, run.id, 30, captain));
      const back = tick(launched, { ...orbit, elapsed: 30 + run.seconds });
      expect(back.purse).toBe(game.purse + run.net);
      const berthed = tick(back, { ...orbit, elapsed: back.at + 15, withShip: false });
      expect(shuttleOffers(berthed).map((r) => r.kind)).not.toContain(run.kind);
    }
  }
});

it('guards the craft, launch time and quote, and allows a broke captain to earn the berth', () => {
  const game = { ...solo(), purse: 0 };
  const run = shuttleOffers(game)[0];
  expect(refusal(launchShuttle(game, 'stale', 0))).toBeTruthy();
  expect(refusal(launchShuttle(game, run.id, DAY))).toBeTruthy();
  expect(refusal(launchShuttle({ ...game, craft: [] }, run.id, 0))).toMatch(/Buy a shuttle/);
  const away = { site: 'claim', since: 0, until: DAY, pods: 0, goods: 'ice' as const };
  expect(refusal(launchShuttle({ ...game, craft: [{ ...game.craft[0], away }] }, run.id, 0))).toMatch(/Recall/);
  const start = ok(launchShuttle(game, run.id, 600));
  const survey = firstOffers.find((o) => o.id === 'first-survey')!;
  expect(refusal(load(ok(accept(start, survey)), survey.id))).toMatch(/shuttle is away/);
  expect(start.shuttle!.runs[0].until).toBe(600 + run.seconds);
  expect(tick(start, facts(600 + run.seconds, 'earth')).purse).toBeGreaterThan(30);
});

it('keeps the first Moon delivery open and credits the pilot on return across midnight', () => {
  const start = lying();
  const pilot = { id: 'pavo-lindahl', name: 'Pavo Lindahl', station: 'pilot' as const, skill: 2, wage: 9, work: 0 };
  const game = { ...start, crew: [...start.crew, pilot], story: { ...start.story!, chapter: 2 } };
  const run = shuttleOffers(game)[0];
  expect(run.seconds).toBeLessThan(shuttleOffers(start)[0].seconds);
  const out = ok(launchShuttle(game, run.id, DAY - 1));
  expect(readGame({ ...out, craft: [] })).toBeUndefined();
  const back = tick(readGame(out)!, facts(DAY - 1 + run.seconds, 'earth'));
  expect(back.shuttle?.day).toBe(1);
  expect(back.story!.done).not.toContain('2:paid');
  expect(back.crew.at(-1)?.work).toBe(1);
  expect(shuttleOffers(back)).toHaveLength(2);
  expect(back.purse).toBe(start.purse + run.net);
});
