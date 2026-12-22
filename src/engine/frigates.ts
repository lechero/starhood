import { TAU } from '../lib/astro/constants';
import { black, bronze, gold, ice, navy, pearl, silver, slate, steel, white } from './aurora/mesh';
import { frigateBows, frigateReach } from './fleet-arsenal';
import { StationKit, type Cells, type P } from './station-kit';

const mint = 0x5fffd5,
  marine = 0x196975,
  ember = 0xf07432,
  glass = 0x18304c;
const sides = [-1, 1];
// One unit is 1.8 m on Vigil and 1.6 m on Wayfarer, so a deck is close to
// two units tall. Window bands are mapped a deck at a time to show it.
const panes: Cells = { u: 1.5, v: 1.9 };
// Too faint to see, but enough to keep plating off a smooth shell.
const smooth = 0.01;

// A hull station: x, half beam, height above and below the centre line,
// the centre itself and how square the section is (2 is an ellipse).
type Station = [x: number, w: number, up: number, down: number, y?: number, z?: number, n?: number];
type Form = (x: number) => number[];
type Band = [to: number, tone: number];

// Monotone cubics through the table, so a hull never bulges between stations.
function form(stations: Station[]): Form {
  const xs = stations.map((s) => s[0]);
  const curves = [1, 2, 3, 4, 5, 6].map((c) => {
    const ys = stations.map((s) => s[c] ?? (c === 6 ? 2.5 : 0));
    const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
    const m = ys.map((_, i) =>
      i === 0
        ? d[0]
        : i === ys.length - 1
          ? d[i - 1]
          : d[i - 1] * d[i] <= 0
            ? 0
            : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
    return { ys, m };
  });
  return (x) => {
    let i = 0;
    while (i < xs.length - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i],
      t = Math.min(1, Math.max(0, (x - xs[i]) / h));
    const a = 2 * t ** 3 - 3 * t ** 2 + 1,
      b = t ** 3 - 2 * t ** 2 + t,
      c = 3 * t ** 2 - 2 * t ** 3,
      e = t ** 3 - t ** 2;
    return [x, ...curves.map(({ ys, m }) => a * ys[i] + b * h * m[i] + c * ys[i + 1] + e * h * m[i + 1])];
  };
}
// A point on a section. Angles run from the keel (0) over the +Y flank
// (90) to the crown (180) and back down the other side.
function at(s: number[], degrees: number, lift = 0): P {
  const a = (degrees * Math.PI) / 180,
    c = Math.sin(a),
    d = -Math.cos(a),
    e = 2 / s[6];
  return [
    s[0],
    s[4] + (s[1] + lift) * Math.sign(c) * Math.abs(c) ** e,
    s[5] + ((d > 0 ? s[2] : s[3]) + lift) * Math.sign(d) * Math.abs(d) ** e,
  ];
}
// Height of a form's upper surface over the point (x, y).
function deck(f: Form, x: number, y: number) {
  const s = f(x),
    t = Math.min(1, Math.abs(y - s[4]) / s[1]);
  return s[5] + s[2] * (1 - t ** s[6]) ** (1 / s[6]);
}

// One smooth skin through the stations. `bands` paint it from the keel up,
// the same on both sides, and the paint lines stay crisp without a crease.
function loft(
  k: StationKit,
  stations: Station[],
  bands: Band[],
  o: { from?: number; to?: number; cap?: number; nose?: number; columns?: number; pitch?: number } = {},
) {
  const f = form(stations);
  const x0 = o.from ?? stations[0][0],
    x1 = o.to ?? stations.at(-1)![0];
  const xs = [x0];
  for (const stop of [...stations.map((s) => s[0]).filter((x) => x > x0 && x < x1), x1]) {
    const last = xs.at(-1)!;
    const n = Math.max(1, Math.round(((stop - last) / (o.pitch ?? 7)) * k.detail));
    for (let i = 1; i <= n; i++) xs.push(last + ((stop - last) * i) / n);
  }
  const step = 180 / k.seg(o.columns ?? 16, 8);
  let from = 0;
  const half = bands.map(([to, tone]) => {
    const span = [from, to, tone];
    from = to;
    return span;
  });
  const strips = [...half, ...half.map(([a, b, tone]) => [360 - b, 360 - a, tone]).reverse()].map(([a, b, tone]) => {
    const n = Math.max(1, Math.round((b - a) / step));
    const rows = xs.map((x) => {
      const s = f(x);
      return Array.from({ length: n + 1 }, (_, i) => at(s, a + ((b - a) * i) / n));
    });
    return { base: k.patch(rows, tone), n: n + 1 };
  });
  for (const [i, a] of strips.entries()) {
    const b = strips[(i + 1) % strips.length];
    for (let j = 0; j < xs.length; j++) k.weld(a.base + j * a.n + a.n - 1, b.base + j * b.n);
  }
  const end = (x: number, tone: number) => {
    const s = f(x);
    k.fan(
      Array.from({ length: 24 }, (_, i) => at(s, i * 15)),
      tone,
    );
  };
  end(x0, o.cap ?? bands[0][1]);
  end(x1, o.nose ?? bands.at(-1)![1]);
  return f;
}

// A panel laid just proud of a lofted skin, for stripes, belts and lamps.
// With `cells` it becomes a window band with one row of panes per deck.
function panel(
  k: StationKit,
  f: Form,
  x0: number,
  x1: number,
  a0: number,
  a1: number,
  tone: number,
  o: { glow?: number; lift?: number; cells?: Cells } = {},
) {
  const nx = Math.max(1, Math.round((Math.abs(x1 - x0) / 6) * k.detail)),
    na = Math.max(1, Math.round(Math.abs(a1 - a0) / 9));
  const rows = Array.from({ length: nx + 1 }, (_, j) => {
    const s = f(x0 + ((x1 - x0) * j) / nx);
    return Array.from({ length: na + 1 }, (_, i) => at(s, a0 + ((a1 - a0) * i) / na, o.lift ?? 0.3));
  });
  const { cells } = o;
  if (!cells) {
    k.patch(rows, tone, o.glow ?? 0);
    return;
  }
  const mid = rows[nx >> 1];
  let arc = 0;
  for (let i = 1; i <= na; i++) arc += Math.hypot(mid[i][1] - mid[i - 1][1], mid[i][2] - mid[i - 1][2]);
  const decks = Math.max(1, Math.round(arc / cells.v)),
    across = Math.max(1, Math.round(Math.abs(x1 - x0) / cells.u));
  k.patch(rows, tone, -(o.glow ?? 1), false, false, (j, i) => [(across * j) / nx, (decks * i) / na]);
}
// The same panel on both flanks of a hull on the centre line.
function pair(k: StationKit, f: Form, x0: number, x1: number, a0: number, a1: number, tone: number, o = {}) {
  panel(k, f, x0, x1, a0, a1, tone, o);
  panel(k, f, x0, x1, 360 - a0, 360 - a1, tone, o);
}

function dome(k: StationKit, [x, y, z]: P, r: number, h: number, tone: number, glow = 0) {
  const n = k.seg(5, 3);
  k.lathe(
    [x, y, z],
    'z',
    Array.from({ length: n + 1 }, (_, i) => [
      r * Math.cos((Math.PI / 2) * (i / n)),
      h * Math.sin((Math.PI / 2) * (i / n)),
    ]),
    tone,
    { crease: 4, glow, steps: k.seg(14, 8) },
  );
}

// A streamlined deckhouse: a rounded plan drawn up through a plinth, a
// wall of windows and a rolled roof edge. It narrows toward the bow.
function house(
  k: StationKit,
  x: number,
  y: number,
  z: number,
  l: number,
  w: number,
  h: number,
  tone: number,
  o: { taper?: number; glow?: number; trim?: number } = {},
) {
  const n = k.seg(28, 12),
    taper = o.taper ?? 0.2,
    lean = h * 0.1,
    edge = Math.min(l, w) * 0.05;
  const plan = (inset: number, height: number): P[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      // The seam faces aft.
      const a = Math.PI + (TAU * i) / n,
        c = Math.cos(a),
        s = Math.sin(a);
      const px = (l / 2 - inset) * Math.sign(c) * Math.sqrt(Math.abs(c));
      return [
        x + px,
        y + (w / 2 - inset) * (1 - taper * (px / l + 0.5)) * Math.sign(s) * Math.sqrt(Math.abs(s)),
        height,
      ];
    });
  const sill = plan(lean * 0.16, z + h * 0.16);
  const run = [0];
  for (let i = 1; i <= n; i++)
    run.push(run[i - 1] + Math.hypot(sill[i][0] - sill[i - 1][0], sill[i][1] - sill[i - 1][1]));
  const across = Math.max(1, Math.round(run[n] / panes.u)),
    decks = Math.max(1, Math.round((h * 0.6) / panes.v));
  const head = o.trim === undefined ? 0.78 : 0.7;
  k.patch([plan(0, z), sill], tone);
  k.patch([sill, plan(lean * head, z + h * head)], glass, -(o.glow ?? 1), false, false, (j, i) => [
    (across * run[i]) / run[n],
    j * decks,
  ]);
  if (o.trim !== undefined)
    k.patch([plan(lean * head, z + h * head), plan(lean * 0.78, z + h * 0.78)], o.trim, 1.3);
  k.patch([plan(lean * 0.78, z + h * 0.78), plan(lean * 0.92, z + h * 0.92), plan(lean + edge, z + h)], tone);
  k.fan(plan(lean + edge, z + h).slice(0, -1), slate);
}

// The command tower: three stepped tiers, bridge wings, a surface-search
// aerial and two signal masts.
function bridge(k: StationKit, x: number, z: number, accent: number) {
  house(k, x, 0, z - 4.6, 44, 37, 9.2, pearl);
  house(k, x + 3, 0, z + 4.6, 35, 30, 6, steel, { trim: accent });
  house(k, x + 6, 0, z + 10.6, 26, 24, 6, pearl, { glow: 1.7, trim: accent });
  k.pod(x + 7, 0, z + 17, 21, 20, 1, navy, { along: 'z', round: 0.8 });
  k.tube([x + 9, 0, z + 17.4], [x + 9, 0, z + 20.6], 1, slate, { r2: 0.7 });
  k.pod(x + 9, 0, z + 21.3, 1.8, 13, 1.5, silver, { round: 0.8 });
  dome(k, [x - 2, 0, z + 17.4], 2.6, 2.8, pearl, smooth);
  k.tube([x - 9, 0, z + 10.6], [x - 9, 0, z + 13.4], 0.5, slate, { sides: 6 });
  k.dish([x - 9, 0, z + 13.4], [-0.55, 0.25, 0.8], 3.6, 1.1, silver, slate);
  for (const s of sides) {
    k.pod(x + 10, s * 14.5, z + 11.3, 6.5, 9, 1.4, steel, { round: 0.8 });
    k.box(x + 10, s * 19.2, z + 11.3, 1.4, 0.5, 0.9, accent, 0, 2);
    k.tube([x - 3, s * 6, z + 16.6], [x - 4.5, s * 6, z + 31], 0.85, slate, { r2: 0.38, sides: 8 });
    k.ball(x - 4.5, s * 6, z + 31.7, 0.9, gold, 2);
    for (const y of [3, 9])
      k.tube([x - 4.1, s * y, z + 27], [x - 4.1, s * y, z + 30 - y * 0.12], 0.12, silver, { sides: 4 });
  }
  k.tube([x - 4.1, -9.6, z + 27], [x - 4.1, 9.6, z + 27], 0.28, steel, { sides: 5 });
}

// A drive bell with its exit on the stern plane at x = -200: stiffened
// skirt, gimbal ring, and the lit throat deep inside.
function engine(k: StationKit, y: number, z: number, r: number, trim: number) {
  const origin: P = [-200, y, z];
  const steps = k.seg(r > 12 ? 32 : 24, 12);
  k.lathe(
    origin,
    'x',
    [
      [r * 0.8, 0.5, steel],
      [r * 0.9, 0],
      [r * 0.97, 0.8],
      [r, 4, slate],
      [r * 0.99, 9],
      [r * 0.95, 10.5, trim],
      [r * 0.93, 12.5, slate],
      [r * 0.8, 17],
      [r * 0.66, 20.5],
      [r * 0.62, 21.5, steel],
      [r * 0.76, 22.8],
      [r * 0.76, 25],
      [r * 0.64, 26.2, slate],
      [r * 0.92, 29.5],
      [r, 34],
      [r, 52],
    ],
    steel,
    { steps },
  );
  k.lathe(
    origin,
    'x',
    [
      [r * 0.8, 0.5, black],
      [r * 0.7, 6],
      [r * 0.66, 6.5, ice, 1.1],
      [r * 0.63, 7.8, black, 0],
      [r * 0.5, 12.6],
      [r * 0.47, 13.2, ice, 2.2],
      [r * 0.2, 13.2, white, 2.6],
      [0, 13.2],
    ],
    black,
    { steps },
  );
  for (let i = 0; i < 12; i++) {
    const a = (TAU * (i + 0.5)) / 12,
      c = Math.cos(a),
      s = Math.sin(a);
    const rib = (d: number, q: number): P => [-200 + d, y + r * q * c, z + r * q * s];
    k.pipe([rib(1.4, 1.0), rib(9, 1.02), rib(16.6, 0.84)], r * 0.035, steel, { sides: 4 });
    if (i % 3 === 0) k.tube(rib(23.9, 0.78), rib(31, 0.99), r * 0.06, steel, { sides: 5 });
  }
}

// A twin point-defense mount on a barbette that reaches down to `floor`.
// The muzzles lie `frigateReach` ahead of the mount, where the range and
// its tests expect them.
function turret(k: StationKit, x: number, y: number, z: number, accent: number, floor: number) {
  const sink = z - floor;
  k.lathe(
    [x, y, floor],
    'z',
    [
      [11.2, 0, slate],
      [11.2, sink - 1.5],
      [10.4, sink, steel],
      [10.4, sink + 1.3],
      [9.7, sink + 1.6, accent, 1.1],
      [9.7, sink + 2.3, navy, 0],
      [9.2, sink + 2.8],
      [0, sink + 2.8],
    ],
    slate,
    { steps: k.seg(32, 12) },
  );
  const shield = loft(
    k,
    [
      [x - 10, 4.2, 2.6, 2.2, y, z + 6.6, 3],
      [x - 7, 7.6, 5, 3.6, y, z + 6.6, 3],
      [x + 1, 8.8, 5.8, 3.8, y, z + 6.6, 3],
      [x + 7, 7.6, 5, 3.6, y, z + 6.6, 3],
      [x + 10.5, 5.4, 3.4, 2.8, y, z + 6.6, 2.6],
    ],
    [
      [62, slate],
      [180, silver],
    ],
    { columns: 10, pitch: 2.4 },
  );
  pair(k, shield, x - 6, x + 6.5, 82, 97, accent, { glow: 1.3, lift: 0.15 });
  k.pod(x - 1, y, z + 12.5, 5, 17.6, 1.7, navy, { round: 0.9 });
  dome(k, [x - 5.5, y, z + 11.4], 2.3, 2.3, pearl, smooth);
  k.pod(x - 9.6, y, z + 6, 4, 9, 4.4, slate, { round: 0.6 });
  for (const s of sides) {
    const lane = y + s * 3.1,
      h = z + 9;
    k.box(x + 1.7, y + s * 8.3, z + 12.5, 0.3, 1.1, 1.1, ice, 0, 1.6);
    k.lathe(
      [x + 6.5, lane, h],
      'x',
      [
        [0, 0],
        [2.7, 0],
        [2.9, 1],
        [2.9, 6],
        [2.3, 7.6],
        [2.1, 9.2, steel],
        [2.1, 9.6],
      ],
      slate,
      { steps: k.seg(12, 8) },
    );
    k.lathe(
      [x + 15, lane, h],
      'x',
      [
        [1.9, 0],
        [1.9, 2],
        [1.25, 3],
        [1.25, 8.2],
        [1.6, 8.6, steel],
        [1.6, 9.8],
        [1.25, 10.2, navy],
        [1.25, 13.4],
        [1.85, 14, steel],
        [1.85, 15.1],
        [1.5, 15.3, accent, 1],
        [1.5, 15.9],
        [1.85, 16.1, steel, 0],
        [1.85, frigateReach - 15],
        [1.15, frigateReach - 15, black],
        [1, frigateReach - 16.8],
        [0, frigateReach - 16.8],
      ],
      navy,
      { steps: k.seg(12, 8) },
    );
    // The lit breech closes the bore, set off the axis so that a sight
    // line down the barrel meets a face and not an edge.
    k.plate([x + frigateReach - 1.7, lane + 0.21, h + 0.13], [0, 0.72, 0], [0, 0, 0.72], ice, 1.9);
  }
}

// A small radiator bank: a plinth, a glowing core and fins over it.
function radiator(k: StationKit, x: number, y: number, z: number, l: number, w: number, light: number) {
  k.pod(x, y, z, l, w, 3, navy, { along: 'x', round: 0.6 });
  k.box(x, y, z + 1.6, l - 4, w - 3, 0.3, light, 0, 0.6);
  const n = Math.round((l - 4) / 2.6);
  for (let i = 0; i <= n; i++) k.box(x - (l - 4) / 2 + ((l - 4) * i) / n, y, z + 2.6, 0.6, w - 2, 2, steel);
}

// Attitude thrusters on a flank that faces `s`.
function thrusters(k: StationKit, x: number, y: number, z: number, s: number) {
  k.pod(x, y, z, 3.2, 2.4, 3.2, slate, { round: 0.7 });
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    k.tube(
      [x + dx * 0.9, y + s * 0.7, z + dz * 0.9],
      [x + dx * 2.7, y + s * 1.3, z + dz * 2.7],
      0.4,
      black,
      { r2: 0.8, sides: 6 },
    );
}

function shuttle(k: StationKit, x: number, y: number, z: number, s: number, tone: number) {
  k.capsule([x, y, z], 'y', 2.1, 9, tone, { head: 1.1, steps: k.seg(12, 8), glow: smooth });
  k.ball(x, y + s * 2.5, z + 0.95, 1.45, glass);
  k.box(x, y + s * 4.3, z - 0.2, 0.5, 0.3, 0.4, white, 0, 2);
  for (const e of sides) {
    k.capsule([x + e * 2.6, y - s * 1.6, z - 0.4], 'y', 0.8, 4.6, slate, { steps: 8 });
    k.box(x + e * 2.6, y - s * 4.05, z - 0.4, 0.9, 0.3, 0.9, ice, 0, 1.6);
    k.box(x + e * 1.5, y, z - 2.3, 0.5, 5, 0.5, steel);
  }
}

// The boat bay opens outboard: three stalls under a rounded roof, with a
// shuttle waiting in the outer two. `s` is the side it faces.
function bay(k: StationKit, x: number, y: number, z: number, s: number) {
  k.pod(x, y, z - 6, 64, 28, 2, slate, { along: 'z', round: 0.3, bevel: 0.5 });
  k.box(x, y + s, z - 4.95, 58, 24, 0.12, navy);
  k.box(x, y - 10 * s, z + 1, 57, 3, 14, black);
  k.pod(x, y - 4 * s, z + 9.2, 66, 28, 6, silver, { along: 'x', round: 0.85 });
  k.pod(x, y + 9.4 * s, z + 6.5, 58, 1.6, 1.3, gold, { along: 'x', round: 0.8, glow: 1 });
  for (let j = 0; j < 3; j++) {
    const u = x + (j - 1) * 19;
    k.box(u, y - 8.3 * s, z, 15, 0.4, 10, navy);
    k.box(u, y - 8 * s, z + 5.4, 14, 0.5, 0.5, ice, 0, 2);
    for (let i = 0; i < 5; i++) k.box(u, y - 8.05 * s, z - 3.6 + 1.7 * i, 13, 0.3, 1.1, i === 2 ? steel : slate);
    for (const e of [-3.4, 3.4]) k.box(u + e, y - 2 * s, z + 6.12, 0.7, 13, 0.25, ice, 0, 1.5);
    for (const e of sides) {
      k.box(u + e * 7.7, y + s, z - 4.85, 0.6, 23, 0.1, gold, 0, 1);
      k.box(u + e * 4, y + 12.2 * s, z - 4.8, 2.4, 1.4, 0.3, ice, 0, 1.7);
    }
    for (let i = 0; i < 4; i++) k.box(u, y + (2 + i * 3) * s, z - 4.85, 0.7, 1.6, 0.1, white, 0, 0.5);
    if (j !== 1) shuttle(k, u, y + 2.2 * s, z - 2.4, s, j ? bronze : silver);
  }
  for (let j = 0; j < 4; j++) {
    const u = x + (j - 1.5) * 19;
    k.pod(u, y - 2 * s, z + 0.6, 2.4, 16, 12.4, steel, { along: 'z', round: 0.9 });
    k.box(u, y + 6.15 * s, z + 0.6, 0.7, 0.4, 8.4, ice, 0, 1.3);
  }
}

// The phased sensor sail: a director on a tapered mast, with five-panel
// arrays carried on lattice booms out to each side.
function sail(k: StationKit, x: number, z: number) {
  k.lathe(
    [x, 0, z],
    'z',
    [
      [8.5, 0, navy],
      [7.4, 4],
      [5.4, 10],
      [4.6, 27, steel],
      [5.6, 28.5],
      [5.6, 31],
      [4.4, 32.5, slate],
      [3.6, 36],
    ],
    navy,
    { steps: k.seg(20, 10) },
  );
  k.lathe(
    [x, 0, z + 36],
    'z',
    [
      [3.6, 0, mint, 1.2],
      [3.6, 0.8, silver, smooth],
      [8, 2.2],
      [9.6, 6],
      [8.6, 10],
      [5.4, 13],
      [0, 14.2],
    ],
    silver,
    { steps: k.seg(24, 12), crease: 1.2 },
  );
  for (const s of sides) {
    for (const h of [22.5, 47.5]) k.truss([x, s * 5, z + h], [x, s * 52, z + h], 3, steel);
    for (let i = 0; i < 5; i++) {
      const y = s * (13 + 9 * i);
      k.pod(x, y, z + 35, 3.2, 8.2, 21, marine, { along: 'z', round: 0.5 });
      for (const face of sides) {
        k.box(x + face * 1.7, y, z + 35, 0.25, 7, 19.4, navy);
        for (let j = 0; j < 8; j++) k.box(x + face * 1.9, y, z + 26.6 + j * 2.4, 0.2, 6.2, 1.2, mint, 0, 0.5);
      }
    }
    k.tube([x, s * 53.5, z - 3], [x, s * 53.5, z + 57], 0.9, silver, { r2: 0.45, sides: 8 });
    k.ball(x, s * 53.5, z + 57.8, 1.1, gold, 2);
    k.tube([x, s * 4, z + 35], [x, s * 52.5, z + 49], 0.18, silver, { sides: 4 });
    k.tube([x, s * 53.5, z + 22], [x - 26, s * 46, z - 1], 0.18, silver, { sides: 4 });
    k.tube([x, s * 53.5, z + 22], [x + 26, s * 44, z - 3], 0.18, silver, { sides: 4 });
    k.tube([x + 4, s * 3, z + 16], [x + 7.5, s * 4.5, z + 19.5], 0.4, slate, { sides: 5 });
    k.dish([x + 7.5, s * 4.5, z + 19.5], [1, s * 0.45, 0.55], 3, 0.9, silver, slate);
  }
}

// Long picket. A slender main hull carries the command tower and the
// sensor sail, and two blade hulls run forward along it from the outboard
// drives to guard its flanks.
function vigil(k: StationKit) {
  const lines: Station[] = [
    [-172, 40, 16, 19, 0, 0, 3.2],
    [-150, 44, 17, 21, 0, 0, 3.2],
    [-90, 48, 16.5, 22, 0, 0, 3],
    [-20, 38, 14.5, 20, 0, 0, 2.8],
    [40, 27.5, 12, 17, 0, 0, 2.6],
    [110, 18, 9.5, 13, 0, 0, 2.4],
    [132, 15, 8.6, 11.4, 0, 0, 2.3],
    [165, 10.5, 7, 8.8, 0, 0.3, 2.2],
    [190, 5, 4.4, 4.8, 0, 0.8, 2],
    [197, 1.4, 1.5, 1.5, 0, 1, 2],
  ];
  const hull = loft(
    k,
    lines,
    [
      [46, slate],
      [108, steel],
      [180, navy],
    ],
    { to: 132 },
  );
  loft(
    k,
    lines,
    [
      [46, navy],
      [180, marine],
    ],
    { from: 132 },
  );
  panel(k, hull, 130.6, 133.4, 0, 360, mint, { glow: 1.2, lift: 0.5 });
  k.tube([196.4, 0, 1], [199, 0, 1], 1.1, steel, { r2: 0.25, sides: 8, caps: true });
  const aft = loft(
    k,
    [
      [-176, 30, 13, 9, 0, 6, 3.5],
      [-166, 39, 18.5, 11, 0, 6, 3.5],
      [-104, 42, 19.5, 12, 0, 6, 3.5],
      [-84, 35, 17, 10, 0, 6, 3],
      [-72, 22, 12, 8, 0, 6, 2.6],
    ],
    [
      [96, steel],
      [180, silver],
    ],
  );
  const fore = loft(
    k,
    [
      [-80, 17, 7, 9, 0, 11, 3.4],
      [-44, 25, 8.5, 10, 0, 11, 3.6],
      [0, 26, 8.5, 10, 0, 11, 3.6],
      [40, 22, 8, 10, 0, 10.5, 3.6],
      [100, 15, 7, 9, 0, 9.5, 3.2],
      [138, 10, 5.5, 8, 0, 8, 2.8],
      [154, 4.5, 3, 5, 0, 6.5, 2.4],
    ],
    [
      [92, steel],
      [180, pearl],
    ],
  );
  pair(k, aft, -162, -88, 101, 126, glass, { cells: panes });
  pair(k, aft, -168, -86, 130, 132.5, mint, { glow: 1.1, lift: 0.4 });
  pair(k, fore, -40, 128, 97, 122, glass, { cells: panes });
  pair(k, fore, -62, 142, 126, 128.5, mint, { glow: 1.3, lift: 0.4 });
  pair(k, hull, 62, 128, 84, 101, glass, { cells: panes });
  pair(k, hull, 136, 176, 96, 118, glass, { cells: panes });
  pair(k, hull, 150, 186, 150, 158, gold, { glow: 0.5, lift: 0.25 });
  for (const s of sides) {
    // Angles on the side of a blade that faces away from the main hull.
    const out = (a: number) => (s > 0 ? a : 360 - a);
    const blade = loft(
      k,
      [
        [-170, 13, 11, 12, s * 54, -5, 2.6],
        [-150, 17, 14, 14, s * 55, -5, 2.6],
        [-115, 20, 16, 16, s * 59, -4, 2.6],
        [-53, 18, 14.5, 14.5, s * 50, -2, 2.6],
        [20, 13, 12, 12, s * 37.5, -1, 2.4],
        [90, 9, 10, 10, s * 25.5, 0, 2.3],
        [150, 6.2, 6.5, 6.5, s * 22, 1.5, 2.2],
        [172, 3, 3.4, 3.4, s * 21.5, 2, 2],
        [179, 0.8, 0.9, 0.9, s * 21.5, 2, 2],
      ],
      [
        [50, slate],
        [110, marine],
        [150, pearl],
        [180, marine],
      ],
      { columns: 14 },
    );
    k.tube([178.4, s * 21.5, 2], [186, s * 21.5, 2], 0.7, steel, { r2: 0.2, sides: 6 });
    k.ball(186.3, s * 21.5, 2, 0.6, mint, 2);
    engine(k, s * 20, 0, 16, marine);
    engine(k, s * 54, -5, 10, marine);
    panel(k, blade, -160, -92, out(80), out(100), glass, { cells: panes });
    panel(k, blade, -16, 150, out(80), out(100), glass, { cells: panes });
    panel(k, blade, -164, 160, out(71.5), out(74), mint, { glow: 1.2, lift: 0.4 });
    // Heat exchangers over the outboard drive.
    for (let j = 0; j < 7; j++) {
      const x = -152 + j * 6.4,
        z = deck(blade, x, s * 56);
      k.box(x, s * 56, z + 0.8, 3.4, 15, 1.8, slate);
      k.box(x, s * 56, z + 1.9, 1.2, 12, 0.5, mint, 0, 0.6);
    }
    // The coolant main runs the crest of the blade between valve domes.
    const crest: P[] = [];
    for (let x = -100; x <= 150; x += 10) crest.push(at(blade(x), 180, 0.7));
    k.pipe(crest, 0.9, bronze, { sides: 6 });
    for (let i = 0; i < 11; i++) {
      const p = at(blade(-92 + i * 23), 180, 0.9);
      k.ball(p[0], p[1], p[2], 1.5, i % 3 ? steel : gold);
    }
    // Lifeboats lie half sunk in the flank below the windows.
    for (let i = 0; i < 9; i++) {
      const p = at(blade(2 + i * 9), out(57), -0.5);
      k.capsule(p, 'x', 1.5, 6.4, pearl, { steps: 8, glow: smooth });
      k.collar(p, 'x', 1.5, 0.6, 0.12, ember);
    }
    k.pod(-54, s * 63, -5, 74, 28, 12, marine, { along: 'x', round: 0.7 });
    bay(k, -54, s * 79, 1, s);
    const sponson = loft(
      k,
      [
        [38, 4, 3.5, 4, s * 26.5, -9.5, 2.4],
        [58, 10, 7, 8.5, s * 23.5, -11, 2.6],
        [112, 10, 7, 8.5, s * 20.8, -11, 2.6],
        [142, 4, 3.5, 4, s * 20, -10, 2.4],
      ],
      [[180, navy]],
      { columns: 10 },
    );
    panel(k, sponson, 62, 108, out(82), out(106), glass, { cells: panes });
    turret(k, -112, s * 30, 23, mint, 13);
    turret(k, 37, s * 27, 13, mint, 4);
    radiator(k, -147, s * 13, 24.6, 34, 17, mint);
    radiator(k, -36, s * 11.5, 18.4, 30, 13, mint);
    // Launch cells between the forward mounts.
    for (let i = 0; i < 7; i++) {
      const x = 64 + i * 5,
        z = deck(fore, x, 6.5);
      k.box(x, s * 6.5, z + 0.25, 3.4, 7, 0.9, steel);
      k.box(x, s * 6.5, z + 0.75, 2.2, 5.4, 0.2, i % 3 ? navy : gold, 0, i % 3 ? 0 : 0.6);
    }
    for (const x of [-158, 120]) {
      const p = at(hull(x), out(x < 0 ? 128 : 100), 0.4);
      thrusters(k, p[0], p[1], p[2], s);
    }
  }
  bridge(k, 1, 19, mint);
  sail(k, -63, 14);
  for (const [x, y, z] of frigateBows.vigil) turret(k, x, y, z, mint, z - 6);
  // Stern gallery, keel blister and the ventral docking collar.
  k.pod(-173, 0, 1, 3, 7, 22, navy, { along: 'z', round: 0.8 });
  for (const z of [-5, 1, 7]) k.box(-174.6, 0, z, 0.3, 4.6, 1.2, ice, 0, 1.5);
  dome(k, [-20, 0, -19.6], 7, -2.2, navy);
  k.lathe(
    [60, 0, -15.4],
    'z',
    [
      [5, 0, steel],
      [5, -1.6],
      [4.2, -2, gold, 1],
      [3.6, -2, black, 0],
      [3.4, -0.6],
      [0, -0.6],
    ],
    steel,
    { steps: k.seg(20, 10) },
  );
}

// A propellant flask in its cradle: straps, saddles, the manway and fill
// line on top, and a guard rail outboard. `count` bars number the flask.
function flask(k: StationKit, x: number, s: number, count: number) {
  const y = s * 37;
  k.capsule([x, y, 0], 'x', 19, 58, pearl, { head: 0.8, glow: smooth });
  k.collar([x, y, 0], 'x', 19, 3.2, 0.5, ember);
  for (const e of sides) {
    k.collar([x + e * 15, y, 0], 'x', 19, 1.5, 0.7, steel);
    k.lathe(
      [x + e * 15, y, 0],
      'x',
      [
        [19.5, -2.6],
        [23, -2.6],
        [23, 2.6],
        [19.5, 2.6],
      ],
      slate,
      { start: Math.PI + 0.35, sweep: Math.PI - 0.7, closed: true, caps: true, steps: k.seg(12, 6) },
    );
    k.pod(x + e * 15, s * 23, -17, 4.6, 24, 7, slate, { round: 0.5 });
    k.tube([x + e * 15, s * 55.5, 0], [x + e * 15, s * 59.5, 0], 0.9, steel, { sides: 6 });
    k.lathe(
      [x + e * 26.6, y, 0],
      'x',
      [
        [5.4, -1],
        [6.2, -0.4],
        [6.2, 0.4],
        [5.4, 1],
      ],
      bronze,
      { steps: k.seg(14, 8) },
    );
  }
  k.pod(x, y, 19.6, 22, 4.4, 2.2, navy, { along: 'x', round: 0.7 });
  k.box(x, y, 20.8, 17, 1.6, 0.4, gold, 0, 0.75);
  k.pipe(
    [
      [x + 7, y, 20],
      [x + 7, y - s * 3, 24],
      [x + 7, s * 18, 24],
      [x + 7, s * 14, 15.2],
    ],
    1.1,
    bronze,
    { sides: 6 },
  );
  k.pod(x, s * 59.6, 0, 16, 1.6, 5, ember, { along: 'x', round: 0.6 });
  k.box(x, s * 60.5, 0, 9, 0.3, 1, white, 0, 1.2);
  for (let n = 0; n < count; n++) k.box(x - 8 + n * 2.7, s * 52.6, 10.9, 1.5, 1.9, 3.4, navy);
}

// A transfer crane on the deck rails: two lattice legs, a girder out over
// both rows of flasks, the cab on top and a hoist at each end.
function crane(k: StationKit, x: number) {
  for (const s of sides) {
    k.pod(x, s * 10, 20.2, 13, 5.5, 3.4, steel, { along: 'x', round: 0.5 });
    k.truss([x, s * 10, 21.5], [x, s * 10, 48.4], 5, slate);
    k.tube([x, s * 10, 30], [x, s * 27, 48.6], 0.7, steel, { sides: 6 });
    k.pod(x, s * 34, 46.4, 8, 7, 4.6, bronze, { along: 'z', round: 0.5 });
    for (const e of sides) k.tube([x + e * 1.6, s * 34, 44.2], [x + e * 1.6, s * 34, 26.4], 0.16, steel, { sides: 4 });
    k.pod(x, s * 34, 24.8, 7, 6, 3.6, gold, { along: 'x', round: 0.6, glow: 0.7 });
    k.box(x, s * 41.4, 51.5, 1.4, 0.6, 1.4, ember, 0, 2);
  }
  k.truss([x, -41, 51.5], [x, 41, 51.5], 6.5, ember, { bays: 13 });
  for (let i = -8; i <= 8; i++) k.box(x, 4.6 * i, 55, 1.6, 1, 0.5, white, 0, 0.9);
  house(k, x, 0, 54.8, 13, 16, 6.2, slate, { taper: 0, glow: 1.4 });
  k.ball(x, 0, 61.7, 0.8, ember, 2);
}

// Tender. Six propellant flasks hang from a pressure spine between an
// armored propulsion block and a horseshoe forecastle, under two cranes
// that travel the service deck.
function wayfarer(k: StationKit) {
  const block = loft(
    k,
    [
      [-172, 50, 23, 23, 0, 0, 4],
      [-160, 59, 27.5, 27.5, 0, 0, 4],
      [-108, 61, 29, 29, 0, 0, 4],
      [-96, 54, 25, 26, 0, 0, 3.6],
      [-88, 38, 17, 19, 0, 0, 3],
    ],
    [
      [45, navy],
      [112, slate],
      [180, steel],
    ],
  );
  const citadel = loft(
    k,
    [
      [-166, 36, 20, 10, 0, 13, 3.5],
      [-156, 46, 23, 10, 0, 13, 3.5],
      [-106, 48, 23, 10, 0, 13, 3.5],
      [-92, 38, 18, 9, 0, 13, 3],
    ],
    [
      [100, steel],
      [180, silver],
    ],
  );
  const spine = loft(
    k,
    [
      [-90, 15, 12, 15, 0, -5, 2.8],
      [98, 15, 12, 15, 0, -5, 2.8],
    ],
    [
      [60, slate],
      [180, navy],
    ],
    { columns: 12 },
  );
  k.pod(2, 0, 11, 198, 31, 9, steel, { along: 'x', round: 0.35 });
  const castle = loft(
    k,
    [
      [88, 34, 15, 17, 0, 0, 3.5],
      [98, 45, 22, 22, 0, 0, 3.8],
      [112, 49, 25, 25, 0, 0, 4],
      [158, 49, 25, 25, 0, 0, 4],
      [168, 46, 23.5, 24, 0, 0, 3.8],
      [173, 40, 21, 22, 0, 0, 3.4],
    ],
    [
      [50, slate],
      [180, pearl],
    ],
    { nose: navy },
  );
  // Armor belts, the engineering galleries and the citadel windows.
  for (const a of [63, 116]) pair(k, block, -168, -92, a, a + 4, steel, { lift: 0.8 });
  pair(k, block, -166, -94, 101, 104, ember, { lift: 0.4 });
  pair(k, block, -156, -104, 88, 96, glass, { cells: panes });
  pair(k, citadel, -158, -98, 112, 132, glass, { cells: panes });
  pair(k, castle, 100, 168, 104, 128, glass, { cells: panes });
  pair(k, castle, 96, 170, 131, 133.5, gold, { glow: 0.9, lift: 0.4 });
  for (let i = 0; i < 7; i++) panel(k, spine, -76 + i * 26 - 1.4, -76 + i * 26 + 1.4, 0, 360, steel, { lift: 1 });
  // The keel girder and the two transfer mains below the spine.
  k.truss([-90, 0, -23.5], [96, 0, -23.5], 7, steel, { bays: 22 });
  for (const s of sides) k.tube([-90, s * 8, -19], [96, s * 8, -19], 1.3, bronze, { sides: 8 });
  for (const s of sides) {
    const out = (a: number) => (s > 0 ? a : 360 - a);
    engine(k, s * 19, 0, 16, ember);
    engine(k, s * 48, -6, 11, ember);
    for (let j = 0; j < 3; j++) {
      const x = -60 + j * 62;
      flask(k, x, s, j + (s > 0 ? 4 : 1));
      if (j < 2) {
        k.tube([x + 27.6, s * 37, 0], [x + 34.4, s * 37, 0], 2.6, steel, { sides: 10 });
        k.collar([x + 31, s * 37, 0], 'x', 2.6, 1, 0.8, bronze);
      }
    }
    k.tube([-90, s * 59.5, 0], [94, s * 59.5, 0], 1.3, steel, { sides: 8, caps: true });
    // The horseshoe: one prong each side of the docking notch.
    const prong = loft(
      k,
      [
        [136, 11, 13, 14, s * 37, 2, 3],
        [150, 15, 17, 17, s * 37, 2, 3.2],
        [184, 14.5, 16, 16.5, s * 37, 2, 3],
        [194, 10, 10.5, 11, s * 37, 2, 2.6],
        [199.5, 3.5, 3.6, 4, s * 37, 2, 2.2],
      ],
      [
        [60, slate],
        [180, ember],
      ],
      { columns: 12 },
    );
    panel(k, prong, 175, 193, out(78), out(104), glass, { cells: panes });
    for (let i = 0; i < 5; i++) k.box(177 + i * 4, s * 21.6, 2, 2, 0.4, 1, ice, 0, 1.6);
    k.pod(134, s * 53, -8, 67, 26, 12, steel, { along: 'x', round: 0.7 });
    bay(k, 134, s * 64, -2, s);
    turret(k, -124, s * 31, 33, gold, 24);
    radiator(k, -130, s * 11, 35.4, 40, 16, ember);
    radiator(k, 124, s * 30, 24.4, 22, 14, ember);
    // Shoulder directors on the propulsion block.
    k.pod(-137, s * 52, 25, 34, 12, 9, ember, { along: 'x', round: 0.8 });
    dome(k, [-142, s * 52, 29], 3, 3.2, pearl, smooth);
    k.box(-128, s * 52, 29.7, 12, 2, 0.4, gold, 0, 1);
    // Crane rails along the service deck.
    k.pod(1, s * 10, 17, 204, 3.2, 3, bronze, { along: 'x', round: 0.5 });
    k.box(1, s * 10, 18.6, 198, 0.8, 0.25, gold, 0, 0.95);
    for (const x of [-164, 100]) {
      const p = at((x < 0 ? block : castle)(x), out(100), 0.5);
      thrusters(k, p[0], p[1], p[2], s);
    }
  }
  for (let i = 0; i < 17; i++) k.box(-95 + 12 * i, 0, 15.9, 2.4, 17, 0.8, slate);
  // Stores on the deck between the rails, clear of the cranes.
  for (const [i, x] of [-82, -70, -24, -12, 0, 12, 24, 66, 78].entries())
    k.pod(x, 0, 18.4, 9.6, 6.4, 5, [ember, pearl, navy, steel][i % 4], { along: 'x', round: 0.25 });
  for (const x of [-47, 44]) crane(k, x);
  for (const [x, y, z] of frigateBows.wayfarer) turret(k, x, y, z, gold, z - 4);
  bridge(k, 136, 25, gold);
  // The fleet antenna on the citadel and the collar in the docking notch.
  k.tube([-152, 0, 35.6], [-152, 0, 40.5], 1.4, slate, { r2: 0.9 });
  k.dish([-152, 0, 40.5], [-0.5, 0, 0.86], 7.5, 2.3, silver, slate);
  k.lathe(
    [173, 0, 0],
    'x',
    [
      [11, 0, steel],
      [11, 2.6],
      [9.6, 3.6],
      [8.4, 3.6, gold, 1.2],
      [7.6, 3.6, black, 0],
      [7, 1.2],
      [0, 1.2],
    ],
    steel,
    { steps: k.seg(28, 12) },
  );
  k.pod(-173.4, 0, 0, 3, 8, 30, navy, { along: 'z', round: 0.8 });
  for (const z of [-8, 0, 8]) k.box(-175, 0, z, 0.3, 5, 1.4, ice, 0, 1.5);
}

// `detail` scales the mesh: the copies in the Karuzara slips ask for less.
export function frigateGeometry(id: 'vigil' | 'wayfarer', detail = 1) {
  const k = new StationKit(detail);
  if (id === 'vigil') vigil(k);
  else wayfarer(k);
  return k.geometry();
}
