import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { black, bronze, gold, ice, navy, pearl, silver, slate, steel, white } from './aurora/mesh';
import { roundRect, StationKit, type Cells, type P } from './station-kit';

// Everything built on and inside the rock, in rock units of 150 metres.
// +Z is up, the mined entrance faces -Y. At this scale a tower is half a
// kilometre tall, so size is told by window bands, light strings and
// lattice work instead of by big plain blocks.
const heat = 0xff7227,
  mint = 0x5dffc6,
  violet = 0xc39aff,
  glass = 0x18304c,
  ore = 0x8a6d55;
const sides = [-1, 1];
// Pane pitch for each viewing distance, from the open rock to the flight line.
const far = { u: 0.26, v: 0.22 },
  town = { u: 0.22, v: 0.19 },
  near = { u: 0.1, v: 0.085 },
  close = { u: 0.05, v: 0.046 },
  fine = { u: 0.022, v: 0.02 };

const add = (p: P, d: P, t: number): P => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P): P => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
// A fixed scatter, so every build lays out the same skyline.
const scatter = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
// Round section of a hoop: radius `r` from the axis, tube radius `t`.
const loop = (r: number, t: number, n: number) =>
  Array.from({ length: n }, (_, i) => [r + t * Math.cos((TAU * i) / n), t * Math.sin((TAU * i) / n)]);
// A portal frame in the XZ plane: straight legs and a nearly flat crown.
function arch(x: number, y: number, z: number, rx: number, rz: number, n = 12): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (Math.PI * i) / n,
      c = Math.cos(a);
    return [x + rx * Math.sign(c) * Math.abs(c) ** 0.5, y, z + rz * Math.max(0, Math.sin(a)) ** 0.55];
  });
}

// A round tower: plinth, one tall window wall, a flared crown and a lamp.
function tower(k: StationKit, x: number, y: number, z: number, r: number, h: number, tone: number, cells: Cells) {
  k.lathe(
    [x, y, z],
    'z',
    [
      [r * 1.2, 0, slate],
      [r * 1.2, h * 0.05],
      [r, h * 0.09, tone],
      [r, h * 0.14, glass, -1],
      [r, h * 0.8, tone, 0],
      [r * 1.12, h * 0.84],
      [r * 1.12, h * 0.9],
      [r * 0.7, h * 0.95, slate],
      [r * 0.2, h],
      [0, h],
    ],
    tone,
    { cells, steps: k.seg(12, 6) },
  );
  k.box(x, y, z + h * 1.03, r * 0.3, r * 0.3, h * 0.06, heat, 0, 2);
}

// A slab block with rounded corners. The window wall runs right around it.
function block(
  k: StationKit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  tone: number,
  cells: Cells,
) {
  const corner = Math.min(w, d) * 0.14;
  const outline = (inset: number, at: number): P[] => {
    const ring = roundRect(x, at, y, w / 2 - inset, d / 2 - inset, corner - inset, 2).map(
      ([px, pz, py]): P => [px, py, pz],
    );
    return [...ring, ring[0]];
  };
  const foot = outline(0, z);
  const run = [0];
  for (let i = 1; i < foot.length; i++)
    run.push(run[i - 1] + Math.hypot(foot[i][0] - foot[i - 1][0], foot[i][1] - foot[i - 1][1]));
  const lo = z + h * 0.1,
    hi = z + h * 0.88,
    roof = z + h + corner * 0.35;
  const across = Math.max(1, Math.round(run.at(-1)! / cells.u)),
    up = Math.max(1, Math.round((hi - lo) / cells.v));
  k.patch([foot, outline(0, lo)], tone);
  k.patch([outline(0, lo), outline(0, hi)], glass, -1, false, false, (j, i) => [
    (across * run[i]) / run.at(-1)!,
    j * up,
  ]);
  k.patch([outline(0, hi), outline(0, z + h), outline(corner * 0.7, roof)], tone);
  k.fan(outline(corner * 0.7, roof).slice(0, -1), slate);
}

function dome(k: StationKit, x: number, y: number, z: number, r: number, h: number, tone: number) {
  const n = k.seg(5, 3);
  k.lathe(
    [x, y, z],
    'z',
    Array.from({ length: n + 1 }, (_, i) => [
      r * Math.cos((Math.PI / 2) * (i / n)),
      h * Math.sin((Math.PI / 2) * (i / n)),
    ]),
    tone,
    { crease: 4, steps: k.seg(14, 6) },
  );
}

// A district of towers, slab blocks and domes on a w × d footprint. `size`
// sets the lot, and each seed always grows the same skyline.
function skyline(
  k: StationKit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  size: number,
  seed: number,
  cells: Cells,
) {
  const nx = Math.max(1, Math.round(w / (size * 3.2))),
    ny = Math.max(1, Math.round(d / (size * 3.2)));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const id = seed + i * 7.3 + j * 13.7;
      const cx = x + ((i + 0.5) / nx - 0.5) * w + (scatter(id, 1) - 0.5) * size * 0.6,
        cy = y + ((j + 0.5) / ny - 0.5) * d + (scatter(id, 2) - 0.5) * size * 0.6;
      const kind = scatter(id, 3),
        rise = size * (1.5 + 5 * scatter(id, 4) ** 2);
      const tone = [slate, steel, pearl, navy][Math.floor(scatter(id, 5) * 4)];
      if (kind < 0.4) tower(k, cx, cy, z, size * (0.8 + 0.5 * scatter(id, 6)), rise * 1.3, tone, cells);
      else if (kind < 0.88)
        block(k, cx, cy, z, size * (1.9 + scatter(id, 6)), size * (1.7 + scatter(id, 7)), rise, tone, cells);
      else dome(k, cx, cy, z, size * 1.3, size * (0.9 + 0.5 * scatter(id, 6)), kind > 0.94 ? bronze : silver);
    }
}

// A steerable reflector on a pedestal, with a tripod feed at the focus.
function bigDish(k: StationKit, base: P, aim: P, r: number) {
  const a = unit(aim);
  const hub: P = [base[0], base[1], base[2] + r * 0.82];
  k.lathe(
    base,
    'z',
    [
      [r * 0.36, 0, slate],
      [r * 0.3, r * 0.1],
      [r * 0.15, r * 0.28, steel],
      [r * 0.12, r * 0.78],
    ],
    slate,
  );
  k.ball(hub[0], hub[1], hub[2], r * 0.2, steel);
  const vertex = add(hub, a, r * 0.16),
    depth = r * 0.3;
  k.dish(vertex, a, r, depth, silver, slate);
  const focus = add(vertex, a, r * 0.66);
  const side = unit(cross(Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], a)),
    over = cross(a, side);
  for (let i = 0; i < 3; i++) {
    const t = TAU * (i / 3 + 0.08);
    const rim = add(add(add(vertex, a, depth * 0.72), side, r * 0.85 * Math.cos(t)), over, r * 0.85 * Math.sin(t));
    k.tube(rim, focus, r * 0.02, steel, { sides: 4 });
  }
  k.lathe(
    focus,
    a,
    [
      [0, -r * 0.05],
      [r * 0.11, 0],
      [0, r * 0.03],
    ],
    bronze,
    { crease: 4 },
  );
  k.box(focus[0], focus[1], focus[2], r * 0.06, r * 0.06, r * 0.06, ice, 0, 1.8);
}

// The mouth of the mine: an oval pressure collar with a ring city around
// it, gatehouses, small-craft sockets, two aprons and the approach booms.
export function portal() {
  const k = new StationKit();
  const q = 20.2 / 30.5;
  const from = k.count;
  k.lathe(
    [0, 0, 0],
    'y',
    [
      [30.5, -128, navy],
      [30.5, -153.2],
      [31.4, -155.3, silver],
      [33, -156.2],
      [34.6, -156.2, navy],
      [35.3, -155.7, glass, -1],
      [40.6, -154.7, navy, 0],
      [41.6, -155, bronze],
      [43.4, -154.3],
      [44.2, -152.8, navy],
      [44.2, -151, glass, -1],
      [44.2, -146.6, navy, 0],
      [45.6, -145.4, steel],
      [47.6, -144.8],
      [47.6, -139],
    ],
    navy,
    { cells: far, steps: 112 },
  );
  // Light rings step down the throat.
  for (const [i, y] of [-152.4, -146, -139.5, -133].entries())
    k.lathe(
      [0, 0, 0],
      'y',
      [
        [30.5, y - 0.45],
        [30, y - 0.3],
        [30, y + 0.3],
        [30.5, y + 0.45],
      ],
      i % 2 ? gold : ice,
      { glow: i ? 1.2 : 1.75, steps: 112 },
    );
  k.warp(from, k.count, (x, y, z) => [x, y, z * q]);
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32,
      x = 46 * Math.cos(a),
      z = 46 * q * Math.sin(a);
    // Buttresses stand square to the oval, not to its centre.
    const angle = Math.atan2(Math.sin(a), q * Math.cos(a));
    k.pod(x, -149.4, z, 6.4, 9.6, 2.5, i % 4 ? steel : gold, { angle, round: 0.7 });
    k.box(x, -154.5, z, 0.9, 0.5, 0.9, i % 4 ? ice : heat, angle, 2);
  }
  for (const s of sides) {
    // A drum gatehouse with a lit gallery and a traffic lamp in its nose.
    const start = k.count;
    k.lathe(
      [s * 54, 0, 1],
      'y',
      [
        [10.5, -118, slate],
        [10.5, -149.5],
        [11.3, -150.4, steel],
        [11.3, -151.2],
        [10.8, -151.6, glass, -1],
        [10.2, -157.2, slate, 0],
        [9.2, -159.4, steel],
        [6.6, -161.6],
        [5, -162.3, black],
        [4.6, -161.7, gold, 1.6],
        [4, -161.7, black, 0],
        [0, -161.2],
      ],
      slate,
      { cells: far, steps: 40 },
    );
    k.warp(start, k.count, (x, y, z) => [x, y, 1 + (z - 1) * 1.14]);
    for (let j = 0; j < 3; j++) {
      const front = -141 + j * 1.6;
      k.lathe(
        [s * (68.5 + j * 7.5), 0, 0],
        'y',
        [
          [3.7, -112, slate],
          [3.7, front + 1.1],
          [3.3, front + 0.2, steel],
          [2.8, front],
          [2.5, front, gold, 1.44],
          [2.3, front + 0.3, black, 0],
          [2.3, front + 4],
          [0, front + 4],
        ],
        slate,
        { steps: 20 },
      );
    }
    k.lathe(
      [s * 19, -147, -26.25],
      'z',
      [
        [5.6, 0, navy],
        [5.6, 0.3],
        [5, 0.42, slate],
        [4.7, 0.42, gold, 1.1],
        [4.3, 0.42, slate, 0],
        [0, 0.42],
      ],
      navy,
      { steps: 28 },
    );
    for (const z of [-18, 17]) {
      const tip = z - Math.sign(z) * 11;
      k.truss([s * 28, -128, z], [s * 28, -193, z], 4.2, steel, { bays: 13 });
      k.tube([s * 28, -150, z + 2.6], [s * 28, -193, z + 2.6], 0.5, bronze, { sides: 6 });
      for (let i = 0; i < 9; i++) k.box(s * 28, -150 - i * 5, z + 3.3, 1.1, 1.4, 0.7, mint, 0, 1.9);
      k.tube([s * 28, -191, z], [s * 28, -191, tip], 0.45, steel, { sides: 6 });
      k.ball(s * 28, -191, tip, 1.3, heat, 2.15);
    }
  }
  // Lower apron with the port town, upper apron with traffic control.
  k.pod(0, -146.5, -31.5, 88, 35, 10.5, steel, { along: 'x', round: 0.5 });
  skyline(k, 0, -157.5, -26.25, 82, 9, 1.25, 3, town);
  k.pod(0, -133, 34, 54, 30, 12, slate, { along: 'x', round: 0.5 });
  skyline(k, 0, -143.5, 40, 46, 7, 1.55, 11, far);
  tower(k, 0, -134, 40, 3.2, 21, pearl, far);
  return k.geometry();
}

// The deep-space array on the crown: four steerable dishes, a lattice
// mast and the ridge hall they are run from.
export function antennaArray() {
  const k = new StationKit(1.5);
  block(k, -31, -53, 112, 68, 21, 14, navy, far);
  k.box(-31, -63.65, 125.3, 60, 0.3, 0.5, ice, 0, 1.8);
  const aims: P[] = [
    [0.3, -0.55, 0.78],
    [-0.12, -0.32, 0.94],
    [0.28, 0.22, 0.93],
    [-0.38, -0.5, 0.78],
  ];
  for (const [j, aim] of aims.entries()) bigDish(k, [-57 + j * 17.3, -53 + (j % 2 ? 2.5 : -2.5), 126], aim, 8.5);
  k.truss([-31, -53, 126], [-31, -53, 166], 2.4, steel, { bays: 14, up: [1, 0, 0] });
  k.ball(-31, -53, 167, 1.1, heat, 2.1);
  for (let i = 0; i < 3; i++) {
    const a = TAU * (i / 3 + 0.1);
    k.tube([-31, -53, 160], [-31 + 9 * Math.cos(a), -53 + 8 * Math.sin(a), 126.5], 0.12, silver, { sides: 4 });
  }
  k.dish([-31, -51.6, 148], [0.1, -1, 0.25], 2.2, 0.7, silver, slate);
  k.dish([-31, -54.4, 154], [-0.2, 1, 0.3], 1.8, 0.6, silver, slate);
  k.ball(-63, -53, 127.2, 3.2, pearl);
  k.ball(1, -53, 126.8, 2.6, pearl);
  return k.geometry();
}

// The mined-out cavern seen in section: portal frames down the throat, a
// terraced city along both walls, the refinery at the back and the keel
// that carries the dock island.
export function galleries() {
  const k = new StationKit();
  const q = 18 / 28;
  for (let i = 0; i < 6; i++) {
    const y = -149 + i * 9,
      from = k.count;
    k.lathe([0, y, 0], 'y', loop(29.2, 1.25, 6), steel, { steps: 56, closed: true, crease: 4 });
    k.lathe([0, y - 0.9, 0], 'y', loop(27.9, 0.32, 4), i % 2 ? gold : ice, {
      glow: 1.22,
      steps: 56,
      closed: true,
      crease: 4,
    });
    k.warp(from, k.count, (x, v, z) => [x, v, z * q]);
  }
  for (const s of sides) {
    for (let j = 0; j < 8; j++) {
      const y = -69 + j * 17;
      // A terrace cut into the wall, its own district on the roof.
      block(k, s * 82, y, -45, 44, 14.5, 30, j % 2 ? slate : steel, { u: 0.42, v: 0.36 });
      skyline(k, s * 82, y, -14.3, 37, 10, 1.9, j * 3.1 + (s > 0 ? 40 : 0), town);
      for (const dy of [-4.2, 4.2]) {
        k.capsule([s * 53.5, y + dy, -30], 'z', 3.1, 36, pearl, { head: 0.7, steps: 12 });
        k.lathe(
          [s * 53.5, y + dy, -16.5],
          'z',
          [
            [3.25, -0.5],
            [3.25, 0.5],
          ],
          j % 2 ? gold : ice,
          { glow: 1.27, steps: 12 },
        );
      }
    }
    // The transit tube runs the length of the wall on its pylons.
    k.lathe(
      [s * 46.5, 0, -22],
      'y',
      [
        [1.5, -86, glass, -1],
        [1.5, 86],
      ],
      glass,
      { cells: { u: 0.5, v: 0.9 }, steps: 8 },
    );
    for (let y = -76; y <= 76; y += 19) k.tube([s * 46.5, y, -23.4], [s * 46.5, y, -55], 0.7, steel, { sides: 6 });
    // Guide rails lead a hull from the throat to the dock.
    k.tube([s * 30, -134, -21], [s * 30, -6, -21], 0.9, steel, { sides: 8 });
    k.tube([s * 30, -134, -19.6], [s * 30, -6, -19.6], 0.35, bronze, { sides: 5 });
    for (let i = 0; i < 19; i++) k.box(s * 30, -132 + 7 * i, -18.9, 1.5, 2.4, 0.7, i % 4 ? ice : mint, 0, 2);
    for (let y = -111; y < 0; y += 21) k.tube([s * 30, y, -21.5], [s * 30, y, -55], 0.55, slate, { sides: 6 });
    // Cooling towers and gas spheres of the refinery against the back wall.
    for (let j = 0; j < 5; j++) {
      const x = s * (9 + j * 9.4);
      k.lathe(
        [x, 79, -50],
        'z',
        [
          [4.6, 0, slate],
          [3.4, 10],
          [3, 15, steel],
          [3.4, 23],
          [3.8, 26.2, bronze],
          [3.8, 27],
          [3.2, 27, heat, 1.5],
          [2.4, 25.4, black, 0],
          [0, 25.4],
        ],
        slate,
        { steps: 14 },
      );
      k.tube([x, 76, -30], [x, 68, -30], 0.8, bronze, { sides: 6 });
    }
    k.tube([s * 5, 68, -30], [s * 50, 68, -30], 1.5, steel, { sides: 8, caps: true });
    for (let j = 0; j < 3; j++) {
      const x = s * (14 + j * 13);
      k.lathe(
        [x, 58, -60],
        'z',
        [
          [3.4, 0],
          [2.4, 18],
        ],
        slate,
        { steps: 10 },
      );
      k.ball(x, 58, -38, 5, j === 1 ? bronze : pearl);
      k.box(x, 58, -32.7, 0.8, 0.8, 0.8, heat, 0, 2);
    }
  }
  // The mine floor, its roads and the ore waiting for the refinery.
  k.pod(0, 0, -61, 112, 112, 12, slate, { along: 'z', round: 0.22 });
  for (const s of sides)
    for (let i = 0; i < 20; i++) {
      k.box(s * 22, -52 + i * 5.5, -54.7, 1, 1.6, 0.6, i % 5 ? ice : gold, 0, 1.6);
      k.box(-52 + i * 5.5, s * 40, -54.7, 1.6, 1, 0.6, gold, 0, 1.3);
    }
  for (const [x, y, r] of [
    [-38, -36, 8],
    [-34, -18, 5.5],
    [36, -34, 7],
    [40, 30, 8.5],
    [-36, 34, 6.5],
    [30, 14, 5],
  ])
    k.lathe(
      [x, y, -55],
      'z',
      [
        [r, 0],
        [r * 0.55, r * 0.34],
        [r * 0.18, r * 0.52],
        [0, r * 0.55],
      ],
      ore,
      { crease: 4, steps: 14 },
    );
  // The keel is a wall of windows, with plant on its roof clear of the dock.
  block(k, 0, 0, -57, 9, 88, 43, navy, { u: 0.46, v: 0.4 });
  for (let j = 0; j < 14; j++) {
    const y = -46 + j * 7;
    if (Math.abs(y) < 14) continue;
    if (j % 2) dome(k, 0, y, -13.7, 2.9, 2.4, bronze);
    else tower(k, 0, y, -13.7, 2.2, 6.5, silver, town);
  }
  for (const j of [-4, -3, -2, 2, 3, 4])
    for (const s of sides) k.truss([s * 4.5, 11 * j, -26], [s * 50.5, 11 * j, -26], 4.4, steel, { bays: 8 });
  return k.geometry();
}

// The dock island: four slips under ribbed gantries, with workshops, a
// town for the yard crews and the control tower behind them.
export function yard(slips: number[], floor: number) {
  const k = new StationKit();
  block(k, 0, 0, -24.6, 37, 27, 19.3, navy, town);
  k.pod(0, 0, floor - 0.5, 37.8, 27.8, 1, slate, { along: 'z', round: 0.18, bevel: 0.16 });
  for (const [n, x] of slips.entries()) {
    k.box(x, 0, floor + 0.1, 6.5, 19, 0.2, black);
    for (const s of sides) {
      k.tube([x + s * 2.96, -9.5, floor + 0.42], [x + s * 2.96, 9.5, floor + 0.42], 0.22, steel, {
        sides: 6,
        caps: true,
      });
      k.box(x + s * 2.68, 0, floor + 0.3, 0.09, 19, 0.12, ice, 0, 1.33);
      // Crane rails hang under the haunches of the ribs.
      k.tube([x + s * 2.2, -8.8, floor + 4.3], [x + s * 2.2, 8.8, floor + 4.3], 0.13, bronze, { sides: 5 });
      k.box(x + s * 2.2, 0, floor + 4.12, 0.1, 17.4, 0.08, gold, 0, 1.51);
    }
    for (let i = 0; i < 6; i++) {
      const y = -8.1 + i * 3.24;
      k.rail(arch(x, y, floor, 3.2, 4.9), [0, 1, 0], 0.3, 0.42, i % 5 ? steel : bronze);
      for (const s of sides) {
        k.box(x + s * 3, y, floor + 1.9, 0.08, 0.14, 2.4, ice, 0, 1.63);
        // Umbilicals stop short of the widest hull.
        if (i % 2)
          k.tube([x + s * 3.05, y, floor + 2.9], [x + s * 1.95, y, floor + 1.75], 0.09, slate, { sides: 5 });
      }
    }
    // One travelling crane per slip, each parked at a different frame.
    const park = [-5, 2.1, -1.4, 5.6][n % 4];
    k.truss([x - 2.3, park, floor + 3.95], [x + 2.3, park, floor + 3.95], 0.45, bronze, { bays: 5 });
    k.pod(x - 0.58, park, floor + 3.62, 1.2, 1, 0.4, steel, { along: 'z' });
    k.tube([x - 0.58, park, floor + 3.45], [x - 0.58, park, floor + 2.9], 0.04, slate, { sides: 4 });
    k.box(x - 0.58, park, floor + 2.85, 0.7, 0.3, 0.12, ice, 0, 1.76);
    for (let i = 0; i < 10; i++) {
      const y = -7.65 + 1.7 * i;
      k.pod(x, y, floor + 0.42, 4.8, 0.5, 0.44, slate, { along: 'x', round: 0.6 });
      k.box(x, y, floor + 0.66, 1.3, 0.6, 0.1, i % 3 ? steel : bronze);
    }
    // The bars on each sill count the slip number.
    k.box(x, -10, floor, 6, 1.47, 0.38, navy);
    for (let i = 0; i <= n; i++) k.box(x - 1 + i * 0.7, -10, floor + 0.22, 0.31, 1, 0.15, gold, 0, 1.54);
  }
  for (const s of sides) {
    skyline(k, s * 8.6, 11.6, floor, 13.5, 3.4, 0.5, s > 0 ? 71 : 77, near);
    for (let i = 0; i < 9; i++) {
      const y = -11 + i * 2.73;
      if (i % 3 === 1) {
        k.capsule([s * 17.3, y, floor + 1.6], 'z', 0.95, 3.2, pearl, { head: 0.7, steps: 12 });
        k.lathe(
          [s * 17.3, y, floor + 2.3],
          'z',
          [
            [1, -0.12],
            [1, 0.12],
          ],
          heat,
          { glow: 1.5, steps: 12 },
        );
      } else block(k, s * 17.3, y, floor, 2.1, 2.3, 2.3 + 1.6 * scatter(i, s), i % 2 ? slate : steel, near);
    }
    for (const e of sides) {
      k.tube([s * 18, e * 13, floor], [s * 18, e * 13, floor + 7.5], 0.12, steel, { sides: 5 });
      k.box(s * 17.7, e * 12.8, floor + 7.6, 1.1, 0.5, 0.3, white, 0, 2);
    }
  }
  // Three glazed decks on the control tower watch all four slips.
  k.lathe(
    [0, 11.4, floor],
    'z',
    [
      [1.5, 0, slate],
      [1.5, 0.4],
      [0.9, 0.9],
      [0.8, 5.2],
      [1.5, 5.5, pearl],
      [1.7, 5.6, glass, -1],
      [1.7, 6.1, pearl, 0],
      [1.45, 6.3],
      [1.55, 6.4],
      [1.75, 6.5, glass, -1],
      [1.75, 7, pearl, 0],
      [1.5, 7.2],
      [1.6, 7.3],
      [1.8, 7.4, glass, -1],
      [1.8, 7.9, pearl, 0],
      [1.4, 8.2],
      [0.6, 8.6, slate],
      [0, 8.7],
    ],
    slate,
    { cells: { u: 0.14, v: 0.16 }, steps: 20 },
  );
  k.tube([0, 11.4, floor + 8.6], [0, 11.4, floor + 9.5], 0.06, steel, { sides: 4 });
  k.dish([0, 11.4, floor + 9.4], [0.5, -0.6, 0.62], 0.8, 0.25, silver, slate);
  return k.geometry();
}

// The Falcon flight line, in its own frame: a ribbed vault over eighteen
// stands, the operations gallery at the back and the launch tunnel ahead.
export function flightLine() {
  const k = new StationKit();
  k.pod(0, 0, -0.17, 4.96, 5.76, 0.34, slate, { along: 'z', round: 0.1, bevel: 0.05 });
  k.box(0, 0, 0.01, 4.62, 5.6, 0.02, navy);
  for (const s of sides) {
    k.tube([s * 0.66, -5.65, 0.2], [s * 0.66, -2.61, 0.2], 0.06, navy, { sides: 6, caps: true });
    k.box(s * 0.66, -4.13, 0.275, 0.03, 3.04, 0.03, gold, 0, 1.1);
    for (let j = 0; j < 24; j++) {
      const y = -2.64 + j * 0.23;
      k.box(s * 0.27, y, 0.026, 0.42, 0.2, 0.012, slate);
      k.box(s * 0.435, y, 0.036, 0.057, 0.086, 0.012, j % 3 ? steel : gold);
    }
    k.box(s * 0.52, 0, 0.03, 0.025, 5.6, 0.02, gold, 0, 0.82);
    k.pod(s * 2.33, 0, 0.3, 0.2, 5.7, 0.62, slate, { round: 0.6 });
    for (let j = 0; j < 9; j++) {
      const y = -2.56 + j * 0.64;
      k.pod(s * 1.34, y, 0.064, 1.41, 0.57, 0.091, black, { along: 'z', round: 0.3, bevel: 0.014 });
      k.box(s * 1.34, y - 0.3, 0.1, 1.37, 0.026, 0.03, steel);
      k.box(s * 0.73, y, 0.045, 0.02, 0.28, 0.02, ice, 0, 1.3);
      k.box(s * 2.21, y, 0.34, 0.03, 0.083, 0.42, j % 3 ? ice : violet, 0, 1.57);
    }
    for (let j = 0; j < 5; j++) k.box(s * 0.4, -2.14 + j, 0.03, 0.06, 0.33, 0.02, ice, 0, 1.28);
    // Purlins follow the ribs and carry the stand lighting.
    for (const [x, z] of [
      [1.9, 1.24],
      [1.05, 1.43],
    ]) {
      k.tube([s * x, -2.8, z], [s * x, 2.7, z], 0.03, steel, { sides: 5 });
      k.box(s * x, -0.05, z - 0.045, 0.03, 5.3, 0.02, violet, 0, 1.9);
    }
    // Fuel bowsers wait between the stands and the wall.
    for (let j = 0; j < 4; j++)
      k.capsule([s * 2.13, -1.95 + j * 1.3, 0.075], 'y', 0.05, 0.3, j % 2 ? pearl : heat, { steps: 8 });
  }
  for (let i = 0; i < 9; i++)
    k.rail(arch(0, -2.7 + i * 0.66, 0, 2.38, 1.5, 14), [0, 1, 0], 0.07, 0.1, i % 4 ? steel : bronze);
  k.tube([0, -2.75, 1.5], [0, 2.7, 1.5], 0.035, bronze, { sides: 5 });
  for (const y of [-2.4, 1.94]) k.box(0, y, 1.4, 1.6, 0.05, 0.03, gold, 0, 0.7);
  for (let j = 0; j < 14; j++) k.box(0, -2.64 + j * 0.36, 0.028, 0.026, 0.16, 0.016, white, 0, 0.43);
  // The operations gallery closes the back of the deck, clear of the wings.
  block(k, 0, 2.9, -0.34, 4.5, 0.3, 1.34, slate, close);
  skyline(k, -0.3, 2.9, 1.015, 3.6, 0.26, 0.085, 5, fine);
  tower(k, 1.95, 2.9, 1.015, 0.13, 0.85, pearl, fine);
  // Seven guide frames and four stringers make the launch tunnel.
  const squash = 0.535 / 0.665;
  const from = k.count;
  for (let i = 0; i < 7; i++) {
    const y = -3.28 - i * 0.37;
    k.lathe([0, y, 0.22], 'y', loop(0.665, 0.045, 6), steel, { steps: 28, closed: true, crease: 4 });
    k.lathe([0, y - 0.03, 0.22], 'y', loop(0.612, 0.014, 4), i % 3 ? ice : gold, {
      glow: 1.75,
      steps: 28,
      closed: true,
      crease: 4,
    });
  }
  for (const a of [0.7, 2.44, 3.84, 5.58]) {
    const x = 0.665 * Math.cos(a),
      z = 0.22 + 0.665 * Math.sin(a);
    k.tube([x, -3.2, z], [x, -5.58, z], 0.014, slate, { sides: 4 });
  }
  k.warp(from, k.count, (x, y, z) => [x, y, 0.22 + (z - 0.22) * squash]);
  return k.geometry();
}

// What holds the flight line off the side of the dock island.
export function hangarSupports(bay: readonly [number, number, number], floor: number) {
  const k = new StationKit();
  const [x, y, z] = bay;
  k.pod(x, y, -6, 4.2, 5.2, 8.5, slate, { along: 'z', round: 0.5 });
  for (const e of sides) k.tube([x - 1.2, y + e * 1.6, -9.6], [18.2, y + e * 1.6, -15], 0.42, steel, { sides: 8 });
  k.lathe(
    [18.2, y, floor],
    'z',
    [
      [0.95, 0, slate],
      [0.95, 0.3],
      [0.72, 0.5, steel],
      [0.72, 0.7, glass, -1],
      [0.72, 2.6, steel, 0],
      [0.85, 2.75],
      [0.85, 2.95],
      [0.5, 3.15, slate],
      [0, 3.2],
    ],
    steel,
    { cells: { u: 0.14, v: 0.16 }, steps: 14 },
  );
  k.tube([18.2, y, z - 0.55], [x - 2.3, y, z - 0.55], 0.3, steel, { sides: 8 });
  return k.geometry();
}

// Power mains on the open rock. Four ring mains link the jump banks of
// each band and feeders run out to them from the portal. Both follow the
// edges of the rock mesh, so they never cut through it or float off it.
export function conduits(grid: Vec3[][], upper: boolean) {
  const k = new StationKit();
  const columns = grid[0].length - 1,
    first = upper ? 0 : columns / 2;
  const lift = ([x, y, z]: Vec3, h: number): P => {
    const l = Math.hypot(x, y, z);
    return [x * (1 + h / l), y * (1 + h / l), z * (1 + h / l)];
  };
  const site = (i: number) => first + ((i + 0.5) * columns) / 8;
  for (const row of [14, 31, 51, 74]) {
    const path: P[] = [];
    for (let c = site(0); c <= site(3); c++) {
      path.push(lift(grid[row][c], 0.5));
      if (c % 4 === 1) k.box(...lift(grid[row][c], 1.5), 0.9, 0.9, 0.9, ice, 0, 1.7);
    }
    k.pipe(path, 0.55, steel, { sides: 5 });
  }
  for (let i = 0; i < 4; i++) {
    const path: P[] = [];
    for (let row = 1; row <= 74; row++) {
      path.push(lift(grid[row][site(i)], 0.45));
      if (row % 4 === 2) k.box(...lift(grid[row][site(i)], 1.4), 0.8, 0.8, 0.8, gold, 0, 1.5);
    }
    k.pipe(path, 0.45, bronze, { sides: 5 });
  }
  return k.geometry();
}
