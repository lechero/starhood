import type { Vec3 } from '../../../lib/astro/kepler';
import { black, blue, gunmetal, HullBuilder, ice, iron, navy, slate, steel, zinc } from '../../aurora/mesh';
import { sides } from '../../aurora/shell';
import { block, body, coarse, level, spin } from '../../aurora/surfaces';
import { gunLength } from '../../fleet-arsenal';
import { ease } from '../../jung/kit';
import { shutDoors } from '../bay-kit';
import {
  type BentRib,
  bentWing,
  blendedSkin,
  clamp,
  crest,
  drawnIn,
  emitter,
  facet,
  facing,
  fan,
  footing,
  mix,
  part,
  type Plan,
  plate,
  roundel,
  scribe,
  sheet,
  type Side,
  skinOver,
  smax,
  smin,
  smooth,
  stationsThrough,
  turned,
  well,
} from '../blended-hull';
import {
  afar,
  ballMount,
  cockpit,
  cutForLeg,
  four,
  leg,
  legDoors,
  mirrored,
  stripes,
  tub,
  type Canopy,
  type Leg,
} from '../falcon-parts';
import { superFalcon } from '../plans/super-falcon';
import type { HullOptions } from '../types';

// The Super Falcon, in meters. No drawing of her is known, so she is ours: the
// next craft from the yard that built the Falcon. She keeps the blended delta,
// the black leading edge, the wingtips that bend down and the ball turret. The
// one engine on the spine has become two with the field coil between them, the
// delta breaks at a second angle, and cannons lie in the break.

export const superFalconPlan = {
  nose: 12.5,
  rim: -11.6,
  root: [7.2, 1.72] as Plan,
  kink: [1.6, 3.55] as Plan,
  tipLead: [-5, 9.6] as Plan,
  tipTrail: [-8.2, 9.6] as Plan,
  flap: [-8.9, 6.7] as Plan,
  stern: [-11.35, 3.7] as Plan,
  seam: 9.25,
  edge: 0.1,
};
const P = superFalconPlan;
const across = ([x0, y0]: Plan, [x1, y1]: Plan, y: number) => x0 + ((y - y0) * (x1 - x0)) / (y1 - y0);
const through = ([x0, y0]: Plan, [x1, y1]: Plan, x: number) => y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);

const noseHalf = [
  [7.2, 1.72],
  [8.6, 1.26],
  [10, 0.8],
  [11.2, 0.42],
  [11.9, 0.21],
  [12.3, 0.09],
  [12.45, 0.04],
  [12.5, 0.01],
];
/** The leading edge: steep along the strake, then out along the wing. */
const lead = (y: number) => smax(across(P.root, P.kink, y), across(P.kink, P.tipLead, y), 1.1);
const trail = (y: number) => (y > P.flap[1] ? across(P.flap, P.tipTrail, y) : across(P.stern, P.flap, y));
const half = (x: number) => {
  if (x > P.root[0]) return ease(noseHalf, x)[1];
  if (x < P.stern[0]) return P.stern[1];
  const after = x < P.flap[0] ? through(P.stern, P.flap, x) : x < P.tipTrail[0] ? through(P.flap, P.tipTrail, x) : 99;
  let lo = 1,
    hi = 12;
  for (let i = 0; i < 36; i++) {
    const y = (lo + hi) / 2;
    if (lead(y) > x) lo = y;
    else hi = y;
  }
  return Math.min(P.seam, lo, after);
};

// Station, then the crown of the roof, how it falls off outboard, the top of
// the spine and its half width, the belly, and where the belly turns up.
const lines = [
  [-11.6, 0.98, 0.17, 0.98, 0.8, -0.95, 3.1],
  [-10.6, 1.12, 0.18, 1.12, 0.8, -1.12, 3.1],
  [-9.2, 1.3, 0.22, 1.3, 0.8, -1.24, 3],
  [-5, 1.46, 0.28, 1.46, 0.8, -1.24, 3],
  [-1, 1.5, 0.33, 1.62, 0.84, -1.24, 2.95],
  [0.2, 1.48, 0.35, 1.76, 0.88, -1.2, 2.7],
  [2.4, 1.42, 0.39, 1.98, 0.92, -1.2, 2.5],
  [4.9, 1.26, 0.46, 1.96, 0.94, -1.2, 2.06],
  [6.6, 1.08, 0.53, 1.68, 0.9, -1.04, 1.5],
  [8.5, 0.82, 0.6, 1.2, 0.74, -0.8, 1],
  [10, 0.58, 0.62, 0.78, 0.52, -0.58, 0.64],
  [11.2, 0.38, 0.6, 0.43, 0.3, -0.36, 0.34],
  [11.9, 0.26, 0.5, 0.27, 0.18, -0.19, 0.18],
  [12.3, 0.17, 0.4, 0.17, 0.1, -0.04, 0.1],
  [12.5, 0.1, 0.4, 0.1, 0.1, 0.08, 0.1],
];
const line = (x: number) => ease(lines, clamp(x, P.rim, P.nose));
const brow = [
  [-11.6, 0.15],
  [1, 0.15],
  [5, 0.17],
  [7.2, 0.21],
  [9.5, 0.22],
  [11.2, 0.16],
  [12, 0.09],
  [12.5, 0.01],
];
const wingAt = (x: number, y: number) => {
  const off = Math.max(Math.abs(y), P.root[1]),
    c = clamp((lead(off) - x) / (lead(off) - trail(off)));
  return { c, edge: mix(ease(brow, clamp(x, P.rim, P.nose))[1], 0.04, c ** 0.7), out: clamp((off - 2.5) / 6.75) };
};
const camber = (c: number) => 1.98 * c ** 0.85 * (1 - c) ** 1.15 * (1 + 0.25 * c);
const upperWing = (x: number, y: number) => {
  const { c, edge, out } = wingAt(x, y);
  return P.edge + edge + mix(0.62, 0.2, out) * camber(c);
};
const lowerWing = (x: number, y: number) => {
  const { c, edge, out } = wingAt(x, y);
  return P.edge - edge - mix(0.5, 0.15, out) * camber(c);
};

// The two engines lie along the back, from a raked intake to the nozzle.
const engine = { mouth: 2.5, end: -10.3, y: 2, z: 1.5, rake: 1.5, r: 0.92 };
// Station, how far out the middle is, half the width, the top.
const nacelle = [
  [-10.4, 2, 1.16, 2.42],
  [-8, 2.02, 1.24, 2.56],
  [-4, 2.02, 1.26, 2.64],
  [0, 2.02, 1.22, 2.6],
  [2.5, 1.97, 1.08, 2.46],
  [4.1, 1.93, 0.96, 2.3],
];
const roofAt = (x: number, y: number) => {
  const [, crown, fall, spine, wide] = line(x),
    off = Math.abs(y),
    roof = crown - fall * (Math.hypot(off, 0.5) - 0.5);
  let z = smax(roof, upperWing(x, y), mix(0.7, 0.1, smooth((x - 7) / 3)));
  // The rib starts deep enough under the roof that the fillet has died away.
  const k = 0.2,
    foot = crown - fall * (Math.hypot(wide * 1.12, 0.5) - 0.5) - k,
    rise = spine > crown + 0.01 ? crest(off / (wide * 1.12), 2.5, 0.72) : 0;
  if (rise > 0) z = smax(z, foot + (spine - foot) * rise, k);
  return z;
};
const engineAt = (x: number, y: number) => {
  const [, middle, wide, high] = ease(nacelle, clamp(x, -10.4, 4.1)),
    foot = line(x)[1] - 1.25,
    rise = crest((Math.abs(y) - middle) / wide, 2.7, 0.66);
  return rise > 0 ? foot + (high - foot) * rise : -9;
};
const coveredAt = (x: number, y: number) => {
  const roof = roofAt(x, y),
    over = engineAt(x, y);
  return over > -9 ? smax(roof, over, 0.16) : roof;
};
const topAt = (x: number, y: number, tail = false) =>
  (x > engine.end || (x === engine.end && !tail)) && (x < engine.mouth || (x === engine.mouth && tail))
    ? coveredAt(x, y)
    : roofAt(x, y);
const bellyAt = (x: number, y: number) => {
  const [, , , , , flat, turn] = line(x),
    off = Math.abs(y);
  const chine = flat + 0.66 * Math.max(0, Math.hypot(Math.max(0, off - turn), 0.1) - 0.1);
  return smin(chine, lowerWing(x, y), mix(0.26, 0.06, smooth((x - 7) / 3)));
};
const top: Side = { at: (x, y) => topAt(x, y), out: 1 };
const roof: Side = { at: roofAt, out: 1 };
const belly: Side = { at: (x, y) => bellyAt(x, y), out: -1 };
export const superFalconSkin = { top, belly, half };

const hullTone = 0x3b414c,
  plateTone = 0x4a515d,
  spineTone = 0x454c58,
  lowTone = 0x2c313a,
  seamTone = 0x0e1116,
  trim = 0x9a6cf0,
  pale = 0xc3ccd8,
  amber = 0xb98a2e;

// ---- The parts of her ----

const canopy: Canopy = {
  fore: 11,
  aft: 3.5,
  hoops: [9.6, 7.5, 5.5, 4.3],
  main: 1,
  glass: [
    [3.5, 0.02, 0],
    [4.2, 0.34, 0.06],
    [5.4, 0.56, 0.2],
    [7, 0.66, 0.32],
    [8.4, 0.6, 0.33],
    [9.7, 0.4, 0.22],
    [10.5, 0.2, 0.08],
    [11, 0.02, 0],
  ],
  top: (x, y) => topAt(x, y),
  floor: 0.5,
  seats: [
    [8.1, 0.6],
    [6, 0.92],
  ],
};

export const superTurretAt: Vec3 = [9.1, 0, -1.02];
function turret(b: HullBuilder) {
  const [x] = superTurretAt;
  body(
    b,
    [
      [x - 2.1, 0.08, -0.7, -0.92],
      [x - 1.4, 0.44, -0.5, -1.02],
      [x - 0.5, 0.7, -0.4, -1.08],
      [x + 0.2, 0.7, -0.35, -1.02],
      [x + 0.8, 0.46, -0.3, -0.82],
      [x + 1.4, 0.08, -0.34, -0.52],
    ],
    lowTone,
    { n: 20, step: afar() ? 1.2 : 0.4, crown: 2.2, belly: 2.6, ...(!afar() && { fore: 0.05, aft: 0.05 }) },
  );
  ballMount(b, superTurretAt, 0.58, superFalcon.guns.slice(0, 2));
  if (afar()) return;
  // A faceted sensor window under the bow.
  const [u, v] = [10.75, 11.45],
    low = bellyAt(u, 0) - 0.16;
  const a: Vec3[] = [
    [u, -0.2, bellyAt(u, 0.2) + 0.02],
    [u, 0, low],
    [u, 0.2, bellyAt(u, 0.2) + 0.02],
  ];
  const c: Vec3[] = [
    [v, -0.12, bellyAt(v, 0.12) + 0.02],
    [v, 0, bellyAt(v, 0) - 0.05],
    [v, 0.12, bellyAt(v, 0.12) + 0.02],
  ];
  // Each pane sits in a dark frame, a little proud of it.
  const pane = (corners: Vec3[], out: Vec3) => {
    facet(b, corners, out, black);
    const middle = [0, 1, 2].map((k) => corners.reduce((sum, p) => sum + p[k] / corners.length, 0));
    const length = Math.hypot(...out);
    const inner = corners.map((p) => p.map((v, k) => mix(middle[k], v, 0.8) + (0.008 * out[k]) / length) as Vec3);
    facet(b, inner, out, 0x3a2c12, 0.16);
  };
  for (const i of [0, 1]) pane([a[i], a[i + 1], c[i + 1], c[i]], [0.1, i ? 0.6 : -0.6, -1]);
  facet(b, [a[0], a[1], a[2], a[2]], [u > v ? 1 : -1, 0, 0], black);
  pane([c[0], c[1], c[2], c[2]], [v > u ? 1 : -1, 0, 0]);
}

/** A cannon that lies in the break of the leading edge, in a fairing of its own. */
function cannon(b: HullBuilder, [x, y, z]: Vec3) {
  const s = Math.sign(y),
    end = gunLength;
  body(
    b,
    [
      [x - 5.4, 0.1, 0.16, -0.02],
      [x - 3.6, 0.36, 0.44, -0.24],
      [x - 1.6, 0.44, 0.5, -0.36],
      [x - 0.2, 0.4, 0.44, -0.34],
      [x + 0.55, 0.3, 0.34, -0.24],
      [x + 0.8, 0.25, 0.28, -0.2],
    ].map(([a, w, hi, lo]) => [a, w, z + hi, z + lo]),
    (at) => (at > x + 0.4 ? black : hullTone),
    { y, n: 20, step: afar() ? 1.6 : 0.4, crown: 2.5, belly: 2.5, capFore: black },
  );
  if (afar()) {
    b.box(x + 1.5, y, z, 1.5, 0.22, 0.22, slate);
    return;
  }
  spin(
    b,
    [x, y, z],
    [
      [0.2, 0.7],
      [0.2, 0.98],
      [0.2, 0.98],
      [0.13, 1.02],
      [0.13, 1.66],
      [0.13, 1.66],
      [0.19, 1.7],
      [0.19, end - 0.1],
      [0.16, end],
      [0.16, end],
      [0.1, end],
      [0.085, end - 0.2],
      [0, end - 0.2],
    ],
    (k) => (k >= 11 ? trim : k === 6 || k === 7 ? steel : k > 8 ? black : gunmetal),
    { n: 18, glow: (k) => (k >= 11 ? 1.6 : 0) },
  );
  // Rails over and under the barrel carry the field that drives the bolt.
  for (const up of sides) {
    block(b, x + 1.34, y, z + up * 0.19, 1.3, 0.1, 0.08, iron, { n: 8 });
    for (let i = 0; i < 4; i++) b.box(x + 0.9 + i * 0.24, y, z + up * 0.24, 0.1, 0.05, 0.03, trim, 1.2);
  }
  // Vents in the fairing, where the heat goes.
  for (let i = 0; i < 5; i++)
    b.graft(
      part((f) => f.box(0, 0, 0, 0.1, 0.3, 0.03, black)),
      facing([x - 1.5 + i * 0.24, y + s * 0.27, z + 0.37], [0, s * 0.55, 1], [1, 0, 0]),
    );
}

/** The mouth of an engine: a raked hood, a lip, and a duct that runs in to the fan. */
function intake(b: HullBuilder, s: number) {
  const { mouth, rake, y: cy, z: cz } = engine,
    n = Math.max(5, Math.round(14 * level())),
    [, middle, wide] = ease(nacelle, mouth);
  const ts = Array.from({ length: n + 1 }, (_, i) => (2 * i) / n - 1);
  const yOf = (t: number) => middle + wide * 1.02 * Math.sin((t * Math.PI) / 2);
  const reach = (t: number) => mouth + rake * (1 - Math.abs(t) ** 2.4);
  const skinAt = (x: number, y: number, sink = 0): Vec3 => [x, s * y, coveredAt(x, y) - sink];
  const nu = Math.max(2, Math.round(5 * level()));
  const hood = (sink: number) =>
    ts.map((t) =>
      Array.from({ length: nu + 1 }, (_, i) =>
        skinAt(mix(mouth, reach(t), i / nu), yOf(t), sink * (1 - Math.abs(t) ** 6)),
      ),
    );
  const outer = hood(0),
    inner = hood(0.09);
  sheet(b, outer, [0, 0, 1], spineTone);
  sheet(
    b,
    outer.map((row, j) => [row[nu], inner[j][nu]]),
    [1, 0, 0],
    steel,
  );
  sheet(b, inner, [0, 0, -1], navy);
  if (afar()) {
    sheet(
      b,
      ts.map((t) => [skinAt(mouth - 0.3, yOf(t), 0.1), [mouth - 0.3, s * yOf(t), roofAt(mouth, yOf(t))]]),
      [1, 0, 0],
      black,
    );
    return;
  }
  // The duct goes from the shape of the mouth to a round one. It draws in
  // from the skin at once, so that the two never cross.
  const loop = (x: number, round: number, r: number): Vec3[] => {
    const off = clamp((mouth - x) / 0.25) * 0.07;
    const point = (t: number, a: number, z: number): Vec3 => [
      x,
      s * mix(cy + (yOf(t) - cy) * (1 - off), cy + r * Math.cos(a), round),
      mix(z, cz + r * Math.sin(a), round),
    ];
    const over = (t: number) => coveredAt(mouth, yOf(t)) - 0.09 * (1 - Math.abs(t) ** 6) - off;
    const floor = (t: number) => roofAt(mouth, yOf(t)) + 0.02 + off * 0.5;
    const edge = [
      ...ts.map((t, i) => point(t, Math.PI * (1 - i / n), Math.max(over(t), floor(t) + 0.02))),
      ...[...ts].reverse().map((t, i) => point(t, (-Math.PI * i) / n, floor(t))),
    ];
    return s > 0 ? edge.reverse() : edge;
  };
  const depth = 2.5;
  b.shell(
    Array.from({ length: 7 }, (_, i) => loop(mouth - (depth * i) / 6, smooth(i / 5), 0.74)),
    (j) => (j < 1 ? navy : j < 3 ? 0x161d28 : 0x0d1219),
  );
  b.graft(
    part((f) =>
      fan(f, 0.74, { blades: 18, depth: 0.24, hub: 0.3, n: 28, blade: 0x5a6675, light: 0x3a2466, glow: 0.7 }),
    ),
    facing([mouth - depth + 0.26, s * cy, cz], [1, 0, 0], [0, 0, 1]),
  );
  // Vanes stand in the throat and straighten the flow.
  for (const t of [-0.5, 0, 0.5]) {
    const y = yOf(t),
      hi = coveredAt(mouth, y) - 0.1,
      lo = roofAt(mouth, y) + 0.01;
    for (const d of [-0.025, 0.025])
      facet(
        b,
        [
          [mouth + 0.1, s * (y + d), lo],
          [mouth - 0.05, s * (y + d), hi],
          [mouth - 0.7, s * (y + d), hi],
          [mouth - 0.6, s * (y + d), lo],
        ],
        [0, s * d, 0],
        slate,
      );
    facet(
      b,
      [
        [mouth + 0.1, s * (y - 0.025), lo],
        [mouth + 0.1, s * (y + 0.025), lo],
        [mouth - 0.05, s * (y + 0.025), hi],
        [mouth - 0.05, s * (y - 0.025), hi],
      ],
      [1, 0, 0],
      steel,
    );
  }
  // A dark splitter on the roof ahead of the mouth.
  plate(
    b,
    roof,
    four(
      [
        [mouth - 0.02, middle - 0.75],
        [mouth + 1.1, middle - 0.5],
        [mouth + 0.9, middle + 0.45],
        [mouth - 0.02, middle + 0.95],
      ],
      s,
    ),
    black,
    { rise: 0.03, skirt: black },
  );
}

/** The nozzle of an engine: two rows of petals round a lit throat. */
function nozzle(b: HullBuilder, s: number) {
  const { end, y, z, r } = engine;
  const at: Vec3 = [end, s * y, z];
  const n = 32;
  if (afar()) {
    turned(
      b,
      at,
      [
        [r * 1.08, 0.1],
        [r, -1.1],
        [r * 0.8, -1.1],
        [r * 0.7, -0.5],
        [0, -0.5],
      ],
      (k) => (k > 2 ? blue : black),
      { n: 20, glow: (k) => (k > 2 ? 1.5 : 0) },
    );
    return;
  }
  turned(
    b,
    at,
    [
      [r * 1.13, 0.5],
      [r * 1.13, -0.16],
      [r * 1.13, -0.16],
      [r * 1.06, -0.22],
      [r * 0.98, -0.2],
      [r * 0.98, -0.2],
      [r * 0.95, -0.9],
      [r * 0.82, -1.32],
      [r * 0.82, -1.32],
      [r * 0.76, -1.3],
      [r * 0.7, -0.8],
      [r * 0.7, -0.8],
      [r * 0.62, -0.3],
      [r * 0.62, -0.3],
      [0, -0.3],
    ],
    (k) =>
      k < 2 ? iron : k < 5 ? black : k < 7 ? gunmetal : k < 9 ? steel : k < 11 ? 0x2a2140 : k < 13 ? 0x3b6ea8 : blue,
    { n, glow: (k) => (k > 12 ? 1.2 : k > 10 ? 0.7 : 0) },
  );
  // The ring stands proud of the cowl, so its fore edge is closed.
  spin(
    b,
    at,
    [
      [r * 1.13, 0.5],
      [r * 0.95, 0.5],
    ],
    iron,
    { n },
  );
  // Petals lie over the inner cone, each with a gap beside it.
  const petals = 14;
  for (let i = 0; i < petals; i++) {
    const a0 = (2 * Math.PI * i) / petals + 0.05,
      a1 = (2 * Math.PI * (i + 1)) / petals - 0.05;
    const p = (x: number, rr: number, a: number): Vec3 => [end + x, s * y + rr * Math.cos(a), z + rr * Math.sin(a)];
    const mid = (a0 + a1) / 2;
    const rows = [
      [-0.24, 1.03],
      [-0.75, 1.0],
      [-1.08, 0.9],
    ].map(([x, k]) => [a0, mid, a1].map((a) => p(x, r * k, a)));
    const out: Vec3 = [0, Math.cos(mid), Math.sin(mid)];
    sheet(b, rows, out, i % 2 ? slate : gunmetal);
    sheet(b, [rows[2], [a0, mid, a1].map((a) => p(-1.06, r * 0.84, a))], [-1, 0, 0], black);
    facet(
      b,
      [
        p(-0.3, r * 1.06, mid - 0.03),
        p(-0.3, r * 1.06, mid + 0.03),
        p(-0.8, r * 1.02, mid + 0.03),
        p(-0.8, r * 1.02, mid - 0.03),
      ],
      out,
      zinc,
    );
  }
  // Flame holders across the throat.
  spin(
    b,
    [end - 0.42, s * y, z],
    [
      [r * 0.42, 0],
      [r * 0.36, -0.08],
      [r * 0.3, 0],
      [r * 0.36, 0.04],
      [r * 0.42, 0],
    ],
    zinc,
    { n: 24 },
  );
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3;
    facet(
      b,
      [
        [end - 0.4, s * y + 0.1 * Math.cos(a), z + 0.1 * Math.sin(a)],
        [end - 0.46, s * y + 0.1 * Math.cos(a + 0.4), z + 0.1 * Math.sin(a + 0.4)],
        [end - 0.46, s * y + r * 0.64 * Math.cos(a + 0.07), z + r * 0.64 * Math.sin(a + 0.07)],
        [end - 0.4, s * y + r * 0.64 * Math.cos(a), z + r * 0.64 * Math.sin(a)],
      ],
      [-1, 0, 0],
      slate,
    );
  }
  turned(
    b,
    [end - 0.3, s * y, z],
    [
      [0.16, 0],
      [0.13, -0.16],
      [0, -0.26],
    ],
    ice,
    { n: 14, glow: 1.8 },
  );
}

/** The stern: a rim, and a slot right across it with two rows of fire. */
function stern(b: HullBuilder, rim: Vec3[]) {
  const z0 = 0,
    at = P.rim,
    face = at + 0.12;
  if (afar()) b.shell([drawnIn(rim, at, 0, z0), rim, rim], black);
  else
    b.shell(
      [
        drawnIn(rim, face, 0, z0),
        drawnIn(rim, face, 0.945, z0),
        drawnIn(rim, face, 0.945, z0),
        drawnIn(rim, at - 0.1, 0.955, z0),
        drawnIn(rim, at - 0.1, 0.955, z0),
        drawnIn(rim, at - 0.12, 0.98, z0),
        drawnIn(rim, at - 0.12, 0.98, z0),
        drawnIn(rim, at - 0.1, 0.995, z0),
        rim,
      ],
      (j) => (j < 2 ? 0x1f242d : black),
    );
  for (const s of sides) {
    const corner = (u: number, v: number, x: number, grow = 0): Vec3 => [
      x,
      s * mix(0.24 - grow * 0.6, 3.3 + grow, u),
      mix(-0.34, 0.02, u) + (v - 0.5) * (mix(0.84, 0.46, u) + 2 * grow),
    ];
    const aft: Vec3 = [-1, 0, 0];
    const frame = (x: number, grow: number) => {
      const round = [corner(0, 0, x, grow), corner(1, 0, x, grow), corner(1, 1, x, grow), corner(0, 1, x, grow)];
      return s > 0 ? round.reverse() : round;
    };
    const tube = (from: Vec3[], to: Vec3[], paint: number, glow = 0) =>
      from.forEach((p, i) => b.quad(p, from[(i + 1) % 4], to[(i + 1) % 4], to[i], paint, glow));
    if (afar()) {
      const fire = frame(at - 0.03, -0.04);
      facet(b, fire, aft, blue, 1.6);
      continue;
    }
    tube(frame(face, 0.09), frame(at - 0.16, 0.07), iron);
    tube(frame(at - 0.16, 0.07), frame(at - 0.16, 0.02), steel);
    tube(frame(at - 0.16, 0.02), frame(at - 0.04, -0.02), black);
    tube(frame(at - 0.04, -0.02), frame(at - 0.04, -0.05), slate);
    tube(frame(at - 0.04, -0.05), frame(at + 0.08, -0.07), 0x1a3a5e, 0.5);
    const fire = frame(at + 0.08, -0.07);
    facet(b, fire, aft, blue, 1.1);
    for (const v of [0.34, 0.66]) {
      const [lo, hi] = [v - 0.07, v + 0.07];
      const row = [corner(0.03, lo, at + 0.06), corner(0.97, lo, at + 0.06)],
        over = [corner(0.97, hi, at + 0.06), corner(0.03, hi, at + 0.06)];
      facet(b, [...row, ...over], aft, ice, 1.9);
    }
    // A long vane along the slot, and short ones across it.
    const shelf = (v: number, x: number) => [corner(0.01, v, x), corner(0.99, v, x)];
    const [a, c] = shelf(0.47, at - 0.1),
      [d, e] = shelf(0.53, at - 0.1),
      [f, g] = shelf(0.53, at + 0.07),
      [h, k] = shelf(0.47, at + 0.07);
    facet(b, [a, c, e, d], aft, zinc);
    facet(b, [d, e, g, f], [0, 0, 1], 0x232a35);
    facet(b, [a, c, k, h], [0, 0, -1], 0x232a35);
    for (let i = 1; i < 12; i++) {
      const u = i / 12,
        t = 0.008;
      const row = (x: number, o: number) => [corner(u + o, 0.1, x), corner(u + o, 0.9, x)];
      const [p, q] = row(at - 0.05, -t),
        [l, m] = row(at - 0.05, t),
        [n, o] = row(at + 0.07, t);
      facet(b, [p, q, m, l], aft, zinc);
      facet(b, [l, m, o, n], [0, s, 0], 0x232a35);
    }
    for (const [y, z, l] of [
      [2.6, 0.5, 0.7],
      [1.5, 0.5, 0.5],
      [2.5, -0.5, 0.6],
    ])
      block(b, at + 0.06, s * y, z, 0.16, l, 0.1, iron, { n: 8 });
  }
}

// The field coil: hoops that stand in the trench between the engines.
const coil = { fore: 0.5, aft: -9.3, count: 8, r: 0.74 };
function spine(b: HullBuilder) {
  const { fore, aft, count, r } = coil;
  if (!afar())
    plate(
      b,
      top,
      [
        [aft - 0.5, -0.66],
        [fore + 0.9, -0.66],
        [fore + 0.9, 0.66],
        [aft - 0.5, 0.66],
      ],
      0x10141b,
      { rise: 0.02, cut: 0.3 },
    );
  for (let i = 0; i < count; i++) {
    const x = mix(aft, fore, i / (count - 1)),
      foot = topAt(x, 0) - 0.02,
      tint = i % 2 ? 0xb79bff : ice;
    const n = afar() ? 6 : 16;
    const arc = (radius: number, dx: number) =>
      Array.from({ length: n + 1 }, (_, k): Vec3 => {
        const a = (Math.PI * k) / n;
        return [x + dx, radius * Math.cos(a), foot + radius * 1.12 * Math.sin(a)];
      });
    // The hoop, its lit inner face, and clamps along it.
    b.patch([arc(r, -0.17), arc(r + 0.13, -0.13)], gunmetal);
    b.patch([arc(r + 0.13, -0.13), arc(r + 0.13, 0.13)], i % 2 ? iron : slate);
    b.patch([arc(r + 0.13, 0.13), arc(r, 0.17)], gunmetal);
    b.patch([arc(r, -0.17), arc(r, -0.07)], black);
    b.patch([arc(r, 0.17), arc(r, 0.07)], black);
    b.patch([arc(r - 0.01, -0.08), arc(r - 0.01, 0.08)], tint, 1.9);
    if (afar()) continue;
    b.patch([arc(r + 0.145, -0.045), arc(r + 0.145, 0.045)], tint, 1.3);
    for (const a of [0.2, 0.5, 0.8].map((v) => v * Math.PI))
      b.graft(
        part((f) => {
          block(f, 0, 0, 0.02, 0.42, 0.18, 0.16, steel, { n: 8 });
          f.box(0, 0, 0.11, 0.2, 0.08, 0.03, black);
        }),
        facing(
          [x, (r + 0.13) * Math.cos(a), foot + (r + 0.13) * 1.12 * Math.sin(a)],
          [0, Math.cos(a), 1.12 * Math.sin(a)],
          [1, 0, 0],
        ),
      );
    // Cells on the floor between the hoops, and the mains along them.
    if (i < count - 1)
      b.graft(
        part((f) => emitter(f, 0.66, 0.5, tint, 0x39414e, steel)),
        footing(top, x + (fore - aft) / (count - 1) / 2, 0),
      );
  }
  if (afar()) return;
  for (const s of sides)
    scribe(
      b,
      top,
      [
        [aft - 0.4, s * 0.47],
        [fore + 0.7, s * 0.47],
      ],
      0.09,
      steel,
      { rise: 0.07 },
    );
}
/** Where the field is trimmed: a boom that runs out between the nozzles to a lit point. */
function boom(b: HullBuilder) {
  const tail = -12.5;
  body(
    b,
    [
      [tail, 0.05, 1.2, 1.1],
      [tail + 0.5, 0.14, 1.3, 1],
      [-10.9, 0.26, 1.5, 0.95],
      [-10.1, 0.34, 1.62, 0.9],
      [-9.5, 0.1, 1.5, 1.1],
    ],
    (x) => (x < tail + 0.5 ? trim : x > -10.2 ? black : gunmetal),
    { n: 18, step: afar() ? 1.5 : 0.3, crown: 2.3, belly: 2.3, glow: (x) => (x < tail + 0.5 ? 1.1 : 0) },
  );
  if (afar()) return;
  for (const x of [-11.55, -11.2, -10.85])
    spin(
      b,
      [x, 0, 1.17],
      [
        [0.26, -0.06],
        [0.36, -0.05],
        [0.36, 0.05],
        [0.28, 0.06],
      ],
      (k) => (k === 1 ? steel : black),
      { n: 20 },
    );
}
/** Single emitters over the wings and the belly close the field round her. */
function field(b: HullBuilder, s: number) {
  const heading = Math.atan2(6.15, -6.5);
  const post = (side: Side, [x, y]: Plan) =>
    b.graft(
      part((f) => emitter(f, 0.74, 0.36, 0xb79bff, 0x333a46, steel)),
      footing(side, x, s * y, s * heading),
    );
  for (const y of [3.95, 6.1, 7.4, 8.7]) post(top, [lead(y) - 0.85, y]);
  for (const y of [6.2, 7.9]) post(belly, [lead(y) - 1, y]);
}

// Lift fans lie inside the wing, behind a grid above and a round mouth below.
const liftFans: { at: Plan; r: number }[] = [
  { at: [-1.95, 4.6], r: 0.68 },
  { at: [-6.5, 5.3], r: 0.8 },
];
const square = (r: number) => 2 * r + 0.16;
function cutForFans(b: HullBuilder, s: number) {
  for (const { at, r } of liftFans)
    for (const side of [top, belly]) {
      const e = footing(side, at[0], s * at[1]).elements;
      b.cutRoom(
        [e[12], e[13], e[14]],
        [e[0], e[1], e[2]],
        [e[4], e[5], e[6]],
        [e[8], e[9], e[10]],
        square(r),
        square(r),
        0.24,
      );
    }
}
function lift(b: HullBuilder, s: number) {
  for (const { at, r } of liftFans) {
    const under = footing(belly, at[0], s * at[1]),
      over = footing(top, at[0], s * at[1]);
    if (afar()) {
      b.graft(
        part((f) => fan(f, r, { depth: 0.02 })),
        under,
      );
      continue;
    }
    b.graft(
      part((f) =>
        well(f, square(r), square(r), 0.22, {
          skin: skinOver(top, over),
          slats: 9,
          slat: 0x29303b,
          floor: 0x0a0e15,
          lean: 0.9,
        }),
      ),
      over,
    );
    b.graft(
      part((f) => {
        // A plate fills the corners between the square cut and the round mouth.
        const skin = skinOver(belly, under),
          n = 32,
          w = square(r) / 2 + 0.07;
        const rim = (k: (c: number, d: number) => number, rise: number) =>
          Array.from({ length: n + 1 }, (_, i): Vec3 => {
            const a = (2 * Math.PI * i) / n,
              c = Math.cos(a),
              d = Math.sin(a),
              q = k(c, d);
            return [q * c, q * d, skin(q * c, q * d) + rise];
          });
        const box = rim((c, d) => w / Math.max(Math.abs(c), Math.abs(d)), 0.02),
          mouth = rim(() => r, 0.02);
        f.patch([rim((c, d) => w / Math.max(Math.abs(c), Math.abs(d)), -0.03), box], black);
        f.patch([box, mouth], 0x353b46);
        f.patch([rim(() => r + 0.07, 0.026), rim(() => r + 0.02, 0.026)], amber);
        fan(f, r * 0.9, { blades: 26, depth: 0.2, hub: 0.26, blade: 0x56606e, light: 0x0b1018, n: 32 });
        f.patch([mouth, rim(() => r * 0.96, -0.1)], black);
      }),
      under,
    );
  }
}

const ground = -3;
const noseLeg: Leg = { at: [5.85, 0], r: 0.4, tread: 0.24 };
const mainLeg: Leg = { at: [-4.9, 3.85], r: 0.56, tread: 0.3 };

/** A canted fin on the shoulder of each engine. */
function fin(b: HullBuilder, s: number) {
  const root = 2.86,
    z = 1.96;
  const path: [y: number, z: number, le: number, te: number, thick: number][] = [
    [root, z - 0.5, -4.6, -9.7, 1],
    [root + 0.1, z, -5.5, -9.9, 0.95],
    [root + 0.55, z + 0.7, -7, -10.5, 0.8],
    [root + 1.1, z + 1.55, -8.7, -11.25, 0.58],
    [root + 1.45, z + 2.1, -9.85, -11.7, 0.4],
    [root + 1.49, z + 2.16, -10.2, -11.75, 0.2],
  ];
  const cant = (57 * Math.PI) / 180;
  const ribs = path.map(([y, h, le, te, thick]): BentRib => ({
    le: [le, y, h],
    te: [te, y, h],
    up: [0, -Math.sin(cant), Math.cos(cant)],
    thick,
  }));
  const bow = (c: number) => 0.03 + 0.14 * camber(c);
  bentWing(
    b,
    ribs,
    { over: bow, under: bow },
    (j, c, zone) =>
      zone === 'edge' || c < 0.08 ? black : j > 3 ? trim : c > 0.74 ? iron : zone === 'top' ? hullTone : lowTone,
    { starboard: s < 0, nose: 0.06 },
  );
}

function stabilizer(b: HullBuilder, s: number) {
  const y0 = P.seam,
    section = {
      over: (c: number) => upperWing(mix(lead(y0), trail(y0), c), y0) - P.edge,
      under: (c: number) => P.edge - lowerWing(mix(lead(y0), trail(y0), c), y0),
    };
  // Out along the wing, round the bend, and back and down to a point.
  const path: [y: number, z: number, le: number, te: number, turn: number, thick: number][] = [
    [y0, P.edge, lead(y0), trail(y0), 0, 1],
    [9.5, 0.095, lead(9.45), trail(9.5), 10, 0.97],
    [9.72, 0.01, -5.1, -8.28, 34, 0.94],
    [9.85, -0.15, -5.38, -8.4, 58, 0.9],
    [9.94, -0.4, -5.72, -8.58, 70, 0.86],
    [10.06, -0.86, -6.36, -8.92, 75, 0.8],
    [10.28, -1.66, -7.55, -9.6, 75, 0.66],
    [10.46, -2.3, -8.62, -10.2, 75, 0.5],
    [10.51, -2.5, -9.1, -10.42, 75, 0.34],
    [10.53, -2.56, -9.4, -10.5, 75, 0.15],
  ];
  const ribs = path.map(([y, z, le, te, turn, thick]): BentRib => {
    const a = (turn * Math.PI) / 180;
    return { le: [le, y, z], te: [te, y, z], up: [0, Math.sin(a), Math.cos(a)], thick };
  });
  bentWing(
    b,
    ribs,
    section,
    (j, c, zone) => (zone === 'edge' ? black : j > 6 ? trim : c > 0.82 ? iron : zone === 'top' ? hullTone : lowTone),
    { starboard: s < 0, nose: 0.1 },
  );
}

function livery(b: HullBuilder, s: number) {
  const up = (line: Plan[], wide = 0.045, paint = seamTone) =>
    scribe(b, top, mirrored(line, s), wide, paint, { cut: 0.3 });
  const under = (line: Plan[], wide = 0.045, paint = seamTone) => scribe(b, belly, mirrored(line, s), wide, paint);
  const inFrom = (d: number, y: number): Plan => [lead(y) - d, y];
  const panel = (corners: Plan[], rise = 0.035, paint = plateTone) =>
    plate(b, top, four(corners, s), paint, { rise, skirt: seamTone });
  // Two flaps on each wing, and armor with raked ends between the edge and them.
  panel(
    [
      [trail(6.5) + 0.1, 6.5],
      [trail(4.3) + 0.16, 4.3],
      [-8.1, 4.3],
      [-7.56, 6.5],
    ],
    0.05,
  );
  panel(
    [
      [trail(9) + 0.08, 9],
      [trail(6.66) + 0.1, 6.66],
      [-7.5, 6.66],
      [-7.1, 9],
    ],
    0.05,
  );
  panel([
    [-2.95, 4.5],
    [-3.4, 6.5],
    [-5.3, 6.5],
    [-4.7, 4.5],
  ]);
  panel([inFrom(1.45, 6.62), inFrom(1.45, 8.9), [-6.3, 8.9], [-5.36, 6.62]]);
  panel([
    [6.6, 1.28],
    [3.7, 2.62],
    [3.7, 1.42],
    [6, 1.02],
  ]);
  if (afar()) return;
  up([inFrom(0.42, 2.1), inFrom(0.42, 3.4), inFrom(0.42, 4.4), inFrom(0.42, 9.1)]);
  up(
    [
      [lead(P.seam) - 0.1, P.seam - 0.05],
      [trail(P.seam) + 0.05, P.seam - 0.05],
    ],
    0.06,
    black,
  );
  // Joints that run in a zigzag across the hull, so that no edge lies square to her.
  for (const [x, from, to] of [
    [0.35, 3.35, 3.85],
    [-3.2, 3.3, 4.3],
    [-5.5, 3.35, 4.35],
  ]) {
    const n = Math.round((to - from) / 0.5);
    up(Array.from({ length: n + 1 }, (_, i): Plan => [x - i * 0.28 + (i % 2) * 0.3, mix(from, to, i / n)]));
  }
  up([
    [1.2, 3.4],
    [-9.4, 3.42],
  ]);
  up([
    [8.4, 0.95],
    [6.9, 1.3],
    [3.6, 2.75],
  ]);
  for (const x of [1.2, -0.9, -3, -5.1, -7.2, -9.2]) {
    const ys = [0.95, 3.1].map((y) => y);
    scribe(
      b,
      top,
      mirrored(
        [
          [x, ys[0]],
          [x - 0.12, 2.02],
          [x, ys[1]],
        ],
        s,
      ),
      0.04,
      seamTone,
      { cut: 0.07, rise: 0.04 },
    );
  }
  // Service panels and louvres on the back of each engine.
  for (const [x, l] of [
    [-1.9, 0.9],
    [-6.2, 1.1],
  ])
    plate(
      b,
      top,
      four(
        [
          [x - l / 2, 1.72],
          [x + l / 2, 1.72],
          [x + l / 2 - 0.16, 2.32],
          [x - l / 2 + 0.16, 2.32],
        ],
        s,
      ),
      plateTone,
      { rise: 0.03, skirt: black, cut: 0.2 },
    );
  for (let i = 0; i < 6; i++)
    plate(
      b,
      top,
      four(
        [
          [-3.6 - i * 0.2, 1.75],
          [-3.5 - i * 0.2, 1.75],
          [-3.5 - i * 0.2, 2.3],
          [-3.6 - i * 0.2, 2.3],
        ],
        s,
      ),
      black,
      { rise: 0.03, cut: 0.2 },
    );
  // Belly joints round the bays.
  under([
    [5.2, 0.42],
    [-9.6, 0.3],
  ]);
  under([
    [5.1, 2.2],
    [0.1, 2.24],
    [-0.5, 2.82],
    [-9.2, 2.82],
  ]);
  for (const [x, from, to] of [
    [5.15, 0, 2.3],
    [0.02, 0, 2.3],
    [-8.95, 0, 3.5],
    [-10.4, 0, 3.4],
  ])
    under([
      [x, from],
      [x, to],
    ]);
  under([
    [-2.4, 3.1],
    [-3.7, 6],
    [-5.4, 8.9],
  ]);
  under([inFrom(0.45, 3.9), inFrom(0.45, 9)]);
  // Paint: a pair of violet chevrons on each wing, a pale bar behind them, and a flash along the strake.
  const chevron = (d: number, w: number, paint: number) =>
    plate(
      b,
      top,
      four([inFrom(d, 6.9), inFrom(d + w, 6.9), inFrom(d + w - 0.35, 8.3), inFrom(d - 0.35, 8.3)], s),
      paint,
      { rise: 0.05, cut: 0.3 },
    );
  chevron(1.85, 0.34, trim);
  chevron(2.35, 0.34, trim);
  chevron(2.85, 0.12, pale);
  // It lies ahead of the intake, on the flat of the strake.
  plate(
    b,
    top,
    four(
      [
        [6.3, 1.62],
        [6.02, 1.52],
        [3.8, 2.42],
        [3.9, 2.58],
      ],
      s,
    ),
    trim,
    { rise: 0.06, cut: 0.3 },
  );
  // The mark of the rock on each wing: a broken ring and three feathers.
  const mark: Plan = [-4.15, 5.55];
  for (const [from, to] of [
    [0.35, 2.8],
    [3.5, 5.9],
  ])
    roundel(b, top, [mark[0], s * mark[1]], 0.62, 0.53, pale, { from, to, rise: 0.062, n: 18 });
  for (const [i, turn] of [-0.55, 0, 0.55].entries()) {
    const tip = 0.48 - Math.abs(i - 1) * 0.07;
    const at = (f: number, l: number): Plan => [
      mark[0] + f * Math.cos(turn) - l * Math.sin(turn) - 0.14,
      s * (mark[1] + f * Math.sin(turn) + l * Math.cos(turn)),
    ];
    plate(b, top, [at(-0.16, -0.03), at(tip * 0.6, -0.11), at(tip, 0), at(tip * 0.5, 0.08)], i === 1 ? trim : pale, {
      rise: 0.066,
    });
  }
  for (const { at, r } of liftFans) stripes(b, top, [at[0], at[1]], 0, square(r), square(r) / 2 + 0.14, s);
  for (const [x, y, tint] of [
    [-5.6, 9.05, s > 0 ? 0xff473b : 0x6dff9a],
    [-10.9, 3.1, 0xe7fbff],
  ])
    b.graft(
      part((f) => {
        block(f, 0, 0, 0.03, 0.34, 0.15, 0.09, black, { n: 8 });
        block(f, 0, 0, 0.075, 0.22, 0.08, 0.06, tint, { n: 8, glow: 1.9 });
      }),
      footing(top, x, s * y),
    );
}

export type SuperFalconOptions = HullOptions & {
  /** Wheels down and the wells open, for a craft that stands on a deck. */
  gear?: boolean;
};
export const superFalconGeometry = ({ detail = 1, ...options }: SuperFalconOptions = {}) =>
  coarse(detail, () => airframe(options));

function airframe({ openBays = false, gear = false }: SuperFalconOptions) {
  const b = new HullBuilder(),
    close = !afar();
  const marks = [
    P.rim,
    P.stern[0],
    engine.end,
    P.flap[0],
    trail(P.seam),
    lead(P.seam),
    P.kink[0],
    engine.mouth,
    P.root[0],
    10,
    11.9,
    12.5,
  ];
  if (close) marks.push(P.tipTrail[0], 2.1, 0.9, 11.2, 12.2, 12.38, 12.46);
  const marked = [...new Set(marks)].sort((a, c) => a - c);
  const walls = [engine.end, engine.mouth];
  const stations = stationsThrough(marked, close ? 0.5 : 1).flatMap((x) => (walls.includes(x) ? [x, x, x, x] : [x]));
  const rings = blendedSkin(b, {
    stations,
    mouths: [engine.mouth],
    half,
    bulge: (x) =>
      x > 2
        ? Math.min(0.09, half(x) * 0.5)
        : x < -11
          ? mix(0.03, 0.3, smooth((-11 - x) / 0.4))
          : x < P.tipTrail[0]
            ? 0.015
            : x < lead(P.seam)
              ? 0
              : 0.09,
    lanes: (x) => {
      const w = half(x),
        [, middle, wide] = ease(nacelle, clamp(x, -10.4, 4.1));
      // Between the two lanes lies an engine, so that its steep sides get the
      // cells. Ahead of the mouth the spine takes them over.
      const ahead = smooth((x - engine.mouth) / 1.6);
      return [
        mix(middle - wide - 0.02, Math.min(line(x)[4] * 1.13, w * 0.5), ahead),
        mix(Math.min(w * 0.97, middle + wide + 0.06), w * 0.84, ahead),
      ];
    },
    gather: (x) => 0.8 * (1 - smooth((x - engine.mouth) / 1.6)),
    top: topAt,
    belly: (x, y) => bellyAt(x, y),
    coat: (x, _, zone, lane) => {
      if (zone === 'edge' || x > 12.1 || x < P.stern[0]) return black;
      if (zone === 'belly') return lowTone;
      return lane === 1 && x < engine.mouth && x > engine.end ? spineTone : hullTone;
    },
    counts: close ? [8, 22, 9, 4] : [4, 10, 6, 5],
  });
  // Every cut comes before what is laid on the skin: see HullBuilder.geometry.
  if (close) {
    b.cutWell(tub(canopy), 0.4);
    for (const s of sides) cutForFans(b, s);
  }
  if (gear && close) {
    cutForLeg(b, belly, noseLeg, 1);
    for (const s of sides) cutForLeg(b, belly, mainLeg, s);
  }
  if (openBays)
    for (const { at, out, length, width } of superFalcon.bays)
      b.cutRoom(at, [1, 0, 0], [0, 1, 0], out, length, width, 0.6);
  else for (const bay of superFalcon.bays) shutDoors(b, bay);

  stern(b, rings[0]);
  cockpit(b, canopy);
  turret(b);
  spine(b);
  boom(b);
  for (const gun of superFalcon.guns.slice(2)) cannon(b, gun);
  for (const s of sides) {
    intake(b, s);
    nozzle(b, s);
    fin(b, s);
    stabilizer(b, s);
    lift(b, s);
    field(b, s);
    livery(b, s);
  }
  for (const [wheel, s] of [
    [noseLeg, 1],
    [mainLeg, 1],
    [mainLeg, -1],
  ] as [Leg, number][])
    if (gear) leg(b, belly, wheel, s, ground, lowTone);
    else if (close) legDoors(b, belly, wheel, s, lowTone);
  return b.geometry();
}
