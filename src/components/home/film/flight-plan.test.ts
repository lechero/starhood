import { describe, expect, it } from 'vitest';

import { chapters, labels } from './chapters';
import {
  ALIKE,
  backToFront,
  beatAt,
  CLAIM,
  FADED,
  filmAt,
  follow,
  homeward,
  LAST,
  length,
  outsetIn,
  OVER,
  paced,
  PHOBOS,
  PORT,
  sayDelay,
  sayDistance,
  type V3,
  WORLDS,
} from './flight-plan';
import { BERTH } from '../highport/dock-plan';
import { POINTS } from '../windfall/points';

const STEPS = 2000;
const beats = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * LAST);
const apart = (a: V3, b: V3) => length([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
/** Half of Windfall, from her middle to her nose. */
const HALF = 12;

describe('the film of the first voyage', () => {
  it('never puts the camera or Windfall inside a world or a rock', () => {
    const solid = [
      ...WORLDS.map((world) => ({ ...world, name: world.name as string })),
      { name: 'phobos', ...PHOBOS, from: 4.9, to: 7.8 },
      { name: 'port', ...PORT, r: 6, from: 2.9, to: 5.9 },
      { name: 'claim', ...CLAIM, from: 6.5, to: LAST },
    ];
    for (const beat of beats) {
      const { eye, ship } = filmAt(beat);
      for (const { name, at, r, from, to } of solid) {
        if (beat < from || beat > to) continue;
        expect(apart(eye, at), `camera and ${name} at ${beat}`).toBeGreaterThan(r + 1);
        expect(apart(ship, at), `Windfall and ${name} at ${beat}`).toBeGreaterThan(r + HALF);
      }
    }
  });

  it('paints the worlds from back to front', () => {
    const hits = (eye: V3, d: V3, { at, r }: { at: V3; r: number }) => {
      const to = at.map((v, i) => v - eye[i]),
        b = to[0] * d[0] + to[1] * d[1] + to[2] * d[2];
      const inside = b * b - (to[0] ** 2 + to[1] ** 2 + to[2] ** 2 - r * r);
      return b > 0 && inside > 0 ? b - Math.sqrt(inside) : undefined;
    };
    let both = 0;
    for (const beat of beats) {
      const { eye } = filmAt(beat);
      const seen = WORLDS.filter((world) => beat > world.from && beat < world.to);
      const order = backToFront(eye, seen);
      for (const world of seen)
        for (let i = 0; i < 60; i++) {
          // A line of sight to somewhere on this world, on all sides and out to its edge.
          const out = Math.sqrt((i + 0.5) / 60) * world.r,
            turn = i * 2.39996;
          const to = world.at.map((v, k) => v - eye[k]) as unknown as V3,
            far = length(to);
          const f = to.map((v) => v / far),
            side = [f[2], 0, -f[0]].map((v) => v / Math.hypot(f[0], f[2])),
            up = [f[1] * side[2] - f[2] * side[1], f[2] * side[0] - f[0] * side[2], f[0] * side[1] - f[1] * side[0]];
          const aim = to.map((v, k) => v + (side[k] * Math.cos(turn) + up[k] * Math.sin(turn)) * out) as unknown as V3,
            d = aim.map((v) => v / length(aim)) as unknown as V3;
          const met = order
            .map((globe) => ({ name: globe.name, at: hits(eye, d, globe) }))
            .filter((m) => m.at !== undefined);
          if (met.length < 2) continue;
          both++;
          const nearest = met.reduce((a, b) => (a.at! < b.at! ? a : b));
          expect(met.at(-1)!.name, `on top at ${beat}`).toBe(nearest.name);
        }
    }
    // The Earth does stand behind the Moon for a while.
    expect(both).toBeGreaterThan(100);
  });

  it('keeps the camera out of Windfall', () => {
    for (const beat of beats) {
      const { eye, ship } = filmAt(beat);
      // She is five units high.
      if (Math.abs(eye[2] - ship[2]) < HALF && Math.abs(eye[0] - ship[0]) < 3)
        expect(Math.abs(eye[1] - ship[1]), `at ${beat}`).toBeGreaterThan(2.5);
    }
  });

  it('sees Windfall just as the dock does until the dock has faded away', () => {
    expect(OVER).toBeLessThan(FADED);
    expect(FADED).toBeLessThanOrEqual(ALIKE);
    const side = (beat: number) => {
      const { eye, ship, aim, yaw, bank, lens, roll } = filmAt(beat);
      return [...ship.map((v, i) => v - eye[i]), ...aim.map((v, i) => v - eye[i]), yaw, bank, lens, roll];
    };
    const first = side(0);
    for (const beat of beats.filter((b) => b <= FADED))
      side(beat).forEach((v, i) => expect(v, `${i} at ${beat}`).toBeCloseTo(first[i], 3));
    // The camera is on her port side, turned as far as she lies in her berth.
    const { eye, ship } = filmAt(0);
    expect(Math.atan2(ship[0] - eye[0], eye[2] - ship[2])).toBeCloseTo(Math.PI / 2 + BERTH.yaw, 5);
  });

  it.each([
    [320, 568],
    [390, 664],
    [844, 390],
    [1024, 768],
    [1440, 900],
    [2560, 1080],
  ])('has all of her in the picture when she leaves: %i × %i', (wide, high) => {
    const { x, y, size } = outsetIn(wide, high);
    expect(x).toBeCloseTo(wide / 2, 3);
    // A little under the middle, clear of the title.
    expect(y / high).toBeGreaterThan(0.5);
    expect(y / high).toBeLessThan(0.66);
    const long = (2 * HALF * size) / wide;
    expect(long).toBeLessThan(0.97);
    expect(long * wide).toBeGreaterThan(Math.min(wide * 0.5, high * 0.5));
  });

  it('never cuts: the view turns and moves without a jump', () => {
    let before = filmAt(0);
    for (const beat of beats.slice(1)) {
      const shot = filmAt(beat);
      const look = (s: typeof shot): V3 => {
        const d = apart(s.aim, s.eye);
        return [(s.aim[0] - s.eye[0]) / d, (s.aim[1] - s.eye[1]) / d, (s.aim[2] - s.eye[2]) / d];
      };
      const a = look(before),
        b = look(shot);
      const turned = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * (180 / Math.PI);
      expect(turned, `degrees at ${beat}`).toBeLessThan(3);
      expect(Math.abs(shot.lens - before.lens), `lens at ${beat}`).toBeLessThan(1);
      expect(Math.abs(shot.roll - before.roll), `roll at ${beat}`).toBeLessThan(0.03);
      before = shot;
    }
  });

  it('takes Windfall further out all the time, and turns her round to brake for Mars', () => {
    let last = Infinity;
    for (const beat of beats.filter((b) => b <= 8)) {
      const { ship } = filmAt(beat);
      expect(ship[2], `at ${beat}`).toBeLessThanOrEqual(last + 1e-6);
      last = ship[2];
    }
    expect(filmAt(5).yaw).toBeCloseTo(0, 5);
    expect(filmAt(6).yaw).toBeCloseTo(Math.PI, 5);
    expect(filmAt(6).thrust).toBeGreaterThan(0.2);
  });

  it('has a chapter at each world, two beats apart', () => {
    expect(chapters.map((chapter) => chapter.id)).toEqual(WORLDS.map((world) => world.name));
    expect(chapters.map((chapter) => chapter.beat)).toEqual([2, 4, 6, 8]);
    for (const { id, beat } of chapters) {
      const world = WORLDS.find((w) => w.name === id)!;
      expect(world.from).toBeLessThan(beat);
      expect(world.to).toBeGreaterThan(beat + 1);
    }
    for (const label of labels) expect(POINTS[label.at]).toHaveLength(3);
  });
});

describe('the flight log', () => {
  it('says how far home is at each port', () => {
    expect([2.5, 4.5, 6.5, 8.5].map((beat) => sayDistance(homeward(beat)))).toEqual([
      '400 km',
      '384,400 km',
      '225 million km',
      '428 million km',
    ]);
    expect([2.5, 4.5, 6.5, 8.5].map((beat) => sayDelay(homeward(beat)))).toEqual([
      'no delay',
      '1.3 s',
      '12 min 31 s',
      '23 min 48 s',
    ]);
  });
  it('rounds without strange times', () => {
    expect(sayDelay(299_792.458 * 119.7)).toBe('2 min 00 s');
    expect(sayDistance(1_234_567)).toBe('1.2 million km');
    expect(sayDistance(12_345)).toBe('12,300 km');
  });
});

describe('winding the film', () => {
  it('goes through every mark, and past none of them', () => {
    const marks = [
      [0, 0],
      [1, 4],
      [2, 4],
      [3, 1],
    ] as const;
    for (const [at, value] of marks) expect(follow(marks, at)).toBeCloseTo(value, 9);
    for (let x = -1; x < 5; x += 0.01) {
      expect(follow(marks, x)).toBeGreaterThanOrEqual(-1e-9);
      expect(follow(marks, x)).toBeLessThanOrEqual(4 + 1e-9);
    }
  });
  it('reads the beat from the place on the page', () => {
    const anchors = [
      [0, 0],
      [600, 1],
      [1400, 2],
      [1400, 3],
    ] as const;
    expect([-50, 0, 600, 1400, 9000].map((y) => beatAt(anchors, y))).toEqual([0, 0, 1, 3, 3]);
    expect(beatAt([], 100)).toBe(0);
  });

  it('gives the busy moments between two chapters more of the page', () => {
    // As a page of 1000 pixels high has them.
    const page = paced([
      [0, 0],
      [900, 1],
      [2060, 2],
      [2960, 3],
      [4700, 4],
      [5600, 5],
      [7340, 6],
      [8240, 7],
      [9980, 8],
      [10880, 9],
      [13800, 10],
      [15000, LAST],
    ]);
    const where = (beat: number) => {
      let y = 0;
      while (beatAt(page, y) < beat) y++;
      return y;
    };
    // The camera goes by the whole ship, and a hand can follow.
    expect(where(7.76) - where(7.62)).toBeGreaterThan(420);
    // Nothing else is moved: the chapters stand where the page has them.
    expect(beatAt(page, 2060)).toBe(2);
    expect(beatAt(page, 9980)).toBe(8);
    for (let y = 1; y < 15000; y += 1) {
      const pace = (beatAt(page, y + 1) - beatAt(page, y)) * 1000;
      expect(pace, `at ${y}`).toBeGreaterThan(0.15);
      expect(pace, `at ${y}`).toBeLessThan(1.9);
    }
  });
  it('changes pace gently between a chapter and the way to the next', () => {
    const anchors = [
      [0, 0],
      [600, 1],
      [2000, 2],
      [2700, 3],
      [4300, 4],
      [4800, 5],
    ] as const;
    const pace = (y: number) => (beatAt(anchors, y + 1) - beatAt(anchors, y)) * 1000;
    for (let y = 1; y < 4790; y++) {
      expect(pace(y), `at ${y}`).toBeGreaterThan(0);
      expect(Math.abs(pace(y) - pace(y - 1)), `at ${y}`).toBeLessThan(0.02);
    }
    // It sets off with the page, and not after it.
    expect(beatAt(anchors, 30)).toBeGreaterThan(0.04);
  });
});
