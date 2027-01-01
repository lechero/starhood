import { describe, expect, it } from 'vitest';
import { sellBack, siteOf, trueReserve } from './claims';
import { tick } from './game';
import { payBerth } from './harbour';
import { addWork, collectPay, deepPace, earnings, firstLoad, isDeep, paceWords, restTug, roomDoes, settleOutposts, storeOf, TUG_FIRST, TUG_LOAD, TUG_LOAD_DOCKED, TUG_MOVES, tugName, tugPrice, tugWeek, weekly, workDoes, workHold, works } from './outposts';
import { portStop } from './port-clock';
import { tugAt } from './rock-site';
import { regionIds, rockOf, rocksIn } from './rocks';
import { rooms } from './rooms';
import { readGame } from './save';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Deed, type Game, type RoomId } from './types';

// Deep ore, and the tug that takes it away: what makes a base worth having while its owner is at Mars.

const id = rocksIn({ seed: 7 }, 'shallows').find((rock) => rockOf(rock)!.n === 1)!;
const site = siteOf(id)!;
const open = (...cut: RoomId[]) => ({ rooms: cut.map((id) => ({ id, since: 0, ready: 0 })), cut: cut.length });
/** A captain at Occator with a rig on her rock, and as much of the seam dug out as is asked for. */
function base(dug: number, ...cut: RoomId[]): Game {
  const game = ok(payBerth({ ...lying('occator'), purse: 30_000 }));
  const taken = Math.round(trueReserve(game, site) * dug);
  return { ...game, deeds: [{ site: id, day: 0, price: 800, taken, state: 'held', outpost: { ready: 0, pods: 0, at: 0, works: [], seen: 0 }, ...(cut.length ? { base: open(...cut) } : {}) }] };
}
const later = (game: Game, days: number, steps = 1) => {
  let next = game;
  for (let i = 1; i <= steps; i++) next = settleOutposts({ ...next, at: game.at + (days * DAY * i) / steps });
  return next;
};
const deed = (game: Game): Deed => game.deeds[0];

describe('deep ore', () => {
  it('comes up a few pods a week for as long as there is a shaft, and not without one', () => {
    const spent = base(1, 'shaft');
    expect(isDeep(spent, deed(spent))).toBe(true);
    expect(paceWords(spent, deed(spent))).toBe('4 pods a week');
    expect(deed(later(spent, 7)).outpost!.pods).toBe(4);
    expect(deed(later(spent, 28)).outpost!.pods).toBe(16);
    expect(deed(later(spent, 4_000)).outpost!.pods).toBe(storeOf(deed(spent)));
    expect(deed(later(spent, 4_000)).state).toBe('held');
    const bare = base(1);
    expect(weekly(bare, deed(bare))).toBe(0);
    expect(deed(later(bare, 70)).outpost!.pods).toBe(0);
  });
  it('gives more with people who live there and with a second drill, and little where it is platinum', () => {
    const plain = deed(base(1, 'shaft')), lived = deed(base(1, 'shaft', 'quarters'));
    const twice = (d: Deed): Deed => ({ ...d, outpost: { ...d.outpost!, works: ['drill'] } });
    expect([plain, lived, twice(plain), twice(lived)].map(deepPace)).toEqual([4, 8, 8, 12]);
    const pgm = ['filings', 'kettle-dark'].flatMap((region) => rocksIn({ seed: 7 }, region as 'filings')).find((rock) => siteOf(rock)?.ore === 'pgm')!;
    expect(deepPace({ ...plain, site: pgm })).toBeCloseTo(0.6);
    expect(paceWords(base(1), { ...plain, site: pgm, taken: 9_999 })).toBe('a pod in 12 days');
    // And a room says what it does there, not what it does to a fresh seam.
    const spent = base(1, 'shaft'), fresh = base(0, 'shaft');
    expect(roomDoes(spent, deed(spent), 'quarters')).toBe('Miners live in, on shares. Deep ore comes up at 8 pods a week, from 4 pods a week.');
    expect(roomDoes(fresh, deed(fresh), 'quarters')).toBe(rooms.quarters.does);
    expect(workDoes(spent, deed(spent), 'drill')).toBe('Deep ore comes up at 8 pods a week, from 4 pods a week.');
    expect(workDoes(fresh, deed(fresh), 'drill')).toBe(works.drill.does);
    const home = base(0, 'shaft', 'quarters');
    expect(workDoes(home, deed(home), 'drill')).toBe('Digs 18 pods a day in place of 12.');
  });
  it('begins where the seam ends, in one step or in a thousand, and is said once', () => {
    const near = base(0.9, 'shaft', 'vault');
    const once = later(near, 60), often = later(near, 60, 1_000);
    expect(deed(often)).toEqual({ ...deed(once), outpost: { ...deed(once).outpost!, at: expect.closeTo(deed(once).outpost!.at, 0) } });
    expect(once.log.filter((row) => /deep ore/.test(row.text))).toHaveLength(1);
    expect(often.log.filter((row) => /deep ore/.test(row.text))).toHaveLength(1);
  });
  it('brings a base back that an older save called empty', () => {
    const old: Game = { ...base(1, 'shaft', 'quarters'), deeds: [{ ...deed(base(1, 'shaft', 'quarters')), state: 'empty' }] };
    const now = later(old, 14);
    expect(deed(now)).toMatchObject({ state: 'held', outpost: { pods: 16 } });
  });
});

describe('a tug on the ore run', () => {
  const hired = (dug: number, ...cut: RoomId[]) => ok(addWork(base(dug, ...cut), id, 'tug'));
  it('is a work like the others, and is refused where nobody buys the ore', () => {
    const before = base(1, 'shaft');
    expect(before.purse - ok(addWork(before, id, 'tug')).purse).toBe(works.tug.price);
    expect(refusal(addWork(hired(1, 'shaft'), id, 'tug'))).toMatch(/has one already/);
    const stone = Array.from({ length: 60 }, (_, i) => i + 1).flatMap((seed) => rocksIn({ seed }, 'filings')).find((rock) => siteOf(rock)?.ore === 'basalt')!;
    expect(workHold({ ...before, deeds: [{ ...deed(before), site: stone }] }, stone, 'tug')).toMatch(/^Nobody at .* buys basalt/);
  });
  it('is not sold to a captain who has nothing for her to carry', () => {
    const bare = base(1);
    expect(refusal(addWork(bare, id, 'tug'))).toMatch(/worked out.*shaft/);
    ok(addWork(base(1, 'shaft'), id, 'tug'));
    ok(addWork({ ...bare, deeds: [{ ...deed(bare), outpost: { ...deed(bare).outpost!, pods: 20 } }] }, id, 'tug'));
  });
  it('sells once a week, up to a load, and keeps a third', () => {
    const game = hired(0, 'shaft');
    // From the seam there is always more than she can carry.
    const fortnight = later(game, TUG_FIRST / 24 + 7.01);
    expect(earnings(fortnight)).toMatchObject({ pods: 6 + TUG_LOAD, cr: Math.round(6 * tugPrice(site)) + Math.round(TUG_LOAD * tugPrice(site)) });
    const docked = later(hired(0, 'shaft', 'dock', 'vault'), TUG_FIRST / 24 + 7.01);
    expect(earnings(docked).pods).toBe(6 + TUG_LOAD_DOCKED);
    expect(tugWeek(fortnight, deed(fortnight))).toBe(Math.round(TUG_LOAD * tugPrice(site)));
    expect(tugWeek(hired(1, 'shaft'), deed(hired(1, 'shaft')))).toBe(Math.round(4 * tugPrice(site)));
  });
  it('comes to the same however often the clock is told, and loses no pod on the way', () => {
    const game = hired(0.8, 'shaft', 'quarters');
    const once = later(game, 90), often = later(game, 90, 2_000);
    const { tug, pods } = deed(once).outpost!;
    expect(deed(often).outpost).toMatchObject({ pods, tug });
    expect(deed(once).taken - deed(game).taken).toBe(pods + tug!.pods);
    expect(tug!.cr).toBeGreaterThan(2_000);
  });
  it('pays at any berth, once, as ore in the ledger', () => {
    const away = later(hired(1, 'shaft'), 60);
    expect(refusal(collectPay({ ...away, call: undefined }))).toMatch(/lies in a port/);
    const mars: Game = { ...away, world: 'mars', call: { ...away.call!, town: 'phobos-yard' } };
    const { cr, pods } = earnings(mars);
    const paid = ok(collectPay(mars));
    expect(paid.purse - mars.purse).toBe(cr);
    expect(paid.ledger[0]).toMatchObject({ kind: 'Ore', amount: cr });
    expect(paid.tally.oreSold - mars.tally.oreSold).toBe(pods);
    expect(refusal(collectPay(paid))).toMatch(/Nothing has been sold/);
    // Handing the deed back pays out what is still owed for it.
    const empty: Game = { ...away, deeds: [{ ...deed(away), outpost: { ...deed(away).outpost!, pods: 0 } }] };
    expect(ok(sellBack(empty, id)).purse - empty.purse).toBeGreaterThan(earnings(empty).cr);
  });
  it('stays down when the captain keeps the ore, and goes again when she is sent', () => {
    const kept = ok(restTug(hired(1, 'shaft'), id, true));
    const month = later(kept, 42);
    expect(earnings(month).pods).toBe(0);
    expect(deed(month).outpost!.pods).toBe(24);
    expect(tugAt(deed(month), month.at)!.does).toBe('loads');
    const sent = ok(restTug(month, id, false));
    expect(earnings(later(sent, 0.9)).pods).toBe(0);
    expect(earnings(later(sent, 1.1)).pods).toBe(TUG_LOAD);
  });
  it('can be seen coming down, loading, going up and coming back', () => {
    const game = hired(1, 'shaft');
    const at = (hours: number) => { const now = later(game, hours / 24); return tugAt(deed(now), now.at)!.does; };
    expect([1, 7.9, 12, 23.9, 25, 31.9, 40, 65, 73, 150, 190].map(at)).toEqual(['comes', 'comes', 'loads', 'loads', 'goes', 'goes', 'away', 'comes', 'loads', 'loads', 'loads']);
    expect(at(24 + 7 * 24 + 1)).toBe('goes');
    expect(tugAt(deed(base(1)), 0)).toBeUndefined();
  });
  it('brings the game up to date the moment she is away, so nothing waits for her any longer', () => {
    const game = hired(1, 'shaft'), gone = game.at + (TUG_FIRST + TUG_MOVES) * HOUR;
    expect(portStop(game)).toMatchObject({ until: gone });
    const before = tick(game, facts(gone - 30, 'ceres', 'parked'));
    expect(firstLoad(before)).toBeDefined();
    const after = tick(before, facts(gone, 'ceres', 'parked'));
    expect(after.at).toBe(gone);
    expect(firstLoad(after)).toBeUndefined();
    expect(portStop(after)).toBeUndefined();
  });
  it('has a name no other rock of the save has', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const all = regionIds.flatMap((region) => rocksIn({ seed }, region)).map(tugName);
      expect(new Set(all).size).toBe(all.length);
    }
  });
  it('is kept in the save', () => {
    const game = later(hired(1, 'shaft'), 30);
    expect(readGame(JSON.parse(JSON.stringify(game)))).toMatchObject({ deeds: [{ outpost: { tug: deed(game).outpost!.tug } }] });
  });
});
