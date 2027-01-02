import { describe, expect, it } from 'vitest';
import { arrivalShot, farArrivals, farLandfall, shotBefore } from './far-arrivals';
import { lying } from './test-kit';
import { farTownIds, type Game } from './types';

describe('the first time at a far port', () => {
  it('has a few words for each of the five, short enough for a phone', () => {
    expect(Object.keys(farArrivals).sort()).toEqual([...farTownIds].sort());
    for (const { over, lines, pip } of Object.values(farArrivals)) {
      for (const line of [over, ...lines, pip]) {
        expect(line.length, line).toBeLessThanOrEqual(140);
        expect(line, line).not.toMatch(/'| {2}|—/);
      }
    }
    expect(new Set(Object.values(farArrivals).flatMap((a) => [...a.lines, a.pip])).size).toBe(15);
  });
  it('is shown once, and only beyond the belt', () => {
    const there: Game = lying('callisto');
    const before: Game = { ...there, call: undefined, tally: { ...there.tally, visited: [] } };
    expect(farLandfall(before, there)).toBe('callisto');
    expect(farLandfall({ ...before, tally: { ...before.tally, visited: ['callisto'] } }, there)).toBeUndefined();
    const home = lying('highport');
    expect(farLandfall({ ...home, call: undefined, tally: { ...home.tally, visited: [] } }, home)).toBeUndefined();
    expect(farLandfall(undefined, there)).toBeUndefined();
  });
  it('turns to the world and then to its planet, and never goes round to the side of the station', () => {
    // Where the two stood from the ship when a flight came in at the main berth of each, fore, port and up.
    const lay = {
      callisto: [[0, 1, -0.027], [0.891, -0.454, 0.013], 27.7],
      titan: [[0, 1, 0.004], [0.657, 0.754, 0.008], 27.7],
      titania: [[0, -0.167, -0.986], [-0.981, -0.031, -0.192], 27.7],
      triton: [[0, -0.985, 0.173], [0.899, 0.397, 0.182], 27.7],
      pluto: [[0, -0.413, -0.911], undefined, 27.7],
    } as const;
    const sees = (shot: { frames: readonly { round: number; rise: number }[] }, way: readonly [number, number, number]) => shot.frames.some(({ round, rise }) => {
      const r = (round * Math.PI) / 180, u = (rise * Math.PI) / 180;
      const look = [-Math.cos(u) * Math.cos(r), -Math.cos(u) * Math.sin(r), -Math.sin(u)];
      return Math.acos(look.reduce((n, x, i) => n + x * way[i], 0)) < (27.7 + 9) * (Math.PI / 180);
    });
    for (const [town, [world, planet, half]] of Object.entries(lay)) {
      const shot = shotBefore(world, half, planet);
      for (const { round, t } of shot.frames) expect(Math.sin((round * Math.PI) / 180), town + ' at ' + t).toBeLessThan(0.02);
      expect(shot.frames.map(({ t }) => t)).toEqual(shot.frames.map(({ t }) => t).sort((a, b) => a - b));
      // At Triton the moon lies on her free side, where only the station could look at both.
      if (town !== 'triton') expect(sees(shot, world), town).toBe(true);
      if (planet && town !== 'callisto') expect(shot.frames, town).toHaveLength(4);
    }
    expect(shotBefore([0, -1, 0], 30)).toBe(arrivalShot);
  });
});
