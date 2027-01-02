import { describe, expect, it } from 'vitest';
import { drillDesk, drillOf, drillSeen, rateRow, setOrder } from './drill';
import { drillLine, drillPicture, groundInk, orderNote, readout, seamLeft, underway } from './drill-look';
import type { Drill } from './drill-types';
import { siteAlt, siteLook, siteWords } from './rock-site';
import { rockOf, rocksIn } from './rocks';
import { lying, ok } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const id = rocksIn({ seed: 7 }, 'shallows').find((rock) => rockOf(rock)!.n === 1)!;
/** A rock of ours with a rig on it. */
const owner = (drill?: Partial<Drill>): Game => {
  const game = lying('occator', 7), outpost = { ready: game.at - DAY, at: game.at, pods: 4, works: [], seen: game.at };
  const deed = { site: id, day: 0, price: 800, taken: 3, state: 'held' as const, outpost };
  return { ...game, deeds: [drill ? { ...deed, outpost: { ...outpost, drill: { ...drillOf(deed), ...drill } } } : deed] };
};
const desk = (game: Game) => drillDesk(game, id)!;

describe('what the drill desk shows', () => {
  it('draws the head lower as the next pod is cut, and never past it', () => {
    const game = owner({ order: 'hard' }), at = desk(game);
    expect(underway(at, game.at)).toBe(0);
    const soon = drillPicture(at, game.at + 2 * HOUR, false), later = drillPicture(at, game.at + 30 * DAY, false), now = drillPicture(at, game.at, false);
    expect(soon.depth).toBeGreaterThan(now.depth);
    expect(later.depth).toBeGreaterThanOrEqual(soon.depth);
    expect(underway(at, game.at + 30 * DAY)).toBe(1);
  });
  it('has a colour for the ground of every claim, a rock or not', () => {
    for (const site of [id, 'haulani-rim', 'a-claim-nobody-knows']) expect(groundInk(site), site).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it('counts paces that stand side by side in the same unit', () => {
    expect(rateRow([4.2, 6, 9])).toEqual(['4.2 pods a day', '6 pods a day', '9 pods a day']);
    expect(rateRow([0.8, 1.14, 1.7])).toEqual(['5.6 pods a week', '8 pods a week', '11.9 pods a week']);
    expect(rateRow([undefined, 0.05])).toEqual(['stands still', 'a pod in 20 days']);
  });
  it('says what an order costs, and what the drill does', () => {
    const at = desk(owner());
    expect(new Set((['gentle', 'steady', 'hard'] as const).map((order) => orderNote(at, order))).size).toBe(3);
    expect(readout(at).map((r) => r.name)).toEqual(['Depth', 'Pace', 'In store']);
    expect(seamLeft(owner(), at)).toMatch(/pods left|said/);
    expect(drillLine(owner(), owner().deeds[0])).toMatch(/^Steady, with a plain head/);
  });
});

describe('the drill in the view of the rock', () => {
  it('is the one of the kit until somebody gives it a word', () => {
    const game = owner();
    expect(drillSeen(game, game.deeds[0])).toEqual({ order: 'steady', pace: 1 });
    expect(siteWords(game, siteLook(game, id)!)).toMatch(/^The drill is running/);
    expect(siteAlt(siteLook(game, id)!)).toContain('A rig stands on it.');
  });
  it('goes faster when it is told to, and is the one that was bought', () => {
    const game = ok(setOrder(owner({ rig: 'hammer' }), id, 'hard')), look = siteLook(game, id)!;
    expect(look.drill).toMatchObject({ rig: 'hammer', order: 'hard' });
    expect(look.drill!.pace).toBeGreaterThan(1.4);
    expect(look.drilling).toBe(true);
    expect(siteWords(game, look)).toMatch(/^The drill goes hard/);
    expect(siteAlt(look)).toContain('A hammer rig stands on it.');
  });
  it('stands still while it is stuck, and says for how long', () => {
    const base = owner(), game = owner({ stuck: { id: 'jam', since: base.at, until: base.at + 2 * DAY } as Drill['stuck'] }), look = siteLook(game, id)!;
    expect(look.drilling).toBe(false);
    expect(siteWords(game, look)).toMatch(/^The string is stuck · drills again in /);
    expect(siteAlt(look)).toContain('does not turn');
  });
});
