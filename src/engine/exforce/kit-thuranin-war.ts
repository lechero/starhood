import type { Vec3 } from '../../lib/astro/kepler';
import { gauge } from './docking';
import type { Halo } from './model';
import { HullBuilder, U, at, collar, ease, spot, stops, type P2, type P3, type Rib } from './parts';
import { cylinder, garland, mark, number, paints, panel, spun, strut, turnedFace, type Face } from './kit-thuranin';

// Parts for the warships of the Thuranin yard, on top of the kit their star
// carriers are made from: armour with hatches of true size on it, trenches full
// of machinery, long railguns, war drives, and the place where a carrier takes
// hold of the ship. Stations count from the bow of the ship herself.
//
// Many parts take `m`, the units in one metre: 1000 / her length. It keeps a
// hatch four metres wide on a ship of any size.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, hot, lamp, cold } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2;

// The same surface a little higher: the top of a plate that lies on it.
export const over =
  (skin: Face, lift: number): Face =>
  (s, a, h) =>
    skin(s, a, h + lift);
const radius = (skin: Face, s: number, a: number) => {
  const [p, q] = [skin(s, a, 0), skin(s, a + Math.PI, 0)];
  return Math.hypot(p[1] - q[1], p[2] - q[2]) / 2;
};

// ---- Flat work.

// A body of eight flat sides that runs fore and aft: gun houses, boxes, cowls.
// A row is a station, the middle in y and z, half the width and half the height,
// and how much is cut from the corners. Every bend stays a hard edge.
export function casing(b: HullBuilder, rows: number[][], paint: number | ((side: number, row: number) => number), cap?: number) {
  const loops = rows.map(([s, y, z, w, h, cut = 0]) =>
    ([[-w + cut, -h], [w - cut, -h], [w, -h + cut], [w, h - cut], [w - cut, h], [-w + cut, h], [-w, h - cut], [-w, -h + cut]] as P2[]).map(([p, q]) => spot([s, y + p, z + q])),
  );
  for (let j = 1; j < loops.length; j++)
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      b.quad(loops[j - 1][i], loops[j - 1][k], loops[j][k], loops[j][i], typeof paint === 'number' ? paint : paint(i, j - 1));
    }
  for (const e of [loops[0], loops.at(-1)!]) for (let i = 1; i < 7; i += 2) b.quad(e[0], e[i], e[i + 1], e[(i + 2) % 8], cap ?? (typeof paint === 'number' ? paint : paint(0, 0)));
}

// Flat steps through outlines of equal length, with a lid on the last.
export function terrace(b: HullBuilder, loops: Vec3[][], tones: number[], lid?: number) {
  for (let j = 1; j < loops.length; j++) loops[j].forEach((p, i) => {
    const k = (i + 1) % loops[j].length;
    b.quad(loops[j - 1][i], loops[j - 1][k], loops[j][k], p, tones[(j - 1) % tones.length]);
  });
  const e = loops.at(-1)!;
  if (lid !== undefined) for (let i = 1; i < e.length - 1; i += 2) b.quad(e[0], e[i], e[i + 1], e[(i + 2) % e.length], lid);
}

// ---- The docking place.

export type Dock = {
  // Half the length and half the width of the apron, in radii of the collar.
  long?: number;
  wide?: number;
  // Hung under the keel instead of on the back.
  below?: boolean;
  // How deep the foot of the apron reaches into the hull, in metres.
  foot?: number;
  figure?: string;
};
// The place where a star carrier takes hold: an apron with a low coaming round
// the collar, a seat for each jaw of the clamp, and lights that lead the pilot
// in along the keel. Nothing on it stands higher than the face of the collar.
export function dock(b: HullBuilder, s: number, z: number, metres: number, o: Dock = {}) {
  const { long = 3.1, wide = 2.2, below = false, foot = 4 } = o,
    r = gauge(metres),
    m = r / 8,
    d = below ? -1 : 1;
  const [l, w] = [long * r, wide * r];
  const put = (x: number, y: number, h: number) => spot([s + x, y, z + d * h * m]);
  const plan = (grow: number, h: number) => {
    const [p, q, c] = [l + grow * m, w + grow * m, 0.8 * r];
    return ([[-p, -q + c], [-p + c, -q], [p - c, -q], [p, -q + c], [p, q - c], [p - c, q], [-p + c, q], [-p, q - c]] as P2[]).map(([x, y]) => put(x, y, h));
  };
  terrace(b, [plan(2.4, -foot), plan(1.2, 0.9), plan(0.7, 1.3), plan(-0.5, 1.3), plan(-0.9, 0)], [slate, bone, pale, steel], frame);
  collar(b, s, 0, z, r, [0, d], bone, red);
  // The floor: a ring of plates round the collar, with gaps to drain and vent.
  const p = (q: number, a: number, h: number) => put(q * Math.cos(a), q * Math.sin(a), h);
  for (let i = 0; i < 16; i++) {
    const [a, c] = [(i * tau) / 16 + 0.03, ((i + 1) * tau) / 16 - 0.03],
      tone = i % 4 === 1 || i % 4 === 2 ? slate : steel;
    b.quad(p(r * 1.14, a, 0.35), p(r * 2, a, 0.35), p(r * 2, c, 0.35), p(r * 1.14, c, 0.35), tone);
    b.quad(p(r * 1.14, a, 0.35), p(r * 1.14, c, 0.35), p(r * 1.1, c, 0), p(r * 1.1, a, 0), under);
    if (i % 2) b.quad(p(r * 1.2, a + 0.13, 0.42), p(r * 1.28, a + 0.13, 0.42), p(r * 1.28, c - 0.13, 0.42), p(r * 1.2, c - 0.13, 0.42), i % 4 === 1 ? red : cold, 1.8);
  }
  // Seats for the four jaws.
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * tau) / 4,
      [x, y] = [r * 1.62 * Math.cos(a), r * 1.62 * Math.sin(a)];
    const hoop = (q: number, h: number) => Array.from({ length: 10 }, (_, j) => put(x + q * m * Math.cos((j * tau) / 10), y + q * m * Math.sin((j * tau) / 10), h));
    b.shell([hoop(2.9, 0.3), hoop(2.7, 1), hoop(1.9, 1), hoop(1.8, 0.4)], pale);
    b.shell([hoop(1.8, 0.4), hoop(0, 0.4)], pit);
  }
  // Arrows of light on the lane, and lamps along the coaming.
  for (const e of [-1, 1]) {
    for (let q = 2.2; q < long - 0.25; q += 0.34)
      for (const f of [-1, 1]) b.quad(put(e * q * r, 0, 0.2), put(e * (q + 0.12) * r, 0, 0.2), put(e * (q + 0.24) * r, f * 0.42 * r, 0.2), put(e * (q + 0.12) * r, f * 0.42 * r, 0.2), q < 2.4 ? red : lamp, 1.7);
    // Sockets for the hoses, with their lids shut.
    for (const f of [-1, 1]) {
      const [x, y] = [e * (long - 0.62) * r, f * 1.05 * r];
      const lid = (g: number, h: number) => [put(x - g * m, y - g * m, h), put(x + g * m, y - g * m, h), put(x + g * m, y + g * m, h), put(x - g * m, y + g * m, h)];
      terrace(b, [lid(1.9, 0), lid(1.9, 0.8), lid(1.5, 1)], [slate, slate], e * f > 0 ? sage : rust);
    }
  }
  const n = Math.round((2 * l) / (5 * m));
  for (let i = 1; i < n; i++)
    for (const f of [-1, 1]) {
      const x = -l + 0.8 * r + ((2 * l - 1.6 * r) * i) / n;
      b.quad(put(x - 0.45 * m, f * (w - 0.05 * m), 1.4), put(x + 0.45 * m, f * (w - 0.05 * m), 1.4), put(x + 0.45 * m, f * (w + 0.6 * m), 1.4), put(x - 0.45 * m, f * (w + 0.6 * m), 1.4), i % 3 ? lamp : cold, 1.7);
    }
  if (o.figure) number(b, (q, a, h) => [q, (up - a) * 100, z + d * (0.5 * m + h)], s + l - 2.6 * o.figure.length * m, up, o.figure, 2.6 * m, under);
}

// ---- Armour.

// Small work on a big plate, all of it at true size. `m` is one metre.
export type Fitting = 'hatch' | 'vent' | 'cover' | 'lamps' | 'studs' | 'rungs' | 'jets' | 'eye';
export function fitting(b: HullBuilder, skin: Face, s: number, a: number, m: number, kind: Fitting) {
  const e = m / radius(skin, s, a);
  const plate = (l: number, w: number, lift: number, paint: number, ds = 0, da = 0) =>
    panel(b, skin, s + (ds - l / 2) * m, s + (ds + l / 2) * m, a + (da - w / 2) * e, a + (da + w / 2) * e, paint, { lift: lift * m, ns: 1, na: 1, bevel: 0.2 * m, rim: frame });
  const dot = (ds: number, da: number, l: number, w: number, tint: number, glow = 0, h = 0.12) => mark(b, skin, s + ds * m, a + da * e, l * m, w * m, tint, glow, h * m);
  if (kind === 'hatch') {
    plate(5, 4, 0.35, slate);
    plate(3.4, 2.6, 0.7, bone);
    dot(0, 2.6, 0.7, 0.5, lamp, 1.8);
    dot(1.1, 0, 0.3, 1.6, under, 0, 0.8);
  } else if (kind === 'vent') {
    dot(0, 0, 6.4, 3.6, pit);
    for (let i = 0; i < 5; i++) dot(i * 1.2 - 2.4, 0, 0.55, 3.2, steel, 0, 0.4);
  } else if (kind === 'cover') {
    plate(9, 5, 0.6, bone);
    plate(2.6, 3.6, 1, slate, -2.6);
    for (const i of [-1, 1]) for (const j of [-1, 1]) dot(i * 3.9, j * 1.9, 0.5, 0.5, under, 0, 0.7);
  } else if (kind === 'lamps') for (let i = -1; i <= 1; i++) dot(i * 2.4, 0, 0.8, 0.8, i ? lamp : cold, 1.8);
  else if (kind === 'studs') for (let i = 0; i < 6; i++) dot(i * 2.2 - 5.5, 0, 0.6, 0.6, frame);
  else if (kind === 'rungs') for (let i = 0; i < 8; i++) dot(0, i * 0.9 - 3.2, 1.3, 0.25, frame, 0, 0.3);
  else if (kind === 'jets') {
    plate(5.4, 3, 0.7, steel);
    for (const i of [-1, 0, 1]) dot(i * 1.6, 0, 1, 1.5, pit, 0, 0.8);
  } else {
    // A sensor window: dark glass in a frame.
    plate(4.6, 4.6, 0.5, steel);
    dot(0, 0, 3, 3, 0x1b2f3d, 0, 0.6);
    dot(-0.7, 0.6, 0.6, 0.6, cold, 0.9, 0.7);
  }
}

// A belt of plates between two angles. Each has a tone from the list and, now
// and then, something bolted on. The pattern follows the angle from the keel
// line, so port and starboard match.
export type Belt = { lift?: number; tilt?: number; gap?: number; na?: number; ns?: number; m?: number; fit?: (Fitting | undefined)[]; turn?: number; rim?: number };
export function belt(b: HullBuilder, skin: Face, [s0, s1]: P2, [a0, a1]: P2, n: number, tones: number[], o: Belt = {}) {
  const { lift = 3, gap = 1.6, turn = 0, m = 2, fit = [] } = o,
    top = over(skin, lift);
  for (let i = 0; i < n; i++) {
    const from = a0 + ((a1 - a0) * i) / n,
      to = a0 + ((a1 - a0) * (i + 1)) / n,
      mid = (from + to) / 2,
      e = gap / 2 / radius(skin, (s0 + s1) / 2, mid);
    // Counted from the keel up on either side.
    const rank = Math.round(((Math.asin(Math.max(-1, Math.min(1, Math.sin(mid)))) + up) * n) / Math.abs(a1 - a0)) + turn;
    panel(b, skin, s0 + gap / 2, s1 - gap / 2, from + e, to - e, tones[rank % tones.length], { lift, tilt: o.tilt, ns: o.ns ?? 1, na: o.na, bevel: Math.min(lift * 0.6, 0.9 * m), rim: o.rim });
    const kind = fit[(rank * 3 + turn * 2) % Math.max(1, fit.length)];
    if (kind) fitting(b, top, s0 + (s1 - s0) * (0.3 + 0.1 * ((rank + turn) % 5)), mid, m, kind);
  }
}

// A turned hull with trenches cut along it. The walls of a trench are parallel
// and its floor is flat.
export type Trench = { a: number; half: number; deep: number };
export function trenched(b: HullBuilder, knots: number[][], s0: number, s1: number, cuts: Trench[], o: { n?: number; step?: number; paint?: number; floor?: number; wall?: number } = {}) {
  const { n = 48, step = 24, paint = under, floor = pit, wall = frame } = o,
    rows = stops(knots, step, s0, s1),
    sorted = cuts.toSorted((p, q) => p.a - q.a);
  const r = (s: number) => ease(knots, s)[1];
  const p = (s: number, q: number, a: number) => spot([s, q * Math.cos(a), q * Math.sin(a)]);
  // A place in the trench: out from the keel line, and across.
  const inside = (s: number, { a }: Trench, out: number, side: number): Vec3 => spot([s, out * Math.cos(a) - side * Math.sin(a), out * Math.sin(a) + side * Math.cos(a)]);
  sorted.forEach((cut, i) => {
    const next = sorted[(i + 1) % sorted.length],
      far = next.a + (i + 1 === sorted.length ? tau : 0),
      cells = Math.max(2, Math.round((n * (far - cut.a)) / tau));
    b.patch(
      rows.map((s) => {
        const [from, to] = [cut.a + Math.asin(cut.half / r(s)), far - Math.asin(next.half / r(s))];
        return Array.from({ length: cells + 1 }, (_, j) => p(s, r(s), from + ((to - from) * j) / cells));
      }),
      paint,
    );
    const lip = (s: number) => Math.sqrt(r(s) ** 2 - cut.half ** 2);
    for (const side of [-1, 1]) b.patch(rows.map((s) => [inside(s, cut, lip(s) + 0.2, side * cut.half), inside(s, cut, lip(s) - cut.deep, side * cut.half)]), wall);
    b.patch(rows.map((s) => [inside(s, cut, lip(s) - cut.deep, -cut.half), inside(s, cut, lip(s) - cut.deep, cut.half)]), floor);
    for (const s of [s0, s1]) b.quad(inside(s, cut, lip(s), -cut.half), inside(s, cut, lip(s), cut.half), inside(s, cut, lip(s) - cut.deep, cut.half), inside(s, cut, lip(s) - cut.deep, -cut.half), wall);
  });
}

// ---- Guns.

// A railgun: a bore between two long rails, held apart by coil packs that stand
// closer together towards the breech. `s0` is the muzzle. The rails lie above
// and below the bore, or beside it if `flat`. Gives back the muzzle.
export function railgun(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, o: { flat?: boolean; coils?: number; n?: number; lit?: number; paint?: number } = {}): Vec3 {
  const { flat = false, coils = 6, n = 12, lit = red, paint = steel } = o,
    l = s1 - s0;
  // Shallow enough for the weapons display to find the gun behind its muzzle.
  const throat = Math.min(r, 8);
  spun(b, [[s0 + throat, r * 0.3, pit], [s0, r * 0.34, slate], [s0, r * 0.6], [s0 + r * 1.6, r * 0.6, paint], [s0 + r * 1.9, r * 0.46], [s1, r * 0.46]], paint, { n, y, z });
  spun(b, [[s0 + throat * 0.9, r * 0.3], [s0 + throat, 0]], lit, { n: 8, y, z, glow: 1.1 });
  for (const e of [-1, 1]) {
    const c = e * r * 0.74;
    casing(b, [[s0 + r * 0.9, flat ? y + c : y, flat ? z : z + c, r * (flat ? 0.2 : 0.4), r * (flat ? 0.4 : 0.2), r * 0.1], [s0 + r * 2.4, flat ? y + c : y, flat ? z : z + c, r * (flat ? 0.26 : 0.52), r * (flat ? 0.52 : 0.26), r * 0.12], [s1, flat ? y + c : y, flat ? z : z + c, r * (flat ? 0.26 : 0.52), r * (flat ? 0.52 : 0.26), r * 0.12]], bone, slate);
  }
  for (let i = 0; i < coils; i++) {
    // Spaced as the square, so that they crowd at the breech.
    const s = s0 + l * (0.16 + 0.8 * (1 - (1 - (i + 0.5) / coils) ** 1.6)),
      w = r * 0.62;
    spun(b, [[s - w, r * 0.86], [s - w * 0.86, r * 1.16], [s + w * 0.86, r * 1.16], [s + w, r * 0.86]], slate, { n, y, z });
    const warm = i > coils / 2 - 1;
    spun(b, [[s - w * 0.13, r * 1.18], [s + w * 0.13, r * 1.18]], warm ? lit : under, { n, y, z, glow: warm ? 0.5 : 0 });
  }
  return [at(s0) + 0.1, y * U, z * U];
}

// ---- Drives.

export type WarDrive = { n?: number; petals?: number; rings?: number; ns?: number; repaint?: (i: number, paint: number) => number; m?: number; light?: number; core?: number };
// The drive of a warship, from a shoulder at `s0` to the lip of its bell at
// `s1`: a belt of armour, a ring-shaped drum, a hot chamber behind cooling
// rings, and a cowl of overlapping leaves. Vanes stand in the throat.
export function warDrive(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, o: WarDrive = {}): Halo {
  const { n = 32, petals = 12, rings = 6, m = 2, ns = 2, light = red, core = hot } = o,
    l = s1 - s0,
    q = (t: number) => s0 + l * t;
  const tone = (i: number, paint: number) => o.repaint?.(i, paint) ?? paint;
  // The dark body, narrow at the chamber.
  spun(b, [[q(0), r * 0.5], [q(0.02), r * 0.86], [q(0.25), r * 0.9], [q(0.25), r * 0.7], [q(0.395), r * 0.7], [q(0.395), r * 0.62, light]], under, { n, y, z });
  spun(b, [[q(0.39), r * 0.7], [q(0.57), r * 0.72]], light, { n, y, z, glow: 0.75 });
  spun(b, [[q(0.56), r * 0.7], [q(0.565), r * 0.92], [q(0.8), r * 0.9]], under, { n, y, z });
  // The belt of armour, with a line of lamps at its back edge.
  const drum = cylinder(r * 0.88, y, z);
  for (let i = 0; i < petals; i++) {
    const a = (i * tau) / petals,
      high = Math.abs(Math.sin(a + Math.PI / petals));
    panel(b, drum, q(0.03), q(0.225), a + 0.025, a + tau / petals - 0.025, tone(i, high > 0.8 ? bone : i % 3 === 1 ? bone : pale), { lift: r * 0.07, tilt: r * 0.03, ns: 1, na: Math.max(2, Math.round(n / petals)), bevel: r * 0.03 });
  }
  garland(b, cylinder(r * 0.9, y, z), q(0.238), petals * 2, 0.9 * m, 0.9 * m, lamp, { skip: 4, h: 0.2 });
  // The drum: a hollow wheel, as on the neck of a star carrier.
  spun(b, [[q(0.262), r * 0.72], [q(0.262), r * 0.98], [q(0.272), r * 1.04, slate], [q(0.31), r * 1.04, under], [q(0.31), r * 0.98], [q(0.328), r * 0.98, slate], [q(0.328), r * 1.04], [q(0.366), r * 1.04, bone], [q(0.376), r * 0.98], [q(0.376), r * 0.72]], bone, { n, y, z });
  garland(b, cylinder(r * 0.98, y, z), q(0.319), petals * 2, 0.8 * m, 1.4 * m, red, { glow: 1.3, skip: 3, h: 0.2 });
  // Cooling rings over the chamber, tied by longerons.
  for (let i = 0; i < rings; i++) {
    const t = 0.398 + ((i + 0.3) * 0.165) / rings,
      w = 0.09 / rings;
    spun(b, [[q(t), r * 0.7], [q(t), r * 0.93], [q(t + w), r * 0.95], [q(t + w), r * 0.7]], i % 2 ? steel : slate, { n, y, z });
  }
  for (let i = 0; i < petals / 2; i++) {
    const a = ((i + 0.5) * tau) / (petals / 2),
      [c, d] = [Math.cos(a), Math.sin(a)];
    strut(b, [q(0.37), y + r * 0.95 * c, z + r * 0.95 * d], [q(0.6), y + r * 0.97 * c, z + r * 0.97 * d], r * 0.055, i % 2 ? sage : bone, 6);
  }
  // Two rows of leaves. The second flares out to the lip.
  const cowl = turnedFace([[q(0.55), r * 0.93], [q(0.7), r * 0.9], [q(0.82), r * 0.86], [q(0.92), r * 0.9], [q(1), r * 0.955]], y, z);
  for (let i = 0; i < petals; i++) {
    const a = (i * tau) / petals,
      na = Math.max(2, Math.round(n / petals));
    panel(b, cowl, q(0.575), q(0.77), a + 0.02, a + tau / petals - 0.02, tone(petals + i, i % 2 ? slate : bone), { lift: r * 0.05, tilt: r * 0.035, ns, na, bevel: r * 0.025 });
    panel(b, cowl, q(0.785), q(0.99), a + tau / petals / 2 + 0.025, a + (1.5 * tau) / petals - 0.025, tone(2 * petals + i, i % 3 ? steel : slate), { lift: r * 0.035, ns, na, bevel: ns > 1 ? r * 0.02 : 0, rim: frame });
  }
  spun(b, [[q(0.74), r * 0.86], [q(0.82), r * 0.85], [q(0.92), r * 0.89], [q(0.985), r * 0.95, bone], [q(1), r * 0.97], [q(1), r * 0.9, frame], [q(0.93), r * 0.82], [q(0.84), r * 0.7], [q(0.8), r * 0.56]], under, { n, y, z });
  // The bed of light, and the vanes in front of it.
  spun(b, [[q(0.845), r * 0.71], [q(0.84), r * 0.4]], light, { n, y, z, glow: 1.5 });
  spun(b, [[q(0.838), r * 0.42], [q(0.832), 0]], core, { n, y, z, glow: 2.4 });
  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) * tau) / petals,
      w = 0.035;
    const p = (s: number, k: number, t: number) => spot([s, y + r * k * Math.cos(a + t), z + r * k * Math.sin(a + t)]);
    b.quad(p(q(0.852), 0.44, -w * 1.4), p(q(0.852), 0.44, w * 1.4), p(q(0.86), 0.73, w), p(q(0.86), 0.73, -w), under);
  }
  spun(b, [[q(0.85), r * 0.43], [q(0.862), r * 0.45], [q(0.862), r * 0.41], [q(0.85), r * 0.39]], steel, { n: Math.round(n * 0.75), y, z });
  return [y * U, z * U, r * 1.5 * U, at(s1)];
}

// ---- Machinery.

// Boxes, bottles and pipes for the floor of a trench at a height over the keel
// line, drawn at the top. Nothing in it stands higher than `high`.
export function machinery(b: HullBuilder, s0: number, s1: number, floor: number, high: number, half: number, m: number, turn = 0) {
  const tall = high - floor;
  for (const [y, q, tint] of [[-0.72, 0.13, sage], [-0.42, 0.08, bone], [0.74, 0.11, rust]] as const) strut(b, [s0, y * half, floor + tall * 0.42], [s1, y * half, floor + tall * 0.42], q * half, tint, 6);
  for (let s = s0 + 2 * m, i = turn; s < s1 - 6 * m; i++) {
    const l = [9, 5, 12, 7][i % 4] * m;
    if (s + l > s1 - m) break;
    const c = s + l / 2;
    if (i % 4 === 2) {
      const r = Math.min(half * 0.34, tall * 0.46);
      spun(b, [[s, 0], [s + r * 0.3, r * 0.7], [s + r, r], [c - 0.3 * m, r, frame], [c - 0.3 * m, r * 1.08], [c + 0.3 * m, r * 1.08], [c + 0.3 * m, r, i % 8 < 4 ? pale : sage], [s + l - r, r], [s + l - r * 0.3, r * 0.7], [s + l, 0]], pale, { n: 12, y: half * 0.14, z: floor + tall * 0.5 });
    } else {
      const h = floor + tall * [0.7, 0.95, 0, 0.55][i % 4];
      casing(b, [[s, half * 0.16, (floor + h) / 2, half * 0.44, (h - floor) / 2, 0.5 * m], [s + l, half * 0.16, (floor + h) / 2, half * 0.44, (h - floor) / 2, 0.5 * m]], [slate, steel, slate, bone][(i >> 1) % 4]);
      for (let j = 0; j < 3; j++) {
        const x = s + l * (0.25 + j * 0.25);
        b.quad(spot([x - 0.35 * m, half * -0.08, h + 0.1]), spot([x + 0.35 * m, half * -0.08, h + 0.1]), spot([x + 0.35 * m, half * 0.4, h + 0.1]), spot([x - 0.35 * m, half * 0.4, h + 0.1]), i % 4 === 1 && j === 1 ? lamp : pit, i % 4 === 1 && j === 1 ? 1.6 : 0);
      }
    }
    // A frame across the trench after every piece.
    s += l + 1.6 * m;
    casing(b, [[s - 1.1 * m, 0, floor + tall * 0.86, half, tall * 0.07, 0], [s - 0.5 * m, 0, floor + tall * 0.86, half, tall * 0.07, 0]], frame);
  }
}

// A radiator: a flat panel that stands on its edge, with hot ribs on both faces.
// Corners run round the panel. The two faces lie `thick` apart along y.
export function radiator(b: HullBuilder, [a, c, d, e]: [P3, P3, P3, P3], thick: number, ribs: number, heat = 0.5) {
  const face = (side: number, k = 1) => [a, c, d, e].map(([s, y, z]): P3 => [s, y + side * k * thick, z]);
  const mix = (p: P3, q: P3, t: number) => p.map((v, i) => v + (q[i] - v) * t) as P3;
  terrace(b, [face(-1).map(spot), face(1).map(spot)], [bone]);
  for (const side of [-1, 1]) {
    const [p0, p1, p2, p3] = face(side);
    b.quad(spot(p0), spot(p1), spot(p2), spot(p3), slate);
    for (let i = 0; i < ribs; i++) {
      const [t0, t1] = [(i + 0.2) / ribs, (i + 0.72) / ribs];
      const [q0, q1, q2, q3] = face(side, 1.12);
      const [l0, l1, h0, h1] = [mix(q0, q1, t0), mix(q0, q1, t1), mix(q3, q2, t0), mix(q3, q2, t1)];
      b.quad(spot(mix(l0, h0, 0.08)), spot(mix(l1, h1, 0.08)), spot(mix(l1, h1, 0.92)), spot(mix(l0, h0, 0.92)), i % 2 ? rust : 0xa8482f, i % 2 ? heat * 0.5 : heat);
    }
  }
}

// A heavy maser on trunnions, drawn at the top over a hull of height `r`: a
// round bed, two cheeks and a stepped barrel with its lens. Seat it with a roll.
export function gimbal(b: HullBuilder, s: number, r: number, size: number): Vec3 {
  const ring = (q: number, h: number, n = 16) => Array.from({ length: n }, (_, i) => spot([s + q * size * Math.cos((i * tau) / n), q * size * Math.sin((i * tau) / n), r + h * size]));
  b.shell([ring(1.25, -0.5), ring(1.2, 0.12), ring(1.05, 0.22), ring(1.05, 0.22), ring(0.8, 0.22), ring(0.8, 0.22), ring(0.74, 0.34), ring(0, 0.34)], (j) => (j < 3 ? slate : j < 5 ? frame : steel));
  const z = r + size * 1.02;
  for (const side of [-1, 1]) {
    casing(b, [[s - size * 0.66, side * size * 0.66, r + size * 0.6, size * 0.13, size * 0.34, 0.1 * size], [s + size * 0.1, side * size * 0.68, r + size * 0.78, size * 0.17, size * 0.56, 0.1 * size], [s + size * 0.8, side * size * 0.66, r + size * 0.56, size * 0.13, size * 0.3, 0.1 * size]], bone, slate);
    strut(b, [s, side * size * 0.8, z], [s, side * size * 0.98, z], size * 0.27, steel, 12);
    b.shell([[0.27, 0.98], [0, 0.98]].map(([q, y]) => Array.from({ length: 12 }, (_, i) => spot([s + q * size * Math.cos((i * tau) / 12), side * y * size, z + q * size * Math.sin((i * tau) / 12)]))), frame);
  }
  casing(b, [[s - size * 0.72, 0, z, size * 0.3, size * 0.3, size * 0.12], [s - size * 0.5, 0, z, size * 0.48, size * 0.42, size * 0.16], [s + size * 0.6, 0, z, size * 0.48, size * 0.42, size * 0.16], [s + size * 0.95, 0, z, size * 0.3, size * 0.26, size * 0.12]], pale, slate);
  spun(b, [[s - size * 0.7, size * 0.3], [s - size * 1.1, size * 0.3], [s - size * 1.1, size * 0.23, slate], [s - size * 1.9, size * 0.21], [s - size * 1.9, size * 0.29, bone], [s - size * 2.25, size * 0.29], [s - size * 2.25, size * 0.2, pit], [s - size * 2.15, size * 0.18]], steel, { n: 12, z });
  for (const t of [1.3, 1.5, 1.7]) spun(b, [[s - size * t, size * 0.2], [s - size * t, size * 0.27], [s - size * (t - 0.08), size * 0.27], [s - size * (t - 0.08), size * 0.2]], slate, { n: 10, z });
  spun(b, [[s - size * 2.2, size * 0.19], [s - size * 2.18, 0]], hot, { n: 12, z, glow: 2 });
  spun(b, [[s - size * 1.9, size * 0.295], [s - size * 1.95, size * 0.295]], red, { n: 14, z, glow: 1.3 });
  return spot([s - size * 2.27, 0, z]);
}

// A point defence gun, drawn at the top over a hull of height `r`: a drum in a
// ring of armour, a hood with a slot, two short barrels and one eye.
export function sentry(b: HullBuilder, s: number, r: number, size: number, paint = pale) {
  const ring = (q: number, h: number, n = 10) => Array.from({ length: n }, (_, i) => spot([s + q * size * Math.cos((i * tau) / n), q * size * Math.sin((i * tau) / n), r + h * size]));
  b.shell([ring(1.35, -0.6), ring(1.3, 0.1), ring(1.1, 0.24), ring(1.1, 0.24), ring(0.92, 0.24), ring(0.92, 0.24), ring(0.88, 0.62), ring(0.88, 0.62), ring(0, 0.62)], (j) => (j < 3 ? slate : j < 5 ? frame : j < 7 ? steel : slate));
  const z = r + size * 0.98;
  casing(b, [[s - size * 0.86, 0, z - size * 0.04, size * 0.5, size * 0.3, size * 0.14], [s - size * 0.5, 0, z, size * 0.72, size * 0.46, size * 0.2], [s + size * 0.36, 0, z, size * 0.72, size * 0.46, size * 0.2], [s + size * 0.84, 0, z - size * 0.08, size * 0.46, size * 0.3, size * 0.12]], (f, j) => (f === 4 && j === 1 ? bone : paint), slate);
  for (const y of [-0.3, 0.3]) spun(b, [[s - size * 0.8, size * 0.17], [s - size * 1.25, size * 0.17], [s - size * 1.25, size * 0.12, slate], [s - size * 2.1, size * 0.11], [s - size * 2.1, 0, pit]], steel, { n: 7, y: y * size, z });
  casing(b, [[s - size * 0.6, 0, z + size * 0.52, size * 0.16, size * 0.13, 0], [s + size * 0.1, 0, z + size * 0.52, size * 0.16, size * 0.13, 0]], slate);
  b.quad(...([[-0.1, -0.07], [0.1, -0.07], [0.1, 0.09], [-0.1, 0.09]].map(([y, h]) => spot([s - size * 0.62, y * size, z + (0.52 + h) * size])) as [Vec3, Vec3, Vec3, Vec3]), red, 1.6);
}

// ---- Dropships.

// A body with squarer shoulders than an ellipse. A knot is a station, half the
// beam, the height above and below the widest line, the height of that line, and
// a power: 2 is an ellipse, and more makes it a rounded box.
export const rounded =
  (knots: number[][]): Face =>
  (s, a, h) => {
    const [, half, high, low, z = 0, power = 2] = ease(knots, s);
    const point = (q: number): P2 => {
      const [c, d] = [Math.cos(q), Math.sin(q)];
      return [half * Math.sign(c) * Math.abs(c) ** (2 / power), z + (d > 0 ? high : low) * Math.sign(d) * Math.abs(d) ** (2 / power)];
    };
    const [y, w] = point(a);
    if (!h) return [s, y, w];
    const [p, q] = [point(a - 0.02), point(a + 0.02)],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [s, y + (h * (q[1] - p[1])) / l, w - (h * (q[0] - p[0])) / l];
  };
// The dark body under the plates.
export function fuselage(b: HullBuilder, skin: Face, stations: number[], n: number, sink: number, paint = under) {
  b.skin(stations.map((s) => Array.from({ length: n }, (_, i) => spot(skin(s, ((i + 0.5) * tau) / n, -sink)))), paint);
}

// A place on a wing made by `blade`: how far along its ribs, how far along the
// chord, the upper face or the lower (1 or -1), and a lift off the skin.
export type Foil = (u: number, c: number, side: number, lift?: number) => Vec3;
const lens = [[0, 0], [0.06, 0.55], [0.2, 0.92], [0.42, 1], [0.7, 0.72], [0.9, 0.34], [1, 0]];
export const foil =
  (ribs: Rib[], out: Vec3): Foil =>
  (u, c, side, lift = 0) => {
    const i = Math.min(ribs.length - 2, Math.floor(u)),
      f = u - i,
      [p, q] = [ribs[i], ribs[i + 1]];
    let j = 1;
    while (j < lens.length - 1 && lens[j][0] < c) j++;
    const [[c0, t0], [c1, t1]] = [lens[j - 1], lens[j]],
      thick = (t0 + ((t1 - t0) * (c - c0)) / (c1 - c0)) * (p.thick + (q.thick - p.thick) * f) * 0.5;
    return [0, 1, 2].map((k) => {
      const [a, d] = [p.lead[k] + (q.lead[k] - p.lead[k]) * f, p.trail[k] + (q.trail[k] - p.trail[k]) * f];
      return a + (d - a) * c + out[k] * side * (thick + lift * U);
    }) as Vec3;
  };
// A plate on a wing, or a mark on it if the lift is small.
export function tile(b: HullBuilder, on: Foil, [u0, u1]: P2, [c0, c1]: P2, side: number, lift: number, paint: number, o: { glow?: number; rim?: number } = {}) {
  const chord = [c0, ...lens.map(([c]) => c).filter((c) => c > c0 + 0.04 && c < c1 - 0.04 && c > 0.1), c1];
  b.patch([u0, u1].map((u) => chord.map((c) => on(u, c, side, lift))), paint, o.glow);
  if (o.rim === undefined) return;
  const round = [...chord.map((c): P2 => [u0, c]), ...chord.toReversed().map((c): P2 => [u1, c]), [u0, c0] as P2];
  b.patch([round.map(([u, c]) => on(u, c, side, lift)), round.map(([u, c]) => on(u, c, side, -0.3))], o.rim);
}

// The mouth of an engine that breathes: a lip, a ring of vanes round a sealed
// dome, and a cowl of petals behind it. `s0` is the tip of the dome.
export function intake(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, o: { n?: number; petals?: number } = {}) {
  const { n = 18, petals = 8 } = o,
    q = s0 + r * 0.3;
  spun(b, [[q + r * 0.7, r * 0.36], [q + r * 0.62, r * 0.72, frame], [q + r * 0.06, r * 0.72, bone], [q, r * 0.77], [q + r * 0.05, r * 0.84], [q + r * 0.4, r * 0.92, under], [s1, r * 0.92]], pit, { n, y, z });
  spun(b, [[s0, 0], [s0 + r * 0.05, r * 0.13], [s0 + r * 0.22, r * 0.27], [q + r * 0.3, r * 0.36], [q + r * 0.7, r * 0.38]], slate, { n: 12, y, z });
  spun(b, [[q + r * 0.31, r * 0.375], [q + r * 0.38, r * 0.385]], red, { n: 12, y, z, glow: 1.2 });
  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) * tau) / petals,
      p = (s: number, k: number, t: number) => spot([s, y + r * k * Math.cos(a + t), z + r * k * Math.sin(a + t)]);
    b.quad(p(q + r * 0.24, 0.32, 0), p(q + r * 0.18, 0.73, 0), p(q + r * 0.55, 0.73, 0.16), p(q + r * 0.55, 0.32, 0.3), steel);
    panel(b, cylinder(r * 0.91, y, z), q + r * 0.44, s1 - r * 0.04, a - tau / petals / 2 + 0.035, a + tau / petals / 2 - 0.035, Math.sin(a) > 0.3 ? pale : i % 2 ? bone : slate, { lift: r * 0.06, ns: 1, na: 2, bevel: r * 0.03 });
  }
}

// The hatch on the back of a dropship: a raised ring, a shut lid and four
// catches. It is far too small for the clamp of a star carrier.
export function topHatch(b: HullBuilder, s: number, z: number, r: number) {
  const ring = (q: number, h: number, n = 16) => Array.from({ length: n }, (_, i) => spot([s + r * q * Math.cos((i * tau) / n), r * q * Math.sin((i * tau) / n), z + r * h]));
  b.shell([ring(1.2, -0.4), ring(1.14, 0.2), ring(1.04, 0.28), ring(1.04, 0.28), ring(0.84, 0.28), ring(0.84, 0.28), ring(0.8, 0.12)], (j) => (j < 3 ? bone : j < 5 ? slate : frame));
  b.shell([ring(0.8, 0.12), ring(0.74, 0.12)], red, { glow: 1.1 });
  b.shell([ring(0.74, 0.1), ring(0.7, 0.2), ring(0.7, 0.2), ring(0, 0.24)], (j) => (j ? pale : steel));
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * tau) / 4,
      p = (q: number, w: number, h: number) => spot([s + r * (q * Math.cos(a) - w * Math.sin(a)), r * (q * Math.sin(a) + w * Math.cos(a)), z + r * h]);
    terrace(b, [[p(0.86, -0.12, 0.26), p(1.02, -0.12, 0.26), p(1.02, 0.12, 0.26), p(0.86, 0.12, 0.26)], [p(0.88, -0.1, 0.4), p(1, -0.1, 0.4), p(1, 0.1, 0.4), p(0.88, 0.1, 0.4)]], [steel], frame);
  }
}
