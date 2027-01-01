import { describe, expect, it } from 'vitest';
import { courseWarning } from './game';
import { freePods, ownPods, quoteBuy, quoteSell, stow } from './goods';
import { lay } from './planner';
import { trailRisk, trailWords } from './raiders';
import { leaveStory } from './story';
import { beltWord, buyLoad, cargoFor, daysBy, fetches, halfway, loadCost, OPEN, runsFrom, runTo, windowOn, windowTo, windowWords } from './straight-run';
import { DEC_2026, lying, ok, refusal } from './test-kit';
import { dateOf, towns } from './towns';
import { DAY, type Game } from './types';

const FUEL = 400;
/** A ship at Highport with so much money, so many days after Christmas 2026. */
const trader = (purse: number, day = 0): Game => ({ ...leaveStory(lying('highport', 3, DEC_2026)), purse, at: day * DAY });

describe('the window for a crossing', () => {
  it('gives the days the planner flies, on good dates and on bad ones', () => {
    for (const after of [0, 80, 180, 260, 500, 720]) {
      const course = lay('earth', 'ceres', DEC_2026 + after, 1, trader(4_000));
      if (typeof course === 'string') throw new Error(course);
      const flown = (course.arrival - course.departure) / DAY;
      expect(windowOn('earth', 'ceres', DEC_2026 + after)!.days / flown, 'day ' + after).toBeCloseTo(1, 1);
    }
  }, 30_000);
  it('is open while the worlds stand well and shut when they do not, and says when it opens next', () => {
    const now = windowOn('earth', 'ceres', DEC_2026)!;
    expect(now.open).toBe(true);
    expect(now.closes).toBeGreaterThan(30);
    // The day it names is the day it shuts, and the next one it names is the day it opens.
    expect(windowOn('earth', 'ceres', DEC_2026 + now.closes! - 6)!.open).toBe(true);
    const shut = windowOn('earth', 'ceres', DEC_2026 + now.closes! + 1)!;
    expect(shut).toMatchObject({ open: false, turn: 'longer' });
    expect(shut.days).toBeGreaterThan(now.best * OPEN);
    expect(windowOn('earth', 'ceres', DEC_2026 + now.closes! + 1 + shut.opens!)!.open).toBe(true);
    expect(windowOn('earth', 'ceres', DEC_2026 + now.closes! + shut.opens! - 20)!).toMatchObject({ open: false, turn: 'shorter' });
  });
  it('names the same last day from the start of a window to its end', () => {
    const shuts = [0, 10, 20, 30, 40].map((after) => after + windowOn('earth', 'ceres', DEC_2026 + after)!.closes!);
    expect(Math.max(...shuts) - Math.min(...shuts)).toBeLessThanOrEqual(1);
  });
  it('comes back with the worlds: none of its dates is written down', () => {
    // The Earth passes Ceres about every 467 days.
    const opens: number[] = [];
    for (let day = 0, was = true; day < 1_500; day += 5) {
      const open = windowOn('earth', 'ceres', DEC_2026 + day)!.open;
      if (open && !was) opens.push(day);
      was = open;
    }
    expect(opens.length).toBe(3);
    for (const [i, day] of opens.slice(1).entries()) expect(Math.abs(day - opens[i] - 467)).toBeLessThan(45);
  });
  it('has nothing to say of a lane that is as long all year', () => {
    expect(windowOn('earth', 'moon', DEC_2026)).toBeUndefined();
    expect(windowOn('earth', 'earth', DEC_2026)).toBeUndefined();
  });
  it('reads as a date, and reads on the game’s own clock', () => {
    const game = trader(4_000), w = windowTo(game, 'highport', 'occator')!;
    expect(dateOf(game)).toBeCloseTo(DEC_2026, 3);
    expect(windowWords(game, w)).toMatch(/^Good window until \d+ [A-Z][a-z]+$/);
    const later = trader(4_000, 100);
    expect(windowWords(later, windowTo(later, 'highport', 'occator')!)).toMatch(/^Next good window [A-Z][a-z]+ 20\d\d$/);
  });
  it('counts both crossings and the day ashore on the way by Mars', () => {
    const straight = windowOn('earth', 'ceres', DEC_2026)!.days, round = daysBy('earth', 'mars', 'ceres', DEC_2026);
    expect(round).toBeGreaterThan(straight);
    expect(round).toBeGreaterThan(windowOn('earth', 'mars', DEC_2026)!.days + 1);
  });
});

describe('a run with cargo of our own', () => {
  it('buys the load that makes most: no single good does better', () => {
    for (const purse of [1_500, 5_000, 12_000]) {
      const game = trader(purse), room = freePods(game);
      const load = cargoFor(game, 'highport', 'occator', purse, room);
      const gain = load.reduce((n, row) => n + quoteSell(game, 'occator', row.goods, row.pods)! - row.cost, 0);
      expect(loadCost(load)).toBeLessThanOrEqual(purse);
      expect(load.reduce((n, row) => n + row.pods, 0)).toBeLessThanOrEqual(room);
      for (const goods of towns.highport.sells.filter((g) => towns.occator.wants.includes(g)))
        for (let pods = 1; pods <= room && quoteBuy(game, 'highport', goods, pods)! <= purse; pods++)
          expect(gain, goods + ' × ' + pods).toBeGreaterThanOrEqual(quoteSell(game, 'occator', goods, pods)! - quoteBuy(game, 'highport', goods, pods)!);
    }
  });
  it('leaves the money for fuel, food and fees in the purse', () => {
    for (const purse of [4_000, 8_000, 15_000]) {
      const run = runTo(trader(purse), 'highport', 'occator', FUEL);
      expect(run.hold).toBeUndefined();
      expect(purse - loadCost(run.load), String(purse)).toBeGreaterThan(run.costs.fuel * 0.9 + run.costs.stores);
    }
    // Nobody is sent off with a purse that cannot pay the way.
    expect(runTo(trader(600), 'highport', 'occator', FUEL)).toMatchObject({ hold: 'purse', load: [] });
  });
  it('comes to the same sum before the cargo is bought and after', () => {
    for (const purse of [4_000, 8_000]) for (const via of [undefined, 'phobos-yard'] as const) {
      const game = trader(purse), run = runTo(game, 'highport', 'occator', FUEL, via);
      const laden = ok(buyLoad(game, 'highport', run.load)), after = runTo(laden, 'highport', 'occator', FUEL, via);
      expect(Math.abs(after.left - run.left), purse + ' ' + via).toBeLessThan(400);
      expect(after.aboard.map((row) => row.goods).sort()).toEqual(expect.arrayContaining(via ? [] : run.load.map((row) => row.goods).sort()));
    }
  });
  it('buys the whole load with one signature, or none of it', () => {
    const game = trader(8_000), { load } = runTo(game, 'highport', 'occator', FUEL);
    const laden = ok(buyLoad(game, 'highport', load));
    expect(game.purse - laden.purse).toBe(loadCost(load));
    for (const row of load) expect(ownPods(laden, row.goods)).toBe(row.pods);
    expect(refusal(buyLoad({ ...game, purse: loadCost(load) - 1 }, 'highport', load))).toBeTruthy();
    expect(refusal(buyLoad({ ...game, hold: stow([], 'food', 30, 0) }, 'highport', load))).toBeTruthy();
    expect(refusal(buyLoad(game, 'highport', []))).toBeTruthy();
  });
  it('lists every port in reach, and the belt by way of Mars as a run of its own', () => {
    const runs = runsFrom(trader(8_000), 'highport', FUEL);
    expect(new Set(runs.map((r) => r.to))).toEqual(new Set(towns.highport.lanes));
    expect(runs.filter((r) => r.to === 'occator').map((r) => r.via)).toEqual([undefined, 'phobos-yard']);
    expect(halfway('highport', 'occator')).toBe('phobos-yard');
    expect(halfway('shackleton', 'phobos-yard')).toBeUndefined();
    expect(halfway('phobos-yard', 'occator')).toBeUndefined();
  });
  it('tells what a pod fetches in the ports that want it, nearest first', () => {
    const rows = fetches(trader(4_000), 'highport', 'electronics');
    expect(rows.map((r) => r.world)).toEqual(['Moon', 'Mars', 'Ceres']);
    for (const [i, row] of rows.slice(1).entries()) expect(row.price).toBeGreaterThan(rows[i].price);
    expect(rows[2].days).toBe(Math.round(windowOn('earth', 'ceres', DEC_2026)!.days));
  });
});

describe('what Pip makes of the belt', () => {
  it('names the straight run in an open window and not in a shut one, with the figures of both', () => {
    for (const purse of [8_000, 15_000]) {
      const open = beltWord(trader(purse), 'highport', FUEL)!;
      expect(open.best, String(purse)).toBe('straight');
      expect(open.text).toMatch(/Flying straight there leaves us about [\d,]+ cr, or \d+ cr a day\. By way of Mars it’s \d+ cr a day\. Good window until/);
      const shut = beltWord(trader(purse, 80), 'highport', FUEL)!;
      expect(shut.best, String(purse)).toBe('round');
      expect(shut.text).toMatch(/By way of Mars is the better run: \d+ cr a day, against \d+ straight there\. Next good window/);
    }
  });
  it('says so when no run pays, or when the purse does not reach', () => {
    expect(beltWord(trader(8_000, 260), 'highport', FUEL)).toMatchObject({ best: undefined, text: expect.stringMatching(/cost us more than it brings/) });
    expect(beltWord(trader(600), 'highport', FUEL)).toMatchObject({ best: undefined, text: expect.stringMatching(/more than we have/) });
  });
  it('speaks only where the goods for it are sold', () => {
    expect(beltWord(trader(8_000), 'shackleton', FUEL)).toBeUndefined();
  });
});

describe('the patrol line, told before she leaves', () => {
  const ask = { from: 'earth', to: 'ceres', seconds: 44 * DAY, fuelUsed: 6_000, deltaV: 0, drive: 1 };
  it('is named for a course past it, and not for one the cutters watch', () => {
    const game = { ...trader(8_000), provisions: 400, call: { ...lying('highport', 3, DEC_2026).call!, berthPaid: true }, hold: stow([], 'electronics', 10, 6_000) };
    expect(courseWarning(game, ask as never)).toMatch(/Patrols stop at 1\.9 AU\. Past it a raider finds our trail on \d+ trips? in 10\./);
    expect(trailWords(game, 'highport', 'shackleton')).toBeUndefined();
    expect(trailWords(game, 'highport', 'phobos-yard')).toBeUndefined();
  });
  it('tells a captain in the story’s first chapters that the raider is sure', () => {
    const game = lying('highport', 3, DEC_2026);
    expect(trailRisk(game, 'highport', 'occator')).toBe(1);
    expect(trailWords(game, 'highport', 'occator')).toMatch(/Expect a raider/);
    expect(trailRisk({ ...game, tally: { ...game.tally, meetings: 1 } }, 'highport', 'occator')).toBeLessThan(1);
    expect(trailRisk(leaveStory(game), 'highport', 'occator')).toBeLessThan(1);
  });
  it('rises with what is in the hold', () => {
    const game = trader(8_000);
    expect(trailRisk({ ...game, hold: stow([], 'electronics', 10, 6_000) }, 'highport', 'occator')).toBeGreaterThan(trailRisk(game, 'highport', 'occator'));
  });
});
