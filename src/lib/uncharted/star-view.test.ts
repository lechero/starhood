import { describe, expect, it } from 'vitest';
import { skyFigures } from '../../data/bright-sky';
import { raDecToEcliptic } from '../astro/frames';
import { LY_AU } from '../astro/constants';
import { BEYOND_ALONE, BEYOND_FROM, beyondMix } from '../../engine/beyond';
import { newGame } from './game';
import { farCard, farStops, tripTo } from './star-cards';
import { mild, nearStar, nearStars } from './star-data';
import { bubbleAu, farAt, farBodies, farBody, farPath, farProbes, probeAt, probeAu } from './star-places';
import { bend, FAR_AU, farSay, kneeAt, lightSay, rulerAt, shareOf, SOL_AU, starStops, trueToScale } from './star-scale';
import { USUAL_JD } from './towns';

const reaches = Array.from({ length: 1200 }, (_, i) => 20 * (FAR_AU / 20) ** (i / 1199));
const far = (v: readonly number[]) => Math.hypot(...v);

describe('the scale past Sol', () => {
  it('goes on without a jump: nothing that is drawn moves more than a step of the wheel would', () => {
    for (const au of [1, 5.2, 30, 120, 2000, 50_000, 4.24 * LY_AU]) for (let i = 1; i < reaches.length; i++) {
      const a = shareOf(au, reaches[i - 1]), b = shareOf(au, reaches[i]);
      // Outside the picture nobody sees it.
      if (a > 1.2) continue;
      // On the way out every distance only ever closes up.
      expect(b).toBeLessThanOrEqual(a + 1e-9);
      expect(a - b).toBeLessThan(0.03);
    }
  });
  it('is that of the solar chart up to Neptune, and true in the end', () => {
    expect(kneeAt(SOL_AU)).toBe(1);
    expect(kneeAt(SOL_AU + 0.01)).toBeCloseTo(1, 2);
    expect(trueToScale(190)).toBe(false);
    expect(trueToScale(16 * LY_AU)).toBe(true);
    expect(bend(5, 1)).toBeCloseTo(1 + Math.log(5), 9);
  });
  it('speaks of AU, then light-days, then light-years', () => {
    expect([190, 5000, 16 * LY_AU, LY_AU].map(farSay)).toEqual(['190 AU', '28.9 light-days', '16 light-years', '1 light-year']);
    expect([1, 30, 5000, 4.24 * LY_AU].map(lightSay)).toEqual(['8 min', '4 h 10 min', '28.9 days', '4.24 years']);
  });
  it('has a few round marks at every reach, apart from each other', () => {
    for (const reach of reaches.filter((r) => r >= SOL_AU)) {
      const marks = rulerAt(reach, 0.2);
      expect(marks.length).toBeGreaterThan(0);
      expect(marks.length).toBeLessThan(6);
      for (let i = 1; i < marks.length; i++) expect(marks[i].share - marks[i - 1].share).toBeGreaterThanOrEqual(0.2);
    }
  });
  it('hands the picture over in one smooth go', () => {
    expect(beyondMix(BEYOND_FROM)).toBe(0);
    expect(beyondMix(BEYOND_ALONE)).toBe(1);
    for (let au = 30; au < 90; au += 0.25) { expect(beyondMix(au + 0.25)).toBeGreaterThanOrEqual(beyondMix(au)); expect(beyondMix(au + 0.25) - beyondMix(au)).toBeLessThan(0.02); }
  });
});

describe('the stops on the rail', () => {
  const game = newGame(1);
  it('come with the reach of the captain', () => {
    expect(farStops(game, false)).toEqual([]);
    expect(farStops(game, true).map((s) => s.name)).toEqual(['Edge']);
    expect(farStops({ ...game, company: {} as never }, false).map((s) => s.name)).toEqual(['Edge', 'Cloud', 'Stars']);
  });
  it('see what they are named for', () => {
    const [edge, cloud, stars] = starStops.map((s) => s.au);
    expect(edge).toBeGreaterThan(bubbleAu([0, 0, 1]));
    expect(cloud).toBeGreaterThan(100_000);
    expect(nearStars.filter((s) => s.ly * LY_AU <= stars).length).toBeGreaterThan(45);
    expect(Math.max(...nearStars.map((s) => s.ly * LY_AU))).toBeLessThan(FAR_AU);
  });
});

describe('what stands out there', () => {
  it('keeps every world between its nearest and its farthest', () => {
    for (const body of farBodies) for (const jd of [USUAL_JD, USUAL_JD + 900, USUAL_JD + 20_000]) {
      const { a, e } = body.body.orbit as { a: number; e: number }, r = far(farAt(body, jd));
      expect(r).toBeGreaterThanOrEqual(a * (1 - e) * 0.98);
      expect(r).toBeLessThanOrEqual(a * (1 + e) * 1.02);
    }
  });
  it('begins the line of an orbit at the world itself', () => {
    for (const body of farBodies) { const [x, y, z] = farPath(body, USUAL_JD, 90), at = farAt(body, USUAL_JD); expect(Math.hypot(x - at[0], y - at[1], z - at[2])).toBeLessThan(1e-3 * far(at) + 1e-6); }
  });
  it('knows where Halley was at the end of 2023, and that it comes back in 2061', () => {
    const halley = farBody('halley')!, day = (year: number) => 2_451_545 + (year - 2000) * 365.25;
    expect(far(farAt(halley, day(2023.94)))).toBeGreaterThan(35);
    expect(far(farAt(halley, day(2061.56)))).toBeLessThan(1.2);
  });
  it('has the probes going away from us, Voyager 1 before all others and past the edge', () => {
    for (const p of farProbes) { expect(probeAu(p, USUAL_JD + 365.25) - probeAu(p, USUAL_JD)).toBeCloseTo(p.pace, 6); expect(far(probeAt(p, USUAL_JD))).toBeCloseTo(probeAu(p, USUAL_JD), 6); }
    const [first, ...rest] = [...farProbes].sort((a, b) => probeAu(b, USUAL_JD) - probeAu(a, USUAL_JD));
    expect(first.id).toBe('voyager-1');
    expect(probeAu(first, USUAL_JD)).toBeGreaterThan(bubbleAu(first.way));
    expect(rest).toHaveLength(4);
  });
  it('puts each near star at its distance, and has the nearest first', () => {
    for (const star of nearStars) expect(far(star.at) / LY_AU).toBeCloseTo(star.ly, 6);
    expect(nearStars[0].id).toBe('proxima-cen');
    expect(new Set(nearStars.map((s) => s.id)).size).toBe(nearStars.length);
    expect(nearStar('proxima-cen')!.planets.filter(mild).map((p) => p.name)).toEqual(['Proxima Centauri b']);
  });
  it('has the sky and the near stars agree where both have a star', () => {
    // The brightest stars next door are in the figures of the sky as well.
    const sky = skyFigures.flatMap((f) => f.stars);
    for (const [id, mag] of [['sirius', -1.46], ['procyon', 0.38], ['tau-ceti', 3.5]] as const) {
      const near = nearStar(id)!.at, star = sky.find((s) => Math.abs(s.mag - mag) < 0.06 && far(raDecToEcliptic(s.raDeg, s.decDeg, 1).map((x, i) => x - near[i] / far(near))) < 0.002);
      expect(star, id).toBeTruthy();
    }
  });
  it('draws every figure with links between stars it has', () => {
    expect(skyFigures.length).toBeGreaterThan(40);
    for (const f of skyFigures) for (const [a, b] of f.links) { expect(f.stars[a], f.name).toBeTruthy(); expect(f.stars[b], f.name).toBeTruthy(); expect(a).not.toBe(b); }
  });
});

describe('the cards', () => {
  const game = newGame(1);
  it('has something to say of everything that has a name', () => {
    for (const id of ['sun', 'kuiper', 'bubble', 'oort', ...nearStars.map((s) => s.id), ...farBodies.filter((b) => b.kind !== 'inner').map((b) => b.id), ...farProbes.map((p) => p.id)]) {
      const card = farCard(game, id, USUAL_JD, [1, 0, 0]);
      expect(card, id).toBeTruthy();
      expect(card!.rows.length).toBeGreaterThan(1);
      expect(JSON.stringify(card)).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect(farCard(game, 'own-probe', USUAL_JD, [1, 0, 0])).toBeUndefined();
  });
  it('tells how long it takes with the best engine we own, and it is always thousands of years', () => {
    const trip = tripTo(game, 4.244 * LY_AU), better = tripTo({ ...game, engines: { owned: ['twins', 'torch'], fitted: 'twins' } as never }, 4.244 * LY_AU);
    expect(trip.years).toBeGreaterThan(1000);
    expect(better.years).toBeLessThan(trip.years);
    expect(better.engine).not.toBe(trip.engine);
    expect(better.years).toBeGreaterThan(1000);
  });
});
