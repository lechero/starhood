import type { Vec3 } from '../../lib/astro/kepler';
import {
  bentWing,
  blendedSkin,
  clamp,
  crest,
  drawnIn,
  emitter,
  facing,
  fan,
  footing,
  mix,
  part,
  plate,
  roundel,
  scribe,
  smax,
  smin,
  skinOver,
  smooth,
  stationsThrough,
  well,
  type BentRib,
  type Plan,
  type Side,
} from '../craft/blended-hull';
import { shutDoors } from '../craft/bay-kit';
import { falcon } from '../craft/plans/falcon';
import type { HullOptions } from '../craft/types';
import { gunLength } from '../fleet-arsenal';
import { ease } from '../jung/kit';
import { black, blue, graphite, gunmetal, HullBuilder, ice, iron, navy, slate, steel, zinc } from './mesh';
import { sides } from './shell';
import { block, body, coarse, level, spin } from './surfaces';

// The Falcon of the author's sheet, in meters: a lifting body that runs out
// into a broad delta without a break. Her spine climbs from the canopy to the
// upper engine, her wingtips bend down into the stabilizers, and a ball turret
// hangs under the nose. What is measured and what is ours is in
// docs/craft/falcon.md, and the readings are in craft/falcon-sheet.ts.

/** The corners of her plan, port side. The wing bends down outboard of the seam. */
export const falconPlan = {
  nose: 11.5,
  rim: -11.3,
  // Where the blunt nose ends and the straight leading edge begins.
  root: [7.85, 2.04] as Plan,
  tipLead: [-3.45, 10.69] as Plan,
  tipTrail: [-7.59, 10.72] as Plan,
  flap: [-8.07, 8.04] as Plan,
  stern: [-11.15, 2.85] as Plan,
  seam: 10.25,
  edge: 0.12,
  footLead: [-5.45, 11.1, -2.4] as Vec3,
  footTrail: [-7.45, 11.06, -2.38] as Vec3,
};
const P = falconPlan;
const through = ([x0, y0]: Plan, [x1, y1]: Plan, x: number) => y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
const across = ([x0, y0]: Plan, [x1, y1]: Plan, y: number) => x0 + ((y - y0) * (x1 - x0)) / (y1 - y0);

// The plan of the blunt nose, from the tip back to the wing root.
const noseHalf = [
  [7.85, 2.04],
  [9, 1.5],
  [10.2, 0.94],
  [10.9, 0.63],
  [11.2, 0.46],
  [11.38, 0.3],
  [11.47, 0.15],
  [11.5, 0.02],
];
const lead = (y: number) => across(P.root, P.tipLead, y);
const trail = (y: number) => (y > P.flap[1] ? across(P.flap, P.tipTrail, y) : across(P.stern, P.flap, y));
const half = (x: number) => {
  if (x > P.root[0]) return ease(noseHalf, x)[1];
  if (x < P.stern[0]) return P.stern[1];
  const after = x < P.flap[0] ? through(P.stern, P.flap, x) : x < P.tipTrail[0] ? through(P.flap, P.tipTrail, x) : 99;
  return Math.min(P.seam, through(P.root, P.tipLead, x), after);
};

// Station, then the crown of the roof, how it falls off outboard, the top of
// the spine and its half width, the belly, and where the belly turns up.
const lines = [
  [-11.5, 1.16, 0.26, 1.16, 1.0, -0.92, 2.5],
  [-10.6, 1.26, 0.27, 1.7, 1.02, -1.02, 2.95],
  [-9.6, 1.36, 0.29, 2.4, 1.12, -1.06, 3.1],
  [-8, 1.5, 0.31, 2.6, 1.2, -1.08, 3.15],
  [-4, 1.66, 0.34, 2.42, 1.14, -1.08, 3.15],
  [0, 1.64, 0.38, 2.14, 1, -1.05, 3.05],
  [3.6, 1.52, 0.43, 1.9, 0.92, -1, 2.6],
  [6, 1.32, 0.5, 1.7, 0.94, -0.93, 1.95],
  [7.6, 1.08, 0.56, 1.42, 0.9, -0.84, 1.45],
  [9, 0.84, 0.62, 1.04, 0.72, -0.71, 1],
  [10.3, 0.56, 0.66, 0.62, 0.45, -0.53, 0.6],
  [10.9, 0.45, 0.6, 0.47, 0.3, -0.4, 0.4],
  [11.2, 0.37, 0.5, 0.38, 0.22, -0.27, 0.28],
  [11.38, 0.28, 0.45, 0.28, 0.16, -0.14, 0.18],
  [11.47, 0.19, 0.4, 0.19, 0.1, 0.01, 0.1],
  [11.5, 0.11, 0.4, 0.11, 0.1, 0.09, 0.1],
];
const line = (x: number) => ease(lines, clamp(x, -11.5, 11.5));
// The blunt side of the nose stands taller than the leading edge behind it.
const brow = [
  [-11.5, 0.17],
  [5, 0.17],
  [7.5, 0.2],
  [8.1, 0.34],
  [9, 0.4],
  [10.3, 0.36],
  [10.9, 0.3],
  [11.2, 0.22],
  [11.38, 0.13],
  [11.47, 0.06],
  [11.5, 0.01],
];
const wingAt = (x: number, y: number) => {
  const off = Math.max(Math.abs(y), P.root[1]),
    c = clamp((lead(off) - x) / (lead(off) - trail(off)));
  return { c, edge: mix(ease(brow, clamp(x, -11.5, 11.5))[1], 0.045, c ** 0.7), out: clamp((off - 2.5) / 7.75) };
};
// Fullest at a third of the chord, fine at the trailing edge.
const camber = (c: number) => 1.98 * c ** 0.85 * (1 - c) ** 1.15 * (1 + 0.25 * c);
const upperWing = (x: number, y: number) => {
  const { c, edge, out } = wingAt(x, y);
  return P.edge + edge + mix(0.66, 0.24, out) * camber(c);
};
const lowerWing = (x: number, y: number) => {
  const { c, edge, out } = wingAt(x, y);
  return P.edge - edge - mix(0.5, 0.16, out) * camber(c);
};
const engineEnd = -9.55;
const topAt = (x: number, y: number, tail = false) => {
  const [, crown, fall, spine, wide] = line(x),
    off = Math.abs(y),
    roof = crown - fall * (Math.hypot(off, 0.5) - 0.5);
  // Ahead of the wing root the roof comes down to the brow by itself.
  let z = smax(roof, upperWing(x, y), mix(0.75, 0.12, smooth((x - 7) / 3)));
  // The upper engine ends ahead of the stern, over the after deck.
  if (x > engineEnd || (x === engineEnd && !tail)) {
    const foot = crown - 0.35,
      rise = crest(off / (wide * 1.12), 2.5, 0.72);
    if (rise > 0) z = smax(z, foot + (spine - foot) * rise, 0.16);
  }
  return z;
};
// The lower engine: a long keel fairing that swells out of the belly.
const keel = [
  [-11.5, 0.86, 0.94],
  [-10, 0.98, 1.04],
  [-6, 1, 1.08],
  [-1, 0.84, 1.06],
  [2.4, 0.44, 0.92],
  [5.2, 0.05, 0.6],
];
const bellyAt = (x: number, y: number) => {
  const [, , , , , flat, turn] = line(x),
    off = Math.abs(y);
  const chine = flat + 0.62 * Math.max(0, Math.hypot(Math.max(0, off - turn), 0.12) - 0.12);
  let z = smin(chine, lowerWing(x, y), mix(0.3, 0.08, smooth((x - 7) / 3)));
  if (x < 5.2) {
    const [, deep, wide] = ease(keel, x);
    if (off < wide) z = smin(z, flat + 0.1 - (deep + 0.1) * crest(off / wide, 2.6, 0.75), 0.1);
  }
  return z;
};
const top: Side = { at: (x, y) => topAt(x, y), out: 1 };
const belly: Side = { at: (x, y) => bellyAt(x, y), out: -1 };
/** Her skin, for a test and for whatever is hung on her. */
export const falconSkin = { top, belly, half };

const hullTone = 0x4b5059,
  plateTone = 0x585e68,
  lowTone = 0x353a43,
  seamTone = 0x12151b,
  trim = 0x8663da;

/** True for the craft that stand far off in a hangar: then the fittings are left away. */
const afar = () => level() < 0.6;

const mirrored = (line: Plan[], s: number) => line.map(([x, y]): Plan => [x, s * y]);
const four = (corners: Plan[], s: number) => mirrored(corners, s) as [Plan, Plan, Plan, Plan];

// ---- The parts of her ----

const canopy = { fore: 10.35, aft: 3.7, hoops: [8.9, 6.85, 4.75] };
// Half the width of the glass, and how high it bows over the spine.
const glass = [
  [3.7, 0.02, 0],
  [4.3, 0.34, 0.1],
  [5.4, 0.56, 0.24],
  [6.9, 0.68, 0.34],
  [8.2, 0.64, 0.36],
  [9.3, 0.46, 0.26],
  [10, 0.24, 0.1],
  [10.35, 0.02, 0],
];
const pane = (x: number, t: number): Vec3 => {
  const [, wide, bow] = ease(glass, x),
    a = (t * Math.PI) / 2,
    y = wide * Math.sin(a),
    sill = topAt(x, wide) - 0.01;
  return [x, y, mix(sill, topAt(x, 0) + bow, Math.cos(a) ** 0.9)];
};

function cockpit(b: HullBuilder) {
  const xs = stationsThrough([canopy.aft, ...[...canopy.hoops].reverse(), canopy.fore], 0.28);
  const nt = Math.max(4, Math.round(7 * level()));
  const across = Array.from({ length: 2 * nt + 1 }, (_, i) => i / nt - 1);
  const shell = xs.map((x) => across.map((t) => pane(x, t)));
  if (afar()) {
    b.shell(shell, (_, i) => (Math.abs(i - nt + 0.5) > nt - 1 ? black : 0x1672a6), { open: true });
    return;
  }
  // Bars of the frame, each a strap that follows the glass and stands off it.
  const bar = (path: Vec3[], wide: Vec3, paint: number, lift = 0.035) => {
    const raised = path.map(([x, y, z], i): Vec3 => {
      const a = path[Math.max(0, i - 1)],
        c = path[Math.min(path.length - 1, i + 1)];
      const along: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n: Vec3 = [
        wide[1] * along[2] - wide[2] * along[1],
        wide[2] * along[0] - wide[0] * along[2],
        wide[0] * along[1] - wide[1] * along[0],
      ];
      const d = (Math.hypot(...n) || 1) * (n[2] < 0 ? -1 : 1);
      return [x + (n[0] / d) * lift, y + (n[1] / d) * lift, z + (n[2] / d) * lift];
    });
    const shift = (p: Vec3, k: number): Vec3 => [p[0] + wide[0] * k, p[1] + wide[1] * k, p[2] + wide[2] * k];
    b.patch(
      raised.map((p, i) => [shift(path[i], -1), shift(p, -0.8), shift(p, 0.8), shift(path[i], 1)]),
      paint,
    );
  };
  const arc = Array.from({ length: 19 }, (_, i) => i / 9 - 1);
  for (const [i, x] of canopy.hoops.entries())
    bar(
      arc.map((t) => pane(x, t)),
      [i === 1 ? 0.13 : 0.07, 0, 0],
      i === 1 ? zinc : gunmetal,
    );
  bar(
    xs.filter((x) => x <= canopy.hoops[0] + 0.01).map((x) => pane(x, 0)),
    [0, 0.045, 0],
    gunmetal,
  );
  for (const s of sides) {
    // The sill, and a band of glass that is left to catch the light.
    bar(
      xs.map((x) => pane(x, s)),
      [0, 0.06, 0.02],
      black,
    );
    for (let k = 0; k < 3; k++) {
      const [from, to] = [
        [4.75, 6.85],
        [6.85, 8.9],
        [8.9, 10.2],
      ][k];
      const run = Array.from({ length: 9 }, (_, i) => mix(from + 0.14, to - 0.12, i / 8));
      b.patch(
        run.map((x) => [0.84, 0.97].map((t) => pane(x, s * t))),
        0x0e3e5c,
      );
      b.patch(
        run.map((x) => [0.09, 0.2].map((t) => pane(x, s * t))),
        0x114463,
      );
    }
  }
  // The tub: walls down from the sill, a floor, and two seats in tandem.
  const wall = (s: number) =>
    xs.map((x): Vec3[] => {
      const [, y, z] = pane(x, s);
      return [
        [x, y, z],
        [x, y * 0.92, Math.min(z - 0.05, 0.62)],
        [x, 0, Math.min(z - 0.06, 0.55)],
      ];
    });
  for (const s of sides) b.patch(wall(s), 0x1b222d);
  for (const [n, x] of [7.55, 5.55].entries()) {
    const z = n ? 0.98 : 0.72;
    // Seat, headrest, the one who sits in it, and a desk of lit screens.
    block(b, x - 0.08, 0, z + 0.06, 0.62, 0.56, 0.2, 0x2a313d, { n: 10 });
    block(b, x - 0.44, 0, z + 0.42, 0.18, 0.54, 0.8, 0x2a313d, { n: 10 });
    block(b, x - 0.46, 0, z + 0.86, 0.16, 0.3, 0.2, black, { n: 8 });
    block(b, x - 0.2, 0, z + 0.36, 0.3, 0.46, 0.5, slate, { n: 10 });
    for (const s of sides) block(b, x + 0.02, s * 0.27, z + 0.34, 0.46, 0.12, 0.12, slate, { n: 8 });
    spin(
      b,
      [x - 0.16, 0, z + 0.78],
      [
        [0, -0.18],
        [0.11, -0.15],
        [0.16, -0.07],
        [0.175, 0.02],
        [0.155, 0.1],
        [0.1, 0.16],
        [0, 0.19],
      ],
      (k, i) => (k > 0 && k < 4 && (i < 4 || i > 11) ? 0x1672a6 : zinc),
      { axis: 'z', n: 16 },
    );
    block(b, x + 0.66, 0, z + 0.2, 0.3, 0.84, 0.34, 0x202733, { n: 10 });
    for (const y of [-0.27, 0, 0.27])
      b.quad(
        [x + 0.5, y - 0.11, z + 0.18],
        [x + 0.5, y + 0.11, z + 0.18],
        [x + 0.56, y + 0.11, z + 0.38],
        [x + 0.56, y - 0.11, z + 0.38],
        y ? blue : ice,
        1.1,
      );
    for (const s of sides) b.box(x + 0.1, s * 0.42, z + 0.16, 0.7, 0.1, 0.08, black);
  }
}

// The ball turret under the nose, in a blister of its own.
export const turretAt: Vec3 = [8.5, 0, -1.14];
function turret(b: HullBuilder) {
  const [x, , z] = turretAt,
    r = 0.62;
  body(
    b,
    [
      [x - 1.9, 0.1, -0.7, -0.86],
      [x - 1.4, 0.5, -0.5, -1.02],
      [x - 0.6, 0.76, -0.4, -1.16],
      [x + 0.1, 0.78, -0.35, -1.14],
      [x + 0.7, 0.6, -0.3, -0.98],
      [x + 1.05, 0.12, -0.4, -0.72],
    ],
    lowTone,
    { n: 20, step: afar() ? 1.2 : 0.4, crown: 2.2, belly: 2.6, ...(!afar() && { fore: 0.05, aft: 0.05 }) },
  );
  // A collar, and the ball in it with the slot its barrels move in.
  if (!afar())
    spin(
      b,
      [x, 0, z + 0.02],
      [
        [r + 0.04, 0.1],
        [r + 0.14, 0.02],
        [r + 0.14, -0.06],
        [r + 0.02, -0.1],
      ],
      black,
      { axis: 'z', n: 28 },
    );
  const n = afar() ? 4 : 9;
  spin(
    b,
    [x, 0, z],
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * (Math.PI / 2 + 0.2) - Math.PI / 2;
      return [r * Math.cos(a), r * Math.sin(a) * 0.96];
    }),
    (k) => (k === n - 1 ? steel : gunmetal),
    { axis: 'z', n: 28 },
  );
  if (!afar()) {
    block(b, x + 0.36, 0, z - 0.16, 0.6, 0.72, 0.46, black, { n: 10 });
    block(b, x + 0.52, 0, z - 0.16, 0.34, 0.6, 0.34, iron, { n: 10 });
  }
  for (const [gx, gy, gz] of falcon.guns) {
    const end = gunLength;
    if (afar()) {
      b.box(gx + end / 2, gy, gz, end, 0.17, 0.17, navy);
      b.box(gx + end - 0.2, gy, gz, 0.4, 0.24, 0.24, steel);
      continue;
    }
    spin(
      b,
      [gx, gy, gz],
      [
        [0.13, 0.3],
        [0.13, 0.82],
        [0.13, 0.82],
        [0.085, 0.9],
        [0.085, end - 0.42],
        [0.085, end - 0.42],
        [0.12, end - 0.38],
        [0.12, end - 0.04],
        [0.105, end],
        [0.105, end],
        [0.06, end],
        [0.05, end - 0.2],
        [0, end - 0.2],
      ],
      (k) => (k >= 11 ? ice : k === 6 || k === 7 ? steel : k > 8 ? black : navy),
      { n: 14, glow: (k) => (k >= 11 ? 1.5 : 0) },
    );
    for (let i = 0; i < 4; i++)
      spin(
        b,
        [gx, gy, gz],
        [
          [0.088, 1 + i * 0.16],
          [0.115, 1.03 + i * 0.16],
          [0.115, 1.07 + i * 0.16],
          [0.088, 1.1 + i * 0.16],
        ],
        slate,
        { n: 12 },
      );
  }
  // The gunner's sight on the port cheek.
  if (!afar())
    spin(
      b,
      [x + 0.34, 0.44, z - 0.02],
      [
        [0.1, 0],
        [0.1, 0.16],
        [0.07, 0.17],
        [0, 0.15],
      ],
      (k) => (k > 1 ? ice : black),
      { n: 12, glow: (k) => (k > 1 ? 1 : 0) },
    );
}

const upperEngine: Vec3 = [-9.6, 0, 1.62],
  lowerEngine: Vec3 = [-11.34, 0, -1.28];

function stern(b: HullBuilder, rim: Vec3[]) {
  // The rim of the stern turns in to a face, and the drives are sunk in that.
  const z0 = -0.1,
    at = P.rim,
    face = at + 0.1;
  if (afar()) b.shell([rim, rim, drawnIn(rim, at, 0, z0)], black);
  else
    b.shell(
      [
        rim,
        drawnIn(rim, at - 0.12, 0.995, z0),
        drawnIn(rim, at - 0.14, 0.975, z0),
        drawnIn(rim, at - 0.14, 0.975, z0),
        drawnIn(rim, at - 0.12, 0.945, z0),
        drawnIn(rim, at - 0.12, 0.945, z0),
        drawnIn(rim, face, 0.935, z0),
        drawnIn(rim, face, 0.935, z0),
        drawnIn(rim, face, 0, z0),
      ],
      (j) => (j > 5 ? 0x2a2f38 : black),
    );
  // Two long slots slant down to the keel: the drives for space.
  for (const s of sides) {
    // u runs outboard and v runs up.
    const corner = (u: number, v: number, x: number, grow = 0): Vec3 => [
      x,
      s * mix(0.62 - grow, 2.58 + grow, u),
      mix(-0.27, 0.09, u) + (v - 0.5) * (mix(0.66, 0.78, u) + 2 * grow),
    ];
    const frame = (x: number, grow: number) => [
      corner(0, 0, x, grow),
      corner(1, 0, x, grow),
      corner(1, 1, x, grow),
      corner(0, 1, x, grow),
    ];
    const tube = (from: Vec3[], to: Vec3[], paint: number, glow = 0) =>
      from.forEach((p, i) => b.quad(p, from[(i + 1) % 4], to[(i + 1) % 4], to[i], paint, glow));
    if (afar()) {
      const fire = frame(at - 0.03, -0.04);
      b.quad(fire[0], fire[1], fire[2], fire[3], blue, 1.6);
      continue;
    }
    // Three lips, one inside the other, and the fire behind them.
    tube(frame(face, 0.07), frame(at - 0.1, 0.05), steel);
    tube(frame(at - 0.1, 0.05), frame(at - 0.1, 0), zinc);
    tube(frame(at - 0.1, 0), frame(at - 0.02, -0.03), black);
    tube(frame(at - 0.02, -0.03), frame(at - 0.02, -0.07), slate);
    tube(frame(at - 0.02, -0.07), frame(at + 0.05, -0.09), 0x1a3a5e, 0.5);
    const fire = frame(at + 0.05, -0.09),
      heart = (v: number) => [
        corner(0.04, 0.5 - v, at + 0.03),
        corner(0.96, 0.5 - v, at + 0.03),
        corner(0.96, 0.5 + v, at + 0.03),
        corner(0.04, 0.5 + v, at + 0.03),
      ];
    b.quad(fire[0], fire[1], fire[2], fire[3], blue, 1.1);
    const core = heart(0.14);
    b.quad(core[0], core[1], core[2], core[3], ice, 1.9);
    // Upright vanes stand in the jet.
    const vanes = 8;
    for (let i = 1; i <= vanes; i++) {
      const u = i / (vanes + 1),
        t = 0.012;
      const row = (x: number, d: number) => [corner(u + d, 0.1, x), corner(u + d, 0.9, x)];
      const [a, c] = row(at - 0.06, -t),
        [d, e] = row(at - 0.06, t),
        [f, g] = row(at + 0.05, t),
        [h, k] = row(at + 0.05, -t);
      b.quad(a, c, e, d, zinc);
      b.quad(d, e, g, f, 0x232a35);
      b.quad(a, c, k, h, 0x232a35);
    }
    // Actuators and plates on the face between the drives and the rim.
    for (const [y, z, l] of [
      [2.1, 0.62, 0.5],
      [1.3, 0.62, 0.36],
      [2.1, -0.56, 0.7],
      [1.2, -0.78, 0.36],
    ])
      block(b, at + 0.06, s * y, z, 0.16, l, 0.11, iron, { n: 8 });
  }
  const tone = { ring: black, blade: 0x46505e, light: 0x184a7c, glow: 0.8 };
  // The upper engine in the end of the spine, and its cowl.
  const aftward = (at: Vec3, tilt = 0) => facing(at, [-1, 0, tilt], [0, 0, 1]);
  b.graft(
    part((f) => {
      fan(f, 0.66, { ...tone, depth: 0.5, blades: 22, n: 32 });
      if (!afar())
        spin(
          f,
          [0, 0, 0],
          [
            [1.02, -0.3],
            [1.0, 0.02],
            [0.9, 0.14],
            [0.9, 0.14],
            [0.78, 0.12],
            [0.72, -0.02],
          ],
          (k) => (k < 2 ? iron : black),
          { axis: 'z', n: 32 },
        );
    }),
    aftward(upperEngine),
  );
  // The lower one at the end of the keel fairing.
  b.graft(
    part((f) => {
      fan(f, 0.6, { ...tone, depth: 0.5, blades: 20, n: 32 });
      if (!afar())
        spin(
          f,
          [0, 0, 0],
          [
            [0.86, -0.5],
            [0.84, 0.02],
            [0.76, 0.16],
            [0.76, 0.16],
            [0.68, 0.14],
            [0.64, 0],
          ],
          (k) => (k < 2 ? iron : black),
          { axis: 'z', n: 32 },
        );
    }),
    aftward(lowerEngine),
  );
}

// Four fans carry her when she hangs in the air: two under each wing.
const liftFans: { at: Plan; r: number; long: number }[] = [
  { at: [2.5, 4.3], r: 0.82, long: 1.5 },
  { at: [-6.1, 5.25], r: 0.98, long: 1.9 },
];
function lift(b: HullBuilder, s: number) {
  for (const {
    at: [x, y],
    r,
    long,
  } of liftFans) {
    const roof = bellyAt(x, y) + 0.3,
      low = Math.min(bellyAt(x - r, y), bellyAt(x, y)) - 0.42,
      wide = r * 1.17;
    // A teardrop under the wing, flat where the fan looks out of it.
    body(
      b,
      [
        [x - long, 0.12, roof, roof - 0.28],
        [x - long * 0.8, wide * 0.62, roof, mix(roof, low, 0.72)],
        [x - r * 0.9, wide * 0.95, roof, low],
        [x, wide, roof, low],
        [x + r * 0.9, wide * 0.92, roof, low],
        [x + long * 0.78, wide * 0.5, roof, mix(roof, low, 0.7)],
        [x + long * 0.95, 0.1, roof, roof - 0.28],
      ],
      (_, up) => (up < 0.1 ? iron : lowTone),
      { y: s * y, n: 20, step: afar() ? 0.9 : 0.45, crown: 2.2, belly: 4.6, ...(!afar() && { aft: 0.04, fore: 0.04 }) },
    );
    b.graft(
      part((f) => fan(f, r * 0.94, { blades: 24, depth: 0.1, hub: 0.24, blade: 0x56606e, light: 0x0b1018 })),
      facing([x, s * y, low - 0.06], [0, 0, -1], [1, 0, 0]),
    );
    if (afar()) continue;
    roundel(b, { at: () => low - 0.012, out: -1 }, [x, s * y], r * 1.13, r * 1.06, 0xb98a2e, { rise: 0 });
  }
}

// Long grilles lie along the chine ahead of the forward fans.
const louvre = { at: [4.55, 2.62] as Plan, length: 2.9, width: 0.78, heading: Math.atan2(1.48, -2.4) };
// And a slot over each after fan feeds it from above.
const slot = { at: [-3.35, 7.15] as Plan, length: 3.1, width: 0.5, heading: Math.atan2(0.9, -2.8) };

// Her wheels, down for a deck. The wells are shut in flight.
const ground = -3;
const legs: { at: Plan; r: number; tread: number }[] = [
  { at: [1.57, 2.13], r: 0.42, tread: 0.3 },
  { at: [-5.73, 3.68], r: 0.53, tread: 0.34 },
];
function gear(b: HullBuilder, s: number) {
  for (const {
    at: [x, y],
    r,
    tread,
  } of legs) {
    const hip = bellyAt(x, y),
      axle = ground + r;
    if (afar()) {
      b.box(x, s * y, (hip + axle) / 2, 0.24, 0.24, hip - axle + 0.3, steel);
      spin(
        b,
        [x, s * y, axle],
        [
          [0, -tread - 0.1],
          [r, -tread],
          [r, tread],
          [0, tread + 0.1],
        ],
        0x14171c,
        { axis: 'y', n: 20 },
      );
      continue;
    }
    const place = footing(belly, x, s * y);
    b.graft(
      part((f) => well(f, 2, 0.7, 0.5, { skin: skinOver(belly, place), floor: 0x10151d })),
      place,
    );
    spin(
      b,
      [x, s * y, hip + 0.4],
      [
        [0.15, 0],
        [0.15, -0.95],
        [0.15, -0.95],
        [0.19, -0.97],
        [0.19, -1.05],
        [0.19, -1.05],
        [0.1, -1.07],
        [0.1, axle - hip - 0.4],
      ],
      (k) => (k > 5 ? 0xb9c4d2 : k > 1 ? black : steel),
      { axis: 'z', n: 14 },
    );
    // A drag brace forward, the axle and a pair of wheels.
    const foot: Vec3 = [x, s * y, axle + 0.34],
      root: Vec3 = [x + 0.85, s * y, hip + 0.2];
    for (const d of [-0.07, 0.07])
      b.quad(
        [root[0], root[1] + d, root[2]],
        [root[0] - 0.12, root[1] + d, root[2]],
        [foot[0], foot[1] + d, foot[2]],
        [foot[0] + 0.1, foot[1] + d, foot[2]],
        slate,
      );
    spin(
      b,
      [x, s * y, axle],
      [
        [0.07, -tread - 0.16],
        [0.07, tread + 0.16],
      ],
      steel,
      { axis: 'y', n: 10 },
    );
    for (const side of sides)
      spin(
        b,
        [x, s * y + side * tread, axle],
        [
          [0, -0.15],
          [r * 0.52, -0.15],
          [r * 0.52, -0.15],
          [r * 0.6, -0.1],
          [r * 0.62, -0.14],
          [r * 0.9, -0.13],
          [r, -0.06],
          [r, 0.06],
          [r * 0.9, 0.13],
          [r * 0.62, 0.14],
          [r * 0.6, 0.1],
          [r * 0.52, 0.15],
          [r * 0.52, 0.15],
          [0, 0.15],
        ],
        (k) => (k < 3 || k > 9 ? zinc : 0x14171c),
        { axis: 'y', n: 22 },
      );
    // Doors hang open either side of the leg.
    for (const side of sides) b.box(x, s * y + side * 0.42, hip - 0.36, 1.9, 0.05, 0.72, lowTone);
  }
}
const gearDoors = (b: HullBuilder, s: number) => {
  for (const {
    at: [x, y],
  } of legs)
    plate(
      b,
      belly,
      four(
        [
          [x - 1.05, y - 0.38],
          [x + 1.05, y - 0.38],
          [x + 1.05, y + 0.38],
          [x - 1.05, y + 0.38],
        ],
        s,
      ),
      lowTone,
      { rise: 0.02, skirt: black },
    );
};

// The jump field. Emitters stand in a sunk channel along each shoulder, and
// singly on the wings and the belly, so that the field closes round her.
const channel = { y: 1.92, fore: 2.2, aft: -8.4, count: 8 };
function field(b: HullBuilder, s: number) {
  const { y, fore, aft, count } = channel;
  if (!afar()) {
    plate(
      b,
      top,
      four(
        [
          [aft, y - 0.34],
          [fore, y - 0.34],
          [fore + 0.5, y + 0.34],
          [aft, y + 0.34],
        ],
        s,
      ),
      0x1a2029,
      { rise: 0.014 },
    );
    for (const d of [-0.36, 0.36])
      scribe(
        b,
        top,
        mirrored(
          [
            [aft - 0.05, y + d],
            [fore + (d > 0 ? 0.55 : 0.05), y + d],
          ],
          s,
        ),
        0.05,
        gunmetal,
        { rise: 0.05 },
      );
    // The bus that feeds them.
    scribe(
      b,
      top,
      mirrored(
        [
          [aft, y],
          [fore - 0.3, y],
        ],
        s,
      ),
      0.1,
      slate,
      { rise: 0.05 },
    );
  }
  const post = (side: Side, [x, v]: Plan, l: number, w: number, tint: number, heading = 0) =>
    b.graft(
      part((f) => emitter(f, l, w, tint, 0x39414e, steel)),
      footing(side, x, s * v, s * heading),
    );
  for (let i = 0; i < count; i++) {
    const x = mix(aft + 0.75, fore - 0.55, i / (count - 1));
    post(top, [x, y], 0.78, 0.42, i % 3 === 1 ? 0xa99bff : ice);
  }
  for (const [x, v] of [
    [3.2, 4.9],
    [-2.35, 8.9],
    [-6.1, 9.45],
  ] as Plan[])
    post(top, [x, v], 0.7, 0.36, ice, Math.atan2(8.65, -11.3));
  for (const [x, v] of [
    [-1.2, 5.6],
    [-3.6, 8.1],
  ] as Plan[])
    post(belly, [x, v], 0.7, 0.36, ice, Math.atan2(8.65, -11.3));
}

// Plates, joints and paint on the skin.
function livery(b: HullBuilder, s: number) {
  const up = (line: Plan[], wide = 0.05, paint = seamTone) => scribe(b, top, mirrored(line, s), wide, paint);
  const under = (line: Plan[], wide = 0.05, paint = seamTone) => scribe(b, belly, mirrored(line, s), wide, paint);
  // A hoop over something round needs short steps, or it cuts through the skin.
  const hoop = (side: Side, x: number, wide: number) =>
    scribe(
      b,
      side,
      mirrored(
        [
          [x, 0],
          [x, wide],
        ],
        s,
      ),
      0.04,
      seamTone,
      { cut: 0.09, rise: 0.026 },
    );
  // Along the leading edge, a set distance in from it.
  const inFrom = (d: number, y: number): Plan => [lead(y) - d, y];
  // The flap: the small delta within the large one, free on its edges.
  const flap: Plan[] = [
    [-6.3, 4.5],
    [-5.2, 8.45],
    [trail(8.45) + 0.1, 8.45],
    [trail(4.5) + 0.14, 4.5],
  ];
  plate(b, top, four([flap[3], flap[2], flap[1], flap[0]], s), plateTone, { rise: 0.05, skirt: black });
  up([flap[0], flap[1], flap[2]], 0.11, black);
  up([flap[0], flap[3]], 0.11, black);
  // Armor ahead of it.
  plate(b, top, four([inFrom(0.75, 4.2), inFrom(0.75, 6.1), [-1.55, 6.05], [-1.55, 4.2]], s), plateTone, {
    rise: 0.035,
    skirt: seamTone,
  });
  plate(b, top, four([inFrom(0.75, 8), inFrom(0.75, 9.85), [-6.9, 9.85], [-3.6, 8.55]], s), plateTone, {
    rise: 0.035,
    skirt: seamTone,
  });
  if (afar()) return;
  up([inFrom(0.5, 2.6), inFrom(0.5, 10.1)]);
  up(
    [[P.seam - 20.5 + 0, P.seam - 0.06] as Plan, [trail(P.seam) + 0.05, P.seam - 0.06]].map(([, y], i): Plan => [
      i ? trail(y) + 0.05 : lead(y) - 0.1,
      y,
    ]),
    0.06,
    black,
  );
  for (const [x, from, to] of [
    [6.6, 1.15, 2.7],
    [4.9, 1.1, 3.9],
    [3, 2.35, 5.3],
    [0.6, 2.35, 4.1],
    [-1.8, 2.35, 4.2],
    [-5.4, 2.4, 4.9],
    [-9.2, 1.35, 3.9],
    [-10.5, 0.2, 3.2],
  ])
    up([
      [x, from],
      [x, to],
    ]);
  up([
    [7.3, 1.5],
    [4.6, 2.35],
    [-9.2, 2.6],
  ]);
  up([
    [0.6, 4.15],
    [-4.9, 4.15],
  ]);
  // Hoops round the spine, where its skin comes off the engine.
  for (const x of [2.6, 0.9, -1, -3.1, -5.3, -7.4, -8.9]) hoop(top, x, line(x)[4] * 1.02);
  // A hatch on the flank of the engine, as on the render.
  plate(
    b,
    top,
    four(
      [
        [-5.25, 0.86],
        [-4.5, 0.86],
        [-4.5, 1.1],
        [-5.25, 1.1],
      ],
      s,
    ),
    black,
    { rise: 0.03 },
  );
  // Belly joints.
  for (const [x, from, to] of [
    [6.3, 0.2, 2.4],
    [3.4, 1.1, 2.6],
    [0.2, 1.12, 4.6],
    [-2.55, 1.14, 5.9],
    [-10.45, 1.1, 3.1],
  ])
    under([
      [x, from],
      [x, to],
    ]);
  under([
    [5.6, 1.06],
    [-10.9, 1.16],
  ]);
  under([
    [1, 5.9],
    [-7.6, 7.9],
  ]);
  under([inFrom(0.45, 3.4), inFrom(0.45, 10)]);
  for (const x of [1.6, -0.8, -3.2, -5.6, -8, -9.8]) hoop(belly, x, 0.92);
  // Paint. A violet slash and two bars on each wing, and warnings at the slots.
  const slash = (d: number, w: number, paint: number) =>
    plate(
      b,
      top,
      four([inFrom(d, 6.45), inFrom(d + w, 6.45), inFrom(d + w - 0.3, 7.65), inFrom(d - 0.3, 7.65)], s),
      paint,
      { rise: 0.022 },
    );
  slash(1.1, 0.5, trim);
  slash(1.8, 0.16, 0xb9c4d2);
  slash(2.1, 0.16, 0xb9c4d2);
  // The mark of the rock, three feathers in a ring, on the shoulder.
  const mark: Plan = [4.35, 2.95];
  roundel(b, top, [mark[0], s * mark[1]], 0.56, 0.49, 0xb9c4d2);
  for (const [i, turn] of [-0.5, 0, 0.5].entries()) {
    const tip = 0.42 - Math.abs(i - 1) * 0.06;
    const at = (f: number, l: number): Plan => [
      mark[0] + f * Math.cos(turn) - l * Math.sin(turn) - 0.12,
      s * (mark[1] + f * Math.sin(turn) + l * Math.cos(turn)),
    ];
    plate(b, top, [at(-0.14, -0.03), at(tip * 0.6, -0.1), at(tip, 0), at(tip * 0.5, 0.07)], i === 1 ? trim : 0xb9c4d2, {
      rise: 0.026,
    });
  }
  const stripes = (side: Side, [x, y]: Plan, heading: number, length: number, off: number) => {
    const n = Math.round(length / 0.24),
      c = Math.cos(heading),
      d = Math.sin(heading);
    for (let i = 0; i < n; i++) {
      const t = -length / 2 + (i + 0.25) * (length / n);
      const at = (u: number, v: number): Plan => [x + u * c - v * d, s * (y + u * d + v * c)];
      plate(b, side, [at(t, off), at(t + 0.11, off), at(t + 0.19, off + 0.14), at(t + 0.08, off + 0.14)], 0xb98a2e, {
        rise: 0.022,
      });
    }
  };
  stripes(top, slot.at, slot.heading, slot.length, slot.width / 2 + 0.16);
  stripes(belly, louvre.at, louvre.heading, louvre.length, louvre.width / 2 + 0.16);
  // Handling lamps on the trailing corners of the flap, and the wingtips.
  for (const [x, y, tint] of [
    [-4.2, 10.05, s > 0 ? 0xff473b : 0x6dff9a],
    [-10.9, 2.2, 0xe7fbff],
  ]) {
    b.graft(
      part((f) => {
        block(f, 0, 0, 0.03, 0.34, 0.15, 0.09, black, { n: 8 });
        block(f, 0, 0, 0.075, 0.22, 0.08, 0.06, tint, { n: 8, glow: 1.9 });
      }),
      footing(top, x, s * y),
    );
  }
}

function stabilizer(b: HullBuilder, s: number) {
  const y0 = P.seam,
    section = {
      over: (c: number) => upperWing(mix(lead(y0), trail(y0), c), y0) - P.edge,
      under: (c: number) => P.edge - lowerWing(mix(lead(y0), trail(y0), c), y0),
    };
  // Out along the wing, round the bend and down to the foot.
  const path: [y: number, z: number, le: number, te: number, turn: number, thick: number][] = [
    [y0, P.edge, lead(y0), trail(y0), 0, 1],
    [10.52, 0.115, lead(10.45), trail(10.5), 10, 0.97],
    [10.74, 0.03, -3.42, -7.6, 34, 0.94],
    [10.86, -0.13, -3.62, -7.59, 62, 0.9],
    [10.9, -0.36, -3.83, -7.57, 80, 0.86],
    [10.94, -0.8, -4.13, -7.55, 85, 0.8],
    [11.02, -1.6, -4.78, -7.5, 86, 0.66],
    [11.08, -2.25, -5.3, -7.46, 86, 0.52],
    [11.09, -2.37, -5.46, -7.5, 86, 0.36],
    [11.09, -2.4, -5.62, -7.44, 86, 0.16],
  ];
  const ribs = path.map(([y, z, le, te, turn, thick]): BentRib => {
    const a = (turn * Math.PI) / 180;
    return { le: [le, y, z], te: [te, y, z], up: [0, Math.sin(a), Math.cos(a)], thick };
  });
  bentWing(
    b,
    ribs,
    section,
    (j, c, zone) => (zone === 'edge' ? black : j > 6 ? trim : c > 0.84 ? iron : zone === 'top' ? hullTone : lowTone),
    { starboard: s < 0, nose: 0.1 },
  );
}

export type FalconOptions = HullOptions & {
  /** Wheels down and the wells open, for a craft that stands on a deck. */
  gear?: boolean;
};
export function falconGeometry(detail = 1, options: FalconOptions = {}) {
  return coarse(detail, () => airframe(options));
}
function airframe({ openBays = false, gear: down = false }: FalconOptions) {
  const b = new HullBuilder();
  const close = !afar();
  const marks = [P.rim, P.stern[0], engineEnd, P.flap[0], trail(P.seam), lead(P.seam), P.root[0], 10.3, 11.2, 11.5];
  if (close) marks.push(-10.4, P.tipTrail[0], 8.35, 10.6, 10.9, 11.05, 11.3, 11.38, 11.44, 11.475);
  const marked = [...new Set(marks)].sort((a, c) => a - c);
  // The end of the upper engine is a wall, with a crease before it and behind.
  const stations = stationsThrough(marked, close ? 0.5 : 1).flatMap((x) => (x === engineEnd ? [x, x, x, x] : [x]));
  const rings = blendedSkin(b, {
    stations,
    half,
    bulge: (x) =>
      x > P.root[0]
        ? Math.min(0.06, half(x) * 0.5)
        : x < -10.9
          ? mix(0.03, 0.34, smooth((-10.9 - x) / 0.35))
          : x < P.tipTrail[0]
            ? 0.015
            : x < lead(P.seam)
              ? 0
              : 0.1,
    lanes: (x) => {
      const w = half(x);
      return [Math.min(line(x)[4] * 1.13, w * 0.5), Math.min(3.5, w * 0.78)];
    },
    top: (x, y, tail) => topAt(x, y, tail),
    belly: (x, y) => bellyAt(x, y),
    coat: (x, y, zone, lane) => {
      if (x > 11.05) return black;
      // The black brow along the nose ends in a step at the wing root.
      if (zone === 'edge') return black;
      if (x < P.stern[0]) return black;
      if (zone === 'belly') return lane === 0 && x < 4.6 ? iron : lowTone;
      return lane === 0 && x < 3.4 ? plateTone : hullTone;
    },
    counts: close ? [8, 8, 10, 4] : [9, 6, 8, 5],
  });
  // Every cut comes before what is laid on the skin: see HullBuilder.geometry.
  const openings = close
    ? sides.flatMap((s) => [
        { side: belly, ...louvre, s },
        { side: top, ...slot, s },
      ])
    : [];
  const mouths = openings.map(({ side, at: [x, y], length, width, heading, s }) => {
    const place = footing(side, x, s * y, s * heading),
      e = place.elements;
    const axis = (k: number): Vec3 => [e[4 * k], e[4 * k + 1], e[4 * k + 2]];
    b.cutRoom([e[12], e[13], e[14]], axis(0), axis(1), axis(2), length, width, 0.45);
    return { place, length, width, side, skin: skinOver(side, place) };
  });
  if (close) {
    const outline = [3.95, 4.5, 5.5, 6.9, 8.2, 9.3, 9.95].map((x): [number, number] => [x, ease(glass, x)[1] - 0.03]);
    b.cutWell([...outline, ...outline.map(([x, y]): [number, number] => [x, -y]).reverse()], 0.45);
  }
  if (down && close)
    for (const s of sides)
      for (const leg of legs) {
        const e = footing(belly, leg.at[0], s * leg.at[1]).elements;
        b.cutRoom([e[12], e[13], e[14]], [e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]], 2, 0.7, 0.5);
      }
  if (openBays)
    for (const { at, out, length, width } of falcon.bays) b.cutRoom(at, [1, 0, 0], [0, 1, 0], out, length, width, 0.6);

  for (const { place, length, width, side, skin } of mouths)
    b.graft(
      part((f) =>
        side === top
          ? well(f, length, width, 0.42, { skin, slats: 9, slat: 0x2b3340, floor: 0x0a0e15 })
          : well(f, length, width, 0.5, { skin, slats: 13, slat: gunmetal, floor: 0x0a0e15, lean: 1.3 }),
      ),
      place,
    );
  if (!openBays) for (const bay of falcon.bays) shutDoors(b, bay);
  stern(b, rings[0]);
  cockpit(b);
  turret(b);
  // The black brow: a plate over each side of the nose.
  for (const s of sides) {
    stabilizer(b, s);
    lift(b, s);
    field(b, s);
    livery(b, s);
    if (down) gear(b, s);
    else if (close) gearDoors(b, s);
  }
  return b.geometry();
}
