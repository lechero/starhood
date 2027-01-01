import { describe, expect, it } from 'vitest';
import { berthed, cored, findRock, ground, heard, plotted, wait } from './belt-kit';
import { file } from './prospecting';
import { deskOf, deskRocks, deskSteps, landing, pickSign, readSigns } from './prospect-desk';
import { rockOf } from './rocks';
import { bestSpots, dronesOut, groundMap, sound } from './soundings';
import { facts, ok } from './test-kit';
import { tick } from './game';
import { HOUR, type Game } from './types';

/** The desk as it opens: Pip has picked the signs, and the claims office is down the hall. */
const at = (game: Game, id: string, picked = landing(game, id)) => deskOf(game, id, picked, true)!;
const step = (game: Game, id: string) => deskSteps[at(game, id).step];

// Ore under the strongest sign, nothing under another, and a pile that turns slowly enough to be either.
const good = findRock((id) => ground(id).signs.length >= 5 && ground(id).veins.some((v) => v.sign === 0) && ground(id).veins.some((v) => v.sign === undefined));
const plain = findRock((id) => !rockOf(id)!.site && ground(id).signs.length > 3);

describe('the prospecting desk', () => {
  it('leads from the signs to the filing, one step at a time', () => {
    const { id, seed } = good, rock = rockOf(id)!;
    let game = plotted([id], seed);
    expect(step(game, id)).toBe('Drones');
    expect(at(game, id)).toMatchObject({ picking: true, main: { move: 'sound', label: 'Land three drones · 2 h', spots: [0, 1, 2] }, other: { move: 'core', label: 'Core it blind · 4 h' } });
    expect(at(game, id).main!.hold).toBeUndefined();

    const out = ok(sound(game, id, at(game, id).main!.spots!));
    expect(at(out, id)).toMatchObject({ step: 1, picking: false, main: { move: 'skip' } });

    game = heard(game, id, [0, 1, 2]);
    expect(step(game, id)).toBe('Core');
    expect(at(game, id).main).toMatchObject({ move: 'core', label: 'Take a core · 2 h' });
    expect(at(game, id).says).toMatch(/^I hear .* of .* pods.*The drill knows where to go now\.$/);

    game = cored(game, id);
    expect(step(game, id)).toBe('File');
    expect(at(game, id).main).toMatchObject({ move: 'file', hold: undefined });
    expect(at(game, id).says).toMatch(/^The core says \d+ to \d+ pods of /);
    expect(deskOf(game, id, [], false)!.main!.hold).toMatch(/claims office/);

    game = ok(file(game, id));
    expect(at(game, id).step).toBe(deskSteps.length);
    expect(at(game, id).says).toBe(rock.name + ' is ours, Captain.');
  });
  it('has no more than one rock in hand at a time, and only from the berth it is near', () => {
    const { id, seed } = good, game = plotted([id], seed);
    expect(deskOf(berthed(seed), id, [], true)).toBeUndefined();
    const gone = tick(game, facts(game.at + HOUR, 'ceres', 'burning'));
    expect(deskOf(gone, id, [], true)).toBeUndefined();
    expect(deskRocks(gone)).toEqual([]);
  });
  it('tells her to leave a rock with nothing in it, and names the next one', () => {
    let game = plotted([plain.id, good.id], plain.seed);
    while (bestSpots(game, plain.id).length) game = heard(game, plain.id, bestSpots(game, plain.id));
    expect(at(game, plain.id)).toMatchObject({ picking: false, main: { move: 'next', label: 'Next: ' + rockOf(good.id)!.name } });
    expect(at(game, plain.id).says).toBe('Nothing under any of its signs. We leave this one, Captain.');
    // It goes to the end of the row.
    expect(deskRocks(game).map((f) => f.id)).toEqual([good.id, plain.id]);
  });
  it('never says more than the drones have heard', () => {
    const { id, seed } = plain, game = plotted([id], seed), rock = rockOf(id)!;
    const before = at(game, id);
    expect(before.says).toMatch(/Some are ore and some are nothing/);
    expect(before.map).toMatchObject({ veins: [], pods: undefined });
    const one = at(heard(game, id, [0]), id);
    expect(one.says).toMatch(/^Only rock under that sign.* to try\.$/);
    expect(one.says.includes('rubble')).toBe(!rock.solid);
  });
});

describe('picking the signs', () => {
  const { id, seed } = good, game = plotted([id], seed);
  it('starts with the three strongest, until there is a vein to drill', () => {
    expect(landing(game, id)).toEqual([0, 1, 2]);
    const after = heard(game, id, [0, 1, 2]);
    expect(landing(after, id)).toEqual([]);
    // The drones can still go on, and then to what is left.
    expect(at(after, id).other).toMatchObject({ move: 'sound', spots: bestSpots(after, id) });
    expect(at(after, id).other!.label).toMatch(/^Land (one|two|three) more · 2 h$/);
  });
  it('adds and drops one at a tap, and a fourth takes the place of the last', () => {
    expect(pickSign([0, 1, 2], 1)).toEqual([0, 2]);
    expect(pickSign([0, 2], 3)).toEqual([0, 2, 3]);
    expect(pickSign([0, 1, 2], 3)).toEqual([0, 1, 3]);
    expect(at(game, id, [3]).main).toMatchObject({ label: 'Land one drone · 2 h', spots: [3] });
    expect(at(game, id, []).main!.hold).toMatch(/Pick a sign/);
  });
  it('drops a sign that has been tried meanwhile', () => {
    expect(landing(heard(game, id, [0]), id, [0, 3])).toEqual([3]);
  });
  it('lists what was found first, then what can be tried, and what was nothing last', () => {
    const map = groundMap(heard(game, id, [0, 1, 2]), id)!, rank = { vein: 0, out: 1, sign: 2, nothing: 3 };
    const order = readSigns(map).map((s) => rank[s.state]);
    expect(order).toEqual([...order].sort());
    expect(readSigns(map)).toHaveLength(map.spots.length);
    expect(map.spots.map((s) => s.n)).toEqual(map.spots.map((_, n) => n));
  });
  it('waits while the drones are down on another rock', () => {
    const other = findRock((rock) => rock !== id), both = { ...game, prospects: { ...game.prospects!, finds: [id, other.id].map((n) => ({ id: n, day: 0 })) } };
    const out = ok(sound(both, other.id, [0]));
    expect(dronesOut(wait(out, 1))!.rock).toBe(other.id);
    expect(at(out, id)).toMatchObject({ picking: false });
    expect(at(out, id).main!.hold).toMatch(/^The drones are on /);
  });
});
