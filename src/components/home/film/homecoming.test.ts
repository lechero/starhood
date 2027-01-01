import { describe, expect, it } from 'vitest';

import { LAST, type V3 } from './flight-plan';
import { AT_REST, homecoming, RIM, SETS_OFF, type Stage } from './homecoming';

/** The last picture on a few screens, as the page lays it out. */
const screen = (
  wide: number,
  high: number,
  star: [number, number, number],
  berth: [number, number, number, number],
): Stage => ({
  half: high / 2,
  side: wide / 2,
  focal: high * 0.9,
  star: { x: star[0], y: star[1], scale: star[2] / 244 },
  berth: { x: berth[0], y: berth[1], wide: berth[2], high: berth[3] },
});
const screens: [string, Stage][] = [
  ['desktop', screen(1440, 900, [0, -310, 243], [0, 180, 760, 330])],
  ['phone', screen(390, 664, [0, -230, 179], [0, 170, 343, 190])],
  ['small phone', screen(320, 568, [0, -200, 153], [0, 180, 281, 110])],
  ['phone on its side', screen(844, 390, [-202, -95, 132], [203, -16, 388, 234])],
];
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const steps = Array.from({ length: 401 }, (_, i) => i / 400);

describe.each(screens)('the way home on a %s', (_, stage) => {
  const home = homecoming(stage);
  const seen = ([x, y, z]: V3) => [(x / -z) * stage.focal, (-y / -z) * stage.focal] as const;

  it('starts at the badge and ends in her berth', () => {
    const [x, y] = seen(home.at(0));
    expect(Math.hypot(x - stage.star.x, y - stage.star.y)).toBeLessThan(150 * stage.star.scale);
    const [u, v] = seen(home.at(1));
    expect(u).toBeCloseTo(stage.berth.x, 3);
    expect(v).toBeCloseTo(stage.berth.y, 3);
  });

  it('stays in front of the eye, comes nearer, and never jumps', () => {
    const way = steps.map(home.at);
    for (const p of way) expect(p[2]).toBeLessThan(-8);
    expect(-way[400][2]).toBeLessThan(-way[0][2] / 2);
    for (let i = 1; i < way.length; i++) {
      // Less than a twentieth of how far off she is, in a four hundredth of the way.
      expect(gap(way[i], way[i - 1])).toBeLessThan(-way[i][2] * 0.05);
    }
  });

  it('fits into her berth', () => {
    const off = -home.at(1)[2];
    expect((23 * stage.focal) / off).toBeLessThanOrEqual(stage.berth.wide + 0.01);
    expect((11 * stage.focal) / off).toBeLessThanOrEqual(stage.berth.high + 0.01);
  });

  it('keeps her nose and her upper side square to each other', () => {
    for (const s of steps) {
      const { nose, up } = home.pose(s);
      expect(Math.hypot(...nose)).toBeCloseTo(1, 6);
      expect(Math.hypot(...up)).toBeCloseTo(1, 6);
      expect(nose[0] * up[0] + nose[1] * up[1] + nose[2] * up[2]).toBeCloseTo(0, 6);
    }
  });

  it('brings the rim of the Earth up behind her, and not into her', () => {
    const last = home.earth(LAST),
      first = home.earth(SETS_OFF);
    expect(last[1]).toBeGreaterThan(first[1]);
    expect(gap(last, home.at(1))).toBeGreaterThan(RIM.r + 24);
  });
});

it('is on her way from her first beat until she rests, before the film ends', () => {
  const home = homecoming(screens[0][1]);
  expect(home.along(SETS_OFF - 1)).toBe(0);
  expect(home.along(AT_REST)).toBe(1);
  expect(home.along(LAST)).toBe(1);
  expect(AT_REST).toBeLessThan(LAST);
  expect(home.thrust(1)).toBeLessThan(home.thrust(0.3) / 3);
});

it('has a place for her even while the page has none yet', () => {
  const home = homecoming({ ...screens[0][1], berth: { x: 0, y: 0, wide: 0, high: 0 } });
  for (const s of steps) expect(home.at(s).every(Number.isFinite)).toBe(true);
});
