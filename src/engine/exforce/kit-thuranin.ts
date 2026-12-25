import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { clampFor } from './clamps';
import type { Bay } from './docking';
import { HullBuilder, U, ball, bell, both, ease, spot, stops, tube, type P2, type P3 } from './parts';

// The Thuranin yard: a sealed round head, a neck of ring-shaped drums, open
// lattice behind them and round red drives. The shapes are ours.
//
// The head, the neck, the spine, the docking bay and the pod are drawn in units
// of 2.4 metres. `k` fits them to a ship: 2400 / her metres keeps the true size. Their stations count from their own front end, which is set at `s`.
export const paints = {
  pale: 0xd2dad6,
  bone: 0xb7c1bd,
  slate: 0x8c9996,
  steel: 0x65716f,
  frame: 0x475154,
  under: 0x2b3135,
  pit: 0x0e1113,
  sage: 0x7c9a89,
  rust: 0x8f5a43,
  red: 0xff3b20,
  hot: 0xffb48c,
  lamp: 0xffe9c4,
  cold: 0xcfeaff,
};
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, hot, lamp, cold } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2;

// ---- Placing.

export type Seat = { s?: number; y?: number; z?: number; k?: number; roll?: number };
// Draw a part in its own frame and set its front end down at a station. Gives
// back its bores where they really are.
export function seat(b: HullBuilder, part: (b: HullBuilder) => Vec3[] | void, { s = 0, y = 0, z = 0, k = 1, roll = 0 }: Seat = {}) {
  const one = new HullBuilder(),
    bores = part(one) ?? [];
  const place = new Matrix4()
    .makeTranslation(200 - s * U, y * U, z * U)
    .multiply(new Matrix4().makeRotationX(roll))
    .multiply(new Matrix4().makeScale(k, k, k))
    .multiply(new Matrix4().makeTranslation(-200, 0, 0));
  b.graft(one, place);
  return bores.map((p) => new Vector3(...p).applyMatrix4(place).toArray() as Vec3);
}
// Angles run from port (0) over the top (a quarter turn). A part drawn at the
// top is turned to such an angle about the keel line.
export const turnTo = (b: HullBuilder, a: number, part: (b: HullBuilder) => void) => seat(b, part, { roll: a - up });
const polar = (r: number, a: number): P2 => [r * Math.cos(a), r * Math.sin(a)];

// ---- Round work.

// A turned surface that keeps its sharp corners and has no caps. Each row is a
// station, a radius and, if it changes, the paint from there on aft. A radius
// of 0 closes an end.
export type Spun = { n?: number; y?: number; z?: number; glow?: number; from?: number; to?: number };
export function spun(b: HullBuilder, profile: number[][], paint: number, o: Spun = {}) {
  const { n = 28, y = 0, z = 0, from = 0, to = tau } = o,
    whole = to - from > tau - 1e-6;
  const row = ([s, r]: number[]) =>
    Array.from({ length: whole ? n : n + 1 }, (_, i): Vec3 => {
      const [c, d] = polar(r, from + ((to - from) * i) / n);
      return spot([s, y + c, z + d]);
    });
  const lie = (i: number) => Math.atan2(profile[i + 1][1] - profile[i][1], profile[i + 1][0] - profile[i][0]);
  let start = 0,
    color = profile[0][2] ?? paint;
  for (let i = 1; i < profile.length; i++) {
    const next = profile[i][2] ?? color,
      last = i === profile.length - 1;
    let turn = last ? 9 : Math.abs(lie(i) - lie(i - 1));
    if (turn > Math.PI) turn = tau - turn;
    if (last || turn > 0.55 || next !== color) {
      b.shell(profile.slice(start, i + 1).map(row), color, { open: !whole, glow: o.glow });
      start = i;
      color = next;
    }
  }
}

// A round tube with open ends, for braces and pipes that end inside a part.
export function strut(b: HullBuilder, p: P3, q: P3, r: number, paint: number, n = 4, thin = r) {
  const a = new Vector3(...spot(p)),
    c = new Vector3(...spot(q)),
    along = c.clone().sub(a).normalize();
  const side = new Vector3(0, 0, 1);
  if (Math.abs(along.z) > 0.9) side.set(1, 0, 0);
  const u = side.cross(along).normalize(),
    v = along.clone().cross(u);
  b.shell(
    [a, c].map((m, j) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const [e, f] = polar((j ? thin : r) * U, (i * tau) / n);
        return [m.x + u.x * e + v.x * f, m.y + u.y * e + v.y * f, m.z + u.z * e + v.z * f];
      }),
    ),
    paint,
  );
}

// A small ball for joints, lamps and domes, at a fifth of the cost of `ball`.
export function bead(b: HullBuilder, s: number, y: number, z: number, r: number, paint: number, glow = 0) {
  spun(b, [[s - r, 0], [s - r * 0.55, r * 0.84], [s + r * 0.55, r * 0.84], [s + r, 0]], paint, { n: 7, y, z, glow });
}

// A block with a bevelled top and no underside, standing at height z0.
export function block(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  paint: number,
  o: { bevel?: number; top?: number; glow?: number } = {},
) {
  const e = o.bevel ?? Math.min(w, s1 - s0, Math.abs(z1 - z0) * 2) * 0.2,
    h = z1 - Math.sign(z1 - z0) * e;
  const loop = (i: number, z: number): Vec3[] => [
    spot([s0 + i, y - w / 2 + i, z]),
    spot([s1 - i, y - w / 2 + i, z]),
    spot([s1 - i, y + w / 2 - i, z]),
    spot([s0 + i, y + w / 2 - i, z]),
  ];
  const foot = loop(0, z0),
    edge = loop(0, h),
    lid = loop(e, z1);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(foot[i], foot[j], edge[j], edge[i], paint, o.glow);
    if (e) b.quad(edge[i], edge[j], lid[j], lid[i], paint, o.glow);
  }
  b.quad(lid[0], lid[1], lid[2], lid[3], o.top ?? paint, o.glow);
}

// The points of a turned surface, at a height above it.
export type Face = (s: number, a: number, h: number) => P3;
export const turnedFace = (knots: number[][], y = 0, z = 0): Face => (s, a, h) => {
  const r = ease(knots, s)[1],
    rise = (ease(knots, s + 0.05)[1] - ease(knots, s - 0.05)[1]) / 0.1,
    d = Math.hypot(rise, 1);
  const [c, e] = polar(r + h / d, a);
  return [s - (h * rise) / d, y + c, z + e];
};
// The same for a body that is not round. A knot is a station, half the beam,
// the height above and below the widest line, and the height of that line.
export const oval =
  (knots: number[][]): Face =>
  (s, a, h) => {
    const [, half, high, low, z = 0] = ease(knots, s),
      c = Math.cos(a),
      d = Math.sin(a),
      tall = d > 0 ? high : low;
    const n = Math.hypot(c * tall, d * half) || 1;
    return [s, half * c + (h * c * tall) / n, z + tall * d + (h * d * half) / n];
  };
// The smooth dark body under the plates of such a surface.
export function hide(b: HullBuilder, knots: number[][], paint: number, o: { n?: number; step?: number; sink?: number; from?: number } = {}) {
  const { n = 28, step = 20, sink = 0 } = o,
    skin = oval(knots);
  b.skin(
    stops(knots, step, o.from).map((s) => Array.from({ length: n }, (_, i) => spot(skin(s, (i * tau) / n, -sink)))),
    paint,
  );
}
export const cylinder = (r: number, y = 0, z = 0): Face => (s, a, h) => {
  const [c, e] = polar(r + h, a);
  return [s, y + c, z + e];
};

type Edge = number | ((s: number) => number);
const edge = (e: Edge, s: number) => (typeof e === 'number' ? e : e(s));
// An armour plate on a turned surface, between two stations and two angles.
// Its edges are chamfered, and it stands clear of the hull under it. With
// `tilt` the aft edge lifts further, so that rows overlap as scales do.
export type Panel = { lift?: number; tilt?: number; bevel?: number; rim?: number; ns?: number; na?: number; glow?: number };
export function panel(b: HullBuilder, skin: Face, s0: number, s1: number, a0: Edge, a1: Edge, paint: number, o: Panel = {}) {
  const { lift = 1, tilt = 0, bevel = Math.min(0.7, lift * 0.7), ns = 3 } = o;
  const middle = skin((s0 + s1) / 2, 0, 0),
    axis = skin((s0 + s1) / 2, Math.PI, 0),
    r = Math.hypot(middle[1] - axis[1], middle[2] - axis[2]) / 2,
    e = bevel / r;
  const na = o.na ?? Math.max(1, Math.round(Math.abs(edge(a1, s0) - edge(a0, s0)) / 0.15));
  const put = (u: number, v: number, i: number, h: number) => {
    const s = s0 + i * bevel + (s1 - s0 - 2 * i * bevel) * u,
      from = edge(a0, s) + i * e,
      to = edge(a1, s) - i * e;
    return spot(skin(s, from + (to - from) * v, h < 0 ? h : h + tilt * u));
  };
  const top = Array.from({ length: ns + 1 }, (_, i) =>
    Array.from({ length: na + 1 }, (_, j) => put(i / ns, j / na, 1, lift)),
  );
  b.patch(top, paint, o.glow);
  const round: [number, number][] = [
    ...Array.from({ length: na }, (_, j): [number, number] => [0, j / na]),
    ...Array.from({ length: ns }, (_, i): [number, number] => [i / ns, 1]),
    ...Array.from({ length: na }, (_, j): [number, number] => [1, 1 - j / na]),
    ...Array.from({ length: ns + 1 }, (_, i): [number, number] => [1 - i / ns, 0]),
  ];
  b.patch([round.map(([u, v]) => put(u, v, 1, lift)), round.map(([u, v]) => put(u, v, 0, -0.4))], o.rim ?? steel, o.glow);
}

// A flat mark on a turned surface: a lamp if it glows, a slot if it is dark.
// Length runs fore and aft, width runs round the hull.
export function mark(b: HullBuilder, skin: Face, s: number, a: number, l: number, w: number, tint: number, glow = 0, h = 0.15) {
  const p = skin(s, a, 0),
    q = skin(s, a + Math.PI, 0),
    e = w / Math.max(0.1, Math.hypot(p[1] - q[1], p[2] - q[2]));
  const at = (i: number, j: number) => spot(skin(s + (i * l) / 2, a + j * e, h));
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), tint, glow);
}
// A row of them round the hull, with a gap here and there.
export function garland(b: HullBuilder, skin: Face, s: number, n: number, l: number, w: number, tint: number, o: { glow?: number; from?: number; to?: number; skip?: number; h?: number } = {}) {
  const { glow = 1.7, from = 0, to = tau, skip = 0, h } = o;
  for (let i = 0; i < n; i++) if (!skip || i % skip !== 1) mark(b, skin, s, from + ((i + 0.5) * (to - from)) / n, l, w, tint, glow, h);
}

// A Thuranin ship has a number and no name. Every figure is three bars, each
// of them long, short or missing. The figures are ours.
export function number(b: HullBuilder, skin: Face, s: number, a: number, figures: string, size: number, tint = under, h = 0.2) {
  const p = skin(s, a, 0),
    q = skin(s, a + Math.PI, 0),
    r = Math.hypot(p[1] - q[1], p[2] - q[2]) / 2;
  [...figures].forEach((c, i) => {
    const n = c.charCodeAt(0) * 7 + 3;
    for (let bar = 0; bar < 3; bar++) {
      const kind = Math.floor(n / 3 ** bar) % 3,
        x = s + i * size * 0.95,
        tall = (a) + ((bar - 1) * size * 0.36) / r;
      if (kind !== 2) mark(b, skin, x + (kind ? 0 : size * 0.18), tall, kind ? size * 0.7 : size * 0.34, size * 0.17, tint, 0, h);
      if (kind === 0 && bar !== 1) mark(b, skin, x - size * 0.27, tall, size * 0.14, size * 0.17, tint, 0, h);
    }
  });
}

// A long barrel under rows of plates, with a dark joint between two rows.
export type Barrel = { y?: number; z?: number; n?: number; plates?: number; lift?: number; joint?: number; lamps?: number; repaint?: (row: number, i: number, paint: number) => number | undefined };
export function plated(b: HullBuilder, stations: number[], r: number, o: Barrel = {}) {
  const { y = 0, z = 0, n = 36, plates = 8, lift = r * 0.04, joint = r * 0.05, lamps = 0 } = o,
    first = stations[0],
    last = stations.at(-1)!;
  spun(b, [[first, r * 0.6], [first, r - lift], [last, r - lift], [last, r * 0.6]], under, { n, y, z });
  const skin = cylinder(r - lift, y, z);
  for (let row = 0; row + 1 < stations.length; row++) {
    for (let i = 0; i < plates; i++) {
      const a = ((i + (row % 2) / 2) * tau) / plates,
        m = Math.abs(Math.cos(a + Math.PI / plates)),
        tone = [pale, bone, pale, slate, bone][(Math.round(m * 5) + row * 2) % 5];
      const paint = o.repaint ? o.repaint(row, i, tone) : tone;
      if (paint !== undefined) panel(b, skin, stations[row] + joint / 2, stations[row + 1] - joint / 2, a + joint / 2 / r, a + tau / plates - joint / 2 / r, paint, { lift, ns: 1, na: Math.max(2, Math.round(n / plates)), bevel: lift * 0.6 });
    }
    if (row && lamps) garland(b, skin, stations[row], lamps, joint * 0.5, joint * 0.6, lamp, { skip: 5, h: 0.2 });
  }
}

// ---- The head.

// Station and radius of the sealed egg.
const skull = [
  [0, 7.6],
  [1.2, 11.4],
  [5, 17],
  [13, 24.2],
  [26, 31.2],
  [42, 35.8],
  [60, 38],
  [76, 37.2],
  [90, 33.6],
  [100, 29],
];
export const headLength = 100,
  headRadius = 40;
// The upper and lower shells part along both sides in a trench this wide.
const gap = 5.2;
const lip = (s: number) => Math.asin(Math.min(1, gap / ease(skull, s)[1]));

export type Head = Seat & {
  // Another paint for a plate, by its row from the nose and its number round
  // the hull. Rows 0 to 4. For repairs and for ships of another livery.
  repaint?: (row: number, i: number, paint: number) => number;
  // Leave out the smallest lamps and hatches, on ships a fifth of the size.
  plain?: boolean;
  figures?: string;
};
// The sealed head of a star carrier, bow at its own station 0. Two masers lie
// in the side trenches. Gives back their bores.
export function head(b: HullBuilder, o: Head = {}): Vec3[] {
  return seat(
    b,
    (b) => {
      const skin = turnedFace(skull),
        dark = skull.map(([s, r]) => [s, r - 1.4]);
      const mend = o.repaint ?? ((_row: number, _i: number, paint: number) => paint);
      // The dark hull under the plates, open along the trench.
      spun(b, dark.filter(([s]) => s <= 13), under, { n: 32 });
      const rows = Array.from({ length: 10 }, (_, i) => 13 + i * 9.66);
      for (const side of [1, -1])
        b.patch(
          rows.map((s) => {
            const r = ease(skull, s)[1] - 1.4,
              a = Math.asin(gap / r);
            return Array.from({ length: 19 }, (_, j) => {
              const [y, z] = polar(r, a + ((Math.PI - 2 * a) * j) / 18);
              return spot([s, y, side * z]);
            });
          }),
          under,
        );
      both((side) => {
        const y = (s: number, deep: number) => side * (Math.sqrt((ease(skull, s)[1] - 1.4) ** 2 - gap ** 2) - deep);
        for (const [p, q, tint] of [
          [[0, gap], [7, gap - 0.6], frame],
          [[7, gap - 0.6], [7, 0.6 - gap], pit],
          [[7, 0.6 - gap], [0, -gap], frame],
        ] as [P2, P2, number][])
          b.patch(rows.map((s) => [spot([s, y(s, p[0]), p[1]]), spot([s, y(s, q[0]), q[1]])]), tint);
        b.patch([[0, gap], [7, gap - 0.6], [7, 0.6 - gap], [0, -gap]].map(([d, z]) => [spot([13, y(13, d), z]), spot([13, side * 4, z])]), pit);
        // Machinery in the trench, and a lamp between every two boxes.
        for (let i = 0; i < 9; i++) {
          const s = 53 + i * 5,
            out = Math.abs(y(s, 0)) - 4.6 + (i % 3) * 0.9;
          seat(b, (b) => block(b, s, s + 3.4, 0, i % 2 ? 5 : 7.4, 0, out, [steel, slate, frame][i % 3], { bevel: 0.6 }), { roll: -side * up });
          if (!o.plain) for (const z of [-3, 0, 3]) b.quad(spot([s + 3.8, y(s, 5.8), z - 0.4]), spot([s + 4.6, y(s, 5.8), z - 0.4]), spot([s + 4.6, y(s, 5.8), z + 0.4]), spot([s + 3.8, y(s, 5.8), z + 0.4]), lamp, 1.8);
        }
        for (const z of [-3.7, 3.7]) tube(b, rows.slice(4).map((s): P3 => [s, y(s, 2.2), z]), 0.8, z > 0 ? sage : rust, { n: 6 });
        if (!o.plain)
          for (let i = 0; i < 26; i++) {
            const s = 24 + i * 2.8,
              q = y(s, -0.35);
            if (i % 6 === 4) continue;
            for (const z of [-gap - 0.3, gap + 0.3]) b.quad(spot([s, q, z - 0.3]), spot([s + 1, q, z - 0.3]), spot([s + 1, q, z + 0.3]), spot([s, q, z + 0.3]), lamp, 1.8);
          }
      });

      // Five rows of plates. The first closes the nose. The others belong to
      // the upper and the lower shell and stop at the trench.
      const tones = [pale, bone, pale, pale, bone, slate];
      for (let i = 0; i < 8; i++)
        panel(b, skin, 3.4, 16.4, (i * tau) / 8 + 0.03, ((i + 1) * tau) / 8 - 0.03, mend(0, i, i % 2 ? pale : bone), { lift: 0.9, tilt: 0.7, ns: 3 });
      const laid: [number, number, number, number, number][] = [
        [18, 35, 4, 1, 0.9],
        [36.6, 60, 5, 1.5, 1.1],
        [61.6, 82.6, 3, 2.3, 0.3],
        [84.2, 98.4, 6, 1.1, 0],
      ];
      laid.forEach(([s0, s1, n, lift, tilt], row) => {
        for (const side of [1, -1])
          for (let i = 0; i < n; i++) {
            const cut = (j: number, trim: number) => (s: number) => {
              const a = lip(s) + 0.012,
                t = a + ((Math.PI - 2 * a) * j) / n + (trim * 0.5) / ease(skull, s)[1];
              return side * t;
            };
            const m = Math.min(i, n - 1 - i),
              no = side > 0 ? i : 2 * n - 1 - i;
            const tone = mend(row + 1, no, tones[(row * 5 + m * 3 + (side > 0 ? 0 : 1)) % 6]);
            const [from, to] = [cut(i, i ? 1 : 0), cut(i + 1, i < n - 1 ? -1 : 0)];
            panel(b, skin, s0, s1, side > 0 ? from : to, side > 0 ? to : from, tone, { lift, tilt, bevel: 0.7, ns: row === 1 ? 4 : 3 });
          }
      });

      // The nose: a shutter of eight blades that no one has seen open, with a
      // thin line of red light behind its edge.
      spun(b, [[1.4, 11.6], [0.6, 10.6], [0.6, 9.9]], frame, { n: 40 });
      spun(b, [[0.62, 9.95], [0.9, 9.2]], red, { n: 40, glow: 1.5 });
      spun(b, [[1, 9.4], [0.5, 8.9, slate], [0.35, 7.6, slate]], slate, { n: 40 });
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8,
          p = (r: number, t: number, s: number) => spot([s, ...polar(r, a + t)]);
        b.patch(
          [
            [p(7.7, 0, 0.5), p(7.7, 0.4, 0.42), p(7.7, 0.8, 0.34)],
            [p(5, 0.5, 0.46), p(5, 0.9, 0.38), p(5, 1.3, 0.3)],
            [p(2.4, 1.1, 0.42), p(2.4, 1.5, 0.34), p(2.4, 1.9, 0.26)],
          ],
          i % 2 ? steel : slate,
        );
      }
      spun(b, [[0.5, 2.7], [0.05, 2.5], [0, 1.9]], frame, { n: 20 });
      spun(b, [[0, 1.9], [0.4, 1.2], [0.6, 0]], pit, { n: 20 });
      garland(b, skin, 2.4, o.plain ? 16 : 32, 0.6, 0.8, cold, { skip: 4, h: 0.5 });

      // The masers lie in the front of the trench, where the hull falls away
      // from them.
      const bores: Vec3[] = [];
      both((side) => {
        const y = side * 30.4;
        spun(b, [[13.6, 0.9, pit], [13.4, 1.5, frame], [15.6, 1.9], [17, 1.5], [26, 1.5], [26.6, 2.5], [29, 2.5], [29.6, 1.9], [34, 1.9], [35, 3.6, steel], [38, 4], [50, 4], [54, 2.6]], steel, { n: 14, y });
        for (const s of [41, 44, 47]) spun(b, [[s, 4], [s + 0.3, 4.5], [s + 1.2, 4.5], [s + 1.5, 4]], slate, { n: 14, y });
        spun(b, [[13.7, 0.95], [13.9, 0]], hot, { n: 10, y, glow: 2 });
        spun(b, [[27, 2.55], [28.6, 2.55]], red, { n: 14, y, glow: 1.3 });
        bores.push(spot([13.3, y, 0]));
      });

      // A low crest over the command core on top, and the sensor keel below.
      const crown = (s: number) => ease(skull, s)[1];
      block(b, 46, 62, 0, 11, 34, crown(54) + 3.6, bone, { bevel: 1.4 });
      block(b, 60, 81, 0, 15, 34, crown(70) + 5.4, pale, { bevel: 1.8 });
      block(b, 79.5, 95, 0, 10, 28, crown(86) + 3.6, slate, { bevel: 1.4 });
      for (let i = 0; i < 6; i++) block(b, 63 + i * 2.7, 64.5 + i * 2.7, 0, 8.6, 42, crown(70) + 5.9, frame, { bevel: 0.2 });
      ball(b, 52, 0, crown(52) + 3.4, 2.6, slate, { n: 12 });
      both((side) => {
        block(b, 64, 78, side * 10.4, 3.6, 34, crown(70) + 3.4, steel, { bevel: 0.7 });
        bead(b, 86, side * 2.9, crown(86) + 3.8, 1.5, bone);
      });
      for (const [s, y, tall] of [[91, 0, 13], [93, 3, 8], [93, -3, 8]]) tube(b, [[s, y, 30], [s + 1, y, crown(s) + 4], [s + 5, y, crown(s) + tall]], [0.7, 0.5, 0.2], steel, { n: 5 });
      block(b, 44, 74, 0, 8, -33, -crown(60) - 3.6, slate, { bevel: 1.3 });
      block(b, 52, 68, 0, 4.6, -36, -crown(60) - 6.4, steel, { bevel: 1 });
      for (const [s, y] of [[56, 1.4], [56, -1.4], [64, 0]]) strut(b, [s, y, -crown(60) - 5.6], [s - 5, y * 1.8, -crown(60) - 13], 0.5, slate, 4, 0.15);

      // Hatches, slots and lamps, thinly spread over the big plates.
      const outer = turnedFace(skull.map(([s, r]) => [s, r + 2]));
      for (const side of [1, -1]) {
        for (const a of [0.62, 1.15, Math.PI - 1.15, Math.PI - 0.62]) {
          panel(b, outer, 66, 71, side * a - 0.06, side * a + 0.06, slate, { lift: 0.7, ns: 1, na: 1 });
          for (let i = 0; i < 4; i++) mark(b, outer, 74 + i * 1.7, side * a, 0.7, 5, pit, 0, 0.75);
        }
        if (!o.plain)
          for (const a of [0.44, 0.86, 1.4, Math.PI - 1.4, Math.PI - 0.86, Math.PI - 0.44]) {
            for (let i = 0; i < 3; i++) mark(b, outer, 40 + i * 2.2, side * a, 0.8, 0.8, lamp, 1.8, 0.35);
            mark(b, outer, 24.4, side * a, 2.4, 1.6, steel, 0, -0.2);
          }
        // Steering jets round the back of the head.
        for (const a of [0.5, Math.PI - 0.5]) for (const t of [-0.055, 0, 0.055]) mark(b, skin, 90.5, side * a + t, 3, 1.5, pit, 0, 1.3);
      }
      if (o.figures) for (const a of [0.34, Math.PI - 0.34]) number(b, outer, 63.8, a, o.figures, 2.5, frame, 0.7);

      // The head closes on a collar with a ring of light.
      spun(b, [[98, 27.8], [98.6, 28.8], [100.4, 28.8], [101, 26], [101, 14]], frame, { n: 40 });
      garland(b, cylinder(28.8), 99.5, 48, 0.7, 1, lamp, { skip: 4 });
      return bores;
    },
    o,
  );
}

// The sealed nose of a dropship: petals over a dark dome and a shut iris with
// a red line round it. The knots are those of the body behind it, and the rows
// are the stations where the petals end. The first knot is the iris.
export function snout(b: HullBuilder, knots: number[][], rows: number[], petals: number, o: { lift?: number; na?: number; repaint?: (row: number, i: number, paint: number) => number | undefined } = {}) {
  const skin = oval(knots),
    [s0, r, , , z = 0] = knots[0],
    lift = o.lift ?? 2.4;
  for (let row = 0; row + 1 < rows.length; row++)
    for (let i = 0; i < petals; i++) {
      const a = ((i + row / 2) * tau) / petals,
        tone = [pale, bone, pale, slate][(Math.round(Math.abs(Math.cos(a + Math.PI / petals)) * 4) + row) % 4],
        paint = o.repaint ? o.repaint(row, i, tone) : tone;
      if (paint !== undefined) panel(b, skin, rows[row], rows[row + 1] - 2.5, a + 0.03, a + tau / petals - 0.03, paint, { lift, ns: 2, na: o.na ?? 3, bevel: lift * 0.7 });
    }
  spun(b, [[s0 + 4, r * 1.25], [s0 + 1, r * 1.05], [s0 + 1, r * 0.92]], frame, { n: 24, z });
  spun(b, [[s0 + 1.2, r * 0.93], [s0 + 2, r * 0.8]], red, { n: 24, z, glow: 1.5 });
  spun(b, [[s0 + 2.4, r * 0.82], [s0 + 1, r * 0.74]], slate, { n: 24, z });
  for (let i = 0; i < 6; i++) {
    const p = (q: number, t: number, s: number) => spot([s0 + s, q * r * Math.cos((i * tau) / 6 + t), z + q * r * Math.sin((i * tau) / 6 + t)]);
    b.patch([[p(0.75, 0, 1.4), p(0.75, 0.54, 1), p(0.75, 1.08, 0.8)], [p(0.24, 1, 1), p(0.24, 1.5, 0.7), p(0.24, 2, 0.4)]], i % 2 ? steel : slate);
  }
  spun(b, [[s0 + 1, r * 0.27], [s0, r * 0.24], [s0, r * 0.12, pit], [s0 + 1.5, 0]], frame, { n: 14, z });
}
// A round door in the side of a dropship. Open, it has slid aft and warm light
// falls out.
export function roundDoor(b: HullBuilder, s: number, side: number, y: number, z: number, r: number, open = false) {
  const disc = (c: number, q: number, out: number) => Array.from({ length: 16 }, (_, i): Vec3 => spot([c + q * Math.cos((i * tau) / 16), side * (y + out), z + q * Math.sin((i * tau) / 16)]));
  const skin = (rings: Vec3[][], paint: number, glow = 0) => b.shell(rings, paint, { glow });
  skin([disc(s, r * 1.24, -r * 0.4), disc(s, r * 1.2, r * 0.22), disc(s, r * 1.02, r * 0.26), disc(s, r, -r * 0.3)], steel);
  const c = open ? s + r * 2.15 : s,
    lift = open ? r * 0.2 : 0;
  skin([disc(c, r * 0.99, lift - r * 0.3), disc(c, r * 0.97, lift + r * 0.05), disc(c, r * 0.86, lift + r * 0.12), disc(c, r * 0.4, lift + r * 0.12)], open ? pale : bone);
  skin([disc(c, r * 0.4, lift + r * 0.12), disc(c, r * 0.34, lift + r * 0.04), disc(c, 0, lift + r * 0.04)], frame);
  if (!open) return;
  // It lies just over the closed hull behind, deep enough inside the frame.
  skin([disc(s, r, r * 0.05), disc(s, 0, r * 0.05)], 0xffd9a0, 1.1);
  // A bench, a rack and the dark of the far door.
  const inside = (s0: number, s1: number, z0: number, z1: number, paint: number, glow = 0) => b.quad(...([[s0, z0], [s1, z0], [s1, z1], [s0, z1]].map(([q, h]) => spot([s + q * r, side * (y + r * 0.08), z + h * r])) as [Vec3, Vec3, Vec3, Vec3]), paint, glow);
  inside(-0.72, 0.72, -0.62, -0.5, slate, 0.2);
  inside(-0.62, -0.34, -0.5, 0.42, slate, 0.2);
  inside(0.38, 0.62, -0.5, 0.5, bone, 0.4);
  inside(-0.2, 0.24, -0.5, 0.46, 0xfff1d0, 1.6);
}
// A landing leg with an oil strut, a knee brace and a round pad.
export function leg(b: HullBuilder, s: number, y: number, z: number, ground: number, size: number, rake = 0) {
  const foot = ground + size * 0.5,
    mid = z + (foot - z) * 0.45,
    k = Math.sign(y);
  strut(b, [s, y, z], [s + rake * 0.4, y + k * size * 0.3, mid], size * 0.42, slate, 8);
  strut(b, [s + rake * 0.4, y + k * size * 0.3, mid], [s + rake, y + k * size * 0.6, foot], size * 0.26, pale, 8);
  strut(b, [s + size * 2, y, z], [s + rake * 0.5, y + k * size * 0.35, mid - size * 0.2], size * 0.16, steel, 5);
  b.shell(
    [[0.2, foot + size * 0.3], [0.9, foot + size * 0.1], [1.15, foot - size * 0.3], [1.1, ground], [0, ground]].map(([q, h]) => Array.from({ length: 12 }, (_, i) => spot([s + rake + q * size * Math.cos((i * tau) / 12), y + k * size * 0.6 + q * size * Math.sin((i * tau) / 12), h]))),
    steel,
  );
}

// ---- The drums.

export type Drum = {
  y?: number;
  z?: number;
  // Radius of the shaft that shows in the hollow of the ring.
  core?: number;
  plates?: number;
  n?: number;
  lamps?: number;
  // Angles where a hangar opens in the rim, and half its height as an angle.
  doors?: number[];
  door?: number;
  // Leave out the spokes and the small lamps of the ends.
  plain?: boolean;
  repaint?: (i: number, paint: number) => number;
};
// One ring-shaped drum: a hollow wheel with plates round its rim, a groove of
// lamps, and spokes in the hollow at both ends.
export function drum(b: HullBuilder, s0: number, s1: number, r: number, o: Drum = {}) {
  const { y = 0, z = 0, core = r * 0.42, plates = 12, n = 48, doors = [], door = 0.2 } = o;
  const w = s1 - s0,
    e = Math.min(2.6, w * 0.16, r * 0.08),
    inner = r * 0.68,
    deep = Math.min(4, w * 0.2),
    base = r - Math.min(1.4, r * 0.04);
  const end = (s: number, d: number) =>
    o.plain
      ? spun(b, [[s + d, core * 0.9], [s, inner, slate], [s, base - e], [s + d * e, base]], frame, { n, y, z })
      : spun(b, [[s + d * deep, core * 0.9], [s + d * deep, inner, frame], [s, inner + e * 0.5, bone], [s, base - e, slate], [s + d * e, base]], pit, { n, y, z });
  end(s0, 1);
  end(s1, -1);
  // The dark rim, left open where a hangar is.
  const cuts = doors.length ? doors.map((a, i) => [a + door, (doors[i + 1] ?? doors[0] + tau) - door]) : [[0, tau]];
  for (const [from, to] of cuts) spun(b, [[s0 + e, base], [s1 - e, base]], under, { n: Math.round((n * (to - from)) / tau), y, z, from, to });
  // Spokes.
  const spokes = o.plain ? 0 : Math.max(6, Math.round(plates / 2) * 2);
  for (let i = 0; i < spokes; i++)
    for (const [s, d] of [[s0, 1], [s1, -1]])
      seat(b, (b) => {
        const q = s + d * deep;
        const [a, c] = d > 0 ? [q - deep * 0.7, q] : [q, q + deep * 0.7];
        block(b, a, c, 0, r * 0.05, core * 0.9, inner + e * 0.4, steel, { bevel: 0 });
      }, { y, z, roll: ((i + 0.5) * tau) / spokes });
  // Two rows of plates with the groove between them, or one on a thin drum.
  const skin = cylinder(base, y, z),
    slot = w > 16 ? Math.min(1.5, w * 0.05) : 0,
    lift = Math.min(1.3, r * 0.036);
  const halves = slot ? [[s0 + e, (s0 + s1) / 2 - slot], [(s0 + s1) / 2 + slot, s1 - e]] : [[s0 + e, s1 - e]];
  halves.forEach(([from, to], row) => {
    for (let i = 0; i < plates; i++) {
      const a0 = ((i + (row ? 0.5 : 0)) * tau) / plates,
        a1 = a0 + tau / plates,
        g = 0.45 / r;
      if (doors.some((d) => Math.abs(Math.sin((d - (a0 + a1) / 2) / 2)) < Math.sin((door + tau / plates / 2) / 2) - 0.004)) continue;
      // The same tones to port and to starboard.
      const m = Math.round(Math.abs(Math.cos((a0 + a1) / 2)) * 6 + (Math.sin((a0 + a1) / 2) > 0 ? 0 : 3)) + row,
        tone = [pale, bone, pale, slate, pale][m % 5];
      panel(b, skin, from + 0.3, to - 0.3, a0 + g, a1 - g, o.repaint?.(row * plates + i, tone) ?? tone, { lift, ns: 1, bevel: Math.min(0.6, lift * 0.6), na: Math.max(2, Math.round(n / plates)) });
    }
  });
  const free = (a: number) => !doors.some((d) => Math.abs(Math.sin((d - a) / 2)) < Math.sin(door / 2 + 0.02));
  const lamps = o.lamps ?? 40;
  if (slot)
    for (let i = 0; i < lamps; i++) {
      const a = ((i + 0.5) * tau) / lamps;
      if (i % 5 !== 3 && free(a)) mark(b, skin, (s0 + s1) / 2, a, slot * 0.8, (tau * r * 0.36) / lamps, i % 7 === 2 ? cold : lamp, 1.7, 0.3);
    }
  // Bolts of light round both rims.
  const bolts = o.plain ? 0 : Math.round(lamps * 0.6);
  for (let i = 0; i < bolts; i++) {
    const [c, d] = polar(base - e - r * 0.05, ((i + 0.5) * tau) / bolts),
      q = r * 0.009;
    if (i % 3 === 1) continue;
    for (const s of [s0 - 0.08, s1 + 0.08]) b.quad(spot([s, y + c - q, z + d - q]), spot([s, y + c + q, z + d - q]), spot([s, y + c + q, z + d + q]), spot([s, y + c - q, z + d + q]), lamp, 1.6);
  }
}

// A hangar in the rim of a drum: a lit cave with one landing place, long enough
// for a Condor with her wings folded. The craft on it is a true guest of the
// ship. See `hangarBays`.
const cave = { s0: 34.2, s1: 58.8, half: 5.8, deep: 19.6, rim: 36 };
function hangar(b: HullBuilder, side: number) {
  const { s0, s1, half, deep, rim: r } = cave,
    out = r * Math.cos(Math.asin(half / r)) + 0.6;
  const at = (s: number, y: number, z: number) => spot([s, side * y, z]);
  const wall = (a: P3, c: P3, d: P3, e: P3, paint: number, glow = 0) => b.quad(at(...a), at(...c), at(...d), at(...e), paint, glow);
  wall([s0, deep, -half], [s1, deep, -half], [s1, out, -half], [s0, out, -half], steel, 0.35);
  wall([s0, deep, half], [s1, deep, half], [s1, out, half], [s0, out, half], frame, 0.2);
  wall([s0, deep, -half], [s1, deep, -half], [s1, deep, half], [s0, deep, half], slate, 0.5);
  wall([s0, deep, -half], [s0, out, -half], [s0, out, half], [s0, deep, half], steel, 0.3);
  wall([s1, deep, -half], [s1, out, -half], [s1, out, half], [s1, deep, half], steel, 0.3);
  for (let i = 0; i < 6; i++) {
    const s = s0 + ((i + 0.5) * (s1 - s0)) / 6;
    wall([s - 1, deep + 1.5, half - 0.1], [s + 1, deep + 1.5, half - 0.1], [s + 1, out - 1, half - 0.1], [s - 1, out - 1, half - 0.1], lamp, 1.6);
    wall([s - 1.2, deep + 0.1, half * 0.35], [s + 1.2, deep + 0.1, half * 0.35], [s + 1.2, deep + 0.1, half * 0.6], [s - 1.2, deep + 0.1, half * 0.6], lamp, 1.5);
    wall([s - 0.7, out - 0.9, 0.12 - half], [s + 0.7, out - 0.9, 0.12 - half], [s + 0.7, out - 0.3, 0.12 - half], [s - 0.7, out - 0.3, 0.12 - half], red, 1.4);
  }
  // The frame stands proud of the rim.
  for (const z of [-half - 0.8, half + 0.8]) block3(b, s0 - 1.6, s1 + 1.6, side, out - 2.4, out + 1.6, z, 1.7, slate);
  for (const s of [s0 - 0.8, s1 + 0.8]) block3(b, s - 0.8, s + 0.8, side, out - 2.4, out + 1.6, 0, 2 * half + 0.2, slate);
  // The landing place: a ring of light, a cross, and arrows from the mouth.
  const mid = (s0 + s1) / 2,
    y0 = (deep + cave.rim + 0.4) / 2,
    floor = (s: number, y: number): P3 => [mid + s, y0 + y, 0.14 - half];
  for (let i = 0; i < 16; i++) {
    const p = (q: number, d: number) => floor(q * Math.cos((i * tau) / 16 + d), q * Math.sin((i * tau) / 16 + d));
    wall(p(3.4, -0.13), p(3.9, -0.13), p(3.9, 0.13), p(3.4, 0.13), i % 4 ? lamp : red, 1.4);
  }
  for (const [w, h] of [[1.8, 0.18], [0.18, 1.8]]) wall(floor(-w, -h), floor(w, -h), floor(w, h), floor(-w, h), lamp, 1);
  for (let k = 0; k < 3; k++) for (const d of [-1, 1]) wall(floor(0, 7.4 - k), floor(d, 7.9 - k), floor(d, 7.5 - k), floor(0, 7 - k), red, 1.3);
  // Stores along the back wall, and the rails of the crane under the roof.
  for (let i = 0; i < 7; i++) block3(b, s0 + 0.8 + i * 3, s0 + 3 + i * 3, side, deep, deep + 0.5 + (i % 3) * 0.2, 0.7 + (i % 2) * 0.5 - half, 1.4 + (i % 2), [slate, sage, bone, rust][i % 4]);
  for (const s of [s0 + 4, s1 - 4]) block3(b, s - 0.25, s + 0.25, side, deep, out - 0.6, half - 0.7, 0.5, sage);
  block3(b, s0 + 4, s1 - 4, side, y0 - 0.4, y0 + 0.4, half - 1.2, 0.5, bone);
}
// The two hangars as bays, port and starboard. `metres` is the ship's length.
export const hangarBays = (metres: number, s = headLength): Bay[] =>
  [1, -1].map((side): Bay => {
    const k = (1000 * metresPerUnit) / metres,
      x = 200 - (s + (cave.s0 + cave.s1) / 2) * k * U,
      mouth = cave.rim * k * U,
      y = side * ((cave.deep + cave.rim + 0.4) / 2) * k * U,
      z = (0.2 - cave.half) * k * U;
    const m = 400 / metres;
    return {
      id: side > 0 ? 'hangar-port' : 'hangar-starboard',
      name: side > 0 ? 'Port hangar' : 'Starboard hangar',
      kind: 'pad',
      at: [x, y, z],
      out: [0, 0, 1],
      ahead: [1, 0, 0],
      room: { fore: 28.8, aft: 28.8, half: 17, clear: 0, height: 23 },
      lane: [
        [x, side * (mouth + 160 * m), z + 5 * m],
        [x, y, z + 3 * m],
      ],
    };
  });
// A plain bar standing out of a side wall.
function block3(b: HullBuilder, s0: number, s1: number, side: number, y0: number, y1: number, z: number, h: number, paint: number) {
  const [x0, y] = spot([(s0 + s1) / 2, (side * (y0 + y1)) / 2, z]);
  b.box(x0, y, z * U, (s1 - s0) * U, (y1 - y0) * U, h * U, paint);
}

export const neckLength = 92;
export type Neck = Seat & {
  // The three drums from the head aft. Give two for a shorter neck.
  count?: 1 | 2 | 3;
  hangars?: boolean;
  repaint?: (drum: number, i: number, paint: number) => number;
};
const wheels = [
  [4, 24, 33],
  [31, 62, 37.4],
  [69, 87, 33],
];
// The neck behind the head: three drums on a shaft, with struts and pipes in
// the gaps. Its own station 0 meets the head at station 100. Gives back the
// station of its aft end on the ship.
export function drums(b: HullBuilder, o: Neck = {}) {
  const { count = 3, hangars = true, k = 1, s = headLength * k } = o,
    end = [28, 66, neckLength][count - 1];
  seat(
    b,
    (b) => {
      spun(b, [[-3, 15.4], [end, 15.4], [end, 0]], under, { n: 28 });
      for (let i = 0; i < 12; i++) {
        const [y, z] = polar(17, ((i + 0.5) * tau) / 12);
        strut(b, [-2, y, z], [end - 0.5, y, z], i % 3 ? 1 : 1.7, [slate, sage, steel][i % 3], 6);
      }
      wheels.slice(0, count).forEach(([s0, s1, r], i) => {
        const open = i === 1 && hangars;
        drum(b, s0, s1, r, {
          core: 16,
          plates: i === 1 ? 16 : 12,
          n: i === 1 ? 48 : 40,
          lamps: i === 1 ? 64 : 48,
          doors: open ? [0, Math.PI] : [],
          door: 0.17,
          repaint: o.repaint && ((j, paint) => o.repaint!(i, j, paint)),
        });
        if (open) both((side) => hangar(b, side));
        // Crossed struts and a banded coupling in the gap ahead of the drum.
        const from = i ? wheels[i - 1][1] : -1;
        for (let j = 0; j < 12; j++) {
          const a = (j * tau) / 12,
            c = a + (j % 2 ? 1 : -1) * (tau / 12);
          strut(b, [from - 1, ...polar(24, a)], [s0 + 1, ...polar(24, c)], 0.8, slate, 4);
        }
        spun(b, [[from + 0.4, 19.4], [(from + s0) / 2 - 1.2, 19.4], [(from + s0) / 2 - 1.2, 20.6, bone], [(from + s0) / 2 + 1.2, 20.6, frame], [(from + s0) / 2 + 1.2, 19.4], [s0 - 0.4, 19.4]], frame, { n: 20 });
      });
      // Raised boxes and domes on the crowns of the drums.
      for (const [s0, s1, r] of wheels.slice(0, count))
        for (const a of [up, -up, up + 0.9, up - 0.9, -up + 0.9, -up - 0.9])
          turnTo(b, a, (b) => {
            const m = (s0 + s1) / 2;
            block(b, s0 + 4, m - 2.4, 0, 6, r - 1, r + 1.7, slate, { bevel: 0.6 });
            block(b, m + 2.4, s1 - 4, 1.5, 3, r - 1, r + 1.4, steel, { bevel: 0.5 });
            block(b, m + 2.4, s1 - 4, -1.9, 1.7, r - 1, r + 2, sage, { bevel: 0.4 });
          });
    },
    { ...o, s, k },
  );
  return s + end * k;
}

// ---- The spine.

export type Spine = { r?: number; bay?: number; nodes?: number[]; k?: number; lamps?: boolean; repaint?: (i: number) => number | undefined };
// The open lattice: six chords with braces, a pressure tube and tanks inside,
// and pipes along every second side. The nodes are the stations of the cradle
// rings. Every size but the stations is multiplied by k.
export function spine(b: HullBuilder, s0: number, s1: number, o: Spine = {}) {
  const { k = 1, nodes = [], lamps = true } = o,
    r = (o.r ?? 15) * k,
    bays = Math.max(1, Math.round((s1 - s0) / ((o.bay ?? 11.6) * k))),
    pitch = (s1 - s0) / bays,
    flat = r * Math.cos(tau / 12);
  const corner = (i: number) => polar(r, (i * tau) / 6);
  for (let i = 0; i < 6; i++) strut(b, [s0, ...corner(i)], [s1, ...corner(i)], 1.25 * k, bone, 7);
  for (let j = 0; j <= bays; j++) {
    const s = s0 + j * pitch;
    for (let i = 0; i < 6; i++) {
      const p = corner(i),
        q = corner(i + 1);
      strut(b, [s, ...p], [s, ...q], 0.7 * k, o.repaint?.(j) ?? slate, 3);
      if (j < bays) strut(b, [s, ...((j + i) % 2 ? p : q)], [s + pitch, ...((j + i) % 2 ? q : p)], 0.55 * k, o.repaint?.(j) ?? slate, 3);
      // A joint at every third frame, and a lamp on some of them.
      if (j % 3 === 1)
        turnTo(b, (i * tau) / 6, (b) => {
          block(b, s - 1.5 * k, s + 1.5 * k, 0, 2.9 * k, r - 0.6 * k, r + 1.8 * k, slate, { bevel: 0 });
        });
      if (lamps && (j + i * 2) % 4 === 0) mark(b, cylinder(r + (j % 3 === 1 ? 1.9 : 1.3) * k), s, (i * tau) / 6, 1.1 * k, 1.1 * k, i % 2 ? lamp : cold, 1.9);
    }
  }
  // The pressure tube, with a collar here and there.
  spun(b, [[s0, 5 * k], [s1, 5 * k]], frame, { n: 12 });
  for (let j = 2; j < bays; j += 5) spun(b, [[s0 + j * pitch - k, 5 * k], [s0 + j * pitch - k, 6.4 * k], [s0 + j * pitch + k, 6.4 * k], [s0 + j * pitch + k, 5 * k]], bone, { n: 12 });
  // Tanks round the tube in the spans between the nodes.
  const marks = [s0, ...nodes, s1];
  for (let i = 1; i < marks.length; i++) {
    const span = marks[i] - marks[i - 1],
      n = Math.max(1, Math.floor(span / (48 * k)));
    for (let j = 0; j < n; j++) {
      const m = marks[i - 1] + ((j + 0.5) * span) / n,
        half = Math.min(17 * k, (span / n) * 0.36),
        tint = [pale, sage, bone][(i + j) % 3];
      spun(b, [[m - half, 5 * k], [m - half + 4 * k, 9.6 * k], [m - 1.6 * k, 9.6 * k, frame], [m + 1.6 * k, 9.6 * k, tint], [m + half - 4 * k, 9.6 * k], [m + half, 5 * k]], tint, { n: 14 });
    }
  }
  // Pipes lie on brackets. The sides between them are left open to the tanks.
  for (let i = 0; i < 6; i += 2)
    turnTo(b, ((i + 0.5) * tau) / 6, (b) => {
      const z = flat + 1.2 * k;
      for (const [y, q, tint] of [[-3.8, 1.1, sage], [-1.2, 0.65, bone], [3.2, 0.85, rust]]) strut(b, [s0, y * k, z], [s1, y * k, z], q * k, tint, 6);
      for (let j = 1; j < bays; j += 3) block(b, s0 + (j - 0.14) * pitch, s0 + (j + 0.14) * pitch, 0, 10 * k, flat - 0.6 * k, z + 1.4 * k, frame, { bevel: 0 });
    });
  // A drum at each ring of cradles carries their weight.
  for (const s of nodes) {
    drum(b, s - 9 * k, s + 9 * k, 19.5 * k, { core: 13 * k, plates: 6, n: 24, lamps: 24, plain: true });
    for (const d of [-1, 1]) for (let i = 0; i < 6; i++) strut(b, [s + d * 8 * k, ...polar(16.5 * k, (i * tau) / 6)], [s + d * 20 * k, ...corner(i)], 1.6 * k, bone, 5, 1.1 * k);
  }
}


// ---- The docking bay.

// The heights of a bay over the keel line: its deck, the floor of the free room
// above it, and the face of the clamp when it is run in.
export const deck = 27,
  floor = 30,
  clampFace = 34;
export type Quay = { k?: number; long?: number; figure?: string; repaint?: number };
// One bay, drawn at the top: a tower that swallows the telescope of the clamp,
// and a long deck on a truss with lamps, fenders, hoses and a folded gangway.
// Nothing here stands above the floor. The clamp is a part of its own, for it
// moves. See `dockAt` and `thuraninClamp`.
export function dockingBay(b: HullBuilder, s: number, angle: number, o: Quay = {}) {
  const { k = 1, long = 62, figure = '0', repaint = pale } = o,
    m = 100;
  const wide = (q: number) => (Math.abs(q) < 13 ? 7.6 : 5.6 - 1.2 * Math.max(0, (Math.abs(q) - 13) / (long - 13)));
  const part = (b: HullBuilder) => {
    // The tower. Eight sides, a collar of armour and the rim of the socket.
    mast(b, m, [[15, 9.6], [19, 9.6], [21, 8.2]], slate);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * tau) / 8,
        [c, d] = [Math.cos(a), Math.sin(a)];
      strut(b, [m + 9.4 * c, 9.4 * d, 17], [m + 7.2 * c, 7.2 * d, 27.4], 1, i % 2 ? bone : steel, 5);
    }
    mast(b, m, [[20, 7.2], [28, 7.2], [28.4, 7.9], [29.6, 7.7], [29.9, 6.9], [29.9, 5.7], [22, 5.6]], repaint);
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * tau) / 12,
        p = (q: number, w: number) => spot([m + q * Math.cos(a) - w * Math.sin(a), q * Math.sin(a) + w * Math.cos(a), 29.92]);
      b.quad(p(6.2, -0.7), p(7.2, -0.8), p(7.2, 0.8), p(6.2, 0.7), i % 3 ? lamp : red, 1.8);
    }
    // The deck: a flat hull, broad at the tower and slim at its ends.
    const stops_ = [-long, -long + 4, -40, -13.5, -12.5, 0, 12.5, 13.5, 40, long - 4, long].filter((q) => Math.abs(q) <= long);
    const loop = (q: number): Vec3[] => {
      const w = wide(q) - (Math.abs(q) === long ? 1.6 : 0),
        x = m + q;
      return ([[-w + 1.4, 23], [w - 1.4, 23], [w, 24.6], [w, 26.4], [w - 0.7, deck], [-w + 0.7, deck], [-w, 26.4], [-w, 24.6]] as const).map(([y, z]) => spot([x, y, z]));
    };
    b.shell(stops_.map(loop), (_, i) => [under, steel, slate, bone, repaint, bone, slate, steel][i]);
    for (const q of [-long, long]) {
      const e = loop(q);
      b.quad(e[0], e[1], e[2], e[7], frame);
      b.quad(e[7], e[2], e[3], e[6], frame);
      b.quad(e[6], e[3], e[4], e[5], frame);
    }
    // Plates on the deck, with the seam of the lane down the middle.
    for (const d of [-1, 1])
      for (let j = 0, q = 14.4; q + 7 < long - 3; j++, q += 8)
        both((side) => block(b, d > 0 ? m + q : m - q - 7, d > 0 ? m + q + 7 : m - q, side * 2.9, 3.4, deck - 0.1, deck + 0.35, [repaint, bone, slate, repaint, bone][j % 5], { bevel: 0.2 }));
    // The lane: arrows of light that run to the clamp, and lamps on both edges.
    for (const d of [-1, 1])
      for (let q = 13; q < long - 4; q += 4.6) {
        const x = m + d * q;
        both((side) => b.quad(spot([x, 0, deck + 0.12]), spot([x + d * 1.5, 0, deck + 0.12]), spot([x + d * 2.6, side * 1, deck + 0.12]), spot([x + d * 1.1, side * 1, deck + 0.12]), q < 26 ? red : lamp, 1.7));
      }
    both((side) => {
      for (let i = 0; i <= 20; i++) {
        const q = (i / 10 - 1) * (long - 2.4),
          y = side * (wide(q) + 0.06);
        if (Math.abs(Math.abs(q) - 13) < 1) continue;
        b.quad(spot([m + q - 0.7, y, 25.1]), spot([m + q + 0.7, y, 25.1]), spot([m + q + 0.7, y, 26]), spot([m + q - 0.7, y, 26]), i % 10 ? (i % 2 ? cold : lamp) : red, 1.8);
      }
      // The truss that carries the deck.
      strut(b, [m - long + 9, side * 2.4, 19.4], [m + long - 9, side * 2.4, 19.4], 0.8, bone, 6);
      for (let q = -long + 9, j = 0; q < long - 9; q += 8.8, j++) {
        strut(b, [m + q, side * 2.4, 19.4], [m + q + 4.4, side * 3.4, 23.2], 0.5, slate, 4);
        strut(b, [m + q + 8.8, side * 2.4, 19.4], [m + q + 4.4, side * 3.4, 23.2], 0.5, slate, 4);
        if (side > 0 && j % 2) strut(b, [m + q, -2.4, 19.4], [m + q, 2.4, 19.4], 0.45, sage, 4);
      }
      // Legs down to the spine.
      for (const d of [-1, 1]) {
        strut(b, [m + d * 17, side * 7.2, 12.4], [m + d * 24, side * 2.6, 19.6], 1.3, bone, 6, 1);
        strut(b, [m + d * 34, side * 7.2, 12.4], [m + d * 24, side * 2.6, 19.6], 1, slate, 6, 0.8);
        if (long > 50) strut(b, [m + d * 46, side * 7.2, 12.4], [m + d * 50, side * 2.6, 19.6], 1, bone, 6, 0.8);
      }
      // Fenders: a pad on two rams at each place where a hull may touch.
      for (const q of long > 50 ? [-50, -31, 31, 50] : [-24, 24]) {
        for (const e of [-1.6, 1.6]) strut(b, [m + q + e, side * 3, deck], [m + q + e, side * 3, 28.6], 0.5, steel, 5);
        block(b, m + q - 3.2, m + q + 3.2, side * 3, 3, 28.5, 29.7, under, { bevel: 0.6 });
        b.quad(spot([m + q - 1.4, side * 4.56, 28.8]), spot([m + q + 1.4, side * 4.56, 28.8]), spot([m + q + 1.4, side * 4.56, 29.2]), spot([m + q - 1.4, side * 4.56, 29.2]), red, 1.5);
      }
      // Hose drums beside the tower, each with its hose laid along the deck.
      for (const [q, tint] of [[-17.5, sage], [18, rust]] as const) {
        const at = (x: number, y: number, z: number) => spot([m + x, y, z]);
        const wheel = (y: number, r: number) => Array.from({ length: 12 }, (_, i) => at(q + r * Math.cos((i * tau) / 12), y, 28 + r * 0.9 * Math.sin((i * tau) / 12)));
        b.shell([wheel(side * 4, 0.1), wheel(side * 4, 1.9), wheel(side * 4.3, 1.9), wheel(side * 4.3, 1.3), wheel(side * 5.7, 1.3), wheel(side * 5.7, 1.9), wheel(side * 6, 1.9), wheel(side * 6, 0.1)], (j) => (j === 3 ? tint : steel));
        const d = Math.sign(q);
        tube(b, [[m + q, side * 5, 29.2], [m + q + d * 3, side * 5.2, 27.7], [m + q + d * 9, side * 4.9, 27.4], [m + q + d * 17, side * 5, 27.4]], 0.34, tint, { n: 5 });
      }
    });
    // The gangway to the ship, folded flat: a pleated tunnel with a lit mouth.
    for (let i = 0; i < 9; i++) block(b, m + 8.6 + i * 1.9, m + 10.2 + i * 1.9, -1.2, 3.4, deck, 29.2 - (i % 2) * 0.4, i % 2 ? steel : bone, { bevel: 0.4 });
    block(b, m + 25.6, m + 28, -1.2, 4.4, deck, 29.6, slate, { bevel: 0.6 });
    b.quad(spot([m + 28.04, -2.6, 27.5]), spot([m + 28.04, 0.2, 27.5]), spot([m + 28.04, 0.2, 29]), spot([m + 28.04, -2.6, 29]), lamp, 1.6);
    // The crane that hands over stores, folded along the other half of the deck.
    mast(b, m - 9.6, [[26, 2.2], [28.6, 2.2], [29.4, 1.5]], steel);
    strut(b, [m - 10, 0.6, 28.4], [m - 30, 1.2, 28.4], 0.9, repaint, 6, 0.7);
    strut(b, [m - 30, -0.4, 28.6], [m - 14, -1.2, 28.6], 0.6, bone, 5);
    bead(b, m - 30, 0.4, 28.5, 1.2, slate);
    bead(b, m - 13.4, -1.2, 28.6, 0.8, red, 1.3);
    // The cabin of the dock master hangs from one side, with a slit of light.
    block(b, m - 11, m + 1, 9.4, 4.4, 27.6, 21.6, slate, { bevel: 1.2, top: steel });
    block(b, m - 11.4, m + 1.4, 9.4, 4.8, 27.5, 28.4, bone, { bevel: 0.5 });
    b.quad(spot([m - 10, 11.68, 25]), spot([m, 11.68, 25]), spot([m, 11.68, 26.4]), spot([m - 10, 11.68, 26.4]), lamp, 1.5);
    b.quad(spot([m + 1.06, 7.8, 25]), spot([m + 1.06, 11, 25]), spot([m + 1.06, 11, 26.4]), spot([m + 1.06, 7.8, 26.4]), lamp, 1.5);
    strut(b, [m - 5, 9.4, 28.2], [m - 5, 9.4, 29.8], 0.25, steel, 4);
    // Tanks for the guests hang under the deck.
    both((side) => {
      for (const [q, tint] of [[-41, bone], [30, sage]] as const) if (long > 50) bottle(b, m + q - 9, m + q + 9, side * 5.2, 20.8, 1.9, tint, { n: 10, bands: 2 });
    });
    // The number of the bay, at both ends of the deck.
    for (const d of [-1, 1]) number(b, (q, a, h) => [q, (Math.PI / 2 - a) * 10, deck + 0.4 + h], m + d * (long - 7), up, figure, 3.6, under);
  };
  seat(b, part, { s: s - m * k, k, roll: angle - up });
}

const metresPerUnit = 2.4;
export const reachMetres = 220;
// The bay as the docking rules want it. `lean` is the half angle to the next bay
// round the spine. `metres` is the length of the carrier.
export function dockAt(id: string, name: string, metres: number, s: number, angle: number, o: { fore: number; aft: number; lean: number; reach?: number }): Bay {
  const k = (1000 * metresPerUnit) / metres,
    out: Vec3 = [0, Math.cos(angle), Math.sin(angle)],
    r = clampFace * k * U;
  return {
    id,
    name,
    kind: 'clamp',
    at: [200 - s * U, r * out[1], r * out[2]],
    out,
    ahead: [1, 0, 0],
    reach: o.reach ?? reachMetres,
    room: {
      fore: o.fore,
      aft: o.aft,
      half: floor * metresPerUnit * Math.tan(o.lean),
      flare: Math.tan(o.lean),
      clear: (clampFace - floor) * metresPerUnit,
    },
  };
}
export const thuraninClamp = (metres: number, reach = reachMetres) =>
  clampFor(metres, { reach, stages: 4, mast: [12.6, 8.8], paint: pale, metal: steel, dark: under, lit: red, lamp });

// A small turned part whose axis points up, about station s on the keel line.
export function mast(b: HullBuilder, s: number, profile: number[][], paint: number, glow = 0) {
  b.shell(
    profile.map(([z, r]) => Array.from({ length: 10 }, (_, i) => spot([s + r * Math.cos((i * tau) / 10), r * Math.sin((i * tau) / 10), z]))),
    paint,
    { glow },
  );
}

// A point defence gun on a turned hull of radius r, looking at the bow.
export function guard(b: HullBuilder, s: number, a: number, r: number, size: number, paint = pale, y = 0, z = 0) {
  seat(
    b,
    (b) => {
      mast(b, s, [[r - size * 0.3, size * 1.2], [r + size * 0.3, size * 1.1], [r + size * 0.5, size * 0.8]], steel);
      const h = r + size * 0.8;
      spun(b, [[s - size, 0], [s - size * 0.62, size * 0.78], [s, size], [s + size * 0.62, size * 0.78], [s + size, 0]], paint, { n: 10, z: h });
      spun(b, [[s - size * 2.2, size * 0.16, pit], [s - size * 2.25, size * 0.36, steel], [s - size * 1.7, size * 0.36], [s - size * 1.65, size * 0.24], [s - size * 0.7, size * 0.28]], steel, { n: 8, z: h });
      spun(b, [[s - size * 2.21, size * 0.18], [s - size * 2.19, 0]], cold, { n: 8, z: h, glow: 1.8 });
    },
    { y, z, roll: a - up },
  );
}

// ---- Drives.

export type Pod = { n?: number; panels?: number; repaint?: (i: number, paint: number) => number; ribs?: number; lamps?: boolean; light?: number; core?: number };
// An engine pod from its domed front to the lip of its bell, about a line of
// its own. Works at any size and length. Gives back its halo for `drives`.
export function enginePod(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, o: Pod = {}): [number, number, number, number] {
  const l = s1 - s0,
    { n = 20, panels = 6, ribs = 3, lamps = true, light = red, core = hot } = o;
  const at = (t: number) => s0 + l * t;
  // The front is the head over again: petals over a dark dome.
  const dome = [[at(0), 0], [at(0.006), r * 0.26], [at(0.035), r * 0.56], [at(0.08), r * 0.82], [at(0.115), r * 0.9]];
  spun(b, dome, frame, { n, y, z });
  for (let i = 0; i < panels; i++) panel(b, turnedFace(dome, y, z), at(0.012), at(0.112), ((i + 0.04) * tau) / panels, ((i + 0.96) * tau) / panels, i % 2 ? pale : bone, { lift: r * 0.06, ns: 2, na: 3, bevel: r * 0.03 });
  spun(b, [[at(0) - r * 0.04, r * 0.05], [at(0) - r * 0.04, r * 0.15], [at(0.01), r * 0.24]], steel, { n: 12, y, z });
  spun(b, [[at(0.115), r * 0.9], [at(0.118), r * 0.74, frame], [at(0.15), r * 0.74, slate], [at(0.158), r * 0.96, under], [at(0.58), r * 0.96], [at(0.6), r * 0.84, pit], [at(0.76), r * 0.8, frame], [at(0.78), r * 0.93], [at(0.86), r * 0.97]], pit, { n, y, z });
  const skin = cylinder(r * 0.96, y, z);
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < panels; i++) {
      const a = ((i + row * 0.5) * tau) / panels,
        // Tones follow the way a plate faces, so pods on both sides match.
        tone = [pale, bone, pale, slate][(Math.round(Math.sin(a + Math.PI / panels) * 2 + 2) + row) % 4];
      panel(b, skin, at(0.17 + row * 0.2), at(0.36 + row * 0.215), a + 0.05, a + tau / panels - 0.05, o.repaint?.(row * panels + i, tone) ?? tone, { lift: r * 0.07, ns: 1, na: Math.max(2, Math.round(n / panels)), bevel: r * 0.035 });
    }
  // Cooling ribs with the red heat of the chamber between them.
  spun(b, [[at(0.612), r * 0.845], [at(0.752), r * 0.812]], light, { n, y, z, glow: 0.35 });
  for (let i = 0; i < ribs; i++) {
    const t = 0.612 + ((i + 0.2) * 0.14) / ribs,
      w = 0.1 / ribs;
    spun(b, [[at(t), r * 0.8], [at(t), r * 0.94], [at(t + w), r * 0.94], [at(t + w), r * 0.8]], slate, { n: Math.min(n, 16), y, z });
  }
  for (let i = 0; i < 4; i++) {
    const [c, d] = polar(r * 0.98, ((i + 0.5) * tau) / 4);
    strut(b, [at(0.58), y + c, z + d], [at(0.8), y + c, z + d], r * 0.07, sage, 5);
  }
  for (let i = 0; i < panels; i++) panel(b, skin, at(0.79), at(0.9), ((i + 0.08) * tau) / panels, ((i + 0.92) * tau) / panels, i % 2 ? slate : bone, { lift: r * 0.05, ns: 1, na: panels < 5 ? 3 : 2, bevel: r * 0.03 });
  bell(b, s1, y, z, r, l * 0.16, steel, light, core, { n });
  if (lamps) garland(b, cylinder(r * 0.74, y, z), at(0.134), 14, l * 0.014, r * 0.16, lamp, { skip: 4 });
  return [y * U, z * U, r * 1.5 * U, 200 - s1 * U];
}

// A round red drive without its pod, for a stern that is one body.
export function redDrive(b: HullBuilder, s: number, y: number, z: number, r: number, depth: number, n = 28): [number, number, number, number] {
  spun(b, [[s - depth * 1.5, r * 0.8], [s - depth * 1.42, r * 1.06], [s - depth * 1.1, r * 1.1], [s - depth * 1.05, r * 1.02]], bone, { n, y, z });
  for (const t of [0.95, 0.72, 0.49]) spun(b, [[s - depth * (t + 0.04), r * 0.94], [s - depth * t, r * 1.05], [s - depth * (t - 0.04), r * 0.94]], slate, { n, y, z });
  bell(b, s, y, z, r, depth, steel, red, hot, { n });
  return [y * U, z * U, r * 1.5 * U, 200 - s * U];
}

// A round tank or reactor bottle with bands, lying fore and aft.
export function bottle(b: HullBuilder, s0: number, s1: number, y: number, z: number, r: number, paint: number, o: { n?: number; bands?: number; band?: number } = {}) {
  const { n = 16, bands = 2, band = frame } = o,
    e = Math.min(r, (s1 - s0) * 0.25);
  spun(b, [[s0, 0], [s0 + e * 0.12, r * 0.6], [s0 + e, r], [s1 - e, r], [s1 - e * 0.12, r * 0.6], [s1, 0]], paint, { n, y, z });
  for (let i = 0; i < bands; i++) {
    const s = s0 + e + ((i + 0.5) * (s1 - s0 - 2 * e)) / bands,
      w = r * 0.09;
    spun(b, [[s - w, r * 0.98], [s, r * 1.1], [s + w, r * 0.98]], band, { n, y, z });
  }
}
