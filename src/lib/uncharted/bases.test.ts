import { magpie } from './ship';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseOf, buyParts, cutRoom, kitPrice, partPrices, partTowns, raiseRig, rigHold, roomHold } from './bases';
import { leftIn, sellBackValue, siteOf, trip, trueReserve } from './claims';
import { haggle, startingCrew } from './crew';
import { tick } from './game';
import { isFarTown } from './far-ports';
import { prices, sellsHere, stow, usedPods } from './goods';
import { kitRows } from './guide';
import { payBerth } from './harbour';
import { BUNKER, buildOutpost, collect, inReach, OUTPOST_RATE, paceOf, riskOf, storeOf } from './outposts';
import { rockOf, rocksIn } from './rocks';
import { missing, QUARTERS_RATE, RIG, RIG_HOURS, roomFor, rooms, SPOIL, VAULT, type Kit } from './rooms';
import { readGame } from './save';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, goodsIds, HOUR, roomIds, type Deed, type Game, type GoodsId, type RoomId, townIds, type TownId } from './types';

const stock = (game: Game, kit: Kit): Game => ({ ...game, hold: goodsIds.reduce((hold, goods) => (kit[goods] ? stow(hold, goods, kit[goods]!, 0) : hold), game.hold) });
/** A captain at Occator with a filed rock of hers and money. */
function owner(region: 'shallows' | 'long-drift' | 'kettle-dark' = 'shallows', seed = 7, want = (id: string) => rockOf(id)!.n === 1) {
  const game = ok(payBerth({ ...lying('occator', seed), purse: 30_000 }));
  const id = rocksIn(game, region).find(want)!;
  return { id, game: { ...game, deeds: [{ site: id, day: 0, price: 800, taken: 0, state: 'held' as const }] } };
}
const run = (game: Game, hours: number, steps = 1) => {
  let next = game;
  for (let i = 1; i <= steps; i++) next = tick(next, facts(game.at + (hours * HOUR * i) / steps, game.world!, 'parked'));
  return next;
};
const deedOf = (game: Game): Deed => game.deeds[0];
const rigged = (region?: Parameters<typeof owner>[0]) => {
  const { id, game } = owner(region);
  return { id, game: run(ok(raiseRig(stock(game, RIG), id)), RIG_HOURS) };
};
const withRoom = (game: Game, id: string, room: RoomId, steps = 1) => run(ok(cutRoom(stock(game, rooms[room].kit), id, room)), rooms[room].hours, steps);

describe('parts', () => {
  it('are the table in the guide', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of kitRows()) expect(guide, row).toContain(row);
  });
  it('are bought in one go: only what the hold lacks, at the outfitters of the belt', () => {
    const { game } = owner();
    const some = stock(game, { machinery: 1, metals: 3 });
    expect(missing(some, RIG)).toEqual({ machinery: 2, cells: 1 });
    const bought = ok(buyParts(some, RIG));
    expect(missing(bought, RIG)).toEqual({});
    expect(some.purse - bought.purse).toBe(kitPrice({ machinery: 2, cells: 1 }));
    expect(refusal(buyParts(bought, RIG))).toMatch(/in the hold/);
    expect(refusal(buyParts({ ...some, purse: 100 }, RIG))).toMatch(/short/);
    expect(refusal(buyParts(stock(some, { ice: magpie.pods - 5 }), RIG))).toMatch(/has room for/);
    expect(refusal(buyParts({ ...some, call: { ...some.call!, town: 'highport' } }, RIG))).toMatch(/Occator Exchange and Rheasilvia Works/);
  });
  it('cost more than any exchange inside Jupiter pays, so nobody can live off carrying them', () => {
    const best = 1 + haggle({ crew: startingCrew().map((mate) => ({ ...mate, skill: 5 })), short: false });
    for (const [goods, price] of Object.entries(partPrices) as [GoodsId, number][])
      for (const town of Object.keys(prices) as TownId[]) {
        if (!isFarTown(town)) expect(price, goods + ' at ' + town).toBeGreaterThan((prices[town][goods]?.[0] ?? 0) * 0.95 * best);
        // The far ports pay more for everything, and months away. Whoever goes there buys from the exchange that makes it.
        else expect(price, goods + ' for ' + town).toBeGreaterThan(Math.min(...townIds.flatMap((id) => (sellsHere(id, goods) ? prices[id][goods]![0] * 1.05 : []))));
      }
    for (const kit of [RIG, ...roomIds.map((id) => rooms[id].kit)]) for (const goods of Object.keys(kit) as GoodsId[]) expect(partPrices[goods], goods).toBeGreaterThan(0);
    expect(partTowns).toEqual(['occator', 'rheasilvia']);
  });
});

describe('the rig', () => {
  it('goes up on a rock of hers from parts, where no builder will go', () => {
    const { id, game } = owner();
    expect(refusal(buildOutpost(game, id))).toMatch(/Raise a rig/);
    expect(rigHold(game, id)).toBe('The hold lacks 3 machinery, 3 metals, 1 power cell.');
    const up = ok(raiseRig(stock(game, RIG), id));
    expect(usedPods(up)).toBe(0);
    expect(up.purse).toBe(game.purse);
    expect(up.busy?.what).toMatch(/Bringing the rig down/);
    expect(deedOf(run(up, RIG_HOURS - 1)).outpost?.pods).toBe(0);
    expect(deedOf(run(up, RIG_HOURS + 24)).outpost?.pods).toBe(OUTPOST_RATE);
    expect(rigHold(up, id)).toMatch(/going up already/);
    expect(rigHold(run(up, 20), id)).toMatch(/stands there already/);
  });
  it('is no answer for a paper from the cabinet, or from another world', () => {
    const { id, game } = owner();
    const paper: Game = { ...stock(game, RIG), deeds: [{ site: 'haulani-rim', day: 0, price: 1_800, taken: 0, state: 'held' }] };
    expect(rigHold(paper, 'haulani-rim')).toMatch(/sends builders/);
    expect(rigHold({ ...stock(game, RIG), world: 'mars' }, id)).toMatch(/must lie at Ceres/);
    // A solid rock is never done with: a shaft goes on where the seam stops. A heap of rubble is.
    const spent = (rock: string): Game => ({ ...stock(game, RIG), deeds: [{ ...deedOf(game), site: rock, taken: 9_999, state: 'empty' }] });
    expect(rigHold(spent(id), id)).toBeUndefined();
    const heap = [1, 2, 3, 4, 5, 6].flatMap((seed) => rocksIn({ seed }, 'shallows')).find((rock) => rockOf(rock)!.site && !rockOf(rock)!.solid)!;
    expect(rigHold(spent(heap), heap)).toMatch(/worked out/);
  });
});

describe('a base in a rock', () => {
  it('begins with a shaft, one room at a time, and holds what the rock has size for', () => {
    const { id, game } = rigged();
    expect(roomHold(game, id, 'vault')).toBe('The shaft comes first.');
    expect(roomHold(owner().game, id, 'shaft')).toBe('A rig comes first.');
    const cutting = ok(cutRoom(stock(game, rooms.shaft.kit), id, 'shaft'));
    expect(roomHold(stock(cutting, rooms.vault.kit), id, 'vault')).toBe('The drill is on the shaft. One room at a time.');
    expect(baseOf(cutting, deedOf(cutting))?.cutting).toMatchObject({ id: 'shaft', hoursLeft: rooms.shaft.hours });
    let next = run(cutting, rooms.shaft.hours);
    expect(next.log.some((row) => row.text.startsWith('Shaft open in ' + siteOf(id)!.name))).toBe(true);
    const space = roomFor(rockOf(id)!.metres);
    const order: RoomId[] = ['quarters', 'vault', 'dock', 'watch'];
    for (const room of order.slice(0, space)) {
      next = withRoom({ ...next, hold: [] }, id, room);
      if (deedOf(next).outpost!.pods) next = { ...next, deeds: [{ ...deedOf(next), outpost: { ...deedOf(next).outpost!, pods: 0 } }] };
    }
    expect(deedOf(next).base?.cut).toBe(space + 1);
    expect(baseOf(next, deedOf(next))?.full).toBe(true);
    if (space < 4) expect(roomHold(stock({ ...next, hold: [] }, rooms[order[space]].kit), id, order[space])).toMatch(/no room for more/);
    expect(readGame(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
  it('is not dug in rubble', () => {
    for (let seed = 1; seed < 60; seed++) {
      const heap = rocksIn({ seed }, 'long-drift').find((id) => !rockOf(id)!.solid && rockOf(id)!.site);
      if (!heap) continue;
      const { game } = owner('long-drift', seed, (id) => id === heap);
      const up = run(ok(raiseRig(stock(game, RIG), heap)), RIG_HOURS);
      expect(roomHold(stock(up, rooms.shaft.kit), heap, 'shaft')).toMatch(/pile of rubble/);
      return;
    }
    throw new Error('no rubble in sixty saves');
  });
  it('opens each room on its own second, however often the clock is read and wherever she is', () => {
    const { id, game } = rigged();
    const shaft = withRoom(game, id, 'shaft');
    const cut = ok(cutRoom(stock({ ...shaft, hold: [] }, rooms.quarters.kit), id, 'quarters'));
    const [once, often] = [run(cut, 200), run(cut, 200, 311)];
    expect(deedOf(often)).toEqual(expect.objectContaining({ taken: deedOf(once).taken, base: deedOf(once).base }));
    expect(deedOf(often).outpost!.pods).toBe(deedOf(once).outpost!.pods);
    expect(once.log.filter((row) => row.text.startsWith('Quarters open'))).toHaveLength(1);
    expect(often.log.filter((row) => row.text.startsWith('Quarters open'))).toHaveLength(1);
    // Away at Vesta the drill goes on.
    const left = tick(cut, facts(cut.at + 60, 'ceres', 'burning'));
    const there = tick(left, facts(cut.at + 200 * HOUR, 'vesta', 'arrived'));
    expect(deedOf(there).base?.cut).toBe(2);
    expect(deedOf(there).taken).toBe(deedOf(once).taken);
  });
  it('puts what was cut out in the bunker, and goes on down to deep ore when the seam is dug out', () => {
    const { id, game } = rigged();
    const before = deedOf(game);
    const after = deedOf(withRoom(game, id, 'shaft'));
    expect(after.outpost!.pods).toBe(before.outpost!.pods + (rooms.shaft.hours / 24) * OUTPOST_RATE + SPOIL);
    const last: Game = { ...game, deeds: [{ ...before, taken: trueReserve(game, siteOf(id)!) - 2 }] };
    const done = withRoom(last, id, 'shaft');
    expect(leftIn(done, deedOf(done))).toBe(0);
    expect(deedOf(done).state).toBe('held');
    expect(deedOf(done).outpost!.pods).toBe(before.outpost!.pods + 2 + SPOIL);
  });
  it('does what each room says', () => {
    const { id, game } = rigged('long-drift');
    const plain = deedOf(game);
    const open = (room: RoomId): Deed => ({ ...plain, base: { rooms: [{ id: 'shaft', since: 0, ready: 0 }, { id: room, since: 0, ready: 0 }], cut: 2 } });
    expect([storeOf(plain), paceOf(plain), riskOf(plain)]).toEqual([BUNKER, OUTPOST_RATE, 'watched']);
    expect(storeOf(open('vault'))).toBe(BUNKER + VAULT);
    expect(paceOf(open('quarters'))).toBe(OUTPOST_RATE + QUARTERS_RATE);
    expect(riskOf(open('watch'))).toBe('quiet');
    // A vault holds the first pods where nobody can reach them.
    const full = (deed: Deed, pods: number): Deed => ({ ...deed, outpost: { ...deed.outpost!, pods } });
    expect(inReach(full(plain, 20))).toBe(20);
    expect(inReach(full(open('vault'), 20))).toBe(0);
    expect(inReach(full(open('vault'), VAULT + 5))).toBe(5);
    // A dock shortens the way up and a craft's trips.
    const up = (deed: Deed) => {
      const next = ok(collect({ ...game, busy: undefined, deeds: [full(deed, 20)] }, id));
      return next.busy!.until - next.at;
    };
    expect(up(open('dock'))).toBeLessThan(up(plain) * 0.4);
    const wren = { ...game.craft[0], pack: 'drill' as const };
    const site = siteOf(id)!;
    expect(trip({ ...game, deeds: [open('dock')] }, wren, site).hours).toBeCloseTo(trip(game, wren, site).hours * (2 / 3), 1);
  });
  it('turns jumpers away from the vault', () => {
    const { id, game } = rigged('long-drift');
    const due = game.at + DAY;
    const jump = { id: 'jump-1', site: id, crew: 'The Gannet', warned: game.at, due };
    const with40 = (deed: Deed): Game => ({ ...game, jumps: [jump], world: 'mars', deeds: [{ ...deed, outpost: { ...deed.outpost!, pods: 20 } }] });
    const away = (deed: Deed) => tick({ ...with40(deed), inPort: false, call: undefined }, facts(due + 60, 'mars', 'coasting'));
    expect(away(deedOf(game)).jumps?.[0]).toMatchObject({ end: 'lost' });
    const vault: Deed = { ...deedOf(game), base: { rooms: [{ id: 'shaft', since: 0, ready: 0 }, { id: 'vault', since: 0, ready: 0 }], cut: 2 } };
    const safe = away(vault);
    expect(safe.jumps?.[0]).toMatchObject({ end: 'nothing', lost: 0 });
    expect(safe.log.some((row) => /could not get into the vault/.test(row.text))).toBe(true);
  });
  it('is not a way to make money at the claims office', () => {
    const { game } = owner();
    expect(sellBackValue(game, deedOf(game))).toBeLessThanOrEqual(deedOf(game).price * 0.6);
  });
});
