import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, flat, moved, paint, patch, sides, slabHull, type Ctx, type Frame, type Hull } from '../kit';
import { away, block, facing } from './decatur-ii-parts';

// Her hull: a ship above and a smaller one below it, upside down, with a dark waist
// between them where the water would be. One straight stem cuts through both, and every
// knuckle runs out into it.

/** The stem, from her forefoot to the tip of her bow. */
const forefoot = { s: 196, z: -9.5 },
  tip = { s: 239.8, z: 10.9 };
const rake = (tip.z - forefoot.z) / (tip.s - forefoot.s);
const stem = (s: number) => forefoot.z + (s - forefoot.s) * rake;

/** One long edge of her: how far out and how high it runs amidships, and where it comes to the stem. */
type Line = { y: number; z: number; end: number; bow: number; from?: number; tip?: number };
const along = ({ y, z, end, bow, from = 122, tip = 0.14 }: Line, s: number): [y: number, z: number] => {
  if (s >= end) return [tip, Math.max(bow, stem(s))];
  const t = Math.max(0, (s - from) / (end - from));
  // Full amidships, a little finer to the stern, and nearly straight for the last third.
  const fine = s < 110 ? 1 - 0.035 * ((110 - s) / 70) ** 2 : 1;
  return [tip + (y - tip) * (1 - t ** 1.6) * fine, z + (bow - z) * t ** 2];
};
const onStem = (z: number) => forefoot.s + (z - forefoot.z) / rake;
/** From the waist up: its edge, the knuckle, the top of the belt, the shoulder and the edge of the deck. */
const upper: Line[] = [
  { y: 12.3, z: 0.7, end: onStem(-1.5), bow: -1.5 },
  { y: 16.2, z: 1.3, end: onStem(-1.2), bow: -1.2 },
  { y: 16.4, z: 3.3, end: onStem(1.6), bow: 1.6 },
  { y: 14.3, z: 7.9, end: tip.s, bow: 12.2, tip: 0.5 },
  { y: 12.3, z: 9.7, end: tip.s, bow: 13, tip: 0.4 },
];
/** And from the keel up: the keel, the chine, the shoulder and the edge of the waist. */
const lower: Line[] = [
  { y: 7, z: -14.5, end: forefoot.s, bow: forefoot.z, from: 152 },
  { y: 12.8, z: -10.2, end: onStem(-6.8), bow: -6.8 },
  { y: 15.4, z: -4, end: onStem(-2.6), bow: -2.6 },
  { y: 12.3, z: -3.3, end: onStem(-1.9), bow: -1.9 },
];
export const aftEnd = 40;
const frames = (c: Ctx, lines: Line[], last: number): Frame[] => {
  const ends = lines.map((l) => l.end).filter((s) => s < last);
  const pace = c.fine ? 5 : 13,
    n = Math.round((last - 120) / pace);
  const stations = [aftEnd, 75, ...Array.from({ length: n + 1 }, (_, i) => 120 + ((last - 120) * i) / n), ...(c.fine ? ends : ends.slice(0, 1))].sort((a, b) => a - b);
  return stations.filter((s, i) => !i || s - stations[i - 1] > 0.6).map((s): Frame => [s, ...lines.map((l) => along(l, s))]);
};

/** The alcoves of the boats, one in each flank. */
export const alcove = [110, 124] as const;

export function hulls(c: Ctx): { above: Hull; below: Hull } {
  // `slabHull` winds her starboard side inside out, so both are turned here.
  const above = facing(c, away(5), (b) =>
    slabHull(
      b,
      frames(c, upper, tip.s),
      (face, s) => (face === 'keel' || (face === 2 && s > alcove[0] && s < alcove[1]) ? -1 : face === 'deck' ? paint.deck : paint.haze),
      { marks: [...alcove], step: c.fine ? 5 : 20 },
    ),
  );
  const below = facing(c, away(-9), (b) =>
    slabHull(
      b,
      frames(c, lower, lower[3].end),
      (face) => (face === 'deck' ? -1 : face === 0 || face === 'keel' ? paint.belt : paint.haze),
      { step: c.fine ? 5 : 20 },
    ),
  );
  waist(c);
  return { above, below };
}

/** Half her beam at the foot of the waist. */
const inner = (s: number) => Math.max(0.3, along(upper[0], s)[0] - 0.9 - 0.02 * Math.max(0, s - 150));
/** Inside the waist: frames that hold the two ships together, pipes, and the lamps of who works there. */
function waist(c: Ctx) {
  const floor = (s: number) => along(lower[3], s)[1] - 0.3,
    roof = (s: number) => along(upper[0], s)[1] + 0.3;
  const stations = c.fine ? [40, 75, 97, 110, 125, 140, 155, 170, 180, 190, 200, 208] : [40, 110, 140, 170, 190, 208];
  for (const side of sides) {
    const outboard = (): Vec3 => [0, side, 0];
    facing(c, outboard, ({ b }) =>
      b.shell(
        stations.map((s): Vec3[] => [
          [at(s), side * inner(s), floor(s)],
          [at(s), side * inner(s), roof(s)],
        ]),
        paint.gap,
        { open: true },
      ),
    );
    if (!c.fine) {
      // From afar only the light in it.
      for (let s = 108; s < 190; s += 9) {
        const z = (floor(s) + roof(s)) / 2;
        c.b.quad([at(s), side * (inner(s) + 0.1), z - 0.35], [at(s + 4), side * (inner(s + 4) + 0.1), z - 0.35], [at(s + 4), side * (inner(s + 4) + 0.1), z + 0.35], [at(s), side * (inner(s) + 0.1), z + 0.35], paint.warm, 1.1);
      }
      continue;
    }
    for (const [dz, r, hex] of [
      [0.5, 0.34, paint.belt],
      [1.15, 0.2, paint.shaded],
    ])
      for (let i = 0; i + 1 < stations.length - 1; i++) {
        const [a, b] = [stations[i], stations[i + 1]];
        // Abaft the shoulder the large one carries her heat to the radiators, and glows.
        const hot = b <= 97 && r > 0.3;
        kit.tube(c, [at(a), side * (inner(a) + 0.5), floor(a) + dz + 0.3], [at(b), side * (inner(b) + 0.5), floor(b) + dz + 0.3], hot ? 0.5 : r, hot ? 0xa8421f : hex, { seg: 8, open: true, glow: hot ? 0.55 : 0 });
      }
    for (let s = 48; s < 196; s += 5.4) {
      const deep = along(upper[0], s)[0] - inner(s) + 1.5,
        tall = roof(s) - floor(s);
      // A frame that is thicker at its head and its foot.
      const y = (k: number) => side * (inner(s) - 0.1 + deep * k);
      const at2 = (ds: number): Vec3[] => [
        [at(s + ds), y(0), floor(s)],
        [at(s + ds), y(1), floor(s)],
        [at(s + ds), y(0.45), floor(s) + tall * 0.34],
        [at(s + ds), y(0.45), floor(s) + tall * 0.66],
        [at(s + ds), y(1), roof(s)],
        [at(s + ds), y(0), roof(s)],
      ];
      const [fore, aft] = [at2(0.45), at2(-0.45)];
      for (const [r, x] of [
        [fore, 1],
        [aft, -1],
      ] as const)
        facing(c, () => [x, 0, 0], ({ b }) => {
          b.quad(r[0], r[1], r[2], r[2], paint.belt);
          b.quad(r[0], r[2], r[3], r[5], paint.belt);
          b.quad(r[3], r[4], r[5], r[5], paint.belt);
        });
      facing(c, outboard, ({ b }) => {
        for (let i = 1; i < 4; i++) b.quad(fore[i], fore[i + 1], aft[i + 1], aft[i], paint.shaded);
      });
      // A lit port in every other room, and none where the heat runs.
      if (s < 96 || Math.round(s / 5.4) % 3 === 0) continue;
      const m = s + 2.7,
        z = (floor(m) + roof(m)) / 2 + 0.45;
      for (const ds of [-0.9, 0.9]) {
        const p = (x: number, h: number): Vec3 => [at(m + ds + x), side * (inner(m + ds + x) + 0.08), z + h];
        c.b.quad(p(-0.55, -0.35), p(0.55, -0.35), p(0.55, 0.35), p(-0.55, 0.35), paint.warm, 1.3);
      }
    }
  }
}

/** The eye under her forefoot. A ship of the sea has her sonar there, and she has a telescope for heat. */
export function eye(c: Ctx) {
  const ring = (s: number, w: number, lo: number, hi: number, cut: number): Vec3[] =>
    (
      [
        [w - cut, lo],
        [w, lo + cut],
        [w, hi - cut],
        [w - cut, hi],
        [cut - w, hi],
        [-w, hi - cut],
        [-w, lo + cut],
        [cut - w, lo],
      ] as const
    ).map(([y, z]): Vec3 => [at(s), y, z]);
  const rings = [ring(168, 1.6, -13.9, -11, 0.5), ring(186, 3.2, -14.9, -8, 1.2), ring(199, 3.7, -14.7, -7.3, 1.5), ring(204.6, 2.9, -13.5, -7.9, 1.2)];
  for (let i = 0; i < 8; i++) for (let j = 0; j + 1 < rings.length; j++) c.b.quad(rings[j][i], rings[j][(i + 1) % 8], rings[j + 1][(i + 1) % 8], rings[j + 1][i], j === 2 ? paint.shaded : paint.haze);
  // Her face, with the hole for the tube left open.
  {
    const seg = 8,
      hole = Array.from({ length: seg }, (_, i): Vec3 => [at(204.6), 1.9 * Math.cos(((i - 1.5) * Math.PI) / 4), -10.7 + 1.9 * Math.sin(((i - 1.5) * Math.PI) / 4)]);
    for (let i = 0; i < seg; i++) c.b.quad(rings[3][i], rings[3][(i + 1) % seg], hole[(i + 1) % seg], hole[i], paint.gap);
  }
  const z = -10.7,
    seg = c.fine ? 28 : 10;
  kit.turn(c, 0, z, [[204.5, 2.4], [205.4, 2.25], [205.3, 1.9], [204, 1.8]], paint.pale, { seg });
  // A mirror deep in the tube, and the small one that stands before it.
  kit.turn(c, 0, z, [[204.1, 1.81], [201.5, 1.7], [201.1, 0.6]], 0x2f6f8f, { seg, glow: 0.14 });
  kit.turn(c, 0, z, [[201.1, 0.62], [203.3, 0.5], [203.5, 0]], paint.glass, { seg, glow: 0.35 });
  if (!c.fine) return;
  for (const side of sides) for (const s of [189, 194.5]) patch(c, flat(s, side * 3.5, -11, side > 0 ? 'port' : 'starboard'), 3.4, 1.6, paint.shaded, coat(1), 0.06);
}

/** Where an arm of the harbor takes her: an armored shoulder across the waist, from one belt to the other. */
export function shoulder(c: Ctx, side: number, { s, y, z, w, h }: { s: number; y: number; z: number; w: number; h: number }) {
  const e = 1.3;
  // Eight corners, so that none of its edges is sharp.
  const ring = (k: number, out: number): Vec3[] =>
    (
      [
        [w / 2 - e, -h / 2 + k],
        [w / 2 - k, -h / 2 + e],
        [w / 2 - k, h / 2 - e],
        [w / 2 - e, h / 2 - k],
        [e - w / 2, h / 2 - k],
        [k - w / 2, h / 2 - e],
        [k - w / 2, e - h / 2],
        [e - w / 2, k - h / 2],
      ] as const
    ).map(([x, u]): Vec3 => [at(s + x), side * out, z + u]);
  const rings = [ring(0, y - 7), ring(0, y - 0.9), ring(0.8, y)];
  const from = (p: Vec3): Vec3 => [p[0] - at(s), p[1] - side * (y - 3), p[2] - z];
  facing(c, from, (b) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) b.b.quad(rings[j][i], rings[j][(i + 1) % 8], rings[j + 1][(i + 1) % 8], rings[j + 1][i], j ? paint.pale : paint.haze);
    kit.cap(b, rings[2], paint.pale);
  });
  if (!c.fine) return;
  const face = flat(s, side * y, z, side > 0 ? 'port' : 'starboard');
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    block(c, moved(face, dx * (w / 2 - 1.7), dz * (h / 2 - 1.5)), 0.9, 0.9, 0.3, paint.shaded, { bevel: 0.15 });
  // Hazard paint on the edge that an arm comes past.
  for (const k of [-1, 1]) for (let i = -2; i <= 2; i++) patch(c, moved(face, i * 1.1, k * (h / 2 - 0.45)), 0.55, 0.4, paint.yellow, coat(1), -0.3);
}
