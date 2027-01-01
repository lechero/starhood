import { describe, expect, it } from 'vitest';
import { farHold, massOf, newGame } from './game';
import { stow } from './goods';
import { burnOf, leg, paced, thereAndBack } from './legs';
import { lay } from './planner';
import { DEC_2026 } from './test-kit';
import { typicalBurn, typicalDays } from './towns';
import { DAY } from './types';

const loaded = { ...newGame(1), hold: stow([], 'food', 20, 0) };

describe('U4: a crossing on a date, before the planner is asked', () => {
  it('gives the planner’s days, and its burn within a part in eight', () => {
    for (const [from, to] of [['moon', 'mars'], ['mars', 'ceres'], ['ceres', 'vesta'], ['earth', 'ceres']] as const)
      for (const jd of [DEC_2026, DEC_2026 + 200, DEC_2026 + 520, DEC_2026 + 900]) {
        const course = lay(from, to, jd, 1, loaded);
        if (typeof course === 'string') continue;
        const days = (course.arrival - course.departure) / DAY;
        const est = leg(from, to, jd, 1);
        expect(est.days / days, from + '>' + to + ' days on ' + jd).toBeGreaterThan(0.99);
        expect(est.days / days).toBeLessThan(1.01);
        const burn = burnOf(est.deltaV, massOf(loaded));
        expect(burn / course.fuelUsed, from + '>' + to + ' burn on ' + jd).toBeGreaterThan(0.85);
        expect(burn / course.fuelUsed).toBeLessThan(1.15);
      }
  }, 60_000);
  it('burns a third more at 3 G than at 1 G: a full tank that is refused one flies the other', () => {
    // Mars to Ceres at 1.35 AU, with the 3 g drive, the builder's 12 t tank and a part load.
    const jd = 2_461_423.5;
    const game = { ...loaded, upgrades: { drive: 3 as const } };
    const fast = lay('mars', 'ceres', jd, 3, game);
    const [, need, have] = /^Insufficient fuel\. Need ([\d.]+) km\/s Δv, have ([\d.]+)\.$/.exec(String(fast)) ?? [];
    expect(+need, String(fast)).toBeGreaterThan(+have);
    const careful = lay('mars', 'ceres', jd, 1, game);
    if (typeof careful === 'string') throw new Error(careful);
    expect(careful.fuelUsed).toBeLessThan(9_600);
  });
  it('weighs a crossing that has to be over in a given time', () => {
    const jd = 2_461_423.5, days = (n: number) => paced('mars', 'ceres', jd, n * DAY, 1)!;
    // Longer is cheaper, down to the speed the two worlds differ in.
    expect(days(25)).toBeGreaterThan(days(37));
    expect(days(37)).toBeGreaterThan(days(60));
    // At the planner's own length it agrees with the planner's own estimate.
    const usual = leg('mars', 'ceres', jd, 1);
    expect(days(usual.days) / usual.deltaV).toBeGreaterThan(0.85);
    expect(days(usual.days) / usual.deltaV).toBeLessThan(1.15);
    // No engine crosses in an hour.
    expect(paced('mars', 'ceres', jd, 3600, 1)).toBeUndefined();
  });
  it('follows the calendar: the same crossing is three times as long in a bad month', () => {
    const days = Array.from({ length: 74 }, (_, i) => leg('mars', 'ceres', DEC_2026 + i * 15).days);
    expect(Math.min(...days)).toBeGreaterThan(30);
    expect(Math.min(...days)).toBeLessThan(40);
    expect(Math.max(...days)).toBeGreaterThan(100);
    // Her store room at the start holds every crossing between the four ports on every date.
    expect(Math.max(...days)).toBeLessThan(120);
    const moon = Array.from({ length: 74 }, (_, i) => leg('moon', 'mars', DEC_2026 + i * 15).days);
    expect(Math.max(...moon)).toBeLessThan(70);
  });
  it('is what a port’s board reckons with once the game knows the date', () => {
    const game = { epoch: DEC_2026, at: 0 };
    expect(typicalDays('shackleton', 'phobos-yard', game)).toBeCloseTo(26.1, 0);
    expect(typicalDays('phobos-yard', 'occator', game)).toBeCloseTo(34, 0);
    expect(typicalDays('phobos-yard', 'occator', { epoch: DEC_2026, at: 400 * DAY })).toBeGreaterThan(80);
    expect(typicalBurn('phobos-yard', 'occator', game)).toBeGreaterThan(0.6);
    expect(typicalBurn('phobos-yard', 'occator', game)).toBeLessThan(0.85);
    // Without a date the board shows a usual crossing: the one of the day the page went up.
    expect(typicalDays('shackleton', 'phobos-yard')).toBe(26);
    expect(typicalDays('highport', 'highport', game)).toBe(0);
  });
  it('refuses a world with no port unless she can carry the way back', () => {
    const game = { ...newGame(1), fuel: 12_000 };
    const mass = massOf(game);
    const out = burnOf(126, mass, 12_000);
    expect(thereAndBack(out, 12_000, mass).short).toBeGreaterThan(0);
    expect(farHold(game, { from: 'ceres', to: 'jupiter', seconds: 30 * DAY, fuelKg: out })).toMatch(/No port at Jupiter: she carries fuel for the way back too, and is \d+\.\d\st short of it\./);
    expect(farHold(game, { from: 'ceres', to: 'jupiter', seconds: 77 * DAY, fuelKg: out })).toMatch(/stores for the way back too\. 154 days/);
    // A port sells fuel and stores: nothing is asked for the way back. Vesta has one now.
    expect(farHold(game, { from: 'ceres', to: 'vesta', seconds: 77 * DAY, fuelKg: out })).toBeUndefined();
    expect(farHold(game, { from: 'mars', to: 'ceres', seconds: 77 * DAY, fuelKg: out })).toBeUndefined();
    // Tier 3 tanks and a second store module carry her to a world with no port and home.
    const fitted = { ...game, upgrades: { tanks: 3 as const, provisions: 2 as const }, fuel: 22_000 };
    const far = burnOf(126, massOf(fitted), 22_000);
    expect(farHold(fitted, { from: 'ceres', to: 'jupiter', seconds: 77 * DAY, fuelKg: far })).toBeUndefined();
  });
});
