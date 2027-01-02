import { describe, expect, it } from 'vitest';
import { reachIds } from '../flight/belt-reaches';
import { BELT_EPOCH, beltSwarm, clusterMarks, coverWord, farPorts, farSwarm, gapAt, gaps, isBeltPlace, isFarPlace, levelsFor, partOf, seenKm, standAt, standFor, surveyed, swarmAt } from './belt-chart';
import { farTownIds } from './types';
import { clustersAt } from './belt-scout';
import { newGame } from './game';
import { longitude, placeAu } from './legs';
import { USUAL_JD } from './towns';

const jupiter = (longitude('jupiter', BELT_EPOCH) * Math.PI) / 180;
const swarm = beltSwarm(20_000, jupiter);
const turn = (a: number) => Math.abs(((a % 360) + 540) % 360 - 180);
const axis = (n: number) => swarm.shape[n * 4];

describe('the cloud of the belt', () => {
  it('leaves the gaps Jupiter keeps clear', () => {
    const count = (from: number, to: number) => { let n = 0; for (let i = 0; i < swarm.count; i++) if (axis(i) > from && axis(i) < to) n++; return n / (to - from); };
    for (const gap of gaps.filter((g) => g.at > 2.2 && g.at < 3.2)) {
      const inside = count(gap.at - gap.wide * 0.5, gap.at + gap.wide * 0.5), beside = (count(gap.at - gap.wide * 4, gap.at - gap.wide * 2) + count(gap.at + gap.wide * 2, gap.at + gap.wide * 4)) / 2;
      expect(inside, gap.name).toBeLessThan(beside * 0.55);
      expect(gapAt(gap.at), gap.name).toBeLessThan(0.3);
    }
    expect(gapAt(2.7)).toBeGreaterThan(0.9);
  });
  it('puts each gap where the periods fit', () => {
    for (const gap of gaps) {
      const [p, q] = gap.name.split(':').map(Number);
      expect(5.204 * (q / p) ** (2 / 3), gap.name).toBeCloseTo(gap.at, 1);
    }
  });
  it('goes round by Kepler’s third law, and comes back to where it was', () => {
    for (let n = 0; n < swarm.count; n += 997) {
      const period = 365.256898 * axis(n) ** 1.5, now = swarmAt(swarm, n, BELT_EPOCH + 50), then = swarmAt(swarm, n, BELT_EPOCH + 50 + period);
      for (let k = 0; k < 3; k++) expect(then[k], String(n)).toBeCloseTo(now[k], 2);
      const r = Math.hypot(...now), e = swarm.shape[n * 4 + 1];
      expect(r).toBeGreaterThan(axis(n) * (1 - e) - 0.01);
      expect(r).toBeLessThan(axis(n) * (1 + e) + 0.01);
    }
  });
  it('has Trojans on both sides of Jupiter', () => {
    const sides = { ahead: 0, behind: 0 };
    for (let n = 0; n < swarm.count; n++) {
      if (axis(n) < 4.9) continue;
      const [x, y] = swarmAt(swarm, n, BELT_EPOCH), off = ((((Math.atan2(y, x) - jupiter) * 180) / Math.PI) % 360 + 540) % 360 - 180;
      expect(turn(Math.abs(off) - 60), String(n)).toBeLessThan(45);
      sides[off > 0 ? 'ahead' : 'behind']++;
    }
    expect(sides.ahead).toBeGreaterThan(50);
    expect(sides.behind).toBeGreaterThan(50);
  });
  it('is the same every time', () => {
    expect(beltSwarm(500, jupiter).shape).toEqual(beltSwarm(500, jupiter).shape);
  });
});

describe('the chart over it', () => {
  const game = { ...newGame(7, USUAL_JD), world: 'ceres' };
  it('shows twelve stretches, and the one round Ceres as known', () => {
    const cover = surveyed(game);
    expect(cover).toHaveLength(12);
    expect(cover[0]).toBe(1);
    for (const share of cover) { expect(share).toBeGreaterThanOrEqual(0); expect(share).toBeLessThanOrEqual(1); }
    expect(Math.min(...cover)).toBeLessThan(0.2);
    expect(coverWord(0)).not.toBe(coverWord(1));
  });
  it('marks what is known at a reach, and nothing that is not', () => {
    for (const reach of reachIds) {
      const marks = clusterMarks(game, reach, USUAL_JD), known = clustersAt(game, reach).filter((c) => c.state === 'chart' || c.state === 'contact');
      expect(marks.map((m) => m.id).sort(), reach).toEqual(known.map((c) => c.id).sort());
      for (const m of marks) expect(Math.hypot(...m.off), m.id).toBeLessThan(0.002);
    }
  });
  it('keeps the reaches on the orbit of Ceres, and opposite means opposite', () => {
    const angle = (id: string) => { const [x, y] = placeAu(id, USUAL_JD); return (Math.atan2(y, x) * 180) / Math.PI; };
    expect(turn(angle('far-side') - angle('ceres'))).toBeGreaterThan(165);
    expect(isBeltPlace('far-side')).toBe(true);
    expect(isBeltPlace('mars')).toBe(false);
  });
});

it('counts each step of the picture in kilometres, the way the zoom rail does', () => {
  const game = newGame(7, USUAL_JD);
  for (const reach of reachIds) {
    const marks = clusterMarks(game, reach, USUAL_JD), [close, arm, belt] = (['reach', 'arm', 'belt'] as const).map((level) => standAt(level, marks));
    expect(close, reach).toBeLessThan(arm / 1000);
    expect(arm, reach).toBeLessThan(belt);
    // Every cluster is inside the edge of the picture.
    for (const c of marks) expect(Math.hypot(...c.off) * 149_597_870.7, c.id).toBeLessThan(seenKm(close));
    for (const stand of [close, arm, belt]) expect(standFor(seenKm(stand)) / stand).toBeCloseTo(1, 9);
  }
});

describe('the picture past Neptune', () => {
  const neptune = (longitude('neptune', BELT_EPOCH) * Math.PI) / 180, far = farSwarm(12_000, neptune);
  it('keeps the ones in step with Neptune well away from it when they come in', () => {
    let near = 0;
    for (let n = 0; n < far.count; n++) {
      if (far.shape[n * 4] > 39.9) continue;
      const [x, y] = swarmAt(far, n, BELT_EPOCH);
      if (Math.hypot(x, y) > 32.5) continue;
      near++;
      expect(turn(((Math.atan2(y, x) - neptune) * 180) / Math.PI), String(n)).toBeGreaterThan(30);
    }
    expect(near).toBeGreaterThan(40);
  });
  it('ends at 48 AU for all but the ones that were thrown out', () => {
    let quiet = 0, past = 0;
    for (let n = 0; n < far.count; n++) { const a = far.shape[n * 4]; if (a > 42.4 && a < 47.4) quiet++; if (a > 48 && a < 53) past++; }
    expect(past).toBeLessThan(quiet / 8);
  });
  it('is a stop of its own only for somebody who has business there', () => {
    expect(levelsFor('ahead', false)).toEqual(['reach', 'arm', 'belt']);
    expect(levelsFor('ahead', true)).toEqual(['reach', 'arm', 'belt', 'far']);
    expect(levelsFor('kuiper', true)).toEqual(['reach', 'arm', 'far']);
    expect(levelsFor('comet', false)).toEqual(['arm', 'belt']);
    expect(levelsFor('port', true)).toEqual(['belt', 'far']);
  });
  it('has every port past the belt on it, beside the light of its planet', () => {
    expect(Object.keys(farPorts).sort()).toEqual([...farTownIds].sort());
    for (const id of farTownIds) {
      const [x, y, z] = placeAu(id, USUAL_JD), [u, v, w] = placeAu(farPorts[id], USUAL_JD);
      // A hundredth of the picture at most.
      expect(Math.hypot(x - u, y - v, z - w), id).toBeLessThan(0.05);
      expect(partOf(id)).toBe('port');
      // Jupiter is in the picture of the belt already.
      expect(isFarPlace(id), id).toBe(id !== 'callisto');
    }
    expect(partOf('ceres')).toBeUndefined();
  });
});
