import type { Vec3 } from '../../lib/astro/kepler';
import { black, ice, navy, silver, slate, steel, type HullBuilder } from '../aurora/mesh';
import { block, level, spin, type P2, type Turn } from '../aurora/surfaces';
import { ease, stops } from '../jung/kit';
import type { WeaponBay } from './types';

// The fine parts of the Corinari, the Takaran, the Reaper and the Cobra: skins
// that blend several bodies into one surface, markings that follow a skin,
// cockpits you can look into, ducts, nozzles and turrets. +X is forward, +Y
// port and +Z up. docs/craft/others.md says what each craft makes of them.

export const sides = [-1, 1];
/** A count round or along a part, at the level of detail asked for. Always a multiple of four. */
const count = (n: number, least = 8) => Math.max(least, 4 * Math.round((n * level()) / 4));
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---- Skins ----------------------------------------------------------------

/**
 * One body inside a blended skin. Each knot is a station x, then the half
 * beam, the height above the waterline and the depth below it. A lobe off the
 * centreline stands on both sides, and a fifth figure moves it in or out along
 * the way. It ends where its knots end.
 */
export type Lobe = { y?: number; crown?: number; belly?: number; knots: number[][] };
/** The level of a skin at a place: above the waterline for 1, below it for -1. */
export type Level = (x: number, y: number, face: 1 | -1) => number;
export type Skin = {
  from: number;
  to: number;
  marks: number[];
  half: (x: number) => number;
  z: Level;
  ring: (x: number, n: number) => Vec3[];
};

/**
 * Several bodies drawn as one surface. Where two of them meet, the skin runs
 * from one into the other in a fillet, and a higher `tight` makes it smaller.
 */
export function blended(lobes: Lobe[], waterline = 0, tight = 3.4): Skin {
  const ends = lobes.map(({ knots }) => [knots[0][0], knots.at(-1)![0]]);
  const from = Math.min(...ends.map((e) => e[0])),
    to = Math.max(...ends.map((e) => e[1]));
  const at = (x: number) =>
    lobes.flatMap(({ y = 0, crown = 2.2, belly = crown, knots }, i) => {
      if (x < ends[i][0] - 1e-9 || x > ends[i][1] + 1e-9) return [];
      const [, half, top, bottom, out = y] = ease(knots, x);
      return [{ y: out, half, top, bottom, crown, belly }];
    });
  const half = (x: number) => Math.max(...at(x).map((l) => l.y + l.half));
  const z: Level = (x, y, face) => {
    let sum = 0;
    for (const l of at(x))
      for (const s of l.y ? sides : [1]) {
        const u = Math.abs((y - s * l.y) / l.half),
          p = face > 0 ? l.crown : l.belly;
        if (u < 1) sum += (Math.max(0, face > 0 ? l.top : l.bottom) * (1 - u ** p) ** (1 / p)) ** tight;
      }
    return waterline + face * sum ** (1 / tight);
  };
  // Points along one face from the centreline to the edge, spaced by length and
  // by bend. Points at even beams would slide up and down the steep flanks from
  // one ring to the next, and the skin would ripple there.
  const spread = (x: number, n: number, face: 1 | -1): P2[] => {
    const w = half(x),
      fine = 140;
    const line = Array.from({ length: fine + 1 }, (_, i): P2 => {
      const y = w * Math.sin((Math.PI * i) / (2 * fine));
      return [y, i === fine ? waterline : z(x, y, face)];
    });
    const run = [0];
    let before = 0;
    for (let i = 1; i <= fine; i++) {
      const dy = line[i][0] - line[i - 1][0],
        dz = line[i][1] - line[i - 1][1],
        angle = Math.atan2(dz, dy);
      run.push(run[i - 1] + Math.hypot(dy, dz) + (i > 1 ? 0.3 * Math.abs(angle - before) : 0));
      before = angle;
    }
    let j = 1;
    return Array.from({ length: n + 1 }, (_, i): P2 => {
      const want = (run[fine] * i) / n;
      while (j < fine && run[j] < want) j++;
      const t = clamp((want - run[j - 1]) / (run[j] - run[j - 1] || 1)),
        y = lerp(line[j - 1][0], line[j][0], t);
      // On the skin itself, not on the chord between two samples of it.
      return [y, i === n ? waterline : z(x, y, face)];
    });
  };
  // A ring starts on the keel and runs up the port side, like those of surfaces.ts.
  const ring = (x: number, n: number) => {
    const q = n / 4,
      low = spread(x, q, -1),
      high = spread(x, q, 1);
    return Array.from({ length: n }, (_, i): Vec3 => {
      const [y, v] = i <= q ? low[i] : i <= 2 * q ? high[2 * q - i] : i <= 3 * q ? high[i - 2 * q] : low[n - i];
      return [x, i > 2 * q ? -y : y, v];
    });
  };
  const marks = [...new Set(lobes.flatMap(({ knots }) => knots.map((k) => k[0])))].sort((a, b) => a - b);
  return { from, to, marks, half, z, ring };
}

/** The same skin moved across, for a marking on a hull that stands off the centreline. */
export const moved =
  ({ z }: Skin, aside: number): Level =>
  (x, y, face) =>
    z(x, y - aside, face);

/** The paint of a skin at a place. `up` is true above the waterline. */
export type Livery = (x: number, y: number, up: boolean) => number;
export function lay(
  b: HullBuilder,
  skin: Skin,
  paint: Livery,
  o: { n?: number; step?: number; at?: number[]; aft?: number; fore?: number; y?: number } = {},
) {
  const n = count(o.n ?? 96, 24);
  // A change of paint at a station gets a ring of its own, so its edge is straight.
  const marks = [...new Set([...skin.marks, ...(o.at ?? [])])].sort((a, b) => a - b);
  const xs = stops(
    marks.map((x) => [x]),
    (o.step ?? 0.3) / level(),
  );
  const aside = o.y ?? 0;
  const rings = xs.map((x) => skin.ring(x, n).map(([u, y, z]): Vec3 => [u, y + aside, z]));
  b.shell(rings, (j, i) => {
    const y = (rings[j][i][1] + rings[j][(i + 1) % n][1]) / 2 - aside;
    return paint((xs[j] + xs[j + 1]) / 2, y, i >= n / 4 && i < (3 * n) / 4);
  });
  if (o.aft !== undefined) bulkhead(b, rings[0], o.aft);
  if (o.fore !== undefined) bulkhead(b, rings.at(-1)!, o.fore);
}

/** Close the flat end of a skin, floor to roof, whatever humps its outline has. */
export function bulkhead(b: HullBuilder, ring: Vec3[], paint: number, glow = 0) {
  const n = ring.length,
    at = (i: number) => ring[(i + n) % n];
  for (let i = 0; i < n / 4; i++) {
    b.quad(at(i), at(i + 1), at(n / 2 - i - 1), at(n / 2 - i), paint, glow);
    b.quad(at(-i), at(-i - 1), at(n / 2 + i + 1), at(n / 2 + i), paint, glow);
  }
}

// ---- Markings ---------------------------------------------------------------

type Spot = [x: number, y: number];
/** The skin a marking lies on. A coarser `grain` suits the broad, flat plates of a larger hull. */
export type On = { z: Level; face?: 1 | -1; grain?: number };
type Mark = { glow?: number; lift?: number; step?: number };
const long = (a: Spot, c: Spot) => Math.hypot(a[0] - c[0], a[1] - c[1]);

/** Paint four corners on a skin. The marking bends with the skin and stands just clear of it. */
export function decal(
  b: HullBuilder,
  { z, face = 1, grain = 1 }: On,
  [p, q, r, s]: [Spot, Spot, Spot, Spot],
  paint: number,
  { glow, lift = 0.012, step = 0.16 }: Mark = {},
) {
  const cell = (step * grain) / level(),
    nu = Math.max(1, Math.ceil(Math.max(long(p, q), long(s, r)) / cell)),
    nv = Math.max(1, Math.ceil(Math.max(long(p, s), long(q, r)) / cell));
  const rows = Array.from({ length: nu + 1 }, (_, j) =>
    Array.from({ length: nv + 1 }, (_, i): Vec3 => {
      const u = j / nu,
        v = i / nv,
        x = lerp(lerp(p[0], q[0], u), lerp(s[0], r[0], u), v),
        y = lerp(lerp(p[1], q[1], u), lerp(s[1], r[1], u), v);
      return [x, y, z(x, y, face) + face * lift];
    }),
  );
  b.shell(rows, paint, { open: true, glow });
}
/** The same four corners on both sides of the craft. */
export const decals = (
  b: HullBuilder,
  on: On,
  spots: [Spot, Spot, Spot, Spot],
  paint: number | ((side: number) => number),
  o?: Mark,
) => {
  for (const s of sides)
    decal(
      b,
      on,
      spots.map(([x, y]): Spot => [x, s * y]) as [Spot, Spot, Spot, Spot],
      typeof paint === 'number' ? paint : paint(s),
      o,
    );
};

/** A joint between plates: a fine dark line along the skin through any number of points. */
export function seam(b: HullBuilder, on: On, line: Spot[], width = 0.028, paint = black, glow = 0) {
  if (level() < 0.6) return;
  for (let i = 1; i < line.length; i++) {
    const [a, c] = [line[i - 1], line[i]],
      l = long(a, c) || 1,
      nx = (-(c[1] - a[1]) / l) * (width / 2),
      ny = ((c[0] - a[0]) / l) * (width / 2);
    decal(
      b,
      on,
      [
        [a[0] - nx, a[1] - ny],
        [c[0] - nx, c[1] - ny],
        [c[0] + nx, c[1] + ny],
        [a[0] + nx, a[1] + ny],
      ],
      paint,
      { lift: 0.014, glow, step: 0.16 },
    );
  }
}
export const seams = (b: HullBuilder, on: On, line: Spot[], width?: number, paint?: number, glow?: number) => {
  for (const s of sides)
    seam(
      b,
      on,
      line.map(([x, y]): Spot => [x, s * y]),
      width,
      paint,
      glow,
    );
};
/** A hatch: four joints round it, and a latch at each long side. */
export function hatch(b: HullBuilder, on: On, x: number, y: number, l: number, w: number) {
  const [u, v] = [l / 2, w / 2];
  seam(b, on, [
    [x - u, y - v],
    [x + u, y - v],
    [x + u, y + v],
    [x - u, y + v],
    [x - u, y - v],
  ]);
  if (level() < 0.6) return;
  for (const s of sides)
    decal(
      b,
      on,
      [
        [x - 0.07, y + s * (v - 0.07)],
        [x + 0.07, y + s * (v - 0.07)],
        [x + 0.07, y + s * (v - 0.11)],
        [x - 0.07, y + s * (v - 0.11)],
      ],
      silver,
      { lift: 0.011 },
    );
}

// Numbers in strokes, as a stencil cuts them. Each stroke runs between two
// corners of a cell two high and one wide.
const strokes: Record<string, number[][]> = (() => {
  const a = [0, 2, 1, 2],
    f = [0, 1, 0, 2],
    g = [0, 1, 1, 1],
    d = [0, 0, 1, 0],
    bar = [1, 1, 1, 2],
    c = [1, 0, 1, 1],
    e = [0, 0, 0, 1];
  return {
    0: [a, bar, c, d, e, f],
    1: [bar, c],
    2: [a, bar, g, e, d],
    3: [a, bar, g, c, d],
    4: [f, g, bar, c],
    5: [a, f, g, c, d],
    6: [a, f, g, e, c, d],
    7: [a, bar, c],
    8: [a, bar, c, d, e, f, g],
    9: [a, bar, c, d, f, g],
  };
})();
/**
 * A number on a skin, read from outboard on either side: the foot of it is
 * towards `foot`, 1 for port and -1 for starboard.
 */
export function numerals(
  b: HullBuilder,
  on: On,
  text: string,
  [x, y]: Spot,
  size: number,
  foot: number,
  paint: number,
  lift = 0.014,
) {
  if (level() < 0.6) return;
  const w = size * 0.5,
    t = size * 0.15,
    gap = size * 0.22;
  const place = (u: number, v: number): Spot => [x - foot * u, y - foot * v];
  [...text].forEach((digit, n) => {
    const left = (n - (text.length - 1) / 2) * (w + gap + t) - w / 2;
    for (const [u0, v0, u1, v1] of strokes[digit] ?? []) {
      const flat = v0 === v1,
        [x0, x1] = [left + u0 * w, left + u1 * w],
        [y0, y1] = [(v0 / 2) * size, (v1 / 2) * size],
        h = t / 2;
      const [l, r, lo, hi] = flat ? [x0 - h, x1 + h, y0 - h, y0 + h] : [x0 - h, x0 + h, y0 - h, y1 + h];
      decal(b, on, [place(l, lo), place(r, lo), place(r, hi), place(l, hi)], paint, { lift, step: 0.3 });
    }
  });
}
/** A ring or a disc of paint on a skin. */
export function roundel(
  b: HullBuilder,
  { z, face = 1 }: On,
  [x, y]: Spot,
  inner: number,
  outer: number,
  paint: number,
) {
  const n = count(28, 12);
  const ring = (r: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / n,
        u = x + r * Math.cos(a),
        v = y + r * Math.sin(a);
      return [u, v, z(u, v, face) + face * 0.013];
    });
  b.shell([ring(Math.max(0.001, inner)), ring((inner + outer) / 2), ring(outer)], paint);
}

// ---- Bays ---------------------------------------------------------------------

/** Open the skin over a bay. Every cut comes before the first part that must stay whole. */
export function openBay(b: HullBuilder, { at, out, length, width }: WeaponBay) {
  const flat = Math.abs(out[2]) >= Math.abs(out[1]);
  b.cutRoom(at, flat ? [0, 1, 0] : [0, 0, 1], [1, 0, 0], out, width, length, 0.45);
}

/** Clear the skin out of the way of an air duct that runs aft from its mouth. */
export const openDuct = (b: HullBuilder, mouth: Vec3, width: number, height: number, depth: number) =>
  b.cutRoom(mouth, [0, 1, 0], [0, 0, 1], [1, 0, 0], width, height, depth);

// ---- Cockpits -------------------------------------------------------------------

/**
 * A cockpit to look into. The canopy is given like a bubble of surfaces.ts: a
 * station x, the half width, the height and the level of the sill. It is
 * clear from `clear[0]` to `clear[1]`: only its frames and a gleam are drawn.
 */
export type Cockpit = {
  canopy: number[][];
  clear: [aft: number, fore: number];
  /** Frames across the clear part. */
  bows: number[];
  seats: Spot[];
  floor: number;
  /** The size of a seated pilot: 1 is 0.1 to the radius of a helmet. */
  scale?: number;
  trim: number;
  frame: number;
  helmet: number;
  /** A frame along the crown of the canopy. */
  spine?: boolean;
  /** How broad the instrument panel is, for a canopy that is narrow over it. */
  board?: number;
};
const arch = ([, half, height, sill]: number[], x: number, a: number, grow = 0): Vec3 => {
  const bend = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / 2.2));
  return [x, (half + grow) * bend(Math.cos(a)), sill + (height + grow) * bend(Math.sin(a))];
};
// The sill from the after end round the nose, as corners of a convex plan.
function rim({ canopy, clear: [aft, fore] }: Cockpit, shrink: number, n: number): Spot[] {
  const port = Array.from({ length: n + 1 }, (_, i): Spot => {
    const x = lerp(aft, fore, (1 - Math.cos((Math.PI * i) / n)) / 2);
    return [x, Math.max(0.02, ease(canopy, x)[1] * shrink)];
  });
  const all = [...port, ...port.map(([x, y]): Spot => [x, -y])].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  // The hull of the points: the well is cut by its edges, so it may not bend inwards.
  const turn = (o: Spot, p: Spot, q: Spot) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (points: Spot[]) => {
    const out: Spot[] = [];
    for (const p of points) {
      while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) <= 1e-9) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(all), ...half([...all].reverse())];
}
/** Cut the well for the tub through the skins laid so far. */
export const openCockpit = (b: HullBuilder, pit: Cockpit) => b.cutWell(rim(pit, 0.94, 9), pit.floor);

export function cockpit(b: HullBuilder, pit: Cockpit) {
  const { canopy, clear, bows, seats, floor, scale = 1, board = 1, trim, frame, helmet } = pit,
    [aft, fore] = clear;
  const sill = (x: number) => ease(canopy, x)[3];
  // The tub: a padded rim, grey walls and a dark floor.
  const plan = rim(pit, 0.95, 9);
  const loop = (k: number, z: (x: number) => number): Vec3[] => {
    const mid = (aft + fore) / 2;
    return plan.map(([x, y]) => [mid + (x - mid) * k, y * k, z(x)]);
  };
  b.shell(
    [
      loop(1.02, (x) => sill(x) + 0.03),
      loop(0.95, (x) => sill(x) + 0.03),
      loop(0.95, (x) => sill(x) + 0.03),
      loop(0.93, (x) => lerp(sill(x), floor, 0.3)),
      loop(0.93, (x) => lerp(sill(x), floor, 0.3)),
      loop(0.84, () => floor),
      loop(0.84, () => floor),
      loop(0.001, () => floor),
    ],
    (j) => (j < 2 ? frame : j < 4 ? slate : j < 6 ? navy : black),
  );
  const fine = level() >= 0.6,
    u = scale;
  for (const [x, y] of seats) {
    // Seat: a pan, a reclined back in two cushions, a headrest and its rails.
    const at = (dx: number, dy: number, dz: number): Vec3 => [x + dx * u, y + dy * u, floor + dz * u];
    const pad = (p: Vec3, l: number, w: number, h: number, paint: number, glow = 0) =>
      block(b, ...p, l * u, w * u, h * u, paint, { n: 8, glow });
    pad(at(0.06, 0, 0.1), 0.36, 0.34, 0.12, slate);
    pad(at(-0.15, 0, 0.3), 0.12, 0.34, 0.34, slate);
    pad(at(-0.2, 0, 0.52), 0.11, 0.24, 0.16, steel);
    // The pilot: shoulders, chest, arms to the sticks, and a helmet with a dark visor.
    pad(at(-0.04, 0, 0.32), 0.17, 0.27, 0.26, 0x3c4a3f);
    pad(at(-0.05, 0, 0.42), 0.15, 0.36, 0.1, 0x3c4a3f);
    spin(
      b,
      at(-0.05, 0, 0.55),
      [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5, 3.1416].map((a) => [0.1 * u * Math.sin(a), -0.105 * u * Math.cos(a)]),
      (k, i) => {
        // The visor faces the nose, half way up the shell.
        const n = count(16);
        const ahead = Math.min(i, n - i - 1) < n * 0.22;
        return ahead && k > 2 && k < 7 ? black : k === 7 && ahead ? trim : helmet;
      },
      { axis: 'z', n: 16 },
    );
    if (fine) {
      for (const s of sides) {
        pad(at(0.1, s * 0.16, 0.28), 0.28, 0.07, 0.07, 0x3c4a3f);
        pad(at(0.12, s * 0.07, 0.17), 0.34, 0.09, 0.09, 0x3c4a3f);
        // Side consoles with a row of lit keys, and a stick under each hand.
        pad(at(0.12, s * 0.25, 0.2), 0.5, 0.08, 0.1, navy);
        for (let k = 0; k < 4; k++)
          b.box(...at(-0.04 + k * 0.09, s * 0.25, 0.257), 0.05 * u, 0.04 * u, 0.012 * u, k % 2 ? ice : trim, 1);
        // Harness.
        b.box(...at(0.052, s * 0.07, 0.36), 0.012 * u, 0.03 * u, 0.2 * u, trim);
      }
      b.box(...at(0.15, 0, 0.46), 0.02 * u, 0.02 * u, 0.06 * u, black);
    }
    // Instrument panel under a hood: three screens that face the pilot.
    pad(at(0.43, 0, 0.33), 0.1, 0.5 * board, 0.24, navy);
    pad(at(0.45, 0, 0.47), 0.2, 0.52 * board, 0.05, black);
    for (const [dy, w] of [
      [-0.16, 0.12],
      [0, 0.15],
      [0.16, 0.12],
    ])
      b.box(...at(0.376, dy * board, 0.35), 0.012 * u, w * board * u, 0.13 * u, dy ? 0x2fbf9a : ice, 0.9);
  }
  // Sill rail, then the bows of the canopy, each a flat bar bent over the cockpit.
  const bar = (points: Vec3[][], paint: number, closed = false) => {
    const rings = closed ? [...points, points[0]] : points;
    b.loft(rings, paint);
  };
  const edge = rim(pit, 1, fine ? 10 : 6);
  const mid = (aft + fore) / 2;
  bar(
    edge.map(([x, y]) => {
      const k = 1 + 0.07 / Math.max(0.3, Math.hypot(x - mid, y)),
        z = sill(x);
      const out: Spot = [mid + (x - mid) * k, y * k];
      return [
        [x, y, z - 0.05],
        [...out, z - 0.05],
        [...out, z + 0.05],
        [x, y, z + 0.07],
      ] as Vec3[];
    }),
    frame,
    true,
  );
  const steps = count(16, 8);
  const bow = (x: number, width: number, paint: number) => {
    bar(
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = (Math.PI * i) / steps,
          k0 = ease(canopy, x - width / 2),
          k1 = ease(canopy, x + width / 2);
        return [
          arch(k0, x - width / 2, a, 0.012),
          arch(k1, x + width / 2, a, 0.012),
          arch(k1, x + width / 2, a, -0.035),
          arch(k0, x - width / 2, a, -0.035),
        ];
      }),
      paint,
    );
  };
  for (const x of bows) bow(x, 0.07, frame);
  bow(aft + 0.06, 0.12, frame);
  const run = (
    a: number,
    width: number,
    grow: number,
    paint: number,
    glow: number,
    [x0, x1] = [aft + 0.1, fore - 0.12],
  ) => {
    const rows = stops([[x0], [x1]], 0.14 / level()).map((x) => {
      const k = ease(canopy, x);
      return [arch(k, x, a - width, grow), arch(k, x, a, grow), arch(k, x, a + width, grow)];
    });
    b.shell(rows, paint, { open: true, glow });
  };
  if (pit.spine) run(Math.PI / 2, 0.07, 0.008, frame, 0);
  // The gleam: two fine streaks of sky along each side say that there is glass.
  for (const s of sides) {
    run(Math.PI / 2 - s * 0.62, 0.03, -0.004, 0x3f7390, 0);
    run(Math.PI / 2 - s * 0.76, 0.011, -0.004, 0x3f7390, 0);
  }
  // Behind the last bow the canopy is a fairing in the paint of the hull.
  const tail = canopy[0][0];
  if (tail < aft - 0.05) {
    const rows = stops(
      canopy.map((k) => [k[0]]),
      0.16 / level(),
      tail,
      aft + 0.02,
    ).map((x) => Array.from({ length: steps + 1 }, (_, i) => arch(ease(canopy, x), x, (Math.PI * i) / steps)));
    b.shell(rows, trim, { open: true });
    // It is open towards the seats, so a rear wall closes it.
    const wall = rows.at(-1)!;
    for (let i = 0; i < steps / 2; i++) b.quad(wall[i], wall[i + 1], wall[steps - i - 1], wall[steps - i], navy);
  }
}

// ---- Engines and ducts ----------------------------------------------------------

/**
 * A duct behind an intake. The ring is the open fore end of its trunk, `lead`
 * says how far the lip reaches ahead at each point, and a fan turns at the
 * bottom of the duct.
 */
export function duct(
  b: HullBuilder,
  ring: Vec3[],
  { lead, depth, lip, inside = navy }: { lead: (p: Vec3) => number; depth: number; lip: number; inside?: number },
) {
  const ys = ring.map((p) => p[1]),
    zs = ring.map((p) => p[2]),
    x = ring[0][0];
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2,
    cz = (Math.max(...zs) + Math.min(...zs)) / 2,
    r = Math.min(Math.max(...ys) - cy, Math.max(...zs) - cz);
  const at = (k: number, reach: number, slant = 1): Vec3[] =>
    ring.map((p) => [p[0] + reach + lead(p) * slant, cy + (p[1] - cy) * k, cz + (p[2] - cz) * k]);
  const edge = at(1, 0.05);
  // The bore rounds off on its way down to the fan.
  const bore = (t: number): Vec3[] =>
    ring.map((p) => {
      const a = Math.atan2(p[2] - cz, p[1] - cy),
        k = lerp(0.84, 0.8, t);
      return [
        x - depth * t + lead(p) * (1 - t) * 0.8,
        lerp(cy + (p[1] - cy) * k, cy + r * 0.8 * Math.cos(a), t),
        lerp(cz + (p[2] - cz) * k, cz + r * 0.8 * Math.sin(a), t),
      ];
    });
  const rings = [
    ring,
    edge,
    edge,
    at(0.97, 0.1),
    at(0.9, 0.08),
    bore(0),
    bore(0.12),
    bore(0.12),
    bore(0.45),
    bore(0.8),
    bore(1),
  ];
  b.shell(rings, (j) => (j < 1 ? lip : j < 5 ? silver : j < 7 ? slate : j < 9 ? inside : black));
  fan(b, [x - depth + 0.02, cy, cz], r * 0.8);
}
/** The face of a compressor: blades round a hub, looking forward. */
export function fan(b: HullBuilder, [x, y, z]: Vec3, r: number) {
  const blades = (k: number, i: number) => (k > 2 ? silver : i % 2 ? steel : black);
  spin(
    b,
    [x, y, z],
    [
      [r, 0],
      [r * 0.66, 0.05],
      [r * 0.34, 0.06],
      [r * 0.34, 0.06],
      [r * 0.22, r * 0.5],
      [0, r * 0.72],
    ],
    blades,
    { n: 24 },
  );
}

/**
 * A nozzle in layers: a collar, a ring of petals with gaps between them, a
 * second ring inside it, a ribbed liner and the fire round a plug. It starts
 * at x and its lip stands at `lip`, both along the keel.
 */
export function nozzle(
  b: HullBuilder,
  [x, y, z]: Vec3,
  r: number,
  lip: number,
  o: { collar: number; petal?: number; fire?: number; core?: number; n?: number; squash?: number },
) {
  const l = x - lip,
    n = o.n ?? 32,
    petal = o.petal ?? slate,
    squash = o.squash;
  // At the full level the gaps fall on every fourth cell of the ring.
  const gaps: Turn = (_, i) => (i % 4 === 3 ? black : i % 4 === 1 ? steel : petal);
  spin(
    b,
    [x, y, z],
    [
      [r * 0.96, 0.16],
      [r * 1.04, 0.1],
      [r * 1.04, -l * 0.14],
      [r * 1.04, -l * 0.14],
      [r * 0.99, -l * 0.2],
      [r * 0.99, -l * 0.2],
      [r * 0.97, -l * 0.5],
      [r * 0.9, -l * 0.8],
      [r * 0.82, -l],
      [r * 0.82, -l],
      [r * 0.76, -l * 0.985],
      [r * 0.76, -l * 0.985],
      [r * 0.8, -l * 0.7],
      [r * 0.78, -l * 0.35],
    ],
    (k, i) => (k < 2 ? o.collar : k < 4 ? silver : k < 8 ? gaps(k, i) : k < 11 ? steel : i % 4 === 3 ? black : navy),
    { n, squash },
  );
  // The inner ring, set back, and the liner down to the fire.
  spin(
    b,
    [x, y, z],
    [
      [r * 0.7, -l * 0.3],
      [r * 0.68, -l * 0.66],
      [r * 0.62, -l * 0.84],
      [r * 0.62, -l * 0.84],
      [r * 0.57, -l * 0.82],
      [r * 0.57, -l * 0.82],
      [r * 0.6, -l * 0.5],
      [r * 0.6, -l * 0.5],
      [r * 0.58, -l * 0.2],
    ],
    (k, i) => (k < 2 ? (i % 4 === 1 ? black : steel) : k < 5 ? silver : k === 6 ? navy : (i + k) % 2 ? navy : black),
    { n, squash },
  );
  const fire = o.fire ?? 0x248eff,
    core = o.core ?? ice;
  spin(
    b,
    [x, y, z],
    [
      [r * 0.6, -l * 0.34],
      [r * 0.46, -l * 0.42],
      [r * 0.46, -l * 0.42],
      [r * 0.27, -l * 0.46],
      [r * 0.2, -l * 0.46],
    ],
    (k) => (k < 1 ? fire : core),
    { n, squash, glow: (k) => (k < 1 ? 1 : 1.9) },
  );
  // The glow between the two rings of petals.
  spin(
    b,
    [x, y, z],
    [
      [r * 0.79, -l * 0.4],
      [r * 0.69, -l * 0.42],
    ],
    fire,
    { n, squash, glow: 0.8 },
  );
  spin(
    b,
    [x, y, z],
    [
      [r * 0.22, -l * 0.4],
      [r * 0.2, -l * 0.62],
      [r * 0.11, -l * 0.8],
      [0, -l * 0.88],
    ],
    (k) => (k ? steel : slate),
    { n: 16, squash },
  );
}

/** A small jet for turning: a collar round a dark throat. `out` is +1 or -1 along the axis. */
export function jet(b: HullBuilder, at: Vec3, axis: 'x' | 'y' | 'z', out: number, r = 0.11) {
  spin(
    b,
    at,
    [
      [r, -0.06 * out],
      [r, 0.03 * out],
      [r * 0.68, 0.03 * out],
      [r * 0.55, 0.008 * out],
      [0, 0.008 * out],
    ],
    (k) => (k < 2 ? steel : black),
    { axis, n: 10 },
  );
}
/** A lamp on the hull. */
export const lamp = (b: HullBuilder, [x, y, z]: Vec3, l: number, w: number, h: number, paint: number, glow = 1.8) =>
  block(b, x, y, z, l, w, h, paint, { n: 8, round: 2.4, glow });

/**
 * A barrel along the keel in a slotted sleeve, with the breech at `at` and
 * the muzzle `reach` ahead of it.
 */
export function barrel(
  b: HullBuilder,
  at: Vec3,
  reach: number,
  r: number,
  o: { sleeve?: number; band: number; bore?: number; n?: number },
) {
  const sleeve = o.sleeve ?? slate,
    bore = o.bore ?? ice;
  spin(
    b,
    at,
    [
      [r * 1.7, 0],
      [r * 1.7, reach * 0.16],
      [r * 1.45, reach * 0.2],
      [r * 1.45, reach * 0.2],
      [r * 1.45, reach * 0.52],
      [r * 1.45, reach * 0.52],
      [r, reach * 0.56],
      [r, reach * 0.84],
      [r, reach * 0.84],
      [r * 1.42, reach * 0.87],
      [r * 1.42, reach * 0.87],
      [r * 1.42, reach * 0.97],
      [r * 1.3, reach],
      [r * 0.72, reach],
      [r * 0.72, reach],
      [r * 0.66, reach * 0.95],
      [0, reach * 0.95],
    ],
    (k, i) =>
      k < 2 ? steel : k < 5 ? (i % 2 ? sleeve : black) : k < 8 ? sleeve : k < 11 ? o.band : k < 14 ? silver : bore,
    { n: o.n ?? 16, glow: (k) => (k >= 15 ? 1.9 : 0) },
  );
}
