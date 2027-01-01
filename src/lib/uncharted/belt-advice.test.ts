import { magpie } from './ship';
import { describe, expect, it } from 'vitest';
import { buyParts, cutRoom, raiseRig } from './bases';
import { bestRock, busyStep, ceresStep, craftOut, doStep, homeRock, longLeg, occatorAdvice, phobosYardAdvice, pipStop, rockWork, stepKit } from './belt-advice';
import { buyClaim, dig, recall } from './claims';
import { followToFirstRoom } from './follow';
import { tick } from './game';
import { stow } from './goods';
import { payBerth } from './harbour';
import { board } from './jobs';
import { portStop } from './port-clock';
import { core, file, findsAt, survey } from './prospecting';
import { rockOf, rocksIn } from './rocks';
import { cutting, RIG, rooms } from './rooms';
import { leaveStory } from './story';
import { facts, lying, ok } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const at = (chapter: number, town: 'phobos-yard' | 'occator', purse = 3_000): Game => {
  const game = lying(town);
  return { ...game, purse, story: { ...game.story!, chapter, read: chapter, done: [] } };
};
const paid = (game: Game) => ok(payBerth(game));
const mars = (game: Game, place?: Parameters<typeof phobosYardAdvice>[1], fuel = 3_000) => phobosYardAdvice(game, place, fuel, () => board(game, 'phobos-yard', fuel));

describe('Pip at Phobos Yard', () => {
  const freight = (game: Game): Game => {
    const job = board(lying('shackleton'), 'shackleton').find((o) => o.id === 'first-propellant')!;
    return { ...game, jobs: [{ ...job, taken: 0, loaded: true }], hold: stow([], 'propellant', job.pods, 0, job.id), taken: [job.id] };
  };
  it('starts with the freight, then the bills, wherever the captain goes first', () => {
    const game = freight(at(3, 'phobos-yard'));
    expect(mars(game)).toMatchObject({ door: 'jobs', text: expect.stringContaining('2,') });
    expect(mars(game, 'harbour')?.door).toBe('jobs');
    expect(mars(game, 'jobs')).toMatchObject({ pick: 'first-propellant', text: expect.stringContaining('Hand over') });
    expect(mars(game, 'bar')).toBeUndefined();
    const empty = at(4, 'phobos-yard');
    expect(mars(empty)).toMatchObject({ door: 'harbour', text: expect.stringContaining('50 cr') });
    expect(mars({ ...empty, purse: 10 })?.text).toMatch(/short.*paid run/);
  });
  it('fits racks only when fuel and stores for Ceres are still covered', () => {
    const rich = mars(paid(at(4, 'phobos-yard', 6_000)), 'yard');
    expect(rich).toMatchObject({ pick: 'hold', text: expect.stringContaining('1,950') });
    expect(mars(paid(at(4, 'phobos-yard', 2_400)))).toMatchObject({ door: 'jobs' });
    expect(mars(paid(at(4, 'phobos-yard', 2_400)), 'jobs')?.pick).toBe('first-food');
  });
  it('says nothing in free play, in port work or in another chapter', () => {
    expect(mars(leaveStory(at(4, 'phobos-yard')))).toBeUndefined();
    expect(mars({ ...at(4, 'phobos-yard'), busy: { until: 9_999, what: 'Loading' } })).toBeUndefined();
    expect(mars(at(6, 'phobos-yard'))).toBeUndefined();
    expect(mars(at(4, 'occator'))).toBeUndefined();
  });
});

describe('Pip at Occator Exchange', () => {
  it('finds a claim the purse can carry, then the drill, then the dig', () => {
    let game = paid(at(5, 'occator', 4_000));
    const claim = occatorAdvice(game, 'claims')!;
    expect(claim.pick).toBeTruthy();
    expect(occatorAdvice(game, undefined)?.door).toBe('claims');
    game = ok(buyClaim(game, claim.pick!));
    expect(occatorAdvice(game, 'claims')).toMatchObject({ door: 'yard', text: expect.stringContaining('500 cr') });
    expect(occatorAdvice(game, 'yard')).toMatchObject({ pick: 'craft', text: expect.stringContaining('Fit drill pack') });
    game = { ...game, craft: [{ ...game.craft[0], pack: 'drill' }] };
    expect(ceresStep(game)).toMatchObject({ at: 'aboard', move: 'dig', pick: claim.pick });
    game = ok(dig(game, 0, claim.pick!));
    expect(ceresStep(game)?.text).toMatch(/digging at .*another \d/);
    game = tick(game, facts(game.at + 6 * HOUR, 'ceres', 'parked'));
    expect(game.tally.dug).toBeGreaterThan(0);
    expect(occatorAdvice(game, undefined)).toMatchObject({ door: 'exchange', text: expect.stringContaining('The first we ever dug') });
  });
  it('calls the Wren in from a dig before it goes looking for rocks', () => {
    let game = { ...paid(at(6, 'occator', 4_000)), craft: [{ kind: 'wren' as const, name: 'Wren One', pack: 'drill' as const }] };
    game = { ...game, deeds: [{ site: 'haulani-rim', day: 0, price: 1_800, taken: 0, state: 'held' }] };
    const digging = ok(dig(game, 0, 'haulani-rim'));
    expect(ceresStep(digging)).toMatchObject({ move: 'recall', pick: 'haulani-rim' });
    expect(ceresStep(ok(recall(digging, 0)))).toMatchObject({ move: 'survey', pick: 'shallows' });
  });
  it('leads from an empty plot to a filed rock by what the spin gives away', () => {
    let game: Game = { ...paid(at(6, 'occator', 5_000)), craft: [{ kind: 'wren', name: 'Wren One', pack: 'drill' }] };
    game = ok(survey(game, 'shallows'));
    expect(ceresStep(game)?.text).toMatch(/surveying The Shallows/);
    game = tick(game, facts(game.craft[0].away!.until + 1, 'ceres', 'parked'));
    const step = ceresStep(game)!;
    expect(step).toMatchObject({ move: 'core', text: expect.stringContaining('rubble would fly apart') });
    expect(rockOf(step.pick!)!.solid).toBe(true);
    game = ok(core(game, step.pick!));
    game = tick(game, facts(game.craft[0].away!.until + 1, 'ceres', 'parked'));
    expect(ceresStep(game)).toMatchObject({ at: 'claims', pick: step.pick });
    const poor = ceresStep({ ...game, purse: 100 })!;
    expect(poor.at).not.toBe('claims');
    expect(poor.text).toMatch(/short for the filing fee/);
    game = ok(file(game, step.pick!));
    expect(homeRock(game)?.site).toBe(step.pick);
    expect(findsAt(game, 'ceres').find((f) => f.id === step.pick)?.filed).toBe(true);
  });
  it('always means a rock that can carry a base', () => {
    for (let seed = 1; seed < 80; seed++) {
      const finds = rocksIn({ seed }, 'shallows').slice(0, 3).map((id) => ({ id, day: 0, rock: rockOf(id)!, region: undefined as never, filed: false }));
      const best = bestRock(finds).rock;
      expect(best.solid && !!best.site, String(seed)).toBe(true);
    }
  });
  it('goes from the parts to the rig, the shaft and the first room', () => {
    const id = rocksIn({ seed: 7 }, 'shallows').find((rock) => rockOf(rock)!.n === 1)!;
    let game: Game = { ...paid(at(7, 'occator', 9_000)), deeds: [{ site: id, day: 0, price: 800, taken: 0, state: 'held' }] };
    const next = () => tick(game, facts(game.busy!.until + 1, 'ceres', 'parked'));
    expect(occatorAdvice(game, 'yard')).toMatchObject({ pick: 'parts', text: expect.stringContaining('3 machinery, 3 metals, 1 power cell') });
    expect(occatorAdvice({ ...game, hold: stow([], 'ice', magpie.pods - 2, 0) }, undefined)).toMatchObject({ door: 'exchange', text: expect.stringContaining('We need the room') });
    game = ok(buyParts(game, RIG));
    expect(ceresStep(game)).toMatchObject({ at: 'aboard', move: 'rig', pick: id });
    game = ok(raiseRig(game, id));
    // The crew are down with the pieces, and after that there is only the rig to wait for: one skip takes us to it.
    expect(ceresStep(game)).toBeUndefined();
    expect(busyStep(game)).toMatchObject({ at: 'aboard', text: expect.stringMatching(/The rig stands on .* in \d+ h/) });
    expect(busyStep(game)!.move).toBeUndefined();
    expect(pipStop(game)).toEqual({ until: game.deeds[0].outpost!.ready, label: expect.stringContaining('stands'), past: game.busy!.until });
    // The clock's own key still stops at each thing.
    expect(portStop(game)?.until).toBe(game.busy!.until);
    game = next();
    expect(ceresStep(game)?.text).toMatch(/The rig stands on .* in \d+ h/);
    game = tick(game, facts(game.at + 20 * HOUR, 'ceres', 'parked'));
    expect(ceresStep(game)).toMatchObject({ at: 'yard', pick: 'parts', lead: expect.stringContaining('For the shaft') });
    game = ok(cutRoom(ok(buyParts(game, { machinery: 1, metals: 2 })), id, 'shaft'));
    expect(busyStep(game)?.text).toMatch(/The drill is on the shaft/);
    // Short of money the Wren can dig meanwhile, so the skip ends when she is free.
    const short = { ...game, purse: 100, craft: game.craft.map((c) => ({ ...c, pack: 'drill' as const })) };
    expect(pipStop(short)).toEqual(portStop(short));
    expect(busyStep(short)?.text).toContain('Bringing parts down');
    game = next();
    expect(cutting(game.deeds[0])?.id).toBe('shaft');
    expect(ceresStep(game)?.text).toMatch(/The drill is on the shaft/);
    // With too little for the first room, nobody waits for the drill: the rig's own ore goes first, then the Wren.
    const poor = { ...game, purse: 100 };
    const pods = (n: number): Game => ({ ...poor, deeds: [{ ...poor.deeds[0], outpost: { ...poor.deeds[0].outpost!, pods: n } }] });
    expect(ceresStep(pods(9))).toMatchObject({ move: 'fetch', pick: id, text: expect.stringContaining('9 pods ready') });
    expect(ceresStep(ok(doStep(pods(9), ceresStep(pods(9))!)))).toBeUndefined();
    expect(ceresStep(pods(2))?.move).not.toBe('fetch');
    expect(ceresStep({ ...pods(2), craft: poor.craft.map((c) => ({ ...c, pack: 'drill' as const })) })).toMatchObject({ move: 'dig', pick: id });
    game = tick(game, facts(game.at + 2 * DAY, 'ceres', 'parked'));
    expect(ceresStep(game)?.lead).toMatch(/quarters/);
    expect(ceresStep({ ...game, purse: 800 })?.lead).toMatch(/vault/);
  });
});

describe('work on a rock', () => {
  const id = rocksIn({ seed: 7 }, 'shallows')[0];
  it('has a name for the key that starts it, and none when there is nothing to watch', () => {
    const step = (move: Parameters<typeof rockWork>[0]['move'], pick = id) => rockWork({ at: 'aboard', text: '', lead: '', move, pick });
    expect([step('core'), step('dig'), step('fetch'), step('rig'), step('shaft'), step('quarters')]).toEqual(['Take a core', 'Start digging', 'Bring it up', 'Raise the rig', 'Cut the shaft', 'Cut the quarters']);
    expect([step('survey', 'shallows'), step('recall'), step('dig', 'haulani-rim'), step(undefined)]).toEqual([undefined, undefined, undefined, undefined]);
    expect(rockWork({ at: 'yard', text: '', lead: '', move: 'rig', pick: id })).toBeUndefined();
  });
  it('says what a craft is out for, and never to call her in from what she was sent to do', () => {
    const game: Game = { ...paid(at(8, 'occator', 5_000)), craft: [{ kind: 'wren', name: 'Wren One', pack: 'drill' }], deeds: [{ site: id, day: 0, price: 800, taken: 0, state: 'held' }] };
    expect(craftOut(game)).toBeUndefined();
    const digging = ok(dig({ ...game, tally: { ...game.tally, dug: 4 } }, 0, id));
    expect(craftOut(digging)).toMatch(/Wren One is digging at .*\. She’ll have all we can carry in \d+ (h|days)\./);
    expect(portStop(digging)?.label).toMatch(/fills the hold/);
    expect(craftOut(ok(survey(game, 'shallows')))).toMatch(/is surveying The Shallows for another/);
  });
  it('keeps the parts it needs out of the sale', () => {
    const step = (move?: 'rig' | 'shaft' | 'dig') => stepKit({ at: 'aboard', text: '', lead: '', move, pick: id });
    expect(step('rig')).toEqual(RIG);
    expect(step('shaft')).toEqual(rooms.shaft.kit);
    expect([step('dig'), step(), stepKit(undefined)]).toEqual([{}, {}, {}]);
  });
});

describe('Pip with a base to look after', () => {
  const id = rocksIn({ seed: 7 }, 'shallows').find((rock) => rockOf(rock)!.n === 1)!;
  const base = (pods: number): Game => ({
    ...paid(at(8, 'occator', 2_000)),
    deeds: [{ site: id, day: 0, price: 800, taken: 0, state: 'held', outpost: { ready: 0, pods, at: 0, works: [], seen: 0 }, base: { rooms: [], cut: 0 } }],
  });
  it('speaks up when the store is full or there is ore to sell, and leaves the rest to the captain', () => {
    expect(ceresStep(base(24))).toMatchObject({ move: 'fetch', pick: id, text: expect.stringContaining('the drill has stopped') });
    expect(ceresStep(base(10))).toBeUndefined();
    expect(ceresStep({ ...base(10), hold: stow([], 'hydrate', 12, 0) })).toMatchObject({ at: 'exchange', pick: 'hydrate' });
    // No room in the hold: nothing to bring it up in.
    expect(ceresStep({ ...base(24), hold: stow([], 'ice', magpie.pods, 0) })?.move).not.toBe('fetch');
  });
});

describe('Pip on the long legs', () => {
  const under = (chapter: number, au?: number): Game => ({ ...at(chapter, 'phobos-yard'), inPort: false, call: undefined, raids: { day: 3, met: 0, ...(au ? { au } : {}) } });
  it('counts the days and says where the patrols stop', () => {
    expect(longLeg(under(3), 'accelerating', 'mars', 20 * DAY)).toMatch(/^Mars in 20 days/);
    expect(longLeg(under(3), 'braking', 'mars', 8 * DAY)).toMatch(/Engines first/);
    expect(longLeg(under(3), 'braking', 'mars', 8 * HOUR)).toMatch(/Braking for Phobos Yard/);
    expect(longLeg(under(4, 2.1), 'coasting', 'ceres', 9 * DAY)).toMatch(/1\.9 AU/);
    expect(longLeg(under(4), 'flipping', 'ceres', 9 * DAY)).toMatch(/turning her round/);
    expect(longLeg(under(6), 'coasting', 'ceres', DAY)).toBeUndefined();
    expect(longLeg({ ...under(4), story: null }, 'coasting', 'ceres', DAY)).toBeUndefined();
  });
});

describe('following Pip', () => {
  it('takes a captain from the berth at Phobos Yard to a room inside a rock, in any save, without going broke', () => {
    const days: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const end = followToFirstRoom(seed);
      const game = end.game;
      expect(end.stuck, 'seed ' + seed + ': ' + end.trail.slice(-6).join(' | ')).toBeUndefined();
      expect(game.story!.chapter, 'seed ' + seed).toBe(8);
      expect(game.deeds.some((d) => (d.base?.cut ?? 0) > 1)).toBe(true);
      expect(game.purse).toBeGreaterThanOrEqual(0);
      days.push((game.at - end.landed) / DAY);
    }
    // The first base is a few weeks' work at Ceres, not an evening and not a year.
    days.sort((a, b) => a - b);
    expect(days[0]).toBeGreaterThan(5);
    expect(days[days.length - 1]).toBeLessThan(60);
  });
});
