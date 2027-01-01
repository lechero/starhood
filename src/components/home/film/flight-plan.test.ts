import { describe, expect, it } from 'vitest';

import { chapters, finds, labels, stops } from './chapters';
import {
  backToFront,
  beside,
  beatAt,
  BERTH,
  CLAIM,
  filmAt,
  follow,
  homeward,
  HEADING,
  LAST,
  length,
  MOONRISE,
  moonrise,
  opening,
  paced,
  OUTSET,
  PHOBOS,
  PLACES,
  PORT,
  sayDelay,
  sayDistance,
  standing,
  type V3,
  WORLDS,
} from './flight-plan';
import { POINTS } from '../windfall/points';

const STEPS = 3100;
const beats = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * LAST);
const apart = (a: V3, b: V3) => length([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
/** Half of Windfall, from her middle to her nose. */
const HALF = 12;

describe('the film of the first voyage', () => {
  it('never puts the camera or Windfall inside a world or a rock', () => {
    const solid = [
      ...PLACES.map((world) => ({ ...world, name: world.name as string })),
      { name: 'phobos', ...PHOBOS, from: 4.9, to: 7.8 },
      { name: 'port', ...PORT, r: 6, from: 2.9, to: 5.9 },
      { name: 'claim', ...CLAIM, from: 9.4, to: LAST },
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

  it('comes to Occator from the outside, and never through the station', () => {
    // It stands to port of her berth, and is 230 units long both ways. Its arm ends at her side.
    for (const beat of beats) {
      const { eye, ship } = filmAt(beat);
      if (Math.abs(ship[2] - BERTH[2]) < 230 + HALF)
        expect(ship[0], `her at ${beat}`).toBeGreaterThanOrEqual(BERTH[0] - 1e-9);
      if (Math.abs(eye[2] - BERTH[2]) < 230) expect(eye[0], `camera at ${beat}`).toBeGreaterThan(BERTH[0] + 2);
    }
    for (const beat of [8.3, 8.6, 9]) expect(filmAt(beat).ship).toEqual([...BERTH]);
  });

  it('sees Ceres again from further out, and never both at once', () => {
    const ceres = WORLDS.find((world) => world.name === 'ceres')!;
    expect(PLACES).toHaveLength(WORLDS.length + 1);
    expect(standing(ceres, 8.5)).toBe(ceres);
    expect(standing(ceres, 14.5)).toBe(PLACES.at(-1));
    expect(standing(WORLDS[0], 14.5)).toBe(WORLDS[0]);
    expect(ceres.again!.from).toBeGreaterThan(ceres.to);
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
      const seen = PLACES.filter((world) => beat > world.from && beat < world.to);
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

  it('has her come over the camera from behind, close by', () => {
    const over = beats.filter((beat) => beat < 1).map(filmAt);
    // Nothing of her is in the picture while the dock is still there.
    const ahead = ({ ship, eye, aim }: (typeof over)[number]) => {
      const to = aim.map((v, i) => v - eye[i]);
      return ship.reduce((sum, v, i) => sum + (v - eye[i]) * to[i], 0) / Math.hypot(...to);
    };
    expect(ahead(over[0])).toBeLessThan(-HALF * 3);
    expect(ahead(over.at(-1)!)).toBeGreaterThan(HALF);
    expect(over[0].eye).toEqual([...OUTSET]);
    // She goes by within a ship's height or two.
    const nearest = Math.min(...over.map(({ ship, eye }) => apart(ship, eye)));
    expect(nearest).toBeGreaterThan(4);
    expect(nearest).toBeLessThan(10);
  });

  it('flies the way her nose points', () => {
    for (const beat of beats.filter((b) => b > 0 && b < 1.1)) {
      const { ship, yaw } = filmAt(beat),
        next = filmAt(beat + 0.01).ship;
      const way = Math.atan2(ship[0] - next[0], ship[2] - next[2]);
      expect(Math.abs(way - yaw), `at ${beat}`).toBeLessThan(0.16);
    }
  });

  it('stays behind her while she flies away from the Earth', () => {
    for (const beat of beats.filter((b) => b > 1.1 && b < 1.5)) {
      const { eye, ship, yaw } = filmAt(beat);
      const course = [-Math.sin(yaw), 0, -Math.cos(yaw)],
        to = ship.map((v, i) => v - eye[i]),
        along = to.reduce((sum, v, i) => sum + v * course[i], 0);
      expect(yaw).toBe(HEADING);
      expect(along / Math.hypot(...to), `at ${beat}`).toBeGreaterThan(Math.cos(0.6));
    }
  });

  it('flies straight until the words are there, and then goes round her in one movement', () => {
    /** How far round her stern the camera is, as she sees it. */
    const side = (beat: number) => {
      const { eye, ship, yaw } = filmAt(beat);
      return Math.atan2(-(eye[0] - ship[0]), eye[2] - ship[2]) + yaw;
    };
    for (const beat of beats.filter((b) => b >= 1.3 && b <= 1.92)) {
      const { yaw, bank, roll } = filmAt(beat);
      expect(yaw).toBe(HEADING);
      expect(Math.abs(bank), `bank at ${beat}`).toBeLessThan(0.01);
      expect(Math.abs(roll), `roll at ${beat}`).toBeLessThan(0.08);
      expect(Math.abs(side(beat) - side(1.92)), `turned at ${beat}`).toBeLessThan(0.12);
    }
    // Only one way round, with no swing of the horizon in it.
    for (let beat = 1.92; beat < 2.98; beat += 0.01) {
      expect(side(beat + 0.01), `at ${beat}`).toBeGreaterThanOrEqual(side(beat) - 1e-3);
      expect(Math.abs(filmAt(beat).roll)).toBeLessThan(0.12);
    }
    // Never more than 32 degrees of sky for a turn of the wheel. Before, it was 36.
    const page = paced([
      [900, 1],
      [3400, 2],
      [4300, 3],
    ]);
    const look = (y: number) => {
      const { eye, aim } = filmAt(beatAt(page, y)),
        way = aim.map((v, i) => v - eye[i]),
        far = Math.hypot(...way);
      return way.map((v) => v / far);
    };
    for (let y = 2400; y < 4200; y += 20) {
      const to = look(y + 100);
      const turn = Math.acos(
        Math.min(
          1,
          look(y).reduce((sum, v, i) => sum + v * to[i], 0),
        ),
      );
      expect((turn * 180) / Math.PI, `at ${y}`).toBeLessThan(32);
    }
  });

  it('has the Moon come up over the rim of the Earth, next to her', () => {
    const { at, r } = WORLDS[0],
      size = Math.asin(MOONRISE.r / MOONRISE.off);
    /** How far the middle of the Moon stands over the rim, in radians. */
    const over = (beat: number) => {
      const to = at.map((v, i) => v - filmAt(beat).eye[i]),
        way = moonrise(beat);
      const off = Math.acos(to.reduce((sum, v, i) => sum + v * way[i], 0) / Math.hypot(...to));
      return off - Math.asin(r / Math.hypot(...to));
    };
    // All of it is behind the Earth at first, and nothing of it shows up by itself.
    expect(over(MOONRISE.from)).toBeLessThan(-size);
    expect(over(1.05)).toBeLessThan(-size);
    expect(over(1.4)).toBeGreaterThan(size);
    for (let beat = MOONRISE.from; beat < 1.5; beat += 0.01) expect(over(beat + 0.01)).toBeGreaterThan(over(beat));
    // Where it stands in the picture when it is up, and that it has left that before it goes.
    const seen = (beat: number, wide: number, high: number) => {
      const { eye, aim, lens } = filmAt(beat),
        look = aim.map((v, i) => v - eye[i]),
        far = Math.hypot(...look),
        flat = Math.hypot(look[0], look[2]),
        way = moonrise(beat);
      const ahead = look.reduce((sum, v, i) => sum + (v / far) * way[i], 0),
        aside = (way[0] * -look[2] + way[2] * look[0]) / flat;
      return ahead < 0 ? Infinity : aside / ahead / ((opening(lens, wide, high) * wide) / high);
    };
    for (const [wide, high] of [
      [390, 844],
      [1440, 900],
    ]) {
      expect(seen(1.5, wide, high)).toBeGreaterThan(0.2);
      expect(seen(1.5, wide, high)).toBeLessThan(0.85);
      expect(Math.abs(seen(MOONRISE.to, wide, high))).toBeGreaterThan(1.5);
    }
  });

  it('keeps her nose clear of the words in the first chapter', () => {
    for (const [wide, high] of [
      [1228, 922],
      [1440, 900],
      [1920, 1080],
    ]) {
      const words = Math.max(wide * 0.05, 24) + Math.min(wide * 0.38, 520),
        room = beside(wide, high);
      const { eye, aim, ship, lens, shift } = filmAt(2.3),
        look = aim.map((v, i) => v - eye[i]),
        far = Math.hypot(...look),
        flat = Math.hypot(look[0], look[2]);
      const nose = [ship[0] - eye[0], ship[1] - eye[1], ship[2] - HALF - eye[2]];
      const ahead = look.reduce((sum, v, i) => sum + (v / far) * nose[i], 0),
        aside = (nose[0] * -look[2] + nose[2] * look[0]) / flat;
      const half = (opening(lens, wide, high) * room.off * wide) / high;
      const x = ((aside / ahead / half + shift * room.aside + 1) * wide) / 2;
      expect(x, `${wide} × ${high}`).toBeGreaterThan(words - 4);
    }
  });

  it('has the Earth under her while the Moon comes up, and behind her once the camera is round', () => {
    const { at, r } = WORLDS[0];
    for (const beat of beats.filter((b) => (b > 1 && b < 1.6) || (b > 2.45 && b < 2.9))) {
      const { eye, aim, lens } = filmAt(beat);
      const to = at.map((v, i) => v - eye[i]),
        look = aim.map((v, i) => v - eye[i]);
      const off = Math.acos(to.reduce((sum, v, i) => sum + v * look[i], 0) / Math.hypot(...to) / Math.hypot(...look));
      // Its rim is nearer to the middle of the picture than a corner is.
      const rim = off - Math.asin(r / Math.hypot(...to)),
        corner = Math.atan(Math.tan((lens * Math.PI) / 360) * Math.hypot(1, 1.6));
      expect(rim, `at ${beat}`).toBeLessThan(corner);
    }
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
    for (const beat of beats.filter((b) => b <= LAST - 2)) {
      const { ship } = filmAt(beat);
      expect(ship[2], `at ${beat}`).toBeLessThanOrEqual(last + 1e-6);
      last = ship[2];
    }
    expect(filmAt(5).yaw).toBeCloseTo(0, 5);
    expect(filmAt(6).yaw).toBeCloseTo(Math.PI, 5);
    expect(filmAt(6).thrust).toBeGreaterThan(0.2);
  });

  it('has a chapter at each world and three in the Belt, two beats apart', () => {
    expect(chapters.map((chapter) => chapter.id)).toEqual([
      'earth',
      'moon',
      'mars',
      'ceres',
      'belt',
      'prospect',
      'claim',
    ]);
    expect(chapters.map((chapter) => chapter.beat)).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(stops.map((stop) => stop.id)).toEqual([...WORLDS.map((world) => world.name), 'belt']);
    for (const world of WORLDS) {
      const { beat } = chapters.find(({ id }) => id === world.name)!;
      expect(world.from).toBeLessThan(beat);
      // The Earth and the others stay for the whole of their chapter.
      expect(world.to).toBeGreaterThan(beat + 0.7);
    }
    for (const label of labels) expect(POINTS[label.at]).toHaveLength(3);
  });

  it('keeps the words clear of what each chapter is about', () => {
    // A positive shift has the picture to the right of the words.
    for (const { beat, side, id } of chapters)
      for (const at of [0.2, 0.5, 0.8])
        expect(filmAt(beat + at).shift, `${id} at ${at}`).toBe(side === 'left' ? 1 : -1);
  });

  it('names what she finds while its chapter is on the page', () => {
    for (const find of finds) {
      const { beat } = chapters.find(({ id }) => id === find.chapter)!;
      expect(find.from).toBeGreaterThan(beat);
      expect(find.to).toBeGreaterThan(find.from + 0.2);
      expect(find.to).toBeLessThan(beat + 1);
    }
  });
});

describe('the flight log', () => {
  it('says how far home is at each port', () => {
    expect([2.5, 4.5, 6.5, 8.5, 14.5].map((beat) => sayDistance(homeward(beat)))).toEqual([
      '400 km',
      '384,400 km',
      '225 million km',
      '414 million km',
      '428 million km',
    ]);
    expect([2.5, 4.5, 6.5, 8.5, 14.5].map((beat) => sayDelay(homeward(beat)))).toEqual([
      'no delay',
      '1.3 s',
      '12 min 31 s',
      '23 min 01 s',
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
      [3400, 2],
      [4300, 3],
      [6040, 4],
      [6940, 5],
      [8680, 6],
      [9580, 7],
      [11320, 8],
      [12220, 9],
      [13960, 10],
      [14860, 11],
      [16600, 12],
      [18500, 13],
      [20240, 14],
      [21140, 15],
      [24060, 16],
      [25260, LAST],
    ]);
    const where = (beat: number) => {
      let y = 0;
      while (beatAt(page, y) < beat) y++;
      return y;
    };
    // The camera goes by the whole ship, and a hand can follow.
    expect(where(11.76) - where(11.62)).toBeGreaterThan(420);
    // She leaves the Earth slowly: the Moon has more than a whole window to come up in.
    expect(where(1.5) - where(1.1)).toBeGreaterThan(1000);
    // Nothing else is moved: the chapters stand where the page has them.
    expect(beatAt(page, 3400)).toBe(2);
    for (const [y, beat] of [
      [11320, 8],
      [16600, 12],
      [20240, 14],
    ])
      expect(beatAt(page, y)).toBe(beat);
    for (let y = 1; y < 25260; y += 1) {
      const pace = (beatAt(page, y + 1) - beatAt(page, y)) * 1000;
      expect(pace, `at ${y}`).toBeGreaterThan(0.15);
      expect(pace, `at ${y}`).toBeLessThan(1.9);
    }
  });
  it('turns the view calmly all the way from Mars to the end', () => {
    // So many degrees of sky for a turn of the wheel, with the chapters as far apart as the page has them.
    const page = paced([
      [0, 6],
      [900, 7],
      [2640, 8],
      [3540, 9],
      [5280, 10],
      [6180, 11],
      [7920, 12],
      [9820, 13],
      [11560, 14],
      [12460, 15],
      [15380, 16],
      [16580, LAST],
    ]);
    const look = (y: number) => {
      const { eye, aim } = filmAt(beatAt(page, y)),
        way = aim.map((v, i) => v - eye[i]),
        far = Math.hypot(...way);
      return way.map((v) => v / far);
    };
    for (let y = 900; y < 16400; y += 20) {
      const to = look(y + 100);
      const same = look(y).reduce((sum, v, i) => sum + v * to[i], 0);
      expect((Math.acos(Math.min(1, same)) * 180) / Math.PI, `at ${beatAt(page, y)}`).toBeLessThan(12);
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
