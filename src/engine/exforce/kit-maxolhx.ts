import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Halo } from './model';
import {
  at,
  HullBuilder,
  ball,
  barrel,
  bell,
  blade,
  collar,
  ease,
  fillet,
  hoop,
  ring,
  slab,
  spot,
  stops,
  tube,
  turned,
  U,
  type P2,
  type P3,
} from './parts';

// Parts for the Maxolhx, and for the human ships made out of theirs. The look
// is a big cat stalking low: a lowered head, heavy shoulders, a thin waist and
// haunches at the drives. A dark core carries thick overlapping shells, and the
// machinery shows in the gaps. Stations, y and z are thousandths of the length.

// ---- Paint. The shells are dark, so their edges are pale to hold the shape.
export const coat = 0x414957, // main shells
  mane = 0x2f3540, // second shells, a tone darker
  under = 0x1c2028, // core and gaps
  steel = 0x74829a, // edges, collars, gun metal
  pale = 0xa8b6ca, // the thinnest trims only
  void_ = 0x07080c, // bores and wells
  red = 0xff2616, // slit lights
  hot = 0xff6040, // the middle of a slit
  ion = 0x5fa4ff, // drive bed
  star = 0xf0f7ff, // drive core
  frost = 0xbfe0ff, // lenses, coils and small lamps
  brass = 0x9a8456; // ornament of the old ships

const metalDark = 0x4d5868,
  // Lit glass. The crew of a hunter keeps the lamps low.
  pane = 0x9cc4e8;

// ---- Bodies. A body is one smooth hull with knots of
// [station, half width, top, bottom, widest line, power above, power below].
// Power 2 is round, 3 has square shoulders and 1.6 comes to an edge. An eighth
// number moves the section to port, for a body that curves inward.
export type Body = { knots: number[][]; y?: number; z?: number };

// A place on a body is a station and a share of the way round it: 0 is the
// keel, 0.5 the widest line on the port side and 1 the crown. From 1 to 2 it
// comes down the starboard side, and below 0 it goes up that side.
function outlined([, half, top, bottom, waist = (top + bottom) / 2, up = 2.3, low = 2]: number[], v: number): P2 {
  const a = (v - 0.5) * Math.PI,
    c = Math.cos(a),
    d = Math.sin(a),
    p = 2 / (d > 0 ? up : low);
  return [
    half * Math.sign(c) * Math.abs(c) ** p,
    waist + Math.sign(d) * Math.abs(d) ** p * (d > 0 ? top - waist : waist - bottom),
  ];
}
// Many points of a shell share a station, so each section is worked out once.
const sections = new WeakMap<Body, Map<number, number[]>>();
function section(body: Body, s: number) {
  let known = sections.get(body);
  if (!known) sections.set(body, (known = new Map()));
  let k = known.get(s);
  if (!k) known.set(s, (k = ease(body.knots, s)));
  return k;
}
const place = (body: Body, s: number, v: number): P3 => {
  const k = section(body, s),
    [y, z] = outlined(k, v);
  return [s, (body.y ?? 0) + (k[7] ?? 0) + y, (body.z ?? 0) + z];
};
// The way out of a body, as [aft, port, up].
export function outward(body: Body, s: number, v: number): P3 {
  const first = body.knots[0][0],
    last = body.knots.at(-1)![0];
  const a = place(body, Math.max(first, s - 2), v),
    c = place(body, Math.min(last, s + 2), v),
    d = place(body, s, v - 0.012),
    e = place(body, s, v + 0.012);
  const n = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).cross(new Vector3(e[0] - d[0], e[1] - d[1], e[2] - d[2]));
  if (!n.lengthSq()) return [0, 0, 1];
  n.normalize();
  const angle = (v - 0.5) * Math.PI;
  if (n.y * Math.cos(angle) + n.z * Math.sin(angle) < 0) n.negate();
  return [n.x, n.y, n.z];
}
// The point itself, raised off the surface by so many thousandths.
export function on(body: Body, s: number, v: number, lift = 0): P3 {
  const p = place(body, s, v);
  if (!lift) return p;
  const n = outward(body, s, v);
  return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
}

// The bare body, for the dark core under the shells.
export function core(b: HullBuilder, body: Body, paint = under, o: { step?: number; n?: number; cap?: number; from?: number; to?: number; shrink?: number } = {}) {
  // A core of long steps cuts corners. `shrink` keeps it under its shells.
  const n = o.n ?? 36,
    k0 = o.shrink ?? 1,
    shrunk = ([y, z]: P2, mid: number): P2 => [y * k0, mid + (z - mid) * k0];
  b.skin(
    stops(body.knots, o.step ?? 14, o.from, o.to).map((s) => {
      const k = ease(body.knots, s);
      return ring(s, Array.from({ length: n }, (_, i) => shrunk(outlined(k, (2 * (i + 0.5)) / n), k[4] ?? 0)), (body.y ?? 0) + (k[7] ?? 0), body.z);
    }),
    paint,
    o.cap ?? paint,
  );
}

// The part of a body above a level, or below it, between two stations. With
// one of each a hull has an opening from side to side, such as a hangar.
export function deck(b: HullBuilder, body: Body, [s0, s1]: [number, number], z: number, above: boolean, paint = under, cap = paint) {
  const n = 36,
    flip = above ? 1 : -1;
  b.skin(
    stops([[s0], [s1]], 14).map((s) => {
      const k = ease(body.knots, s),
        all = Array.from({ length: n }, (_, i) => outlined(k, (2 * (i + 0.5)) / n));
      // Beam of the body at the level itself.
      const [, half, top, bottom, waist = (top + bottom) / 2, up = 2.3, low = 2] = k;
      const share = Math.min(1, Math.abs((z - waist) / ((z > waist ? top : bottom) - waist))),
        edge = half * (1 - share ** (z > waist ? up : low)) ** (1 / (z > waist ? up : low));
      return ring(
        s,
        all.map(([y, w]): P2 => ((w - z) * flip >= 0 ? [y, w] : [Math.sign(y) * Math.min(Math.abs(y), edge), z])),
        (body.y ?? 0) + (k[7] ?? 0),
        body.z,
      );
    }),
    paint,
    cap,
  );
}

// A turned part with no end caps, for collars and sleeves whose ends nobody
// sees. The profile is [station, radius], as for turned().
export function sleeve(b: HullBuilder, y: number, z: number, profile: number[][], paint: number, o: { n?: number; glow?: number } = {}) {
  const n = o.n ?? 16;
  b.shell(
    profile.map(([s, r]) =>
      ring(
        s,
        Array.from({ length: n }, (_, i): P2 => {
          const a = ((i + 0.5) * 2 * Math.PI) / n;
          return [r * Math.cos(a), r * Math.sin(a)];
        }),
        y,
        z,
      ),
    ),
    paint,
    { glow: o.glow },
  );
}

// ---- Shells. A thick plate that follows a body.
export type Hide = {
  // Stations from and to, and the share of the way round. A range past 1 or
  // below 0 is one plate over the crown or under the keel. Any other range is
  // drawn on both sides of the body, or with `only` on the port (1) or the
  // starboard (-1) side of it, where it may also pass the crown or the keel.
  s: [number, number];
  v: [number, number];
  // The range at the aft end, when the plate widens or slants.
  aft?: [number, number];
  // How much farther aft each end stands at the crown (or at the keel, or at
  // the upper edge) than at the lower edge: [fore end, aft end].
  rake?: [number, number];
  // Share of the width drawn in at each end. 1 comes to a point.
  nose?: number;
  tail?: number;
  // Height off the body at the fore and the aft end. Shells that rise aft
  // overlap like scales.
  lift?: number | [number, number];
  paint?: number;
  // The rim. It is what the eye reads against black.
  edge?: number;
  // A pale band along the aft edge.
  trim?: number;
  glow?: number;
  only?: 1 | -1;
  rows?: number;
  cols?: number;
  // No rim, for a thin inlay that nobody sees from the side.
  flush?: boolean;
};
// Where a shell lies: t runs aft along it and u across it, both from 0 to 1.
// `over` says that it is one plate over the crown (1) or under the keel (0).
function sheet(body: Body, o: Hide) {
  const [from, to] = o.s,
    [lo, hi] = o.v,
    [lo1, hi1] = o.aft ?? o.v,
    [r0, r1] = o.rake ?? [0, 0],
    [l0, l1] = typeof o.lift === 'number' ? [o.lift, o.lift] : (o.lift ?? [1.6, 1.6]);
  const over = o.only ? undefined : hi > 1 ? 1 : lo < 0 ? 0 : undefined;
  const run = 0.32,
    pinch = (t: number) =>
      (t < run ? 1 - (o.nose ?? 0) * (1 - Math.sin(((t / run) * Math.PI) / 2)) : 1) *
      (t > 1 - run ? 1 - (o.tail ?? 0) * (1 - Math.sin((((1 - t) / run) * Math.PI) / 2)) : 1);
  const find = (t: number, u: number, extra: number, starboard: boolean) => {
    const a = lo + (lo1 - lo) * t,
      c = hi + (hi1 - hi) * t,
      v = (a + c) / 2 + (u - 0.5) * (c - a) * pinch(t),
      w = over === undefined ? u : 1 - Math.min(1, Math.abs(v - over) / (over ? 1 - lo : hi));
    const s = from + r0 * w + t * (to + r1 * w - from - r0 * w);
    return spot(on(body, s, starboard ? 2 - v : v, extra === -1 ? -0.7 : l0 + (l1 - l0) * t + extra));
  };
  return { over, at: find };
}
export function hide(b: HullBuilder, body: Body, o: Hide) {
  const [from, to] = o.s,
    [lo, hi] = o.v,
    { over, at: spotted } = sheet(body, o);
  const drawn = o.nose || o.tail;
  const rows = o.rows ?? Math.max(drawn ? 8 : 2, Math.ceil((to - from) / 15)),
    cols = o.cols ?? Math.max(2, Math.ceil((hi - lo) * 16));
  const line = (n: number, f: (t: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  for (const starboard of over !== undefined ? [false] : [false, true]) {
    if (o.only && starboard === o.only > 0) continue;
    const paint = o.paint ?? coat,
      edge = o.edge ?? steel,
      glow = o.glow ?? 0;
    b.patch(
      Array.from({ length: rows + 1 }, (_, j) => line(cols, (u) => spotted(j / rows, u, 0, starboard))),
      paint,
      glow,
    );
    if (!o.flush) for (const t of [0, 1])
      b.patch([line(cols, (u) => spotted(t, u, 0, starboard)), line(cols, (u) => spotted(t, u, -1, starboard))], edge, glow);
    if (!o.flush) for (const u of [0, 1])
      b.patch([line(rows, (t) => spotted(t, u, 0, starboard)), line(rows, (t) => spotted(t, u, -1, starboard))], edge, glow);
    if (o.trim !== undefined) {
      const band = Math.min(0.3, 2.6 / (to - from));
      b.patch(
        [1 - band, 1].map((t) => line(cols, (u) => spotted(t, u, 0.18, starboard))),
        o.trim,
      );
    }
  }
}

// ---- Small things on a body.

// A tapered block that stands square on the surface: [length, width, height].
export function stud(b: HullBuilder, body: Body, s: number, v: number, [long, wide, high]: P3, paint: number, glow = 0) {
  const n = new Vector3(...outward(body, s, v)),
    p = new Vector3(...place(body, s, v)),
    f = new Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize(),
    l = new Vector3().crossVectors(n, f);
  const corner = (i: number, j: number, up: number, k: number) => {
    const q = p.clone().addScaledVector(f, (i * long * k) / 2).addScaledVector(l, (j * wide * k) / 2).addScaledVector(n, up);
    return spot([q.x, q.y, q.z]);
  };
  const foot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => corner(i, j, -0.8, 1)),
    top = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => corner(i, j, high, 0.8));
  b.quad(top[0], top[1], top[2], top[3], paint, glow);
  for (let i = 0; i < 4; i++) b.quad(foot[i], foot[(i + 1) % 4], top[(i + 1) % 4], top[i], paint, glow);
}

// The same scatter on every build, so a ship never changes between visits.
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// Machinery for the gaps between shells, on both sides: boxes, ducts and a few
// lamps. `size` is the length of a common box.
export function guts(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  [v0, v1]: [number, number],
  n: number,
  o: { size?: number; high?: number; seed?: number; lamp?: number } = {},
) {
  const size = o.size ?? 7,
    high = o.high ?? 1.4;
  for (let i = 0; i < n; i++) {
    const k = (o.seed ?? 1) * 97 + i * 5,
      s = s0 + ((i + 0.2 + chance(k) * 0.6) * (s1 - s0)) / n,
      v = v0 + chance(k + 1) * (v1 - v0),
      lit = i % 6 === 4;
    const box: P3 = lit
      ? [size * 0.35, size * 0.16, high * 0.7]
      : [size * (0.5 + chance(k + 2)), size * (0.25 + chance(k + 3) * 0.4), high * (0.5 + chance(k + 4) * 0.9)];
    const paint = lit ? (o.lamp ?? red) : i % 3 ? mane : i % 2 ? steel : 0x4d5666;
    for (const w of [v, 2 - v]) stud(b, body, s, w, box, paint, lit ? 1.5 : 0);
  }
}
// A louvre: a dark well with slats across it.
export function vents(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  v: [number, number],
  n: number,
  o: { lift?: number; only?: 1 | -1; paint?: number; edge?: number; glow?: number } = {},
) {
  const lift = o.lift ?? 0,
    pitch = (s1 - s0) / n,
    grid = { rows: 1, cols: 2, only: o.only };
  hide(b, body, { ...grid, rows: 2, s: [s0, s1], v, lift: lift + 0.35, paint: o.glow ?? void_, edge: o.edge ?? steel, glow: o.glow ? 0.8 : 0 });
  for (let i = 0; i < n; i++)
    hide(b, body, { ...grid, s: [s0 + (i + 0.12) * pitch, s0 + (i + 0.72) * pitch], v, lift: [lift + 0.5, lift + 1.5], paint: o.paint ?? mane });
}
// Slanted missile doors in a row, like gills, on both sides. The range is the
// height of a door and `slant` how far aft its upper end leans, in stations.
export function doors(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  v: [number, number],
  n: number,
  o: { lift?: number; slant?: number; paint?: number; edge?: number; lamp?: number; only?: 1 | -1 } = {},
) {
  const pitch = (s1 - s0) / n,
    lift = o.lift ?? 0,
    slant = o.slant ?? pitch * 0.5,
    h = v[1] - v[0],
    leaf = { rake: [slant, slant] as [number, number], cols: 5, only: o.only };
  for (let i = 0; i < n; i++) {
    const s = s0 + i * pitch;
    hide(b, body, { ...leaf, s: [s, s + pitch * 0.86], v, lift: lift + 0.5, paint: void_, edge: o.edge ?? steel });
    hide(b, body, {
      ...leaf,
      s: [s + pitch * 0.09, s + pitch * 0.76],
      v: [v[0] + h * 0.07, v[1] - h * 0.07],
      lift: [lift + 1, lift + 2.6],
      paint: o.paint ?? mane,
      edge: o.edge ?? steel,
    });
    for (const w of o.only ? [o.only > 0 ? v[0] : 2 - v[0]] : [v[0], 2 - v[0]])
      stud(b, body, s + pitch * 0.5, w + (w > 1 ? 1 : -1) * h * 0.08, [pitch * 0.18, pitch * 0.05, lift + 1], o.lamp ?? red, 1.5);
  }
}
// A knot of hatches, a sensor dome and a lamp, to break a long shell. Lift is
// the height of the shell it stands on.
export function cluster(b: HullBuilder, body: Body, s: number, v: number, size: number, o: { lift?: number; seed?: number; lamp?: number } = {}) {
  const lift = o.lift ?? 0,
    k = (o.seed ?? 1) * 31;
  // The share of the way round that is half as wide as the size.
  const p = on(body, s, v - 0.01),
    q0 = on(body, s, v + 0.01),
    turn = (0.011 * size) / (Math.hypot(q0[1] - p[1], q0[2] - p[2]) || 1);
  for (const flip of v === 1 ? [false] : [false, true]) {
    const w = (q: number) => (flip ? 2 - q : q);
    hide(b, body, {
      s: [s - size * 1.7, s + size * 1.5],
      v: [v - turn * 1.1, v + turn * 1.1],
      nose: 0.3,
      tail: 0.3,
      rows: 6,
      cols: 3,
      lift: lift + size * 0.05,
      paint: mane,
      only: v === 1 ? undefined : flip ? -1 : 1,
    });
    for (let i = 0; i < 6; i++) {
      const long = size * (0.35 + 0.5 * chance(k + i)),
        wide = size * (0.2 + 0.25 * chance(k + i + 9));
      stud(b, body, s + size * (((i * 0.62) % 2.4) - 1.2), w(v + turn * (chance(k + i + 20) - 0.5) * 2), [long, wide, lift + size * (0.12 + 0.12 * chance(k + i + 40))], i % 3 === 1 ? steel : mane);
    }
    const [q, y, z] = on(body, s + size * 0.2, w(v + turn * 0.4), lift);
    ball(b, q, y, z, size * 0.17, 0x596477, { n: 9 });
    stud(b, body, s - size * 1.3, w(v), [size * 0.22, size * 0.1, lift + size * 0.12], o.lamp ?? frost, 1.4);
  }
}
// A pipe that runs along a body between two shares of the way round it.
export function vein(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  [v0, v1]: [number, number],
  r: number,
  paint: number,
  o: { glow?: number; lift?: number; n?: number } = {},
) {
  const steps = Math.max(2, Math.ceil((s1 - s0) / 26));
  const path = (flip: boolean) =>
    Array.from({ length: steps + 1 }, (_, i): P3 => {
      const t = i / steps,
        v = v0 + (v1 - v0) * t;
      return on(body, s0 + (s1 - s0) * t, flip ? 2 - v : v, o.lift ?? r * 0.6);
    });
  for (const flip of v0 === 1 && v1 === 1 ? [false] : [false, true]) tube(b, path(flip), r, paint, { n: o.n ?? 6, glow: o.glow });
}

// A red slit light: a half-closed eye. The range is the height of the opening
// at its widest, and `slant` lifts the aft end. A heavy lid hangs over it.
export function slit(
  b: HullBuilder,
  body: Body,
  s: [number, number],
  v: [number, number],
  o: { slant?: number; lid?: number | false; lift?: number; tint?: number; paint?: number; only?: 1 | -1 } = {},
) {
  const slant = o.slant ?? 0,
    h = v[1] - v[0],
    mid = (v[0] + v[1]) / 2,
    lift = o.lift ?? 0.5,
    long = s[1] - s[0];
  const band = (k: number, dv = 0): Pick<Hide, 'v' | 'aft'> => ({
    v: [mid + dv - h * k, mid + dv + h * k],
    aft: [mid + dv + slant - h * k, mid + dv + slant + h * k],
  });
  const lens = { nose: 1, tail: 1, rows: 10, cols: 2, only: o.only, flush: true };
  hide(b, body, { ...lens, s: [s[0] - long * 0.08, s[1] + long * 0.1], ...band(0.95), lift, paint: void_, edge: void_ });
  hide(b, body, { ...lens, s, ...band(0.5), lift: lift + 0.4, paint: o.tint ?? red, edge: o.tint ?? red, glow: 1.7 });
  hide(b, body, {
    ...lens,
    s: [s[0] + long * 0.12, s[1] - long * 0.12],
    ...band(0.2, -h * 0.05),
    lift: lift + 0.6,
    paint: hot,
    edge: hot,
    glow: 2.2,
  });
  if (o.lid === false) return;
  const lid = o.lid ?? 3;
  hide(b, body, {
    s: [s[0] - long * 0.14, s[1] + long * 0.16],
    v: [mid + h * 0.12, mid + h * 1.15],
    aft: [mid + slant + h * 0.12, mid + slant + h * 1.15],
    nose: 0.8,
    tail: 0.8,
    rows: 12,
    cols: 3,
    lift: [lift + lid * 0.7, lift + lid],
    paint: o.paint ?? coat,
    only: o.only,
  });
}

// Low scutes along the crown, each rising aft, like raised hackles.
export function hackles(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  n: number,
  o: { wide?: number; high?: number; v?: number; paint?: number; edge?: number } = {},
) {
  const pitch = (s1 - s0) / n,
    v = o.v ?? 1,
    w = o.wide ?? 0.07;
  for (let i = 0; i < n; i++) {
    const swell = Math.sin(((i + 0.7) / (n + 0.4)) * Math.PI) * 0.5 + 0.5,
      s = s0 + i * pitch,
      high = (o.high ?? 4) * swell;
    hide(b, body, {
      s: [s, s + pitch * 1.06],
      v: v === 1 ? [1 - w * swell, 1 + w * swell] : [v - w * swell, v + w * swell],
      nose: 0.7,
      tail: 0.25,
      rows: 6,
      cols: 4,
      lift: [high * 0.25, high],
      paint: o.paint ?? (i % 2 ? coat : mane),
      edge: o.edge,
    });
  }
}

// A sharp vane between two chords, each [fore station, aft station, y, z]:
// a laid-back ear, a fin, a radiator or a strut.
export type Chord = [fore: number, aft: number, y: number, z: number];
export function vane(b: HullBuilder, root: Chord, tip: Chord, thick: [number, number], paint = coat, edge: number | undefined = steel) {
  const up = new Vector3(0, -(tip[3] - root[3]), tip[2] - root[2]).normalize();
  const rib = ([fore, aft, y, z]: Chord, t: number) => ({ lead: spot([fore, y, z]), trail: spot([aft, y, z]), thick: t * U });
  const mid = root.map((v, i) => (v + tip[i]) / 2) as Chord;
  blade(b, [rib(root, thick[0]), rib(mid, (thick[0] + thick[1]) / 2), rib(tip, thick[1])], [up.x, up.y, up.z], paint, edge);
}

// ---- Muscles: the shoulder and haunch masses at the sides of the core.

// The bare teardrop. Both ends turn in toward the keel line, so they sink into
// the hull.
function muscled([s0, s1]: [number, number], y: number, z: number, half: number, high: number, peaked = 0.4): Body {
  const long = s1 - s0,
    tuck = -(Math.sign(y) || 1) * half * 0.8;
  return {
    y,
    z,
    knots: [
      [s0, half * 0.1, high * 0.12, -high * 0.12, 0, 2.2, 2, tuck],
      [s0 + long * 0.07, half * 0.42, high * 0.4, -high * 0.42, 0, 2.3, 2, tuck * 0.6],
      [s0 + long * 0.2, half * 0.8, high * 0.78, -high * 0.76, 0, 2.4, 2, tuck * 0.18],
      [s0 + long * peaked, half, high, -high, 0, 2.5, 2.1, 0],
      [s0 + long * 0.7, half * 0.72, high * 0.74, -high * 0.74, 0, 2.4, 2, tuck * 0.12],
      [s1, half * 0.14, high * 0.2, -high * 0.2, 0, 2.2, 2, tuck],
    ],
  };
}

// One teardrop body on the side at y, with two shells over it. Call it for each
// side. It returns the body, so that a drum or a slit can be set on it.
export function muscle(
  b: HullBuilder,
  [s0, s1]: [number, number],
  y: number,
  z: number,
  half: number,
  high: number,
  o: { peak?: number; paint?: number; second?: number; edge?: number; split?: number; lift?: number } = {},
): Body {
  const long = s1 - s0,
    out = Math.sign(y) || 1,
    split = s0 + long * (o.split ?? 0.56),
    lift = o.lift ?? 2.4;
  const body = muscled([s0, s1], y, z, half, high, o.peak);
  core(b, body, under, { n: 20, step: 24 });
  // The shells wrap the outer face only: the inner one is inside the hull.
  const shell = { only: out as 1 | -1, edge: o.edge };
  hide(b, body, {
    ...shell,
    s: [s0 + long * 0.05, split],
    v: [0.1, 1.14],
    rake: [0, long * 0.08],
    nose: 0.4,
    lift: [lift * 0.35, lift],
    paint: o.paint ?? coat,
  });
  hide(b, body, {
    ...shell,
    s: [split + long * 0.02, s1 - long * 0.04],
    v: [0.14, 1.1],
    rake: [long * 0.08, 0],
    tail: 0.5,
    lift: [lift * 0.3, lift * 0.8],
    paint: o.second ?? mane,
  });
  return body;
}

// ---- The face: a heavy brow over a lower jaw, a dark gap between them and a
// half-closed red eye on each side in the gap. It goes on any body, from the
// tip to the nape.
export function mask(
  b: HullBuilder,
  body: Body,
  [s0, s1]: [number, number],
  o: { eye?: [number, number]; open?: number; slant?: number; paint?: number; second?: number; edge?: number; lift?: number; whiskers?: number } = {},
) {
  const long = s1 - s0,
    lift = o.lift ?? 3,
    paint = o.paint ?? coat,
    at_ = (t: number) => s0 + long * t;
  hide(b, body, { s: [at_(0.02), at_(0.94)], v: [0.585, 1.415], rake: [0, long * 0.12], nose: 0.35, lift: [lift * 0.35, lift], paint, edge: o.edge });
  hide(b, body, { s: [at_(0.34), at_(1.02)], v: [0.76, 1.24], rake: [-long * 0.1, long * 0.14], nose: 0.6, lift: [lift * 0.9, lift * 1.8], paint: o.second ?? mane, edge: o.edge });
  hide(b, body, { s: [at_(0.05), at_(0.9)], v: [-0.41, 0.41], rake: [0, long * 0.08], nose: 0.3, lift: [lift * 0.3, lift * 0.9], paint, edge: o.edge });
  const eye = o.eye ?? [0.42, 0.8],
    h = o.open ?? 0.05;
  slit(b, body, [at_(eye[0]), at_(eye[1])], [0.5 - h / 2, 0.5 + h / 2], { slant: o.slant ?? 0.035, lid: lift * 1.2, paint });
  guts(b, body, [at_(0.84), at_(1)], [0.46, 0.55], 4, { size: long * 0.05, high: lift * 0.4 });
  whiskers(b, body, at_(0.2), 0.46, o.whiskers ?? 3, long * 0.42);
}
// Swept sensor spines on each cheek.
export function whiskers(b: HullBuilder, body: Body, s: number, v: number, n: number, long: number, paint = steel) {
  for (let i = 0; i < n; i++)
    for (const flip of [false, true]) {
      const w = v - i * 0.055,
        q = flip ? 2 - w : w,
        [, y, z] = outward(body, s, q),
        r = long * (1 - i * 0.16);
      const root = on(body, s + i * long * 0.07, q, -1);
      const step = (t: number, out: number): P3 => [root[0] + r * t, root[1] + y * out * r, root[2] + z * out * r - r * t * 0.05];
      tube(b, [root, step(0.3, 0.16), step(0.65, 0.24), step(1, 0.27)], [long * 0.012, long * 0.009, long * 0.003], paint, { n: 5 });
    }
}

// ---- Guns. Each returns its bores in model units.

// Forward, across and out from a mount whose normal points out of the hull.
const mounted =
  (s: number, y: number, z: number, size: number, [ny, nz]: P2) =>
  (f: number, l: number, u: number): P3 => [s - f * size, y + (l * nz + u * ny) * size, z + (u * nz - l * ny) * size];

// The round weapon drum, the mark of a Maxolhx ship. It turns on a wide foot
// like a shoulder in its socket. Size is the radius. y and z are the middle of
// the foot, so a drum set deep in the hull shows only its outer half.
export type Drum = {
  guns?: 0 | 1 | 2;
  // Barrel length and thickness of the drum, in sizes.
  reach?: number;
  high?: number;
  bore?: number;
  paint?: number;
  trim?: number;
  metal?: number;
  lit?: number;
  // A red light in the groove under the drum.
  glow?: number;
  n?: number;
  // Radians the drum has turned its guns up from dead ahead.
  turn?: number;
};
export function drum(b: HullBuilder, s: number, y: number, z: number, size: number, normal: P2, o: Drum = {}): Vec3[] {
  if (o.turn) {
    const one = new HullBuilder(),
      bores = drum(one, s, y, z, size, normal, { ...o, turn: 0 }),
      axis = new Vector3(0, ...normal).normalize();
    const place = new Matrix4()
      .makeTranslation(...spot([s, y, z]))
      .multiply(new Matrix4().makeRotationAxis(axis, -o.turn * (Math.sign(normal[0]) || 1)))
      .multiply(new Matrix4().makeTranslation(...(spot([s, y, z]).map((v) => -v) as Vec3)));
    b.graft(one, place);
    return bores.map((p) => new Vector3(...p).applyMatrix4(place).toArray() as Vec3);
  }
  const d = Math.hypot(...normal),
    local = mounted(s, y, z, size, [normal[0] / d, normal[1] / d]),
    n = o.n ?? 24,
    h = o.high ?? 0.62,
    paint = o.paint ?? coat,
    trim = o.trim ?? steel,
    metal = o.metal ?? 0x596477;
  const loops = (profile: number[][]) =>
    profile.map(([u, r]) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = ((i + 0.5) * 2 * Math.PI) / n;
        return spot(local(r * Math.cos(a), r * Math.sin(a), u));
      }),
    );
  const turn = (profile: number[][], colour: number, glow = 0) => b.shell(loops(profile), colour, { glow });
  // Foot, dark groove, wall and a stepped roof.
  turn([[-0.7, 1.2], [0.02, 1.18], [0.09, 1.1], [0.09, 0.94]], trim);
  turn([[0.03, 0.97], [0.16, 0.97]], o.glow ?? 0x7a120a, o.glow ? 1.1 : 0.5);
  turn([[0.14, 0.98], [0.18, 1.03], [h * 0.72, 1.03], [h * 0.86, 0.96]], paint);
  turn([[h * 0.84, 0.97], [h * 0.92, 0.93], [h, 0.8]], trim);
  turn([[h * 0.97, 0.84], [h * 0.95, 0.6], [h * 1.12, 0.52]], paint);
  b.skin(loops([[h * 1.1, 0.53], [h * 1.14, 0.3]]), paint, mane);
  // A red slit across the hub, like the eye of the ship.
  const lens = (k: number, u: number) =>
    [0.42, 0.24, 0, -0.24, -0.42, -0.24, 0, 0.24].map((f, i) => spot(local(f * (k + 0.1), [0, 0.055, 0.075, 0.055, 0, -0.055, -0.075, -0.055][i] * k * 1.3, u)));
  b.skin([lens(1.25, h * 1.12), lens(1.25, h * 1.17)], void_);
  b.skin([lens(0.9, h * 1.15), lens(0.9, h * 1.2)], red, red, 1.6);
  // Cleats round the wall, none in front of the guns.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    if (Math.cos(a) > 0.7) continue;
    const c = Math.cos(a),
      e = Math.sin(a);
    const p = (r: number, w: number, u: number) => spot(local(r * c - w * e, r * e + w * c, u));
    const inner = [p(0.9, -0.1, 0.22), p(0.9, 0.1, 0.22), p(0.8, 0.09, h), p(0.8, -0.09, h)],
      outer = [p(1.12, -0.08, 0.26), p(1.12, 0.08, 0.26), p(1.02, 0.07, h * 0.9), p(1.02, -0.07, h * 0.9)];
    b.quad(outer[0], outer[1], outer[2], outer[3], metal);
    for (let j = 0; j < 4; j++) b.quad(inner[j], inner[(j + 1) % 4], outer[(j + 1) % 4], outer[j], metal);
  }
  const guns = o.guns ?? 2;
  if (!guns) return [];
  // The gun shield, then the barrels.
  const wide = guns === 2 ? 0.52 : 0.34,
    r = o.bore ?? (guns === 2 ? 0.12 : 0.17),
    mid = h * 0.52;
  const shield = (f: number, w: number, k: number) =>
    fillet([[-w, mid - 0.27 * k], [w, mid - 0.27 * k], [w, mid + 0.29 * k], [-w, mid + 0.29 * k]], 0.09, 1).map(([l, u]) => spot(local(f, l, u)));
  b.skin([shield(0.4, wide, 1), shield(1.06, wide, 1), shield(1.22, wide * 0.84, 0.74)], paint, void_);
  b.skin([shield(1.1, wide * 1.04, 0.98), shield(1.16, wide * 0.98, 0.9)], trim);
  return (guns === 2 ? [-1, 1] : [0]).map((side) => {
    const [gs, gy, gz] = local(1.05, side * wide * 0.5, mid);
    return cannon(b, gs, gy, gz, r * size, (o.reach ?? 1.7) * size, metal, { lit: o.lit, collar: trim });
  });
}

// A particle cannon: a sleeved barrel with a lit bore. Reach is its length.
export function cannon(b: HullBuilder, s: number, y: number, z: number, r: number, reach: number, paint = steel, o: { lit?: number; collar?: number } = {}): Vec3 {
  const trim = o.collar ?? steel;
  sleeve(b, y, z, [[s, r * 1.25], [s - reach * 0.34, r * 1.2], [s - reach * 0.37, r * 0.9]], paint, { n: 8 });
  for (const t of [0.46, 0.6]) sleeve(b, y, z, [[s - reach * t, r * 0.9], [s - reach * t, r * 1.16], [s - reach * (t + 0.05), r * 1.16], [s - reach * (t + 0.05), r * 0.9]], trim, { n: 8 });
  return barrel(b, s - reach * 0.3, y, z, r, reach * 0.7, paint, { lit: o.lit ?? frost, n: 8 });
}

// A railgun: a breech block, two long rails with braces and a thin bore
// between them. The rails stand above and below the bore, or beside it with
// `level`. Size is half the height of the rails.
export function railgun(b: HullBuilder, s: number, y: number, z: number, size: number, reach: number, o: { paint?: number; metal?: number; breech?: number; level?: boolean; braces?: number } = {}): Vec3 {
  const metal = o.metal ?? steel,
    paint = o.paint ?? mane,
    long = o.breech ?? size * 5,
    tip = s - reach;
  const block = (a: number, c: number, w: number, h: number, colour: number, round?: number) =>
    o.level
      ? slab(b, a, c, y, h, z - w / 2, z + w / 2, colour, { round })
      : slab(b, a, c, y, w, z - h / 2, z + h / 2, colour, { round });
  // Rails and braces are plain bars: there are many, and they are thin.
  const bar = (a: number, c: number, along: number, w: number, h: number, colour: number) =>
    b.box(at((a + c) / 2), (y + (o.level ? along : 0)) * U, (z + (o.level ? 0 : along)) * U, (c - a) * U, (o.level ? h : w) * U, (o.level ? w : h) * U, colour);
  block(s - long * 0.1, s + long, size * 1.9, size * 2.7, paint, size * 0.5);
  block(s + long * 0.2, s + long * 0.7, size * 2.2, size * 1.5, metal);
  for (const side of [-1, 1]) bar(tip + size * 0.4, s, side * size * 0.72, size * 0.72, size * 0.5, metal);
  const n = o.braces ?? 4;
  for (let i = 0; i < n; i++) {
    const q = tip + size + ((i + 0.3) * (reach - size)) / n;
    bar(q, q + size * 1.1, 0, size * 1.05, size * 2.2, paint);
  }
  turned(b, y, z, [[s, size * 0.36], [tip + size * 0.1, size * 0.36], [tip, size * 0.3]], under, { n: 8, cap: void_ });
  return [at(tip) + 0.1, y * U, z * U];
}

// A point defence cannon: a small turntable with a sloped box and two thin
// barrels. There are many of them, so it is only a handful of faces.
export function pointDefence(b: HullBuilder, s: number, y: number, z: number, size: number, normal: P2, paint = steel, metal = mane): Vec3 {
  const d = Math.hypot(...normal),
    local = mounted(s, y, z, size, [normal[0] / d, normal[1] / d]);
  const loop = (r: number, u: number) => Array.from({ length: 10 }, (_, i): Vec3 => spot(local(r * Math.cos((i * Math.PI) / 5), r * Math.sin((i * Math.PI) / 5), u)));
  b.skin([loop(1.1, -0.5), loop(1, 0.3)], metal);
  const box = (u: number, f0: number, f1: number, w: number): Vec3[] => [local(f0, -w, u), local(f1, -w, u), local(f1, w, u), local(f0, w, u)].map(spot);
  b.loft([box(0.25, -0.8, 0.9, 0.62), box(0.8, -0.7, 0.7, 0.55), box(1.15, -0.5, 0.2, 0.4)], paint);
  for (const l of [-0.26, 0.26]) {
    const [gs, gy, gz] = local(1.45, l, 0.62);
    turned(b, gy, gz, [[gs + size, size * 0.13], [gs - size * 0.8, size * 0.1]], metal, { n: 5, cap: void_ });
  }
  const [ms, my, mz] = local(2.25, 0, 0.62);
  return spot([ms, my, mz]);
}

// ---- Drives.

// A round drive with a blue-white bed, a stepped collar and a ring of claws
// that close on the bell. The lip is at station s.
export function burner(b: HullBuilder, s: number, y: number, z: number, r: number, depth = r * 1.5, o: { paint?: number; claws?: number; n?: number } = {}): void {
  const n = o.n ?? 22,
    lip = o.claws === 0 ? s : s - r * 0.16,
    claws = o.claws ?? 6;
  sleeve(b, y, z, [[lip - depth * 1.15, r * 0.9], [lip - depth * 1.05, r * 1.12], [lip - depth * 0.7, r * 1.14], [lip - depth * 0.62, r * 1.02]], o.paint ?? mane, { n });
  bell(b, lip, y, z, r, depth, 0x5b6679, ion, star, { n });
  // A thin ring of light down the throat.
  hoop(b, lip - depth * 0.2, y, z, r * 0.8, r * 0.035, frost, { n: 4, steps: 16, glow: 1.3 });
  for (let i = 0; i < claws; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / claws,
      c = Math.cos(a),
      d = Math.sin(a);
    const p = (q: number, k: number): P3 => [q, y + c * r * k, z + d * r * k];
    tube(b, [p(lip - depth * 0.9, 1.1), p(lip - depth * 0.45, 1.16), p(lip - depth * 0.05, 1.1), p(s, 0.98)], [r * 0.13, r * 0.13, r * 0.09, r * 0.02], steel, { n: 5 });
  }
}
// The halo for a drive, for the list in the model file. For a pair give the
// port one.
export const halo = (s: number, y: number, z: number, r: number): Halo => [Math.abs(y) * U, z * U, r * U * 3.2, at(s) - 1];

// Three burners in one shared housing, a point up, or a point down with `down`.
// Size is the radius of one bell. It returns the middles of the bells.
export function trio(b: HullBuilder, s: number, y: number, z: number, r: number, o: { down?: boolean; depth?: number; paint?: number; long?: number } = {}): P2[] {
  const k = r * 1.3,
    turn = o.down ? -1 : 1;
  const spots: P2[] = [[y, z + turn * k * 1.05], [y - k, z - turn * k * 0.62], [y + k, z - turn * k * 0.62]];
  const long = o.long ?? r * 4,
    depth = o.depth ?? r * 1.5;
  const wrap = (grow: number) =>
    fillet(
      [
        [-k * 0.55, turn * k * 1.95],
        [-k * 2, -turn * k * 0.8],
        [-k * 1.5, -turn * k * 1.55],
        [k * 1.5, -turn * k * 1.55],
        [k * 2, -turn * k * 0.8],
        [k * 0.55, turn * k * 1.95],
      ].map(([v, w]): P2 => [v * grow, w * grow]),
      k * 0.4,
      3,
    );
  const end = s - depth * 0.75;
  b.skin([ring(end - long, wrap(0.5), y, z), ring(end - long * 0.82, wrap(0.76), y, z), ring(end - long * 0.55, wrap(0.95), y, z), ring(end - long * 0.1, wrap(1), y, z), ring(end, wrap(0.9), y, z)], o.paint ?? coat, under);
  b.skin([ring(end - long * 0.2, wrap(1.025), y, z), ring(end - long * 0.14, wrap(1.025), y, z)], steel);
  for (const [v, w] of spots) burner(b, s, v, w, r, depth, { n: 18 });
  return spots;
}

// The long engine of a Maxolhx cruiser: a closed nose, a coil that glows blue
// between its ribs, and a clawed bell. It hangs clear of the hull on pylons.
// Radius is that of the casing. The lip is at s1.
export function longEngine(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, o: { paint?: number; second?: number; metal?: number; n?: number } = {}): Halo {
  const long = s1 - s0,
    n = o.n ?? 20,
    paint = o.paint ?? coat,
    second = o.second ?? mane,
    metal = o.metal ?? steel,
    q = (t: number) => s0 + long * t;
  turned(b, y, z, [[q(0), r * 0.06], [q(0.02), r * 0.3], [q(0.07), r * 0.6], [q(0.15), r * 0.86], [q(0.2), r * 0.92]], second, { n });
  turned(b, y, z, [[q(0.19), r * 0.95], [q(0.205), r], [q(0.37), r], [q(0.385), r * 0.9]], paint, { n, cap: under });
  sleeve(b, y, z, [[q(0.225), r * 0.98], [q(0.225), r * 1.06], [q(0.245), r * 1.06], [q(0.245), r * 0.98]], metal, { n });
  // The coil: a lit core inside open ribs.
  sleeve(b, y, z, [[q(0.37), r * 0.6], [q(0.63), r * 0.6]], ion, { n: 12, glow: 1.1 });
  for (let i = 0; i < 7; i++) {
    const t = 0.392 + i * 0.034;
    sleeve(b, y, z, [[q(t), r * 0.7], [q(t + 0.003), r * 0.88], [q(t + 0.017), r * 0.88], [q(t + 0.02), r * 0.7]], i % 2 ? second : 0x596477, { n: Math.min(n, 16) });
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      c = y + Math.cos(a) * r * 0.9,
      d = z + Math.sin(a) * r * 0.9;
    tube(b, [[q(0.34), c, d], [q(0.66), c, d]], r * 0.13, metal, { n: 5 });
  }
  turned(b, y, z, [[q(0.61), r * 0.9], [q(0.625), r], [q(0.75), r * 1.02], [q(0.8), r * 0.9]], paint, { n, cap: under });
  sleeve(b, y, z, [[q(0.665), r * 0.98], [q(0.665), r * 1.08], [q(0.685), r * 1.08], [q(0.685), r * 0.98]], metal, { n });
  const depth = Math.min(long * 0.17, r * 2);
  sleeve(b, y, z, [[q(0.79), r * 0.88], [s1 - depth * 1.1, r * 0.84]], under, { n: 12 });
  burner(b, s1, y, z, r * 0.98, depth, { paint: second, n });
  return halo(s1, y, z, r);
}
// The strut of a long engine: a thick swept vane with a foot at the hull.
export function pylon(b: HullBuilder, root: Chord, tip: Chord, thick: number, paint = mane, edge = steel) {
  vane(b, root, tip, [thick * 1.25, thick], paint, edge);
  const foot = (t: number, k: number): Chord => [
    root[0] - (root[1] - root[0]) * 0.05 * k,
    root[1] + (root[1] - root[0]) * 0.05 * k,
    root[2] + (tip[2] - root[2]) * t,
    root[3] + (tip[3] - root[3]) * t,
  ];
  vane(b, foot(-0.1, 1), foot(0.16, 0.6), [thick * 2.1, thick * 1.7], coat);
}

// ---- The Extinction class. Her bow, shoulder and stern are three blocks that
// meet end to end when they get the same width, depth and z. Valkyrie wears
// them too, wider and in another order. Each returns its body.

export type Block = { s: [number, number]; wide: number; high: number; z?: number };
const blocked = ({ s: [s0, s1], wide, high, z }: Block, shares: number[][]): Body => ({
  z,
  knots: shares.map(([t, half, top, bottom, waist, up, low]) => [s0 + (s1 - s0) * t, half * wide, top * high, bottom * high, waist * high, up, low]),
});
export const extinctionBowBody = (o: Block) =>
  blocked(o, [
    [0, 0.03, -0.12, -0.38, -0.24, 2, 2],
    [0.03, 0.18, 0.12, -0.58, -0.24, 2, 2],
    [0.14, 0.38, 0.36, -0.74, -0.2, 2.1, 1.9],
    [0.42, 0.52, 0.54, -0.86, -0.14, 2.3, 1.9],
    [0.68, 0.58, 0.64, -0.9, -0.08, 2.4, 1.9],
    [1, 0.92, 0.92, -1.08, 0, 2.7, 1.9],
  ]);
export const extinctionShoulderBody = (o: Block) =>
  blocked(o, [
    [0, 0.92, 0.92, -1.08, 0, 2.7, 1.9],
    [0.16, 1, 1.02, -1.2, 0, 3, 1.9],
    [0.44, 1, 1, -1.12, 0, 3.1, 2],
    [0.74, 0.92, 0.88, -0.9, 0, 2.9, 2],
    [1, 0.7, 0.72, -0.66, 0, 2.6, 2.1],
  ]);
export const extinctionSternBody = (o: Block) =>
  blocked(o, [
    [0, 0.7, 0.72, -0.66, 0, 2.6, 2.1],
    [0.2, 0.67, 0.68, -0.6, 0, 2.6, 2.1],
    [0.6, 0.87, 0.76, -0.64, 0, 2.7, 2.3],
    [0.9, 0.87, 0.7, -0.6, 0, 2.7, 2.4],
    [1, 0.76, 0.6, -0.52, 0, 2.6, 2.3],
  ]);

// A mane: rows of pointed plates that stand off the neck and sweep aft. The
// range is on the port side, and both sides get it.
export function mane_(b: HullBuilder, body: Body, s: number, [lo, hi]: [number, number], n: number, long: number, tall: number, o: { rows?: number; paint?: number; second?: number; edge?: number } = {}) {
  const w = (hi - lo) / n;
  for (let j = 0; j < (o.rows ?? 2); j++)
    for (let i = 0; i < n - (j % 2 ? 1 : 0); i++) {
      const v = lo + (i + 0.5 + (j % 2) * 0.5) * w,
        k = 1 - j * 0.12;
      for (const only of [1, -1] as const)
        hide(b, body, {
          only,
          s: [s + j * long * 0.42, s + j * long * 0.42 + long * k],
          v: [v - w * 0.52, v + w * 0.52],
          nose: 0.15,
          tail: 0.85,
          rows: 7,
          cols: 2,
          lift: [tall * 0.12, tall * k],
          paint: j % 2 ? (o.second ?? mane) : (o.paint ?? coat),
          edge: o.edge,
        });
    }
}

// One tall rib across the back, swept aft and highest at the crown.
export function rib(b: HullBuilder, body: Body, s: number, [lo, hi]: [number, number], thick: number, tall: number, o: { paint?: number; edge?: number; sweep?: number } = {}) {
  const n = 18,
    sweep = o.sweep ?? tall * 0.8;
  const row = (fore: boolean, k: number) =>
    Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const u = i / n,
        arch = Math.sin(Math.PI * u) ** 0.7,
        q = s + (fore ? 0 : thick) * (k ? 0.75 : 1) + k * arch * sweep;
      const [, y, z] = on(body, s, lo + (hi - lo) * u, k ? tall * arch : -1);
      return spot([q, y, z]);
    });
  const paint = o.paint ?? coat,
    [a, c, d, e] = [row(true, 0), row(true, 1), row(false, 1), row(false, 0)];
  b.patch([a, c], paint);
  b.patch([c, d], o.edge ?? steel);
  b.patch([d, e], paint);
}

// A maser in a ball mount: a collar, a ball and a short lens barrel that looks
// forward past the hull. The normal points out of the surface it sits on.
export function eyeball(b: HullBuilder, s: number, y: number, z: number, size: number, normal: P2, lens = frost, paint = 0x596477, metal = mane): Vec3 {
  const local = mounted(s, y, z, size, normal),
    n = 12;
  const loop = (r: number, u: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / n;
      return spot(local(r * Math.cos(a), r * Math.sin(a), u));
    });
  b.skin([loop(1.2, -0.6), loop(1.16, 0.24), loop(0.92, 0.4)], metal);
  b.skin([0.15, 0.5, 0.85, 1.15, 1.4].map((a) => loop(0.84 * Math.cos(a), 0.5 + 0.84 * Math.sin(a) - 0.2)), paint);
  const [gs, gy, gz] = local(0.4, 0, 0.56),
    tip = gs - size * 1.6;
  turned(b, gy, gz, [[gs, size * 0.34], [tip + size * 0.5, size * 0.3], [tip + size * 0.45, size * 0.38], [tip, size * 0.38]], metal, { n: 8, cap: void_ });
  turned(b, gy, gz, [[tip - 0.02, size * 0.22], [tip - 0.08, size * 0.2]], lens, { n: 8, glow: 1.6 });
  return [at(tip) + 0.1, gy * U, gz * U];
}

// ---- Fine work on a shell: tight seams, hatches, grilles and windows at their
// true size. A big shell reads as a big ship only when small things stand on it.

// A place on a shell: t runs aft from 0 to 1, and u across it from its low edge
// to its high one.
type Place = (t: number, u: number, lift: number) => Vec3;
// The shell from each side it is drawn on. A plate over the crown or under the
// keel is one shell, so what stands on it is drawn twice, left and right.
function placesOn(body: Body, o: Hide): Place[] {
  const { over, at: find } = sheet(body, o);
  if (over !== undefined) return [(t, u, lift) => find(t, u, lift, false), (t, u, lift) => find(t, 1 - u, lift, false)];
  const one = (starboard: boolean): Place => (t, u, lift) => find(t, u, lift, starboard);
  return o.only ? [one(o.only < 0)] : [one(false), one(true)];
}
// The same shell close about one place, taken as flat. It is right for anything
// a few metres long, and much quicker to ask.
function flatAt(on_: Place, t: number, u: number, dt: number, du: number): Place {
  const o = on_(t, u, 0),
    [f, l, n] = [on_(t + dt, u, 0), on_(t, u + du, 0), on_(t, u, 1)].map((p) => p.map((v, i) => v - o[i]));
  return (q, w, lift) => o.map((v, i) => v + (f[i] * (q - t)) / dt + (l[i] * (w - u)) / du + n[i] * lift) as Vec3;
}
const apart = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / U;
// A flat piece on a shell, between two t and two u. It bends with the shell.
function inlay(b: HullBuilder, on_: Place, [t0, t1]: [number, number], [u0, u1]: [number, number], lift: number, paint: number, glow = 0, rows = 1, cols = 1) {
  b.patch(
    Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => on_(t0 + ((t1 - t0) * j) / rows, u0 + ((u1 - u0) * i) / cols, lift))),
    paint,
    glow,
  );
}
// A block on a shell with its upper edges drawn in.
function lump(b: HullBuilder, on_: Place, [t0, t1]: [number, number], [u0, u1]: [number, number], [low, high]: [number, number], paint: number, edge = paint, k = 0.12) {
  const dt = (t1 - t0) * k,
    du = (u1 - u0) * k;
  const foot = [on_(t0, u0, low), on_(t1, u0, low), on_(t1, u1, low), on_(t0, u1, low)],
    roof = [on_(t0 + dt, u0 + du, high), on_(t1 - dt, u0 + du, high), on_(t1 - dt, u1 - du, high), on_(t0 + dt, u1 - du, high)];
  b.quad(roof[0], roof[1], roof[2], roof[3], paint);
  for (let i = 0; i < 4; i++) b.quad(foot[i], foot[(i + 1) % 4], roof[(i + 1) % 4], roof[i], edge);
}

export type Cut = {
  // Plates in a course, and courses across the shell.
  along: number;
  across: number;
  // Thousandths of the length to a metre: 1000 / metres. Seams and hatches take
  // their size from it.
  m: number;
  seed?: number;
  // Share of the plates that carry something, from 0 to 1.
  fit?: number;
  // How far a cross seam leans, in widths of its course. It leans the other way
  // in the next course, so that the plates are lozenges and not bricks.
  lean?: number;
  // Width of a seam in metres, and its colour.
  seam?: number;
  paint?: number;
  lamp?: number;
  // The share across the shell that stays clear in the middle, for hackles or a
  // docking seat.
  clear?: number;
};
// Cut the seams of the plates into a shell, and fit some of the plates out.
export function engrave(b: HullBuilder, body: Body, o: Hide, cut: Cut) {
  const { along, across, m, seed = 1, fit = 0.4, seam = 0.32, lean = 0.55, paint = under, lamp = pane, clear = 0 } = cut,
    places = placesOn(body, o),
    twin = !o.only && (o.v[1] > 1 || o.v[0] < 0),
    long = o.s[1] - o.s[0],
    dt = (seam * m) / long / 2,
    first = places[0];
  // Courses of uneven width, the same from both edges of a shell over the crown.
  const half = twin ? across / 2 : across;
  const shares = Array.from({ length: across }, (_, i) => 0.75 + 0.5 * chance(seed * 13 + (twin ? Math.min(i, across - 1 - i) : i))),
    whole = shares.reduce((a, c) => a + c, 0);
  const edges = shares.reduce((all, w) => [...all, all.at(-1)! + w / whole], [0]);
  const width = (t: number, u0: number, u1: number) => apart(first(t, u0, 0), first(t, u1, 0));
  const rows = o.rows ?? Math.max(o.nose || o.tail ? 8 : 2, Math.ceil(long / 15));
  for (let i = 0; i < Math.ceil(half); i++) {
    const [u0, u1] = [edges[i], edges[i + 1]],
      cols = Math.max(1, Math.ceil((u1 - u0) * Math.max(2, (o.v[1] - o.v[0]) * 16)));
    for (const on_ of places) {
      if (i === 0) continue;
      // The seam between this course and the last.
      b.patch(
        Array.from({ length: rows + 1 }, (_, j) => {
          const t = 0.012 + (0.976 * j) / rows,
            du = (seam * m * 0.5 * (u1 - u0)) / Math.max(width(t, u0, u1), 0.5);
          return [on_(t, u0 - du, 0.22), on_(t, u0 + du, 0.22)];
        }),
        paint,
      );
    }
    const shift = 0.2 + 0.6 * chance(seed * 7 + i * 3);
    const cuts = [0, ...Array.from({ length: along }, (_, j) => (j + shift) / along), 1];
    for (let j = 0; j + 1 < cuts.length; j++) {
      const [t0, t1] = [cuts[j], cuts[j + 1]],
        k = seed * 101 + i * 17 + j * 29;
      const slope = ((i % 2 ? 1 : -1) * lean * width(t0, u0, u1)) / long / 2;
      if (j && t0 - Math.abs(slope) > 0.01 && t0 + Math.abs(slope) < 0.99)
        for (const on_ of places) {
          const edge = (d: number) => Array.from({ length: cols + 1 }, (_, q) => on_(t0 + d + slope * ((2 * q) / cols - 1), u0 + ((u1 - u0) * q) / cols, 0.22));
          b.patch([edge(-dt), edge(dt)], paint);
        }
      const mid = (u0 + u1) / 2;
      if (Math.abs(mid - 0.5) < clear / 2 || chance(k) > fit) continue;
      // Metres to spare on this plate, and the step of a metre on it.
      const tc = (t0 + t1) / 2,
        wide = width(tc, u0, u1) / m,
        run = ((t1 - t0) * long) / m,
        a = m / long,
        c = (u1 - u0) / Math.max(wide, 0.1);
      if (wide < 2.4 || run < 5) continue;
      const kind = Math.floor(chance(k + 1) * 6);
      const box = (f0: number, f1: number, l0: number, l1: number): [[number, number], [number, number]] => [[tc + f0 * a, tc + f1 * a], [mid + l0 * c, mid + l1 * c]];
      for (const curved of places) {
        const on_ = flatAt(curved, tc, mid, a, c);
        if (kind < 2) {
          // A lid that stands a hand above its neighbours, with a lifting eye.
          const f = Math.min(run * 0.3, 5),
            w = Math.min(wide * 0.3, 2.6);
          lump(b, on_, ...box(-f, f, -w, w), [0, 0.45 * m], kind ? 0x384150 : 0x4b5564, metalDark, 0.07);
          lump(b, on_, ...box(f * 0.5, f * 0.5 + 0.9, -0.35, 0.35), [0.4 * m, 0.8 * m], steel);
        } else if (kind === 2) {
          // A hatch in its frame, with a lamp at each side.
          inlay(b, on_, ...box(-2.3, 2.3, -1.5, 1.5), 0.3, void_);
          lump(b, on_, ...box(-2, 2, -1.2, 1.2), [0, 0.4 * m], metalDark, steel, 0.08);
          for (const f of [-3, 3]) inlay(b, on_, ...box(f - 0.25, f + 0.25, -0.25, 0.25), 0.34, red, 1.2);
        } else if (kind === 3) {
          // A grille.
          const w = Math.min(wide * 0.32, 2.4);
          inlay(b, on_, ...box(-3, 3, -w, w), 0.3, void_);
          for (let q = 0; q < 6; q++) lump(b, on_, ...box(-2.8 + q, -2.35 + q, -w * 0.92, w * 0.92), [0.1, 0.35 * m], steel, mane, 0.1);
        } else if (kind === 4) {
          // Windows, a deck of them.
          const n = Math.min(6, Math.floor(run / 2.8));
          for (let q = 0; q < n; q++) if (q !== 3) inlay(b, on_, ...box((q - n / 2) * 2.2, (q - n / 2) * 2.2 + 1.2, -0.28, 0.28), 0.34, lamp, 0.7);
        } else {
          // Machinery: a low box, a smaller one and a pipe between them.
          lump(b, on_, ...box(-2.6, 0.4, -1, 1), [0, 0.9 * m], mane, metalDark);
          lump(b, on_, ...box(1.5, 2.9, -0.8, 0.2), [0, 0.6 * m], steel, metalDark);
          lump(b, on_, ...box(0.4, 1.5, -0.5, -0.1), [0, 0.35 * m], steel);
        }
      }
    }
  }
}
// A shell with its seams cut.
export function armour(b: HullBuilder, body: Body, o: Hide, cut: Cut) {
  hide(b, body, o);
  engrave(b, body, o, cut);
}

// A row of windows or marker lamps along a body, on both sides. The size is the
// length of one, and `skip` leaves every so many dark.
export function ports(b: HullBuilder, body: Body, [s0, s1]: [number, number], v: number, n: number, size: number, o: { lift?: number; paint?: number; glow?: number; skip?: number; only?: 1 | -1; tall?: number } = {}) {
  const pitch = (s1 - s0) / n,
    long = size / 2,
    tall = (o.tall ?? size * 0.5) / 2;
  for (let i = 0; i < n; i++) {
    if (o.skip && i % o.skip === o.skip - 1) continue;
    const s = s0 + (i + 0.5) * pitch;
    for (const w of o.only ? [o.only > 0 ? v : 2 - v] : [v, 2 - v]) {
      const p = new Vector3(...on(body, s, w, o.lift ?? 0.4)),
        n_ = new Vector3(...outward(body, s, w)),
        l = new Vector3().crossVectors(n_, new Vector3(1, 0, 0)).normalize();
      const corner = (f: number, h: number) => spot([p.x + f * long, p.y + l.y * h * tall, p.z + l.z * h * tall]);
      b.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), o.paint ?? pane, o.glow ?? 0.8);
    }
  }
}

// Launch cells in a block, on both sides: a dark well with rows of square lids,
// each a few metres across. Lift is the height of the shell they are cut into.
export function cells(b: HullBuilder, body: Body, [s0, s1]: [number, number], [v0, v1]: [number, number], along: number, across: number, o: { lift?: number; paint?: number; edge?: number; lamp?: number } = {}) {
  const lift = o.lift ?? 0,
    frame: Hide = { s: [s0, s1], v: [v0, v1], lift: lift + 0.5, paint: void_, edge: o.edge ?? steel, rows: 2, cols: 3 },
    [ds, dv] = [(s1 - s0) / along, (v1 - v0) / across];
  hide(b, body, frame);
  for (let i = 0; i < along; i++)
    for (let j = 0; j < across; j++) {
      const s = s0 + (i + 0.5) * ds,
        v = v0 + (j + 0.5) * dv,
        wide = apart(spot(on(body, s, v - dv / 2)), spot(on(body, s, v + dv / 2)));
      for (const w of [v, 2 - v]) {
        stud(b, body, s, w, [ds * 0.8, wide * 0.8, lift + 1.3], (i + j) % 5 === 3 ? metalDark : (o.paint ?? mane));
        if ((i * 3 + j) % 7 === 2) stud(b, body, s - ds * 0.22, w, [ds * 0.16, wide * 0.16, lift + 1.6], o.lamp ?? red, 1.4);
      }
    }
}

// Point defence cannons that stand square on a body, on both sides or alone on
// the crown or the keel. Size is that of one gun.
export function sentries(b: HullBuilder, body: Body, stations: number[], v: number, size: number, o: { lift?: number; paint?: number; metal?: number } = {}) {
  for (const s of stations)
    for (const w of v === 0 || v === 1 ? [v] : [v, 2 - v]) {
      const [, y, z] = on(body, s, w, (o.lift ?? 0) + size * 0.1),
        [, ny, nz] = outward(body, s, w);
      pointDefence(b, s, y, z, size, [ny, nz], o.paint ?? steel, o.metal ?? mane);
    }
}

// Overlapping feathers of armour round a drive. They leave the hull at s0 on
// the first radius, and each ends in a point at s1 on the second one.
export function feathers(b: HullBuilder, [s0, s1]: [number, number], y: number, z: number, [r0, r1]: [number, number], n: number, o: { paint?: number; second?: number; edge?: number; thick?: number; turn?: number; swell?: number } = {}) {
  const thick = o.thick ?? r0 * 0.06,
    rows = 7,
    cols = 2,
    swell = o.swell ?? 0.07;
  for (let i = 0; i < n; i++) {
    const a = ((i + (o.turn ?? 0)) * 2 * Math.PI) / n,
      half = (Math.PI / n) * 1.04;
    const p = (t: number, w: number, lift: number) => {
      const narrow = t < 0.55 ? 1 : Math.cos(((t - 0.55) / 0.45) * 1.25),
        r = r0 + (r1 - r0) * t + r0 * swell * Math.sin(Math.PI * t) + lift,
        q = a + w * half * narrow;
      return spot([s0 + (s1 - s0) * t * (1 - 0.04 * Math.abs(w)), y + r * Math.cos(q), z + r * Math.sin(q)]);
    };
    const face = (lift: number) => Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, k) => p(j / rows, (2 * k) / cols - 1, lift)));
    const [top, low] = [face(thick), face(0)];
    b.patch(top, i % 2 ? (o.second ?? mane) : (o.paint ?? coat));
    for (const k of [0, cols]) b.patch([top.map((r) => r[k]), low.map((r) => r[k])], o.edge ?? steel);
    b.patch([top[rows], low[rows]], o.edge ?? steel);
  }
}

// A vane with its seams cut, a pivot at the root and a lamp at the tip. `m` is
// thousandths to a metre, as for a cut.
export function fin(b: HullBuilder, root: Chord, tip: Chord, thick: [number, number], m: number, o: { paint?: number; edge?: number; lamp?: number | false; ribs?: number } = {}) {
  vane(b, root, tip, thick, o.paint ?? coat, o.edge ?? steel);
  const n = new Vector3(0, -(tip[3] - root[3]), tip[2] - root[2]).normalize(),
    w = 0.16 * m;
  // The section of a blade is a lens, at its thickest at two fifths.
  const lens = (c: number) => (c < 0.42 ? 0.92 + (c - 0.2) * 0.36 : 1 - (c - 0.42) * 1.35);
  const p = (h: number, c: number, side: number, d = 0): Vec3 => {
    const k = root.map((v, i) => v + (tip[i] - v) * h),
      up = side * ((thick[0] + (thick[1] - thick[0]) * h) * 0.5 * Math.max(0, lens(c)) + 0.12);
    return spot([k[0] + (k[1] - k[0]) * c + d, k[2] + n.y * up, k[3] + n.z * up]);
  };
  const ribs = o.ribs ?? 2;
  for (const side of [-1, 1]) {
    for (const c of [0.24, 0.66]) b.patch([-w, w].map((d) => [0.02, 0.5, 0.98].map((h) => p(h, c, side, d))), under);
    for (let i = 0; i < ribs; i++) {
      const h = (i + 0.7) / (ribs + 0.4),
        dh = w / Math.max(1, Math.hypot(tip[2] - root[2], tip[3] - root[3]));
      b.patch([-dh, dh].map((d) => [0.24, 0.42, 0.66, 0.9].map((c) => p(h + d, c + (i % 2 ? 0 : -0.02), side))), under);
    }
  }
  if (o.lamp === false) return;
  const size = Math.max(thick[1] * 0.9, 0.7 * m) * U;
  b.box(at(tip[0] * 0.3 + tip[1] * 0.7), tip[2] * U, tip[3] * U, size * 2, size, size, o.lamp ?? red, 1.4);
}

// ---- The same muscles and the same face as above, with the plates cut.

// A shoulder or a haunch under three scales, each rising over the next one aft.
export function brawn(
  b: HullBuilder,
  span: [number, number],
  y: number,
  z: number,
  half: number,
  high: number,
  o: { peak?: number; paint?: number; second?: number; edge?: number; lift?: number; cut: Cut; scales?: number; v?: [number, number] },
): Body {
  const [s0, s1] = span,
    long = s1 - s0,
    out = (Math.sign(y) || 1) as 1 | -1,
    lift = o.lift ?? 2.4,
    n = o.scales ?? 3,
    [lo, hi] = o.v ?? [0.1, 1.12],
    body = muscled(span, y, z, half, high, o.peak);
  core(b, body, under, { n: 16, step: 40, shrink: 0.97 });
  for (let i = 0; i < n; i++) {
    const t0 = 0.045 + (i * 0.92) / n,
      t1 = 0.045 + ((i + 0.985) * 0.92) / n;
    armour(
      b,
      body,
      {
        only: out,
        edge: o.edge,
        s: [s0 + long * t0, s0 + long * t1],
        v: [lo + 0.03 * (i % 2), hi - 0.04 * (i % 2)],
        rake: [i ? long * 0.07 : 0, i < n - 1 ? long * 0.07 : 0],
        nose: i ? 0 : 0.42,
        tail: i < n - 1 ? 0 : 0.5,
        lift: [lift * 0.3, lift * (i === n - 1 ? 0.8 : 1.1)],
        paint: i % 2 ? (o.second ?? mane) : (o.paint ?? coat),
      },
      { ...o.cut, seed: (o.cut.seed ?? 1) + i * 5 },
    );
  }
  return body;
}

// The head: a brow in two layers, a jaw, an eye under a heavy lid on each side,
// a sharp crest, breathing slots behind the brow and masers under the cheeks.
export function visage(
  b: HullBuilder,
  body: Body,
  span: [number, number],
  o: { eye?: [number, number]; open?: number; slant?: number; paint?: number; second?: number; edge?: number; lift?: number; whiskers?: number; cut: Cut },
) {
  const [s0, s1] = span,
    long = s1 - s0,
    lift = o.lift ?? 3,
    q = (t: number) => s0 + long * t,
    { paint = coat, second = mane, edge, cut } = o,
    seed = cut.seed ?? 1;
  armour(b, body, { s: [q(0.02), q(0.94)], v: [0.585, 1.415], rake: [0, long * 0.12], nose: 0.35, lift: [lift * 0.35, lift], paint, edge }, { ...cut, seed });
  armour(b, body, { s: [q(0.3), q(1.02)], v: [0.78, 1.22], rake: [-long * 0.12, long * 0.14], nose: 0.7, lift: [lift * 0.9, lift * 1.9], paint: second, edge }, { ...cut, across: 4, seed: seed + 3, clear: 0.3 });
  armour(b, body, { s: [q(0.05), q(0.52)], v: [-0.41, 0.41], rake: [0, long * 0.08], nose: 0.3, lift: [lift * 0.3, lift * 0.8], paint: second, edge }, { ...cut, along: Math.ceil(cut.along / 2), seed: seed + 6 });
  armour(b, body, { s: [q(0.535), q(0.92)], v: [-0.42, 0.42], rake: [long * 0.08, long * 0.08], lift: [lift * 0.35, lift], paint, edge }, { ...cut, along: Math.ceil(cut.along / 2), seed: seed + 9 });
  // A blunt nose with a sensor in it, where the shells begin.
  core(b, body, metalDark, { from: s0, to: q(0.045), shrink: 1.1, n: 20, cap: under });
  const tip = place(body, s0, 0),
    crown_ = place(body, s0, 1),
    r = (crown_[2] - tip[2]) / 2;
  turned(b, 0, tip[2] + r, [[s0 + 0.4, r * 0.62], [s0 + 0.05, r * 0.5]], red, { n: 12, glow: 1.2 });
  // The crest: a keel of its own from between the eyes to the nape.
  hide(b, body, { s: [q(0.34), q(0.9)], v: [0.958, 1.042], nose: 1, tail: 0.5, lift: [lift * 1.5, lift * 2.7], rows: 9, cols: 2, paint });
  const eye = o.eye ?? [0.42, 0.8],
    h = o.open ?? 0.05,
    slant = o.slant ?? 0.035;
  slit(b, body, [q(eye[0]), q(eye[1])], [0.5 - h / 2, 0.5 + h / 2], { slant, lid: lift * 1.2, paint });
  // A cheek plate under the eye.
  hide(b, body, { s: [q(eye[0] + 0.06), q(0.94)], v: [0.425, 0.468], aft: [0.44, 0.5 + slant * 0.4], nose: 0.9, tail: 0.3, lift: [lift * 0.3, lift * 0.9], rows: 8, cols: 2, paint: second, edge });
  vents(b, body, [q(0.68), q(0.86)], [0.81, 0.89], 7, { lift: lift * 1.6 });
  guts(b, body, [q(0.84), q(1)], [0.46, 0.56], 8, { size: Math.min(long * 0.05, cut.m * 4), high: lift * 0.4, seed });
  whiskers(b, body, q(0.2), 0.46, o.whiskers ?? 3, long * 0.42);
}

// ---- The docking collar in its seat: a lozenge of armour let into the back or
// the belly on the keel line, pointed fore and aft like a closed eye. Eight
// plates lie round a dark moat, which leaves the jaws of a clamp their room.
// Four latches reach over the moat, red slits lie along it, and lamps on the two
// long plates show the way in.
export type Dock = {
  belly?: boolean;
  // Half length and half width of the seat, in radii of the collar.
  long?: number;
  wide?: number;
  // How deep its skirt goes, and how far the plates bend down at the sides, to
  // meet a hull that falls away there.
  drop?: number;
  sag?: number;
  paint?: number;
  second?: number;
  edge?: number;
};
// z is the height of the hull on the keel line at that station, and size the
// radius of the collar: `gauge(metres)`. The seat stands a quarter of the size
// above the hull, and the face of the collar half of it.
export function dock(b: HullBuilder, s: number, z: number, size: number, o: Dock = {}) {
  const up = o.belly ? -1 : 1,
    { long = 2.5, wide = 1.7, drop = 1, sag = 0.16, paint = coat, second = mane, edge = steel } = o,
    top = 0.24,
    moat = 1.4;
  // Aft, to port and out of the hull, in radii of the collar. Past the moat the
  // plates bend with the hull.
  const p = (f: number, l: number, u: number): Vec3 => {
    const bend = Math.max(0, Math.abs(l) - moat * 0.7) / (wide - moat * 0.7);
    return spot([s + f * size, l * size, z + up * (u - sag * bend ** 1.5) * size]);
  };
  const corners: P2[] = [[long, 0.4], [long * 0.36, wide], [-long * 0.36, wide], [-long, 0.4], [-long, -0.4], [-long * 0.36, -wide], [long * 0.36, -wide], [long, -0.4]];
  // The outline from corner to corner, and the moat on the same bearing.
  const steps = 4,
    sides = corners.map((c, i) => {
      const d = corners[(i + 1) % 8];
      return Array.from({ length: steps + 1 }, (_, j) => [0, 1].map((k) => c[k] + ((d[k] - c[k]) * j) / steps));
    });
  const inner = ([f, l]: number[], r = moat) => [(f * r) / Math.hypot(f, l), (l * r) / Math.hypot(f, l)];
  const loop = sides.flatMap((side) => side.slice(0, -1));
  const at_ = (points: number[][], k: number, u: number) => points.map(([f, l]) => p(f * k, l * k, u));
  // The skirt and the bed under the plates, then the moat.
  b.shell([at_(loop, 1.1, -drop), at_(loop, 1.03, 0)], second);
  b.shell([at_(loop, 1.03, 0), at_(loop, 0.98, top - 0.08), at_(loop.map((q) => inner(q)), 1, top - 0.08)], under);
  b.shell([at_(loop.map((q) => inner(q)), 1, top - 0.08), at_(loop.map((q) => inner(q)), 0.97, -0.02), at_(loop.map((q) => inner(q)), 0.66, -0.02)], under);
  // The plates, with a tight gap between them and an edge that catches light.
  for (const [i, side] of sides.entries()) {
    const gap = 0.045,
      first = side[0],
      last = side[steps];
    // Draw both ends of a plate in by the same width all the way across.
    const run = Math.hypot(last[0] - first[0], last[1] - first[1]),
      line = side.map((_, j) => {
        const t = gap / run + (1 - (2 * gap) / run) * (j / steps);
        return [first[0] + (last[0] - first[0]) * t, first[1] + (last[1] - first[1]) * t];
      });
    const near = line.map((q) => inner(q, moat + 0.02));
    const row = (k: number, u: number) => line.map((q, j) => p(near[j][0] + (q[0] - near[j][0]) * k, near[j][1] + (q[1] - near[j][1]) * k, u));
    b.patch([row(0, top), row(0.94, top), row(1, top - 0.1)], i % 2 ? paint : second);
    b.patch([row(1, top - 0.1), row(1.01, -0.05)], edge);
    b.patch([row(0, top), row(0, top - 0.1)], edge);
    for (const j of [0, steps]) b.patch([[0, 0.94, 1].map((k) => row(k, k === 1 ? top - 0.1 : top)[j]), [0, 0.94, 1].map((k) => row(k, top - 0.12)[j])], edge);
  }
  // Four slits, half-closed, one on each slanted plate, along the moat.
  const arc = (a: number, half: number, r: number, w: number, u: number, colour: number, glow: number) => {
    const n = 8,
      band = (side: number) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const t = (2 * i) / n - 1,
            q = r + side * w * (1 - t * t);
          return p(q * Math.cos(a + half * t), q * Math.sin(a + half * t), u);
        });
    b.patch([band(-1), band(1)], colour, glow);
  };
  for (const f of [-1, 1])
    for (const l of [-1, 1]) {
      const a = Math.atan2(l * 0.66, f);
      arc(a, 0.2, moat + 0.17, 0.085, top + 0.012, void_, 0);
      arc(a, 0.17, moat + 0.17, 0.045, top + 0.024, red, 1.7);
    }
  // The latches stand where the plates meet: a block at the lip of the moat, with
  // a tongue toward the collar. Ribs carry the floor of the moat between them.
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) * Math.PI) / 8,
      rib_ = (r: number, w: number, u: number) => p(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), u);
    b.quad(rib_(1, -0.03, 0.03), rib_(moat - 0.02, -0.03, 0.03), rib_(moat - 0.02, 0.03, 0.03), rib_(1, 0.03, 0.03), metalDark);
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.atan2((i < 2 ? 1 : -1) * wide, (i % 2 ? 1 : -1) * long * 0.36);
    const q = (r: number, w: number, u: number) => p(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), u);
    const block = (w: number, r0: number, r1: number, u: number) => [q(r0, -w, u), q(r1, -w, u), q(r1, w, u), q(r0, w, u)];
    b.loft([block(0.12, moat - 0.04, moat + 0.2, 0), block(0.12, moat - 0.04, moat + 0.2, top + 0.05), block(0.08, moat, moat + 0.15, top + 0.09)], second, edge);
    b.loft([block(0.05, 1.08, moat, 0.02), block(0.05, 1.1, moat, 0.12), block(0.035, 1.14, moat, 0.15)], edge);
  }
  // The way in: lamps that run to the collar on the long plates, wide apart far
  // out and closing on it, and a bar across each tip.
  for (const f of [-1, 1]) {
    const lamps = Math.max(2, Math.round((long - moat) / 0.3));
    for (let i = 0; i < lamps; i++) {
      const r = moat + 0.16 + ((i + 0.3) * (long - moat - 0.2)) / lamps,
        l = 0.05 + 0.03 * i;
      for (const side of [-1, 1])
        b.quad(p(f * r, side * l, top + 0.015), p(f * (r + 0.07), side * (l + 0.03), top + 0.015), p(f * (r + 0.07), side * (l + 0.13), top + 0.015), p(f * r, side * (l + 0.1), top + 0.015), frost, 1.5);
    }
  }
  collar(b, s, 0, z + up * size * 0.12, size, [0, up], edge, red);
}
