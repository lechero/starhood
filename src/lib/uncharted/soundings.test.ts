import { describe, expect, it } from 'vitest';
import { berthed, cored, findRock, ground, heard, plotted, wait } from './belt-kit';
import { trueReserve } from './claims';
import { castOffHold, tick } from './game';
import { portStop } from './port-clock';
import { coreHours, findWord, survey } from './prospecting';
import { siteAlt, siteLook, siteWords } from './rock-site';
import { rockOf } from './rocks';
import { readGame } from './save';
import { barren, bestSpots, coreSpread, CROSS, DRONES, dronesOut, groundMap, mapWord, onVein, recallDrones, sound, soundHold, SOUND_HOURS } from './soundings';
import { facts, ok, refusal } from './test-kit';
import { HOUR, type Game } from './types';

const hidden = (id: string) => ground(id).veins.find((v) => v.sign === undefined);

describe('what a survey shows', () => {
  it('is the signs of every rock it puts on the plot, and no word of what is under them', () => {
    let game = ok(survey(berthed(), 'shallows'));
    game = wait(game, 12);
    for (const { id } of game.prospects!.finds) {
      const map = groundMap(game, id)!;
      expect(map.spots.length).toBeGreaterThanOrEqual(4);
      expect(map.spots.every((s) => s.state === 'sign' && !s.vein)).toBe(true);
      expect(map).toMatchObject({ veins: [], heard: 0, cover: 0, pods: undefined });
    }
  });
});

describe('the prospector drones', () => {
  const { seed, id } = findRock((rock) => ground(rock).signs.length >= 5 && !!hidden(rock) && ground(rock).veins.filter((v) => v.sign !== undefined).length === 2);
  const real = ground(id).veins.flatMap((v) => (v.sign === undefined ? [] : [v.sign]));
  const empty = ground(id).signs.map((_, n) => n).filter((n) => !real.includes(n));
  const game = plotted([id], seed);

  it('fly out by themselves for two hours and cost nothing', () => {
    const out = ok(sound(game, id, [real[0]]));
    expect(out.purse).toBe(game.purse);
    expect(out.craft).toEqual(game.craft);
    expect(dronesOut(out)).toEqual({ rock: id, spots: [real[0]], since: game.at, until: game.at + SOUND_HOURS * HOUR });
    expect(portStop(out)).toEqual({ until: game.at + SOUND_HOURS * HOUR, label: 'The drones report' });
    // Both shuttles are free meanwhile.
    expect(ok(survey(out, 'kettle-dark')).craft.some((c) => c.away)).toBe(true);
    expect(groundMap(out, id)!.spots[real[0]].state).toBe('out');
    expect(groundMap(wait(out, 1), id)!.heard).toBe(0);
  });
  it('hear the vein under their own sign, and nothing of the others', () => {
    const one = heard(game, id, [real[0]]), map = groundMap(one, id)!;
    expect(dronesOut(one)).toBeUndefined();
    expect(map.veins).toHaveLength(1);
    expect(map.spots[real[0]]).toMatchObject({ state: 'vein', vein: { ore: rockOf(id)!.site!.ore, sign: real[0] } });
    expect(map.spots.filter((s) => s.state === 'sign')).toHaveLength(map.spots.length - 1);
    expect(one.log[0].text).toMatch(/^The drones are back from .*They heard one vein of /);
    const none = heard(game, id, [empty[0]]);
    expect(groundMap(none, id)!.spots[empty[0]].state).toBe('nothing');
    expect(groundMap(none, id)!.veins).toEqual([]);
    expect(none.log[0].text).toMatch(/Nothing but rock where they stood/);
    expect(mapWord(groundMap(none, id)!)).toBe('Nothing under the sign they tried');
  });
  it('hear the vein with no sign over it once three posts have listened, in one go or in several', () => {
    const three = [...real, empty[0]];
    const once = heard(game, id, three);
    expect(groundMap(once, id)!.veins.some((v) => v.sign === undefined)).toBe(true);
    expect(once.log[0].text).toMatch(/with no sign over it/);
    const two = heard(game, id, three.slice(0, CROSS - 1));
    expect(groundMap(two, id)!.veins.some((v) => v.sign === undefined)).toBe(false);
    expect(groundMap(heard(two, id, three.slice(CROSS - 1)), id)!.veins).toEqual(groundMap(once, id)!.veins);
  });
  it('tell a pile of rubble from one piece', () => {
    for (const solid of [true, false]) {
      const slow = findRock((rock) => rockOf(rock)!.spin > 3 && rockOf(rock)!.solid === solid);
      const before = plotted([slow.id], slow.seed);
      expect(groundMap(before, slow.id)!.body).toBeUndefined();
      const after = heard(before, slow.id, [0]);
      expect(groundMap(after, slow.id)!.body).toBe(solid ? 'solid' : 'rubble');
      expect(findWord(after, { rock: rockOf(slow.id)! })).toMatch(solid ? /· solid$/ : /· rubble, no rooms$/);
    }
  });
  it('read the pods of all the veins to about a third, and the truth is always inside', () => {
    let map = heard(game, id, [...real, empty[0]]);
    const { pods, veins } = groundMap(map, id)!, truth = trueReserve(map, rockOf(id)!.site!);
    expect(veins).toHaveLength(ground(id).veins.length);
    expect(pods![0]).toBeLessThan(truth);
    expect(pods![1]).toBeGreaterThan(truth);
    const jorun = { id: 'jorun-keita', name: 'Jorun Keita', station: 'prospector' as const, skill: 2, wage: 9, work: 0 };
    map = { ...map, crew: [...map.crew, jorun] };
    expect(groundMap(map, id)!.pods![1]).toBeLessThan(pods![1]);
  });
  it('go where they are asked, once, and only from a berth at that world', () => {
    expect(soundHold(game, id)).toBeUndefined();
    expect(refusal(sound(game, id, []))).toMatch(/Pick a sign/);
    expect(refusal(sound(game, id, [0, 1, 2, 3]))).toMatch(/three drones/);
    expect(refusal(sound(game, id, [0, 0]))).toMatch(/listened there already/);
    expect(refusal(sound(game, id, [99]))).toMatch(/listened there already/);
    expect(refusal(sound(berthed(), id, [0]))).toMatch(/not on the plot/);
    expect(refusal(sound({ ...game, world: 'vesta' }, id, [0]))).toBe('She must lie at Ceres to send the drones there.');
    const out = ok(sound(game, id, [0]));
    expect(refusal(sound(out, id, [1]))).toMatch(/down there now/);
    expect(refusal(sound(heard(game, id, [0]), id, [0]))).toMatch(/listened there already/);
    expect(castOffHold(out)).toMatch(/^The drones are down on .* Call them in first\.$/);
  });
  it('bring nothing when they are called in, or when she casts off without them', () => {
    const out = ok(sound(game, id, [0, 1]));
    for (const back of [ok(recallDrones(out)), tick(out, facts(out.at + 60, 'ceres', 'burning'))]) {
      expect(dronesOut(back)).toBeUndefined();
      expect(groundMap(back, id)!.heard).toBe(0);
    }
    expect(refusal(recallDrones(game))).toMatch(/in their cradle/);
  });
  it('come out the same however often the clock is read, and through a save', () => {
    const out = ok(sound(game, id, [0, 1, 2]));
    expect(readGame(JSON.parse(JSON.stringify(out)))).toEqual(out);
    const [once, often] = [wait(out, 3), wait(out, 3, 41)];
    expect(often.prospects).toEqual(once.prospects);
    expect(readGame(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
  it('are sent to the strongest signs nobody has tried, until none is left', () => {
    expect(bestSpots(game, id)).toEqual([0, 1, 2]);
    const after = heard(game, id, [0, 2]);
    expect(bestSpots(after, id)).toEqual(ground(id).signs.map((_, n) => n).filter((n) => n !== 0 && n !== 2).slice(0, DRONES));
    const plain = findRock((rock) => !rockOf(rock)!.site);
    let all = plotted([plain.id], plain.seed);
    while (bestSpots(all, plain.id).length) all = heard(all, plain.id, bestSpots(all, plain.id));
    expect(barren(all, rockOf(plain.id)!)).toBe(true);
    expect(mapWord(groundMap(all, plain.id)!)).toBe('Nothing under any of its signs');
    expect(soundHold(all, plain.id)).toMatch(/listened at every sign/);
  });
  it('are seen on the rock in the main view', () => {
    const out = ok(sound(game, id, [0, 1])), half = siteLook(out, id, out.at + HOUR)!;
    expect(half.drones).toMatchObject({ spots: [0, 1], hours: SOUND_HOURS });
    expect(half.drones!.share).toBeCloseTo(0.5);
    expect(siteWords(out, half, out.at + HOUR)).toBe('The drones are listening · back in 1 h');
    expect(siteAlt(half)).toMatch(/Prospector drones stand on it/);
    expect(siteLook(game, id)!.drones).toBeUndefined();
  });
});

describe('a core with a map', () => {
  const { seed, id } = findRock((rock) => ground(rock).signs.length === 4 && ground(rock).veins.length > 1);
  const game = plotted([id], seed), rock = rockOf(id)!;
  it('takes half the time on a vein, and is read closer with every sign that was tried', () => {
    expect(coreHours(game, rock)).toBe(4);
    const some = heard(game, id, [0, 1, 2]), all = heard(some, id, [3]);
    expect(onVein(some, rock)).toBe(true);
    expect(coreHours(some, rock)).toBe(2);
    expect(coreSpread(game)).toBe(0.3);
    expect(coreSpread(game, 1)).toBe(0.15);
    const wide = (g: Game) => g.assays[id].high - g.assays[id].low;
    const [blind, good, best] = [cored(game, id), cored(some, id), cored(all, id)];
    expect(wide(good)).toBeLessThan(wide(blind));
    expect(wide(best)).toBeLessThan(wide(good));
    // The veins on the map then say what the core says.
    const { pods } = groundMap(best, id)!;
    expect(Math.abs(pods![0] - best.assays[id].low)).toBeLessThanOrEqual(2);
    expect(Math.abs(pods![1] - best.assays[id].high)).toBeLessThanOrEqual(2);
  });
  it('can still be taken blind, and the drones may come after it', () => {
    const blind = cored(game, id);
    expect(blind.log[0].text).toMatch(/is back with a core of/);
    const after = heard(blind, id, [0, 1, 2]);
    expect(after.assays[id].high - after.assays[id].low).toBeLessThan(blind.assays[id].high - blind.assays[id].low);
  });
});
