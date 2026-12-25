import type { Vec3 } from '../../lib/astro/kepler';
import { layout, type Hardpoint, type MountRow } from '../../lib/fitting/hardpoints';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { ringRadius } from '../fitting/shapes';
import { ease, fillet, sides, type P2 } from '../hull-kit';

// The shipyard of the Republic: hulls shaped like pots and boats, clad in
// glazed tiles that lap like the planks of a clinker boat, and mended so
// often that the mends are the pattern. docs/new-species/art-direction.md
// has the reasons.
//
// Every length in this kit is in true metres, because a tile, a lamp and a
// door are the same size on a scout and on the flagship. Stations are metres
// aft of the stem, y is to port and z is up. Shapes from hull-kit.ts want
// thousandths of the length: one metre is 1000 / metres of those.
//
// The one thing that grows with the hull is the grain: the size of a tile and
// of every line, lip and edge that goes with it. It is 1 up to about 120 m
// and near 8 on the flagship, whose yard fires its tiles that much larger.

export const cream = 0xd6cdbb,
  shade = 0xb4a992,
  old = 0x99907c,
  fresh = 0xe9e2d2,
  seam = 0x5d564a,
  weld = 0xf0bf68,
  lamp = 0x74efd6,
  jet = 0x4fe3cd,
  core = 0xeafffa,
  // The dark inside a breach, a trough and an unlit window.
  hollow = 0x2b2822;
/** The band that names the species of the crew. */
export const crews = { urakari: 0x2f8f83, iselin: 0xb4623a, duii: 0x6a5fa8, oan: 0xc79a3a };
/** The other four peoples. They fly no class of their own, so these bands are
 * seen only where all eight serve together. */
export const guests = { junor: 0x71803a, malto: 0x47617a, mdkpnz: 0xa34a5e, kinran: 0x7a4f36 };

/** A hull in hand: its builder, hull units to the metre, and its grain. */
export type Pen = { b: HullBuilder; u: number; grain: number; place?: (v: Vec3) => Vec3 };
export const pen = (metres: number, grain = 1): Pen => ({ b: new HullBuilder(), u: 400 / metres, grain });
/** The same pen moved to another place, for an arm of a station or a tower. A
 * piece drawn with it has its stem at `at`, in metres ahead of the ship's stem,
 * to port and up, looks `turn` degrees to port of the bow and rears up by `tip`. */
export function swing(p: Pen, at: Vec3, turn: number, tip = 0): Pen {
  const [a, b] = [(turn * Math.PI) / 180, (tip * Math.PI) / 180];
  const place = ([x, y, z]: Vec3): Vec3 => {
    const ahead = x * Math.cos(b) - z * Math.sin(b);
    const there: Vec3 = [
      at[0] + ahead * Math.cos(a) - y * Math.sin(a),
      at[1] + ahead * Math.sin(a) + y * Math.cos(a),
      at[2] + x * Math.sin(b) + z * Math.cos(b),
    ];
    return p.place ? p.place(there) : there;
  };
  return { ...p, place };
}

// Vectors in here are in metres too: ahead of the stem, to port and up.
export const put = ({ u, place }: Pen, v: Vec3): Vec3 => {
  const [x, y, z] = place ? place(v) : v;
  return [Math.max(-200, Math.min(200, 200 + x * u)), y * u, z * u];
};
const add = (p: Vec3, ...moves: [way: Vec3, by: number][]): Vec3 =>
  moves.reduce((q, [w, k]) => [q[0] + w[0] * k, q[1] + w[1] * k, q[2] + w[2] * k], p);
const less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v: Vec3): Vec3 => add([0, 0, 0], [v, 1 / (Math.hypot(...v) || 1)]);
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const round = (n: number, r = 1): P2[] =>
  Array.from({ length: n }, (_, i) => [r * Math.cos((i * Math.PI * 2) / n), r * Math.sin((i * Math.PI * 2) / n)]);
const steps = (from: number, to: number, step: number) => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};
// No two tiles leave the kiln in quite the same tone.
const kiln = (paint: number, roll: () => number) => {
  const k = 0.93 + 0.11 * roll();
  return [16, 8, 0].reduce((hex, bit) => hex | (Math.min(255, Math.round(((paint >> bit) & 255) * k)) << bit), 0);
};

// ── Bodies ──────────────────────────────────────────────────────────────

/** Station, half beam, crown, keel and the height of the widest line. A sixth
 * figure in every row moves the middle of the section to port, for a wing. */
export type Station = [s: number, half: number, top: number, bottom: number, belt: number, drift?: number];
/** A rounded form. Its surface is addressed by a station and a share of the
 * girth, 0 on the keel and 1 on the crown, on the port (1) or starboard (-1) half. */
export type Body = {
  from: number;
  to: number;
  nose: number;
  tail: number;
  y: number;
  half: (s: number) => { girth: number; drift: number; point: (t: number) => P2 };
};
const FACETS = 64;

/** One smooth curve through a few stations. `nose` and `tail` are the lengths
 * over which the ends close to a round tip, and 0 leaves an end open. `square`
 * is 2 for a round section and more for a fuller one. */
export function body(rows: Station[], o: { nose?: number; tail?: number; square?: number; y?: number } = {}): Body {
  const { nose = 0, tail = 0, square = 2.4, y = 0 } = o;
  const from = rows[0][0],
    to = rows.at(-1)![0],
    e = 2 / square;
  const known = new Map<number, ReturnType<Body['half']>>();
  const close = (left: number, length: number) =>
    left >= length ? 1 : Math.sqrt(1 - (1 - Math.max(0, left) / length) ** 2);
  const half = (s: number) => {
    let made = known.get(s);
    if (made) return made;
    const [, w, top, bottom, belt, drift = 0] = ease(rows as number[][], s);
    const k = close(s - from, nose) * close(to - s, tail);
    const outline = Array.from({ length: FACETS + 1 }, (_, i): P2 => {
      const a = (Math.PI * i) / FACETS,
        c = Math.abs(Math.cos(a)) ** e;
      return [k * w * Math.sin(a) ** e, belt + k * c * (i * 2 < FACETS ? bottom - belt : top - belt)];
    });
    outline[FACETS][0] = 0;
    // Shares of the girth, so that every strake is as wide as the next.
    const run = [0];
    for (let i = 1; i <= FACETS; i++)
      run.push(run[i - 1] + Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]));
    const girth = run[FACETS];
    const point = (t: number): P2 => {
      const want = Math.min(1, Math.max(0, t)) * girth;
      let i = 1;
      while (i < FACETS && run[i] < want) i++;
      const v = (want - run[i - 1]) / (run[i] - run[i - 1] || 1),
        [a, b] = [outline[i - 1], outline[i]];
      return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
    };
    known.set(s, (made = { girth, drift, point }));
    return made;
  };
  return { from, to, nose, tail, y, half };
}

/** A point on a body with its three ways: out of the hull, aft and up the side. */
export function touch(form: Body, s: number, t: number, side = 1) {
  const at = (station: number, share: number): Vec3 => {
    const { point, drift } = form.half(station),
      [y, z] = point(share);
    return [-station, drift + side * y, z];
  };
  const p = at(s, t),
    mid = Math.min(form.to - 0.03, Math.max(form.from + 0.03, s));
  const aft = unit(less(at(mid + 0.02, t), at(mid - 0.02, t))),
    up = unit(less(at(mid, Math.min(1, t + 0.012)), at(mid, Math.max(0, t - 0.012)))),
    out = unit(cross(aft, up));
  return { p: add(p, [[0, 1, 0], form.y]), out: add([0, 0, 0], [out, side]), aft, up };
}
/** The same point in hull units, lifted off the surface by so many metres. */
export function on(p: Pen, form: Body, s: number, t: number, side = 1, lift = 0): Vec3 {
  const { p: foot, out } = touch(form, s, t, side);
  return put(p, add(foot, [out, lift]));
}
// The height of the upper surface at a station, y metres off the centreline.
function roof(form: Body, s: number, y: number) {
  const { point } = form.half(s);
  let t = 1;
  while (t > 0.3 && point(t)[0] < Math.abs(y)) t -= 0.01;
  return t > 0.3 ? point(t)[1] : -Infinity;
}

// ── Skins ───────────────────────────────────────────────────────────────

/** An oval on a body: its middle, its reach in metres along the hull and in shares of the girth. */
export type Spot = { side: number; s: number; t: number; rs: number; rt: number };
/** Whether a place on a body lies in one of the spots. */
export const inside = (spots: Spot[], s: number, t: number, side: number) =>
  spots.some((o) => o.side === side && ((s - o.s) / o.rs) ** 2 + ((t - o.t) / o.rt) ** 2 < 1);

export type Glaze = {
  seed: string;
  /** Rows of tiles on each side, and the metres between possible joints. */
  strakes: number;
  pitch: number;
  /** The fewest joints a tile spans, and how many lengths there are. [4, 1]
   * makes every tile alike, for a hull from a production line. */
  run?: [least: number, kinds: number];
  /** How far each row stands over the one below it. A little goes far: a
   * larger step spoils the smooth shading. */
  lap?: number;
  /** The width of the dark lines between the tiles. */
  line?: number;
  /** The share of the girth, from the keel, that was dipped in the darker glaze. */
  dip?: number;
  /** The share of the tiles that are older than the rest. */
  wear?: number;
  /** The paint of a tile by its middle, where it is not the usual glaze. */
  paint?: (s: number, t: number, side: number) => number | undefined;
  /** Where the tiles have been torn off. */
  gone?: Spot[];
};
/** The whole skin of a body as one smooth surface of lapped tiles. The joints
 * are staggered and every tile has a tone and a height of its own. */
export function glaze(p: Pen, form: Body, o: Glaze) {
  const roll = random(o.seed),
    g = p.grain,
    { strakes: n, lap = 0.02 * g, line = 0.06 * g, dip = 0.3, wear = 0.07, gone = [], run = [2, 4] } = o;
  const columns = Math.max(2, Math.round((form.to - form.from) / o.pitch)),
    pitch = (form.to - form.from) / columns,
    gap = line * 1.4;
  type Tile = { paint: number; lift: number; gone: boolean };
  // Row -1 is the keel plank and row n the crown plank.
  const lay = (side: number, k: number) => {
    const row: Tile[] = [],
      t = (k + 1) / (n + 1);
    while (row.length < columns) {
      const last = Math.min(columns, row.length + run[0] + Math.floor(roll() * run[1])),
        s = form.from + ((row.length + last) / 2) * pitch;
      const missing = inside(gone, s, t, side),
        aged = roll() < wear;
      const paint = o.paint?.(s, t, side) ?? (aged ? old : t < dip + 0.05 * roll() ? shade : cream);
      const tile = { paint: missing ? hollow : kiln(paint, roll), lift: 0.015 * g * roll(), gone: missing };
      while (row.length < last) row.push(tile);
    }
    return row;
  };
  const rows = new Map(sides.map((side) => [side, Array.from({ length: n + 2 }, (_, k) => lay(side, k - 1))]));
  const tile = (side: number, k: number, column: number) => rows.get(side)![k + 1][column];

  // Extra rings where an end closes, so that it stays round.
  const caps = Array.from({ length: 8 }, (_, i) => 1 - Math.cos(((i + 1) * Math.PI) / 18));
  const extra = [...caps.map((c) => form.from + c * form.nose), ...caps.map((c) => form.to - c * form.tail)];
  const rings: { s: number; column: number; joint: boolean }[] = [];
  for (let column = 0; column < columns; column++) {
    const a = form.from + column * pitch + (column ? gap : 0),
      z = form.from + (column + 1) * pitch;
    const stops = [a, ...extra.filter((s) => s > a + gap && s < z - gap).sort((q, r) => q - r), z];
    stops.forEach((s, i) => rings.push({ s, column, joint: i === stops.length - 1 }));
  }
  // Round the ring: up the port rows, then down the starboard rows. Each row
  // has a lower edge, which stands proud, and an upper edge, which stops
  // short of the next row by a thin dark line.
  const place = (i: number) => {
    const port = i < 2 * n,
      q = port ? i : 4 * n - 1 - i;
    return { side: port ? 1 : -1, k: q >> 1, upper: q % 2 };
  };
  const points = rings.map(({ s, column }) => {
    const { girth } = form.half(s),
      fine = Math.min(1, girth / (n * 0.6 * g)),
      cut = Math.min(line / Math.max(girth, 0.01), 0.1 / n);
    return Array.from({ length: 4 * n }, (_, i) => {
      const { side, k, upper } = place(i),
        { gone: torn, lift } = tile(side, k, column);
      return on(
        p,
        form,
        s,
        (k + 0.5 + upper) / (n + 1) - (upper ? cut : 0),
        side,
        fine * (torn ? -0.7 * g : lift + (upper ? 0 : lap)),
      );
    });
  });
  p.b.shell(points, (j, i) => {
    const { column, joint } = rings[j],
      { side, k } = place(i);
    const plank = i === 2 * n - 1 ? n : i === 4 * n - 1 ? -1 : undefined;
    // The face of a row lies between its own two edges.
    if (plank === undefined && place(i + 1).k !== k) return seam;
    const here = tile(side, plank ?? k, column);
    return joint && here !== tile(side, plank ?? k, column + 1) ? seam : here.paint;
  });
}

/** A plain smooth skin, for small forms. */
export function smooth(p: Pen, form: Body, paint: number, glow = 0) {
  const length = form.to - form.from;
  const caps = Array.from({ length: 9 }, (_, i) => 1 - Math.cos((i * Math.PI) / 16));
  const stops = [
    ...caps.map((c) => form.from + c * form.nose),
    ...steps(form.from + form.nose, form.to - form.tail, length / 10),
    ...caps.map((c) => form.to - c * form.tail),
  ].sort((a, z) => a - z);
  const rings = stops
    .filter((s, i) => !i || s - stops[i - 1] > 1e-3)
    .map((s) => [
      ...Array.from({ length: 13 }, (_, i) => on(p, form, s, i / 12)),
      ...Array.from({ length: 11 }, (_, i) => on(p, form, s, 1 - (i + 1) / 12, -1)),
    ]);
  p.b.shell(rings, paint, { glow });
}
/** A plain glazed cap over the closed end of a body, where the tiles run together. */
export function cap(p: Pen, form: Body, reach: number, paint: number, end: 'nose' | 'tail' = 'nose') {
  const at = (k: number) => (end === 'nose' ? form.from + k * reach : form.to - k * reach);
  const rings = [0, 0.02, 0.08, 0.2, 0.38, 0.6, 0.8, 0.95, 1, 1].map((k, i) =>
    Array.from({ length: 32 }, (_, j) =>
      on(p, form, at(k), j <= 16 ? j / 16 : 2 - j / 16, j <= 16 ? 1 : -1, p.grain * (i === 9 ? -0.1 : 0.2)),
    ),
  );
  p.b.shell(rings, paint);
}
/** A rounded lump: a fairing, a saddle, a fin or a housing. */
export function lump(
  p: Pen,
  [s0, s1]: number[],
  [y, w]: number[],
  [z0, z1]: number[],
  paint: number,
  o: { nose?: number; tail?: number; square?: number; glow?: number } = {},
) {
  const l = s1 - s0,
    mid = (z0 + z1) / 2;
  const form = body(
    [
      [s0, w / 2, z1, z0, mid],
      [s1, w / 2, z1, z0, mid],
    ],
    { nose: Math.min(o.nose ?? l / 2, l / 2), tail: Math.min(o.tail ?? l / 2, l / 2), square: o.square ?? 2.8, y },
  );
  smooth(p, form, paint, o.glow);
  return form;
}

/** A colored hoop right round a body between two stations. */
export function band(p: Pen, form: Body, s0: number, s1: number, paint: number, lift = 0.26 * p.grain) {
  const edge = Math.min(0.14 * p.grain, (s1 - s0) / 4);
  const rows = [
    [s0, 0],
    [s0 + edge, lift],
    ...steps(s0 + edge, s1 - edge, Math.max(1.5 * p.grain, (s1 - s0) / 12))
      .slice(1, -1)
      .map((s) => [s, lift]),
    [s1 - edge, lift],
    [s1, 0],
  ];
  const rings = rows.map(([s, up]) =>
    Array.from({ length: 56 }, (_, i) =>
      i <= 28 ? on(p, form, s, i / 28, 1, up) : on(p, form, s, 2 - i / 28, -1, up),
    ),
  );
  p.b.shell(rings, paint);
}

/** One raised panel with round corners: a patch from another age, a hatch or a door. */
export function patch(
  p: Pen,
  form: Body,
  side: number,
  [s0, s1]: number[],
  [t0, t1]: number[],
  paint: number,
  o: { lift?: number; round?: number; rim?: number; glow?: number } = {},
) {
  const g = p.grain,
    lift = o.lift ?? 0.24 * g,
    tall = form.half((s0 + s1) / 2).girth * (t1 - t0),
    r = Math.min(o.round ?? 0.7 * g, (s1 - s0) / 2, tall / 2);
  const corner = [0, 0.08, 0.3, 0.62].map((k) => k * r);
  const stops = [
    ...corner.map((d) => s0 + d),
    ...steps(s0 + r, s1 - r, Math.max(1.6 * g, (s1 - s0) / 24)),
    ...corner.map((d) => s1 - d).reverse(),
  ];
  const across = Math.min(16, Math.max(2, Math.ceil(tall / (1.4 * g))));
  const grid = (up: number) =>
    stops.map((s) => {
      const d = Math.min(r, s - s0, s1 - s),
        inset = ((r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2))) / tall) * (t1 - t0);
      return Array.from({ length: across + 1 }, (_, i) =>
        on(p, form, s, t0 + inset + ((t1 - t0 - 2 * inset) * i) / across, side, up),
      );
    });
  const top = grid(lift),
    foot = grid(-0.1 * g);
  p.b.patch(top, paint, o.glow);
  const loop = (g: Vec3[][]) => [
    ...g[0],
    ...g.slice(1).map((row) => row.at(-1)!),
    ...g.at(-1)!.slice(0, -1).reverse(),
    ...g
      .slice(0, -1)
      .map((row) => row[0])
      .reverse(),
  ];
  p.b.patch([loop(top), loop(foot)], o.rim ?? seam);
}

/** A round bead laid along a path of stations and girth shares: a rail, a seam or a rib.
 * `taper` draws both ends in. */
export function bead(
  p: Pen,
  form: Body,
  side: number,
  path: P2[],
  o: {
    paint: number;
    width: number;
    height: number;
    lift?: number;
    glow?: number;
    rough?: () => number;
    taper?: boolean;
  },
) {
  const line = path.flatMap(([s, t], i): P2[] => {
    if (!i) return [[s, t]];
    const [a, b] = path[i - 1],
      far = Math.max(Math.abs(s - a), Math.abs(t - b) * form.half(s).girth);
    return steps(0, 1, Math.max(0.9 * p.grain, o.width * 1.6) / Math.max(far, 0.1))
      .slice(1)
      .map((k) => [a + (s - a) * k, b + (t - b) * k]);
  });
  const feet = line.map(([s, t]) => touch(form, s, t, side));
  const rows = feet.map(({ p: foot, out }, i) => {
    const way = unit(less(feet[Math.min(feet.length - 1, i + 1)].p, feet[Math.max(0, i - 1)].p)),
      over = unit(cross(out, way)),
      k = o.taper ? Math.sqrt(Math.min(1, Math.min(i, feet.length - 1 - i) / 4)) : 1,
      wide = (o.width / 2) * k * (o.rough?.() ?? 1);
    return [
      [-1, -0.4],
      [-0.62, 0.72],
      [0, 1],
      [0.62, 0.72],
      [1, -0.4],
    ].map(([a, h]) => put(p, add(foot, [over, a * wide], [out, (o.lift ?? 0) + h * o.height * k])));
  });
  p.b.patch(rows, o.paint, o.glow);
}

/** A break in the hull along a path, wandering a little. Open, it is a dark
 * crack. Mended, it is the bright seam of a Gont weld, with short veins. */
export function fracture(
  p: Pen,
  form: Body,
  side: number,
  path: P2[],
  o: { seed: string; mended: boolean; width?: number; wander?: number },
) {
  const roll = random(o.seed),
    g = p.grain,
    width = o.width ?? 0.6 * g,
    wander = o.wander ?? 0.55 * g;
  const line = path.flatMap(([s, t], i): P2[] => {
    if (!i) return [[s, t]];
    const [a, b] = path[i - 1],
      n = Math.max(
        1,
        Math.round((Math.abs(t - b) * form.half(s).girth + Math.abs(s - a)) / Math.max(2.2 * g, width * 3.6)),
      );
    // The knots stay where they were put, so that two sides meet.
    return Array.from({ length: n }, (_, j): P2 => {
      const k = (j + 1) / n,
        off = j + 1 < n ? (roll() - 0.5) * 2 * wander : 0;
      return [a + (s - a) * k + off, b + (t - b) * k];
    });
  });
  const look = o.mended
    ? { paint: weld, height: 0.34 * g, glow: 0.35, rough: () => 0.85 + 0.35 * roll() }
    : { paint: hollow, height: 0.03 * g, lift: 0.22 * g, rough: () => 0.7 + 1.5 * roll() };
  bead(p, form, side, line, { ...look, width });
  for (let i = 2; i < line.length - 2; i += 4) {
    const [s, t] = line[i],
      aft = roll() < 0.5 ? -1 : 1,
      far = g * (1.2 + 2.2 * roll());
    const vein: P2[] = [
      [s, t],
      [s + aft * far * 0.55, t + 0.02 * (roll() - 0.3)],
      [s + aft * far, t + 0.05 * (roll() - 0.5)],
    ];
    bead(p, form, side, vein, { ...look, width: width * 0.5, height: look.height * 0.7 });
  }
}

/** The ribs and stringers that show where tiles have been torn off. */
export function bones(p: Pen, form: Body, spots: Spot[]) {
  const g = p.grain,
    look = { paint: old, width: 0.34 * g, height: 0.3 * g, lift: -0.62 * g };
  for (const { side, s, t, rs, rt } of spots) {
    for (const at of steps(s - rs, s + rs, 1.5 * g))
      bead(
        p,
        form,
        side,
        [
          [at, t - rt],
          [at, t + rt],
        ],
        look,
      );
    for (const at of [t - rt * 0.4, t + rt * 0.45])
      bead(
        p,
        form,
        side,
        [
          [s - rs, at],
          [s + rs, at],
        ],
        look,
      );
  }
}

// ── Fittings on a surface ───────────────────────────────────────────────

// A ring of points on the plane that touches a body: aft and up, in metres.
const flat = (p: Pen, { p: foot, out, aft, up }: ReturnType<typeof touch>, outline: P2[], lift: number) =>
  outline.map(([a, v]) => put(p, add(foot, [aft, a], [up, v], [out, lift])));

/** A short row of round-ended lamps. `lit` says which of them still burn. */
export function lamps(
  p: Pen,
  form: Body,
  side: number,
  [s0, s1]: number[],
  t: number,
  n: number,
  o: { size?: [long: number, tall: number]; lit?: (i: number) => boolean; tint?: number } = {},
) {
  const [long, tall] = o.size ?? [0.95, 0.6],
    k = Math.max(1, tall / 0.6);
  const pill = (grow: number): P2[] => {
    const r = tall / 2 + grow,
      end = Math.max(0, (long - tall) / 2);
    return round(12).map(([a, v]) => [a * r + Math.sign(Math.round(a * 1e3)) * end, v * r]);
  };
  for (let i = 0; i < n; i++) {
    const foot = touch(form, s0 + ((i + 0.5) * (s1 - s0)) / n, t, side),
      burns = o.lit?.(i) ?? true;
    const rim = [
      flat(p, foot, pill(0.2 * k), 0.02),
      flat(p, foot, pill(0.12 * k), 0.3 * k),
      flat(p, foot, pill(0), 0.24 * k),
    ];
    p.b.patch(
      rim.map((r) => [...r, r[0]]),
      seam,
    );
    const glass = [flat(p, foot, pill(0), 0.24 * k), flat(p, foot, pill(-tall * 0.22), 0.32 * k)];
    p.b.skin(glass, burns ? (o.tint ?? lamp) : hollow, undefined, burns ? 1.1 : 0);
  }
}

/** Many small round ports in one line, from a station and share to another:
 * the lit side of a deck on a hull too large for single lamps. `belt` lays a
 * dark strip of that width behind them. */
export function ports(
  p: Pen,
  form: Body,
  side: number,
  [a, b]: [P2, P2],
  n: number,
  o: { size?: number; belt?: number; lit?: (i: number) => boolean; tint?: number } = {},
) {
  const { size = 1.2, belt = 0, tint = lamp } = o;
  if (belt) bead(p, form, side, [a, b], { paint: seam, width: belt, height: 0.06 * p.grain, lift: 0.04 * p.grain });
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const foot = touch(form, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, side);
    const ring = flat(p, foot, round(8, size / 2), 0.17 * p.grain),
      burns = o.lit?.(i) ?? true;
    for (const j of [1, 3, 5])
      p.b.quad(ring[0], ring[j], ring[j + 1], ring[j + 2], burns ? tint : hollow, burns ? 1.1 : 0);
  }
}

/** A bay let into the side of a body, seen from outside: a thick rolled frame
 * standing out by `deep`, dark within, with a lamp strip above and below. It
 * is `long` metres along the hull and `tall` up the side. */
export function dock(
  p: Pen,
  form: Body,
  side: number,
  [s, t]: P2,
  [long, tall]: P2,
  o: { deep?: number; rim?: number; lit?: boolean; paint?: number } = {},
) {
  const foot = touch(form, s, t, side),
    { deep = tall * 0.35, rim = tall * 0.16, lit = true, paint = fresh } = o;
  const ring = (grow: number, lift: number) => {
    const [l, w] = [long / 2 + grow, tall / 2 + grow];
    return flat(p, foot, fillet([[-l, -w], [l, -w], [l, w], [-l, w]], Math.min(l, w) * 0.6, 5), lift); // prettier-ignore
  };
  const turn = (rings: Vec3[][], hex: number) =>
    p.b.patch(
      rings.map((r) => [...r, r[0]]),
      hex,
    );
  turn([ring(rim * 1.5, -deep), ring(rim * 1.3, deep * 0.5), ring(rim, deep * 0.9), ring(rim * 0.5, deep), ring(0, deep * 0.85)], paint); // prettier-ignore
  turn([ring(0, deep * 0.85), ring(-0.02 * tall, deep * 0.1)], hollow);
  p.b.skin([ring(0, deep * 0.1), ring(0, deep * 0.12)], hollow);
  const bar = (at: number, w: number, reach: number, hex: number, glow: number) => {
    const l = long * reach,
      z = tall * at;
    const box: P2[] = [[-l, z - w], [l, z - w], [l, z + w], [-l, z + w]]; // prettier-ignore
    const [q, r, v, x] = flat(p, foot, box, deep * 0.2);
    p.b.quad(q, r, v, x, hex, glow);
  };
  bar(-0.3, tall * 0.12, 0.42, seam, 0);
  bar(0.36, tall * 0.035, 0.4, lit ? core : seam, lit ? 1.2 : 0);
  bar(-0.43, tall * 0.02, 0.4, lit ? lamp : seam, lit ? 1.1 : 0);
}

/** Overlapping scales, the mark of the Urakari: rows that run aft, each
 * scale lying over the root of the next. */
export function scales(
  p: Pen,
  form: Body,
  side: number,
  [s0, s1]: number[],
  [t0, t1]: number[],
  [columns, rows]: [number, number],
  paint: number,
) {
  const roll = random(`scales ${s0} ${side}`),
    long = (s1 - s0) / columns,
    tall = (t1 - t0) / rows;
  for (let c = 0; c < columns; c++)
    for (let r = 0; r < rows - (c % 2); r++) {
      const s = s0 + c * long,
        t = t0 + (r + 0.5 + (c % 2) / 2) * tall;
      const edge = Array.from({ length: 9 }, (_, i) => ((i / 8 - 0.5) * Math.PI) as number);
      const row = (reach: number, lift: number) =>
        edge.map((a) =>
          on(
            p,
            form,
            s + 1.45 * long * reach * Math.cos(a) ** 0.8,
            t + tall * 0.52 * Math.sin(a),
            side,
            lift * p.grain,
          ),
        );
      p.b.patch([row(0, 0.06), row(0.6, 0.3), row(1, 0.42)], kiln(paint, roll));
      p.b.patch([row(1, 0.42), row(0.98, 0)], seam);
    }
}

// Strokes of the figures, in a box 0.6 wide and 1 high.
const figures: Record<string, P2[][]> = {
  0: [[[0, 0], [0.6, 0], [0.6, 1], [0, 1], [0, 0]]],
  1: [[[0.3, 0], [0.3, 1]]],
  2: [[[0, 1], [0.6, 1], [0.6, 0.5], [0, 0.5], [0, 0], [0.6, 0]]],
  3: [[[0, 1], [0.6, 1], [0.6, 0], [0, 0]], [[0.15, 0.5], [0.6, 0.5]]],
  4: [[[0, 1], [0, 0.42], [0.6, 0.42]], [[0.6, 1], [0.6, 0]]],
  5: [[[0.6, 1], [0, 1], [0, 0.5], [0.6, 0.5], [0.6, 0], [0, 0]]],
  6: [[[0.6, 1], [0, 1], [0, 0], [0.6, 0], [0.6, 0.5], [0, 0.5]]],
  7: [[[0, 1], [0.6, 1], [0.25, 0]]],
  8: [[[0, 0], [0.6, 0], [0.6, 1], [0, 1], [0, 0]], [[0, 0.5], [0.6, 0.5]]],
  9: [[[0.6, 0.5], [0, 0.5], [0, 1], [0.6, 1], [0.6, 0], [0, 0]]],
}; // prettier-ignore
/** A number brushed on the side, `high` metres tall, that reads the right way
 * round from outboard. `s` and `t` are its middle. */
export function numeral(p: Pen, form: Body, side: number, [s, t]: P2, high: number, text: string, paint: number) {
  const { girth } = form.half(s),
    wide = high * (0.9 * text.length - 0.3);
  [...text].forEach((figure, i) => {
    for (const stroke of figures[figure])
      bead(
        p,
        form,
        side,
        stroke.map(([x, z]): P2 => [s + side * (high * (x + 0.9 * i) - wide / 2), t + ((z - 0.5) * high) / girth]),
        { paint, width: high * 0.17, height: 0.06 * p.grain, lift: 0.08 * p.grain },
      );
  });
}

/** An upright plate with a rounded edge: a spine, a fin or a tail feather. It
 * stands on `z[0]`, `long` metres from fore to aft, and leans aft by `sweep`. */
export function fin(
  p: Pen,
  o: { s: number; y?: number; long: number; wide: number; z: [number, number]; sweep?: number; paint: number },
) {
  const { s, y = 0, long, wide, sweep = 0 } = o;
  const rings = [0, 0.3, 0.6, 0.85, 0.97, 1].map((h) => {
    const k = Math.sqrt(1 - h ** 2.6);
    return round(12).map(([a, v]) =>
      put(p, [(a * long * k) / 2 - s - sweep * h, y + (v * wide * k) / 2, o.z[0] + (o.z[1] - o.z[0]) * h]),
    );
  });
  p.b.shell(rings, o.paint);
}

/** An air intake lying on a hull: a mouth that faces the bow at `s`, `long`
 * metres of fairing behind it, and the dark within. */
export function scoop(
  p: Pen,
  o: { s: number; y: number; z: number; wide: number; tall: number; long: number; paint?: number },
) {
  const { s, y, z, wide, tall, long, paint = cream } = o;
  const ring = ([back, k]: number[]) =>
    round(18).map(([a, v]) =>
      put(p, [
        -(s + back * long),
        y + (Math.sign(a) * Math.abs(a) ** 0.8 * k * wide) / 2,
        z + (Math.sign(v) * Math.abs(v) ** 0.8 * k * tall) / 2,
      ]),
    );
  const rows = [[1, 0.1], [0.75, 0.55], [0.45, 0.88], [0.12, 1], [0.03, 1.02], [0, 0.94], [0.03, 0.85], [0.03, 0.85], [0.2, 0.8], [0.2, 0.02]]; // prettier-ignore
  p.b.shell(rows.map(ring), (j) => (j < 3 ? paint : j < 6 ? fresh : hollow));
}

/** A round limb through points in metres (ahead of the stem, to port, up):
 * a mast, a strut, a crane or a rib. Give one radius, or one for each point. */
export function limb(
  p: Pen,
  points: Vec3[],
  r: number | number[],
  paint: number,
  o: { n?: number; glow?: number } = {},
) {
  const n = o.n ?? 8;
  let over: Vec3 | undefined;
  const rings = points.map((at, i) => {
    const way = unit(less(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]));
    // Carry the last frame along, so that the limb does not twist.
    const side = over ?? (Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    const up = unit(cross(cross(way, side as Vec3), way));
    over = up;
    const across = cross(way, up);
    return round(n, typeof r === 'number' ? r : r[i]).map(([a, v]) => put(p, add(at, [across, a], [up, v])));
  });
  p.b.skin(rings, paint, paint, o.glow);
}

/** A row of dark slits, each running up the side. */
export function vents(
  p: Pen,
  form: Body,
  side: number,
  s: number,
  n: number,
  [t0, t1]: number[],
  o: { pitch?: number; width?: number } = {},
) {
  const { pitch = 0.9 * p.grain, width = 0.42 * p.grain } = o;
  for (let i = 0; i < n; i++)
    patch(p, form, side, [s + i * pitch, s + i * pitch + width], [t0, t1], seam, { lift: 0.2 * p.grain, rim: hollow });
}

/** A docking collar on the side of a body, with a door 2.1 m high in it. */
export function collar(p: Pen, form: Body, side: number, s: number, t: number, r = 1.9) {
  const foot = touch(form, s, t, side);
  const deep = Math.max(1, r / 1.9);
  const hoop = (k: number, lift: number) => flat(p, foot, round(24, r * k), lift * deep);
  const turn = (rings: Vec3[][], paint: number) =>
    p.b.patch(
      rings.map((ring) => [...ring, ring[0]]),
      paint,
    );
  turn([hoop(1.42, -0.5), hoop(1.4, 0.3), hoop(1.32, 0.48)], shade);
  turn([hoop(1.2, 0.3), hoop(1.2, 0.8), hoop(1.12, 0.98), hoop(1, 0.98), hoop(0.93, 0.84), hoop(0.92, 0.2)], fresh);
  turn([hoop(1.32, 0.46), hoop(1.18, 0.47)], seam);
  p.b.skin([hoop(0.94, 0.3), hoop(0.92, 0.32)], seam);
  const door = (grow: number): P2[] => {
    const [w, h] = [0.55 + grow, 1.05 + grow];
    return fillet([[-w, -h], [w, -h], [w, h], [-w, h]], 0.35, 3); // prettier-ignore
  };
  p.b.skin([flat(p, foot, door(0), 0.3 * deep), flat(p, foot, door(-0.05), 0.34 * deep + 0.08)], cream);
  for (const a of [-1, 1])
    p.b.skin(
      [0.12, 0.08].map((size, i) =>
        flat(
          p,
          foot,
          round(8, size).map(([v, w]) => [v + a * r * 0.62, w + 0.6]),
          0.34 * deep + i * 0.05,
        ),
      ),
      lamp,
      lamp,
      1.6,
    );
}

// ── Seats for parts ─────────────────────────────────────────────────────

type Seat = Pick<Hardpoint, 'at' | 'up' | 'facing'>;
// Points about a mount: along its facing, across it and out of the hull.
function about({ u }: Pen, { at, up, facing }: Seat) {
  const out = unit(up);
  let ahead = add(facing, [out, -(facing[0] * out[0] + facing[1] * out[1] + facing[2] * out[2])]);
  ahead = unit(Math.hypot(...ahead) < 1e-3 ? [out[2], 0, -out[0]] : ahead);
  const over = cross(out, ahead);
  return (outline: P2[], lift: number) =>
    outline.map(([a, v]) => add(at, [ahead, a * u], [over, v * u], [out, lift * u]));
}
/** A round pad with a soft edge, a little wider than the ring of a mount of
 * that size. The part stands on its flat top. `skirt` is how far it reaches down. */
export function pad(
  p: Pen,
  seat: Seat,
  size: keyof typeof ringRadius,
  skirt = Math.min(1.4 * p.grain, ringRadius[size] * 0.66),
) {
  const r = ringRadius[size],
    ring = about(p, seat),
    // A small pad on a very large hull does with fewer sides.
    n = r * p.u < 2.1 ? 14 : 28,
    soft = Math.min(0.35 * p.grain, r * 0.2);
  p.b.skin(
    [
      ring(round(n, r * 1.16 + soft), -skirt),
      ring(round(n, r * 1.16 + soft), -soft),
      ring(round(n, r * 1.16 + soft * 0.7), -soft * 0.3),
      ring(round(n, r * 1.16), 0),
    ],
    shade,
    old,
  );
}
/** A flat bed with round corners and a raised lip, for a bay or a sensor. */
export function tray(
  p: Pen,
  seat: Seat,
  long: number,
  wide: number,
  o: { lip?: number; skirt?: number; paint?: number; bed?: number } = {},
) {
  const { lip = 0.3, skirt = 1.6, paint = cream, bed = seam } = o,
    ring = about(p, seat);
  const edge = (grow: number) => {
    const [l, w] = [long / 2 + grow, wide / 2 + grow];
    return fillet([[-l, -w], [l, -w], [l, w], [-l, w]], Math.min(l, w) * 0.42, 6); // prettier-ignore
  };
  p.b.skin(
    [
      ring(edge(0.62 + 0.4 * skirt), -skirt),
      ring(edge(0.62 + 0.14 * skirt), -0.55 * skirt),
      ring(edge(0.62), -0.12 * skirt),
      ring(edge(0.42), lip * 0.8),
      ring(edge(0.2), lip),
      ring(edge(0.03), lip * 0.7),
      ring(edge(0), 0),
    ],
    paint,
    bed,
  );
}

/** Every seat of a mount list, so that a mount is placed once, in the data
 * file. Mounts named in `beds` get a tray of that length, beam and skirt. The
 * other turrets and outside fittings get a pad. */
export function seats(
  p: Pen,
  rows: readonly MountRow[],
  beds: Record<string, [long: number, wide: number, skirt?: number]> = {},
) {
  for (const point of layout(rows).hardpoints) {
    const bed = beds[point.id];
    if (bed) tray(p, point, bed[0], bed[1], { skirt: bed[2] });
    else if (!point.builtIn && (point.mount === 'turret' || point.mount === 'external')) pad(p, point, point.size);
  }
}

type Spout = { form: Body; end: number; half: number; floor: number };
/** Bows open like the lip of a jug, each with a bed for a fixed gun. A bow is
 * cut down to `floor` from its stem to station `end`. Call this once, after
 * the skins and before anything else is laid. It wants an unturned pen. */
export function spouts(p: Pen, list: Spout[]) {
  const arc = Array.from({ length: 9 }, (_, i) => (i / 8 - 0.5) * Math.PI);
  for (const { form, end, half, floor } of list) {
    const plan = [
      [form.from - 300, -half],
      ...arc.map((a) => [end - half + half * Math.cos(a), half * Math.sin(a)]),
      [form.from - 300, half],
    ];
    p.b.cutWell(
      plan.map(([s, y]) => [200 - s * p.u, (form.y + y) * p.u]),
      floor * p.u,
    );
  }
  for (const one of list) line(p, one);
}
function line(p: Pen, { form, end, half, floor }: Spout) {
  const { b, grain: g } = p,
    turn = end - half,
    lay = (s: number, y: number, z: number) => put(p, [-s, form.y + y, z]);
  // The bed is a trough: flat under the gun, and rounded up into its walls.
  const rise = (y: number) => {
    const e = Math.max(0, Math.abs(y) / half - 0.55) / 0.45;
    return 0.45 * half * (1 - Math.sqrt(Math.max(0, 1 - e * e)));
  };
  // Where the upper surface reaches a level, going aft from the stem.
  const reach = (y: number, level: number) => {
    let a = form.from,
      z = form.from + form.nose;
    for (let i = 0; i < 24; i++) {
      const m = (a + z) / 2;
      if (roof(form, m, y) < level) a = m;
      else z = m;
    }
    return z;
  };
  const wall = floor + rise(half),
    first = reach(half, wall);
  // Down one side, round the end and back, each with its way out in plan.
  type Edge = { s: number; y: number; out: P2 };
  const run = steps(first, turn, Math.max(1.4 * g, (end - form.from) / 30)).slice(0, -1);
  const path: Edge[] = [
    ...run.map((s) => ({ s, y: -half, out: [0, -1] as P2 })),
    ...Array.from({ length: 9 }, (_, i) => (i / 8 - 0.5) * Math.PI).map((a) => ({
      s: turn + half * Math.cos(a),
      y: half * Math.sin(a),
      out: [Math.cos(a), Math.sin(a)] as P2,
    })),
    ...run.reverse().map((s) => ({ s, y: half, out: [0, 1] as P2 })),
  ];
  // The lip grows out of the bow, and stands full 3 m behind it.
  const lip = (off: number, lift: number) =>
    path.map(({ s, y, out }) => {
      const k = g * Math.min(1, 0.15 + (s - first) / (3 * g));
      const [a, v] = [s + out[0] * off * k, y + out[1] * off * k];
      return lay(a, v, Math.max(wall, roof(form, a, v)) + lift * k);
    });
  b.patch([lip(0.75, -0.1), lip(0.6, 0.22), lip(0.32, 0.38), lip(0.08, 0.3), lip(0, 0.05)], fresh);
  b.patch([lip(0, 0.05), path.map(({ s, y }) => lay(s, y, wall))], old);
  // Close together at the sides, where the bed turns up.
  const lanes = Array.from({ length: 17 }, (_, i) => half * Math.sin(((i / 8 - 1) * Math.PI) / 2));
  b.patch(
    lanes.map((y) => {
      const z = floor + rise(y),
        a = reach(y, z),
        far = turn + Math.sqrt(Math.max(0, half * half - y * y));
      return [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.93, 0.97, 1].map((k) => {
        const s = a + (far - a) * k;
        return lay(s, y, floor + rise(Math.hypot(Math.max(0, s - turn), y)));
      });
    }),
    seam,
  );
  // The pouring lip rolls over the front edge of the bed, down past the cut.
  b.patch(
    [
      [0, 0, -0.5, 0.05],
      [0, 0, 0, 0.24],
      [0.25, 0.3, 0.22, 0.2],
      [0.7, 0.7, 0.2, 0.05],
      [1.2, 1, 0.02, -0.02],
    ].map(([drop, share, ahead, up]) =>
      lanes.map((y) => {
        const z = floor + rise(y) * (1 - share) - drop * g * (1 - 0.65 * (y / half) ** 2);
        return lay(reach(y, z) - ahead * g, y, z + up * g);
      }),
    ),
    fresh,
  );
}

// ── Large pieces ────────────────────────────────────────────────────────

/** A blister with a curved row of bridge windows across its front. `s` and
 * `z` are where it begins and ends, `fore` the share of it ahead of its widest
 * place, and `brow` the ridge over the windows. No `panes`, no windows. */
export function blister(
  p: Pen,
  o: {
    s: [number, number];
    z: [number, number];
    wide: number;
    seed: string;
    y?: number;
    panes?: number;
    arc?: number;
    fore?: number;
    lean?: number;
    brow?: number;
    lit?: (i: number) => boolean;
    paint?: number;
  },
) {
  const { panes = 0, arc = 1.75, fore = 0.36, lean = 0, brow = 0.3 * p.grain, y = 0, paint = cream } = o,
    roll = random(o.seed),
    long = o.s[1] - o.s[0],
    mid = o.s[0] + fore * long;
  // Height as a share, how far the ring stands out, and what lies above it.
  // Two rings at one height leave a crease. The foot flares like thrown clay.
  type Level = [h: number, out: number, kind: 'tile' | 'glass' | 'brow'];
  const flare = o.wide * 0.09,
    sill = 0.06 * p.grain,
    foot: Level[] = [0, 0.05, 0.11, 0.18, 0.27].map((h) => [h, flare * (1 - h / 0.27) ** 2.2, 'tile']);
  const levels: Level[] = panes
    ? [
        ...foot,
        [0.36, 0, 'tile'],
        [0.44, sill, 'tile'],
        [0.44, sill, 'tile'],
        [0.45, -sill, 'glass'],
        [0.63, -sill, 'brow'],
        [0.63, -sill, 'brow'],
        [0.635, brow * 0.8, 'brow'],
        [0.665, brow, 'brow'],
        [0.7, brow * 0.55, 'brow'],
        ...[0.73, 0.81, 0.88, 0.94, 0.98, 1].map((h): Level => [h, 0, 'tile']),
      ]
    : [...foot, ...[0.42, 0.55, 0.67, 0.78, 0.87, 0.94, 0.98, 1].map((h): Level => [h, 0, 'tile'])];
  const front = Array.from({ length: Math.max(1, panes) }, (_, i) => {
    const w = (2 * arc) / Math.max(1, panes),
      a = -arc + i * w;
    return [0.08, 0.36, 0.64, 0.92].map((k) => a + k * w);
  }).flat();
  const back = steps(front.at(-1)!, front[0] + 2 * Math.PI, 0.24).slice(1, -1);
  const angles = [...front, ...back];
  const rings = levels.map(([h, out]) => {
    const size = Math.max(0, 1 - h ** 2.5) ** (1 / 2.5),
      grow = h < 1 ? out : 0;
    return angles.map((a) => {
      const c = Math.cos(a),
        reach = (c > 0 ? fore : 1 - fore) * long * size + grow;
      return put(p, [
        -(mid + lean * h - c * reach),
        y + Math.sin(a) * ((o.wide / 2) * size + grow),
        o.z[0] + (o.z[1] - o.z[0]) * h,
      ]);
    });
  });
  const tones = levels.map(() => Array.from({ length: 12 }, () => kiln(roll() < 0.12 ? shade : paint, roll)));
  const pane = (i: number) => (i < 4 * panes && i % 4 < 3 ? i >> 2 : -1);
  const burns = (i: number) => pane(i) >= 0 && (o.lit?.(pane(i)) ?? true);
  p.b.shell(
    rings,
    (j, i) => {
      const kind = levels[j][2];
      if (kind === 'brow') return fresh;
      if (kind === 'glass' && i < 4 * panes - 1) return pane(i) < 0 ? seam : burns(i) ? lamp : hollow;
      return tones[j][Math.floor((i / angles.length) * 12)];
    },
    { glow: (j, i) => (levels[j][2] === 'glass' && burns(i) ? 1.35 : 0) },
  );
}

/** A round drive with a rolled lip, like the mouth of a jar, facing aft at station s. */
export function drive(p: Pen, s: number, y: number, z: number, r: number, lit = true) {
  const hoop = ([back, k]: number[]) => round(32, r * k).map(([v, w]) => put(p, [-(s - back * r), y + v, z + w]));
  const turn = (rings: number[][], paint: number, glow = 0) =>
    p.b.patch(
      rings.map((ring) => {
        const h = hoop(ring);
        return [...h, h[0]];
      }),
      paint,
      glow,
    );
  turn([[0.5, 0.9], [0.42, 1], [0.12, 1.06], [0.02, 1.02], [0, 0.95], [0.05, 0.88], [0.2, 0.83]], old); // prettier-ignore
  turn([[0.2, 0.83], [0.62, 0.76]], hollow); // prettier-ignore
  const disc = (back: number, k: number, paint: number, glow: number) =>
    p.b.skin([hoop([back, k]), hoop([back - 0.03, k * 0.94])], paint, paint, lit ? glow : 0);
  disc(0.6, 0.77, lit ? jet : hollow, 1.3);
  disc(0.54, 0.27, lit ? core : seam, 1.8);
  // Two rings in the stream, held by four spokes.
  for (const k of [0.5, 0.66]) turn([[0.5, k - 0.025], [0.38, k - 0.025], [0.38, k + 0.025], [0.5, k + 0.025]], seam); // prettier-ignore
  for (const [c, d] of round(4).map(([a, v]) => [(a - v) * Math.SQRT1_2, (a + v) * Math.SQRT1_2])) {
    const at = (k: number, w: number, back: number) =>
      put(p, [-(s - back * r), y + r * (c * k - d * w), z + r * (d * k + c * w)]);
    const bar = (back: number) => [at(0.48, -0.03, back), at(0.8, -0.03, back), at(0.8, 0.03, back), at(0.48, 0.03, back)]; // prettier-ignore
    p.b.skin([bar(0.48), bar(0.37)], seam);
  }
}

/** An engine pod: a glazed jar with a drive in its mouth, hugging the body.
 * It returns its form, so that the hull can hang patches and lamps on it. */
export function pod(
  p: Pen,
  o: { s: [number, number]; y: number; z: number; r: number; seed: string; glaze?: Partial<Glaze>; lit?: boolean },
) {
  const { y, z, r } = o,
    [s0, s1] = o.s,
    long = s1 - s0,
    lip = r * 0.8;
  const row = (k: number, w: number): Station => [s0 + k * (long - lip * 0.4), w * r, z + w * r, z - w * r, z];
  const form = body([row(0, 0.86), row(0.3, 0.99), row(0.55, 1), row(0.82, 0.93), row(1, 0.8)], {
    nose: Math.min(long * 0.3, r * 2.4),
    square: 2.1,
    y,
  });
  glaze(p, form, {
    seed: o.seed,
    strakes: Math.max(6, Math.round((r * 2.6) / p.grain)),
    pitch: 1.5 * p.grain,
    lap: 0.1 * p.grain,
    ...o.glaze,
  });
  cap(p, form, r * 0.42, fresh);
  drive(p, s1, y, z, lip, o.lit);
  return form;
}
