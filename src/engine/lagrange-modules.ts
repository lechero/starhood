import { TAU } from '../lib/astro/constants';
import { hasModule, type Port } from '../lib/flight/ship-stations';
import type { P, StationKit } from './station-kit';

// What people build where nothing pulls. A station round a world has to fit
// its orbit; at a balance point there is room, and no weight to carry, so these
// are wide, open and lashed together. They hang on the same service spine as
// every other station and keep off its first 150 units, which belong to the
// capture boom. The far view of each is in orbit-stations.ts.

const white = 0xe4edf6,
  alloy = 0xc4d1df,
  steel = 0x647b93,
  blue = 0x456182,
  dark = 0x1e2c43,
  rubber = 0x0c1727,
  ice = 0x71edff,
  amber = 0xff9942,
  warm = 0xffc98a,
  red = 0xff5448,
  green = 0x6aeda1,
  leaf = 0x229683,
  gold = 0xe0a83c,
  rust = 0x9a5b41,
  olive = 0x6f7d58;
// The station material draws these two blues as solar cells.
const cells = [0x29508e, 0x244481];
const sides = [-1, 1];
const decks = { u: 1.6, v: 1.2 };
const around = (r: number, a: number, y: number): P => [r * Math.cos(a), y, r * Math.sin(a)];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** The same scatter on every visit. */
const scatter = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

type Craft = 'freighter' | 'tanker' | 'liner' | 'tug' | 'hulk';
/** A ship that lies at a mooring, her bow along +Y (`way` 1) or -Y. */
function craft(k: StationKit, at: P, kind: Craft, way: 1 | -1, trim: number, size = 1) {
  const y = (d: number) => at[1] + d * way * size;
  const p = (x: number, d: number, z: number): P => [at[0] + x * size, y(d), at[2] + z * size];
  const pod = (d: number, w: number, tall: number, h: number, tone: number, x = 0, z = 0) =>
    k.pod(...p(x, d, z), w * size, tall * size, h * size, tone, { round: 0.55 });
  const lights = (d: number, w: number, h: number) =>
    k.box(...p(0, d, 0), w * size, 1.2 * size, h * size, warm, 0, 1.3);
  const bell = (x: number, d: number, r: number) => {
    const n = r * size;
    k.lathe(
      p(x, d, 0),
      [0, -way, 0],
      [
        [n * 0.45, 0, steel, 0],
        [n * 0.6, n * 0.5],
        [n, n * 1.5],
        [n * 0.9, n * 1.5, rubber, 0],
        [0, n * 0.4],
      ],
      steel,
      {
        steps: k.seg(10, 5),
      },
    );
  };
  const hull = (
    x: number,
    d: number,
    r: number,
    span: number,
    tone: number,
    o: { head?: number; cells?: typeof decks } = {},
  ) => k.capsule(p(x, d, 0), 'y', r * size, span * size, tone, o);
  if (kind === 'freighter') {
    k.tube(p(0, -17, 0), p(0, 15, 0), 1.5 * size, steel, { sides: 5 });
    for (let i = 0; i < 4; i++)
      for (const s of sides)
        k.box(
          ...p(s * 3.6, -9 + i * 6.6, 0),
          6 * size,
          5.8 * size,
          7.4 * size,
          [trim, alloy, blue, rust][(i + (s + 1)) % 4],
        );
    pod(18.5, 7, 8, 7, white);
    lights(20, 7.3, 5.4);
    pod(-17, 8, 6, 8, dark);
    bell(0, -20, 3.4);
  } else if (kind === 'tanker') {
    for (let i = 0; i < 3; i++) k.ball(...p(0, -9 + i * 10.4, 0), 5.7 * size, i === 1 ? trim : white);
    k.tube(p(0, -18, 0), p(0, 18, 0), 1.3 * size, steel, { sides: 5 });
    pod(19, 6, 6, 6, alloy);
    lights(20, 6.3, 4.4);
    bell(0, -17, 3.6);
  } else if (kind === 'liner') {
    hull(0, 0, 4.8, 40, white, { head: 1.5, cells: decks });
    k.collar(p(0, 4, 0), 'y', 4.8 * size, 1.3 * size, 0.5 * size, trim);
    for (const s of sides) {
      hull(s * 6.6, -11, 1.9, 14, dark, { head: 1 });
      bell(s * 6.6, -18, 2.2);
    }
  } else if (kind === 'tug') {
    pod(3, 9, 11, 9, trim);
    lights(6, 9.3, 6);
    for (const s of sides) {
      hull(s * 6.6, -3, 3, 13, alloy, { head: 0.7 });
      bell(s * 6.6, -9, 3.3);
    }
  } else {
    // Laid up: lamps out, sheeted down, waiting for an owner.
    hull(0, 0, 5.2, 36, olive, { head: 0.8 });
    for (const d of [-11, -4, 3, 10]) k.collar(p(0, d, 0), 'y', 5.2 * size, 0.7 * size, 0.5 * size, rubber);
    pod(14, 6, 7, 5, steel, 0, 4);
    bell(0, -18, 3);
  }
}

/** A mooring field: fingers off a long pier, and ships nose to tail along both faces. */
function moorings(port: Port, k: StationKit) {
  const trim = port.color;
  const first = 346,
    pitch = 92,
    fingers = 4;
  const end = first + pitch * (fingers - 1) + 30;
  k.truss([0, 300, 0], [0, end, 0], 24, steel, { bays: 15 });
  k.tube([0, 296, 0], [0, end + 4, 0], 7.5, alloy, { sides: k.seg(14), caps: true });
  k.ball(0, end + 12, 0, 9, trim);
  k.tube([0, end + 18, 0], [0, end + 50, 0], 1.4, white, { sides: 5, r2: 0.5 });
  k.ball(0, end + 51, 0, 3, red, 2);
  const kinds: Craft[] = ['freighter', 'tanker', 'hulk', 'freighter', 'liner', 'tug'];
  for (let i = 0; i < fingers; i++) {
    const y = first + i * pitch;
    k.pod(0, y, 0, 34, 20, 34, i % 2 ? white : trim, { round: 0.35 });
    k.box(0, y + 10.6, 0, 24, 1, 24, ice, 0, 0.9);
    for (const s of sides) {
      k.truss([s * 14, y, 0], [s * 196, y, 0], 9, blue, { bays: 13 });
      k.tube([s * 14, y, 0], [s * 198, y, 0], 2.2, white, { sides: 6, caps: true });
      k.ball(s * 201, y, 0, 2.6, s > 0 ? green : red, 2);
      for (let j = 0; j < 3; j++) {
        const x = s * (60 + j * 56);
        for (const face of sides) {
          const n = i * 16 + j * 4 + (s + 1) + (face + 1) / 2;
          const taken = scatter(n + port.slot! * 7.3) < 0.66;
          const z = face * 23;
          // Two fenders and a lamp: red for taken, green for free.
          for (const e of sides) k.tube([x + e * 6, y, face * 3], [x + e * 6, y, face * 12], 0.9, alloy, { sides: 4 });
          k.box(x, y, face * 12.4, 17, 3, 1.4, dark);
          k.ball(x + 11, y, face * 13, 1.6, taken ? red : green, 1.9);
          if (!taken) continue;
          const kind = kinds[Math.floor(scatter(n * 3.1 + 2) * kinds.length)];
          craft(
            k,
            [x, y + (scatter(n + 40) - 0.5) * 8, z],
            kind,
            scatter(n + 9) > 0.3 ? 1 : -1,
            scatter(n + 5) > 0.5 ? trim : rust,
            1.55,
          );
        }
      }
    }
  }
}

/** Six cryogenic spheres on a manifold, with fuelling booms and hose reels. */
function spheres(port: Port, k: StationKit) {
  const trim = port.color;
  k.tube([0, 300, 0], [0, 640, 0], 11, alloy, { sides: k.seg(16) });
  k.truss([0, 300, 0], [0, 640, 0], 30, steel, { bays: 11 });
  for (let layer = 0; layer < 2; layer++) {
    const y = 398 + layer * 138;
    k.hoop(33, y, 5, blue);
    for (let i = 0; i < 3; i++) {
      const a = (TAU * (i + layer * 0.5)) / 3 + 0.3;
      const c = around(104, a, y);
      k.tube(around(14, a, y), around(56, a, y), 6.5, blue, { sides: k.seg(10) });
      // Foil over frost: a white ball between two belts, caged in hoops.
      k.ball(c[0], c[1], c[2], 55, white);
      k.lathe(
        c,
        'y',
        [
          [55.3, -7],
          [56.4, -6],
          [56.4, 6],
          [55.3, 7],
        ],
        trim,
      );
      for (const d of [-34, 34]) k.collar(add(c, [0, d, 0]), 'y', Math.sqrt(55 ** 2 - d ** 2), 1.6, 1.2, steel);
      for (let m = 0; m < 4; m++) {
        const t = (Math.PI * m) / 4;
        const ring = Array.from({ length: k.seg(28, 12) }, (_, j, r = (TAU * j) / k.seg(28, 12)): P =>
          add(c, [56 * Math.sin(r) * Math.cos(t), 56 * Math.cos(r), 56 * Math.sin(r) * Math.sin(t)]),
        );
        k.pipe(ring, 0.7, alloy, { sides: 3, closed: true });
      }
      for (const d of sides) {
        k.pod(c[0], y + d * 57, c[2], 15, 7, 15, dark, { round: 0.6 });
        k.ball(c[0], y + d * 61.5, c[2], 2.2, d > 0 ? red : ice, 1.9);
      }
      k.pipe(
        [around(16, a + 0.22, y - 20), around(40, a + 0.3, y - 30), around(74, a + 0.22, y - 44), add(c, [0, -58, 0])],
        2,
        warm,
        { sides: 5 },
      );
    }
  }
  // Four booms reach back towards the visitor with a hose and a drogue each.
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4 + TAU / 8;
    const root = around(36, a, 292),
      elbow = around(140, a, 292),
      tip = around(140, a, 196);
    k.truss(root, elbow, 10, amber, { bays: 7 });
    k.truss(elbow, tip, 8, amber, { bays: 7 });
    k.pod(elbow[0], elbow[1], elbow[2], 15, 15, 15, dark, { angle: a, round: 0.5 });
    k.lathe(
      around(140, a, 196),
      [0, -1, 0],
      [
        [4, 0, steel, 0],
        [5, 5],
        [11, 17, white, 0],
        [12, 18],
        [9.5, 17, ice, 1.1],
        [3, 6],
      ],
      steel,
    );
    k.pipe([around(44, a, 286), around(74, a, 276), around(108, a, 279), around(134, a, 286)], 1.6, rubber, {
      sides: 5,
    });
    k.ball(tip[0], tip[1] + 6, tip[2], 2.4, i % 2 ? green : red, 2);
    k.lathe(
      around(88, a, 303),
      [-Math.sin(a), 0, Math.cos(a)],
      [
        [0, -8],
        [13, -8],
        [13, -6],
        [7, -5, warm, 0],
        [7, 5],
        [13, 6, steel, 0],
        [13, 8],
        [0, 8],
      ],
      steel,
    );
  }
}

/** A stack of foil between the tanks and the Sun, with cells on its bright side. */
function parasol(port: Port, k: StationKit) {
  const y = 668;
  k.tube([0, 636, 0], [0, y + 34, 0], 7, white, { sides: k.seg(12), caps: true });
  const tones = [0xbfc7dd, 0xa995c8, 0xc79ab4, gold];
  for (let i = 0; i < 4; i++) {
    const r = 168 + i * 11,
      d = y + i * 8;
    k.lathe(
      [0, 0, 0],
      'y',
      [
        [9, d + 5, tones[i], 0],
        [r * 0.55, d + 1.4],
        [r, d],
      ],
      tones[i],
      { steps: 12, crease: 4 },
    );
    k.hoop(r, d, 1, alloy, 0, 4);
  }
  for (let i = 0; i < 12; i++) {
    const a = (TAU * (i + 0.5)) / 12;
    k.tube(around(8, a, y + 33), around(201, a, y + 25), 1.3, steel, { sides: 4 });
    if (i % 2) k.ball(...around(203, a, y + 25), 2.4, amber, 1.8);
    for (let j = 0; j < 3; j++) {
      const r = 72 + j * 43,
        w = r * 0.37;
      const c = around(r, a, y + 36);
      k.box(c[0], c[1], c[2], 38, 1.2, w, cells[(i + j) % 2], a);
      k.box(c[0], c[1] - 1, c[2], 40, 0.7, w + 2, steel, a);
    }
  }
  k.ball(0, y + 40, 0, 8, port.color);
  k.ball(0, y + 50, 0, 3, red, 2);
}

// Half beam and half depth of the ship in the frame, bow at the far end.
const lines = [
  [352, 30, 24],
  [372, 38, 30],
  [430, 43, 33],
  [500, 42, 32],
  [560, 36, 27],
  [606, 24, 18],
  [640, 9, 7],
  [650, 2, 2],
];
function beam(y: number) {
  const i = Math.max(
    1,
    lines.findIndex((l) => l[0] >= y),
  );
  const [a, b] = [lines[i - 1], lines[i]];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** An open hexagon of girders round a hull too big to have been launched from anywhere. */
function frame(port: Port, k: StationKit) {
  const trim = port.color;
  const R = 158;
  const posts = Array.from({ length: 6 }, (_, i) => (TAU * i) / 6);
  const rings = [338, 438, 538, 638];
  k.tube([0, 300, 0], [0, 346, 0], 12, alloy, { sides: k.seg(14), caps: true });
  for (const a of posts) {
    k.truss(around(34, a, 306), around(R, a, 338), 12, steel, { bays: 8 });
    k.truss(around(R, a, 326), around(R, a, 652), 15, blue, { bays: 16 });
    k.tube(around(R + 9, a, 330), around(R + 9, a, 648), 1.8, amber, { sides: 5 });
    k.ball(...around(R, a, 660), 3.2, red, 2);
    k.pod(...around(R, a, 655), 20, 7, 20, trim, { angle: a, round: 0.5 });
  }
  rings.forEach((y, j) => {
    posts.forEach((a, i) => {
      const b = posts[(i + 1) % 6];
      k.truss(around(R, a, y), around(R, b, y), 11, j % 2 ? alloy : steel, { bays: 10 });
      k.pod(...around(R, a, y), 24, 20, 24, j % 2 ? white : trim, { angle: a, round: 0.5 });
      // Floodlights face inwards from the middle of every girder.
      const m = (a + (i === 5 ? b + TAU : b)) / 2,
        inner = R * Math.cos(TAU / 12) - 8;
      k.box(...around(inner, m, y), 3, 5, 26, warm, m, 1.5);
      k.pod(...around(inner + 5, m, y), 6, 8, 32, dark, { angle: m, round: 0.4 });
    });
    // Three steadying arms a ring hold the hull off the steel.
    if (j === 3) return;
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3 + (j % 2 ? TAU / 6 : 0);
      const [w, h] = beam(y + 14);
      const touch: P = [w * 1.02 * Math.cos(a), y + 14, h * 1.02 * Math.sin(a)];
      k.tube(around(R - 8, a, y), touch, 2.6, amber, { sides: 6 });
      k.ball(...touch, 5, dark);
    }
  });
  const hull = (y: number, grow = 0): P[] => {
    const [w, h] = beam(y);
    const n = k.seg(24, 12);
    return Array.from({ length: n }, (_, i): P => {
      const t = (TAU * i) / n,
        c = Math.cos(t),
        s = Math.sin(t);
      return [(w + grow) * Math.sign(c) * Math.abs(c) ** 0.72, y, (h + grow) * Math.sign(s) * Math.abs(s) ** 0.85];
    });
  };
  // Plated from the stern to midships; from there on only her ribs stand.
  const closed = 486;
  const skin: P[][] = [];
  for (let y = 352; y <= closed; y += 9.57) skin.push(hull(y));
  for (let j = 1; j < skin.length; j++)
    k.patch([skin[j - 1], skin[j]], [white, alloy, white, steel, alloy][j % 5], 0, true);
  k.fan(skin[0], dark);
  k.pipe(hull(closed, 1), 1.3, trim, { sides: 4, closed: true });
  k.pipe(hull(412, 0.8), 1.1, trim, { sides: 4, closed: true });
  for (let y = closed + 10; y < 648; y += 10)
    k.pipe(hull(y), 1.1, Math.round(y / 10) % 3 ? steel : alloy, { sides: 3, closed: true });
  const along = Array.from({ length: 15 }, (_, i) => closed + i * 11.4);
  for (const t of [0.4, 1.15, 1.99, 2.74, 3.54, 4.29, 5.13, 5.88]) {
    const c = Math.cos(t),
      s = Math.sin(t);
    k.pipe(
      along.map((y): P => {
        const [w, h] = beam(y);
        return [w * Math.sign(c) * Math.abs(c) ** 0.72, y, h * Math.sign(s) * Math.abs(s) ** 0.85];
      }),
      0.9,
      alloy,
      { sides: 3 },
    );
  }
  // Decks and tanks still open to space.
  k.capsule([0, 540, 0], 'y', 15, 74, alloy, { head: 0.7 });
  for (const s of sides) k.capsule([s * 21, 528, 0], 'y', 7, 50, amber, { head: 0.8 });
  for (const s of sides)
    for (const e of sides)
      k.lathe(
        [s * 16, 352, e * 12],
        [0, -1, 0],
        [
          [6, 0, steel, 0],
          [7, 4],
          [12, 16],
          [11, 16, ice, 0.9],
          [5, 3],
        ],
        steel,
      );
  // The travelling bridge, its two hoists, and a plate on its way in.
  k.truss([-R + 14, 585, 78], [R - 14, 585, 78], 12, amber, { bays: 18 });
  for (const s of sides) {
    k.pod(s * 52, 585, 71, 20, 18, 14, dark, { round: 0.5 });
    for (const e of sides) k.tube([s * 52 + e * 5, 585, 64], [s * 52 + e * 9, 585, 40], 0.5, alloy, { sides: 3 });
    k.box(s * 52, 585, 39, 27, 22, 1.6, s > 0 ? white : trim);
    k.pod(s * 84, 470 + s * 30, 78, 10, 12, 10, trim, { round: 0.6 });
    k.box(s * 84, 476 + s * 30, 78, 10.3, 1.4, 6, warm, 0, 1.5);
  }
  for (let i = 0; i < 6; i++) k.box(0, 352 + i * 5, -R - 22, 62 - (i % 3) * 7, 3, 40, [steel, white, blue][i % 3]);
  k.truss([0, 362, -R + 4], [0, 362, -R - 44], 9, steel, { bays: 4 });
}

/** A wheel a mile across, with its farms under glass on the inside of the rim. */
function torus(port: Port, k: StationKit) {
  const trim = port.color;
  const y = 430,
    R = 176,
    r = 27;
  const at = (grow: number, a: number): number[] => [R + (r + grow) * Math.cos(a), y + (r + grow) * Math.sin(a)];
  const arc = (from: number, to: number, n: number, grow = 0) =>
    Array.from({ length: n + 1 }, (_, i) => at(grow, from + ((to - from) * i) / n));
  const sectors = 18;
  const span = TAU / sectors;
  for (let i = 0; i < sectors; i++) {
    const o = { start: i * span, sweep: span, steps: k.seg(7, 3), crease: 4 };
    const plate = i % 3 === 1 ? trim : i % 2 ? white : alloy;
    // The floor faces out, the two walls carry windows, the roof is a garden.
    k.lathe([0, 0, 0], 'y', arc(-1.05, 1.05, 8), plate, o);
    for (const s of sides) {
      const wall = arc(s * 1.05, s * 1.95, 3);
      k.lathe([0, 0, 0], 'y', s > 0 ? wall : wall.reverse(), plate, { ...o, glow: -1, cells: decks });
    }
    k.lathe([0, 0, 0], 'y', arc(1.95, TAU - 1.95, 8), i % 3 ? leaf : 0x3c8fb0, { ...o, glow: i % 3 ? 0.5 : 0.36 });
    k.lathe([0, 0, 0], 'y', arc(0, TAU, k.seg(20, 10), 1.6), i % 3 ? steel : dark, {
      start: i * span - 0.011,
      sweep: 0.022,
      steps: 1,
      crease: 4,
    });
  }
  // Slag ballast on the outside takes the radiation. It does not turn with the rest.
  for (const d of [-15, 15]) k.hoop(R + r + 8, y + d, 5, dark, 0, 6);
  k.hoop(R + r + 9, y, 4, steel, 0, 6);
  k.hoop(R - r - 2, y, 0.9, ice, 1.5, 5);
  k.lathe(
    [0, 0, 0],
    'y',
    [
      [16, 318, steel, 0],
      [26, 330],
      [40, 352, white, 0],
      [40, 376, white, -1],
      [40, 478, white, 0],
      [40, 500],
      [28, 520, trim, 0],
      [17, 530],
      [17, 560, alloy, 0],
      [0, 562],
    ],
    white,
    { cells: decks },
  );
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    k.tube(around(38, a, y), around(R - r + 1, a, y), 7.6, i % 2 ? alloy : white, { sides: k.seg(12) });
    for (const d of sides) k.tube(around(39, a, y + d * 62), around(R - r + 4, a, y + d * 16), 1, steel, { sides: 4 });
    const lift = around(58 + 22 * (i % 3), a, y);
    k.capsule(lift, [Math.cos(a), 0, Math.sin(a)], 9.6, 20, trim, { head: 0.7 });
    k.ball(...around(R + r + 15, a, y), 2.8, red, 2);
  }
}

/** The mirror that throws daylight down into the wheel. */
function mirror(port: Port, k: StationKit) {
  const tilt: P = [0.34, -0.94, 0];
  const centre: P = [-34, 652, 0];
  const R = 138;
  const rise = (r: number) => 15 * (r / R) ** 2;
  // Panes of film in three rings, drawn tight on a light frame.
  const panes = 24;
  for (let i = 0; i < panes; i++)
    [30, 66, 102].forEach((r, j) => {
      const pane = (i + j) % 2 ? 0xcfe6ff : 0xaccbee;
      k.lathe(
        centre,
        tilt,
        [
          [r, rise(r)],
          [r + 34, rise(r + 34)],
        ],
        pane,
        { start: (TAU * i) / panes + 0.006, sweep: TAU / panes - 0.012, steps: 2, glow: 0.3 },
      );
    });
  k.lathe(
    centre,
    tilt,
    [
      [0, 2, dark, 0],
      [28, 2],
      [29, 0, steel, 0],
      [28, -5],
      [0, -7],
    ],
    steel,
  );
  for (const r of [66, 102, R])
    k.lathe(
      centre,
      tilt,
      [
        [r, rise(r) - 1],
        [r + 1.6, rise(r) - 2.6],
        [r, rise(r) - 4.4],
        [r - 1.6, rise(r) - 2.6],
      ],
      alloy,
      { closed: true, crease: 2 },
    );
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + 0.5;
    k.truss(around(15, a, 556), add(centre, [20 * Math.cos(a), 2 + 7 * Math.cos(a), 20 * Math.sin(a)]), 7, steel, {
      bays: 8,
    });
  }
  for (const s of sides)
    for (let j = 0; j < 4; j++) {
      const x = s * (62 + j * 30);
      k.box(x, 543, 0, 27, 1.2, 84, cells[j % 2]);
      k.box(x, 542, 0, 28.6, 0.7, 86, steel);
      if (!j) k.tube([s * 16, 543, 0], [s * 168, 543, 0], 2.6, alloy, { sides: 6, caps: true });
    }
  k.ball(centre[0], centre[1] + 14, 0, 4, port.color, 1.4);
}

/** Five sheets of foil, as on the first telescope out here, only the size of a town. */
function shield(port: Port, k: StationKit) {
  const outline: [number, number][] = [
    [0, 214],
    [92, 120],
    [104, -36],
    [66, -150],
    [0, -196],
    [-66, -150],
    [-104, -36],
    [-92, 120],
  ];
  const tones = [0xd6a8c8, 0xbb9ad4, 0x9f97d8, 0x92a8dc, 0xb8c6df];
  k.tube([0, 300, 0], [0, 420, 0], 13, alloy, { sides: k.seg(14), caps: true });
  tones.forEach((tone, i) => {
    const y = 326 + i * 11,
      grow = 1 - i * 0.035;
    const edge = outline.map(([x, z]): P => [x * grow, y + Math.abs(z) * 0.05, z * grow]);
    // Taut between the booms: the middle of every sheet sags a little.
    k.patch(
      [
        edge.map(([x, , z]): P => [x * 0.1, y - 6, z * 0.06]),
        edge.map(([x, yy, z]): P => [x * 0.55, yy - 4.4, z * 0.55]),
        edge,
      ],
      tone,
      0,
      true,
    );
    k.pipe(edge, 0.9, i ? alloy : gold, { sides: 3, closed: true });
  });
  outline.forEach(([x, z], i) => {
    k.tube([x * 0.1, 320, z * 0.07], [x * 1.03, 332 + Math.abs(z) * 0.05, z * 1.03], 2.2, steel, { sides: 5 });
    k.tube([x * 1.02, 327 + Math.abs(z) * 0.05, z * 1.02], [x * 0.9, 377 + Math.abs(z) * 0.05, z * 0.9], 1.1, alloy, {
      sides: 4,
    });
    k.ball(x * 1.03, 332 + Math.abs(z) * 0.05, z * 1.03, 2.8, i % 2 ? red : amber, 1.9);
  });
  // The warm side: cells, radiators and the crew drum.
  for (const s of sides) for (let j = 0; j < 3; j++) k.box(s * 66, 309, -60 + j * 42, 54, 1.2, 38, cells[j % 2]);
  k.capsule([0, 308, 66], 'x', 14, 62, white, { head: 0.7, cells: decks });
  k.capsule([0, 308, -82], 'x', 12, 48, port.color, { head: 0.7 });
}

/** The cold side: a mirror of gilded hexagons and the dishes that talk past the Moon. */
function eye(port: Port, k: StationKit) {
  const size = 17.4,
    y = 478;
  k.pod(0, 424, 0, 52, 26, 40, dark, { round: 0.4 });
  for (const s of sides) k.truss([s * 20, 434, 0], [s * 44, 470, 0], 7, steel, { bays: 4 });
  const sag = (x: number, z: number) => y + (x * x + z * z) * 0.0021;
  for (let q = -3; q <= 3; q++)
    for (let r = -3; r <= 3; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (!ring || ring > 3) continue;
      const x = size * 1.77 * (q + r / 2),
        z = size * 1.53 * r;
      const corner = (grow: number, lower: number) =>
        Array.from({ length: 6 }, (_, i): P => {
          const a = (TAU * (i + 0.5)) / 6;
          const px = x + size * grow * Math.cos(a),
            pz = z + size * grow * Math.sin(a);
          return [px, sag(px, pz) - lower, pz];
        });
      k.fan(corner(0.97, 0), gold, 0.16);
      k.patch([corner(0.97, 0), corner(0.9, 4)], steel, 0, true);
      k.fan(corner(0.9, 4), dark);
    }
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + TAU / 12;
    k.tube(around(88, a, sag(88, 0)), around(5, a, 606), 1.5, alloy, { sides: 5 });
  }
  k.dish([0, 610, 0], [0, -1, 0], 14, 3, gold, steel);
  k.ball(0, 616, 0, 4, ice, 1.7);
  k.tube([0, 470, 0], [0, 505, 0], 9, rubber, { sides: k.seg(12), r2: 5 });
  for (const s of sides) {
    const foot: P = [s * 46, 420, 86],
      head: P = [s * 74, 452, 128];
    k.truss([s * 22, 420, 14], foot, 6, steel, { bays: 6 });
    k.tube(foot, head, 2.2, alloy, { sides: 6 });
    k.dish(head, [s * 0.45, 0.5, 0.75], 29, 8, white, port.color);
    k.ball(head[0] + s * 8, head[1] + 9, head[2] + 14, 2.2, amber, 1.9);
  }
}

/** Old hulls lashed side by side until they were a town. */
function raft(port: Port, k: StationKit) {
  const pitch = 47;
  const paints = [rust, olive, alloy, blue, 0xa88a52, white, steel, port.color, 0x7c4f63];
  const spots: [number, number][] = [];
  for (let q = -2; q <= 2; q++)
    for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) spots.push([pitch * (q + r / 2), pitch * 0.866 * r]);
  const tops = new Map<string, number>();
  k.tube([0, 296, 0], [0, 350, 0], 12, alloy, { sides: k.seg(12) });
  spots.forEach(([x, z], i) => {
    const s = (n: number) => scatter(i * 9.7 + n + port.slot! * 31);
    const r = 15 + 6 * s(1),
      span = 130 + 120 * s(2);
    const y = 462 + (s(3) - 0.5) * 70;
    const paint = paints[Math.floor(s(4) * paints.length)],
      patch = paints[Math.floor(s(5) * paints.length)];
    tops.set(x + '/' + z, y + span / 2);
    if (s(6) < 0.26) {
      // A tank string, cut from some tanker and filled with something else.
      const n = Math.max(3, Math.round(span / (r * 1.9)));
      for (let j = 0; j < n; j++) k.ball(x, y - span / 2 + ((j + 0.5) * span) / n, z, r * 1.04, j % 3 ? paint : patch);
      k.tube([x, y - span / 2, z], [x, y + span / 2, z], 3.4, steel, { sides: 6, caps: true });
    } else {
      k.capsule([x, y, z], 'y', r, span, paint, { head: 0.5 + 0.7 * s(7), ...(s(8) > 0.35 && { cells: decks }) });
      // Plates of another ship over what wore out.
      const from = TAU * s(9);
      k.lathe(
        [x, 0, z],
        'y',
        [
          [r + 0.9, y - span * 0.28],
          [r + 0.9, y - span * 0.28 + 26 + 30 * s(10)],
        ],
        patch,
        { start: from, sweep: 1.5 + 1.4 * s(11) },
      );
      for (const d of [-0.34, 0.02, 0.33]) k.collar([x, y + span * d, z], 'y', r, 2, 1.1, d ? dark : patch);
    }
    if (s(12) > 0.5) {
      k.lathe(
        [x, y - span / 2, z],
        [0, -1, 0],
        [
          [r * 0.4, -2, steel, 0],
          [r * 0.5, 4],
          [r * 0.85, 17],
          [r * 0.75, 17, rubber, 0],
          [r * 0.3, 3],
        ],
        steel,
      );
    } else k.ball(x, y - span / 2 - 3, z, 2.2, warm, 1.7);
    k.ball(x, y + span / 2 + 2, z, 2, i % 3 ? warm : red, 1.8);
    // What grew on top: a dome, a mast or a dish.
    if (s(13) < 0.3) {
      k.ball(x, y + span / 2 - 1, z, r * 0.72, leaf, 0.42);
    } else if (s(13) < 0.62) {
      k.tube([x, y + span / 2, z], [x + 3, y + span / 2 + 34 + 24 * s(14), z], 0.9, alloy, { sides: 4, r2: 0.3 });
    } else k.dish([x, y + span / 2 + 7, z], [s(15) - 0.5, 1, s(16) - 0.5], 11, 3.4, white, patch);
  });
  // Gangways between neighbours, and strings of lamps over the gaps.
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) {
      const [a, b] = [spots[i], spots[j]];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > pitch * 1.1) continue;
      const y = 410 + 110 * scatter(i * 3.7 + j * 1.9);
      k.tube([a[0], y, a[1]], [b[0], y, b[1]], 4.2, scatter(i + j) > 0.5 ? steel : amber, { sides: k.seg(8) });
      if ((i + j) % 3) continue;
      const at = (q: [number, number]): P => [q[0], tops.get(q[0] + '/' + q[1])! + 1, q[1]];
      const from = at(a),
        to = at(b);
      for (let n = 1; n < 5; n++) {
        const t = n / 5;
        k.ball(
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t - 14 * t * (1 - t),
          from[2] + (to[2] - from[2]) * t,
          1.2,
          warm,
          1.9,
        );
      }
    }
  // One of them still flies: the tender, on her own boom.
  k.truss([pitch * 2 + 14, 470, 0], [pitch * 2 + 74, 470, 0], 7, steel, { bays: 6 });
  craft(k, [pitch * 2 + 84, 470, 0], 'tug', 1, port.color);
  k.hoop(pitch * 2.52, 452, 2.4, blue, 0, 5);
  k.hoop(pitch * 2.52, 500, 1.6, warm, 0.5, 5);
}

/** A survey buoy in metres, and nothing else: a drum with its clock and batteries, four solar leaves, a dish that
 * talks to Ceres and a lamp on a mast. One short probe holds a ship by her rail. */
export function surveyBuoy(port: Port, k: StationKit) {
  const trim = port.color, drum = 74;
  // The probe: a soft collar on the rail, two telescoping stages, and a shoulder under the drum.
  k.lathe([0, 0, 0], 'y', [
    [0, 21, white, 0], [3.4, 21], [4.2, 22], [4.2, 24, green, 1.6], [4.2, 25.4, steel, 0], [2.6, 27],
    [2.6, 44, steel], [3.5, 45, trim], [3.5, 47], [3.5, 62, white], [7.4, 69, steel], [7.4, drum],
  ], white);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3;
    k.tube(around(3.9, a, 29), around(9.4, a, drum + 2), 0.5, steel, { sides: 5 });
  }
  k.lathe([0, 0, 0], 'y', [[0, drum, white, 0], [8, drum], [10, drum + 2], [10, drum + 9, trim, 0], [10, drum + 12], [10, drum + 33, white, 0], [8, drum + 36], [0, drum + 36]], white);
  for (const y of [drum + 5, drum + 24]) k.collar([0, y, 0], 'y', 10, 1.2, 0.7, steel);
  for (let i = 0; i < 4; i++) {
    // Tanks of cold gas: the buoy pushes itself back a hand's breadth a day.
    const a = (TAU * (i + 0.5)) / 4, [x, , z] = around(13, a, 0);
    k.ball(x, drum + 17, z, 3.9, i % 2 ? gold : alloy);
    k.tube(around(10, a, drum + 17), around(13, a, drum + 17), 0.7, steel, { sides: 5 });
    // The leaves stand between them.
    const b = (TAU * i) / 4, out = around(1, b, 0);
    k.truss(around(10, b, drum + 28), around(50, b, drum + 28), 2, steel, { bays: 8 });
    for (let j = 0; j < 3; j++) {
      const at = around(21 + j * 12, b, 0);
      k.plate([at[0] - out[0] * 5.4, drum + 21, at[2] - out[2] * 5.4], [out[0] * 10.8, 0, out[2] * 10.8], [0, 14, 0], cells[j % 2]);
    }
    k.ball(...around(51, b, drum + 28), 0.9, i % 2 ? red : green, 2.2);
  }
  k.truss([0, drum + 36, 0], [0, drum + 78, 0], 3.6, steel, { bays: 9 });
  k.dish([0, drum + 57, 5.6], [0, 0.35, 0.94], 10.5, 3, white, steel);
  k.tube([0, drum + 57, 0], [0, drum + 57, 5.6], 1, steel, { sides: 6 });
  k.hoop(4.2, drum + 79, 0.7, trim, 0.6, 6);
  k.ball(0, drum + 84, 0, 4.2, warm, 2.6);
  k.tube([0, drum + 88, 0], [0, drum + 102, 0], 0.4, white, { sides: 5, r2: 0.2 });
  k.ball(0, drum + 102.6, 0, 1.1, red, 2.2);
}

export function attachLagrangeModules(port: Port, k: StationKit) {
  if (hasModule(port, 'moorings')) moorings(port, k);
  if (hasModule(port, 'spheres')) spheres(port, k);
  if (hasModule(port, 'parasol')) parasol(port, k);
  if (hasModule(port, 'frame')) frame(port, k);
  if (hasModule(port, 'torus')) torus(port, k);
  if (hasModule(port, 'mirror')) mirror(port, k);
  if (hasModule(port, 'shield')) shield(port, k);
  if (hasModule(port, 'eye')) eye(port, k);
  if (hasModule(port, 'raft')) raft(port, k);
}
