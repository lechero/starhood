import { expect, test } from 'vitest';
import { coast, nextPass, ownWay, spell, tickTime, trackAbout, type Fix } from './plot-motion';
import { PLOT_LIMIT_KM } from './plot-ruler';

const EARTH = 398_600;
/** A ship on a round course in the plane, `turn` radians on. */
const circle = (radius: number, turn: number, way = 1): Fix => {
  const v = way * Math.sqrt(EARTH / radius);
  return {
    at: [radius * Math.cos(turn), radius * Math.sin(turn), 0],
    velocity: [-v * Math.sin(turn), v * Math.cos(turn), 0],
  };
};

test('a ship that coasts stays on her round course', () => {
  const radius = 14_000;
  const period = 2 * Math.PI * Math.sqrt(radius ** 3 / EARTH);
  const way = coast(circle(radius, 0), EARTH, period, 72);
  expect(way).toHaveLength(73);
  for (const p of way) expect(Math.abs(Math.hypot(...p) / radius - 1)).toBeLessThan(0.01);
  expect(way.at(-1)![0]).toBeGreaterThan(radius * 0.98);
});

test('it finds the next time a ship on the other way round comes past', () => {
  const own = circle(14_000, 0);
  const pass = nextPass(ownWay(own, EARTH), circle(14_500, 2, -1))!;
  // They share the two radians between them, each at her own pace.
  const rate = (r: number) => Math.sqrt(EARTH / r ** 3);
  expect(pass.seconds).toBeCloseTo(2 / (rate(14_000) + rate(14_500)), -2);
  expect(pass.km).toBeGreaterThan(300);
  expect(pass.km).toBeLessThan(700);
});

test('a ship that keeps her place beside her, or draws off, has no pass to tell', () => {
  const way = ownWay(circle(14_000, 0), EARTH);
  expect(nextPass(way, circle(14_000, 0.3))).toBeUndefined();
  expect(nextPass(ownWay({ at: [0, 0, 0], velocity: [0, 0, 0] }, 0), { at: [900, 0, 0], velocity: [2, 0, 0] })).toBeUndefined();
});

test('the line ahead starts at the mark, and is short for a ship that keeps her place', () => {
  const own = circle(14_000, 0);
  const beside = trackAbout(own, circle(14_000, 0.05), EARTH, 600);
  const meeting = trackAbout(own, circle(14_000, 0.05, -1), EARTH, 600);
  const length = (points: number[][]) => Math.hypot(...points.at(-1)!.map((x, i) => x - points[0][i]));
  expect(beside.ahead[0]).toEqual(beside.behind[0]);
  expect(length(beside.ahead)).toBeLessThan(length(meeting.ahead) / 10);
  // Behind her is where she comes from.
  const [x, y] = meeting.ahead[0];
  const [ahead, behind] = [meeting.ahead.at(-1)!, meeting.behind.at(-1)!];
  expect((ahead[0] - x) * (behind[0] - x) + (ahead[1] - y) * (behind[1] - y)).toBeLessThan(0);
});

test('the time a line stands for grows with the plot, and is written short', () => {
  let last = 0;
  for (let reach = 50; reach < 4 * PLOT_LIMIT_KM; reach *= 1.3) {
    expect(tickTime(reach)).toBeGreaterThanOrEqual(last);
    last = tickTime(reach);
  }
  expect([40, 600, 2 * 3600, 3 * 86_400].map(spell)).toEqual(['40 s', '10 min', '2 h', '3 days']);
});
