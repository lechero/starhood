import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import { ease } from '../hull-kit';
import {
  bar,
  block,
  drive,
  edge,
  hatchBox,
  pad,
  place,
  plate,
  seam,
  seamGlow,
  second,
  stack,
  stolen,
  trapHatch,
  vents,
  type Box,
  type Span,
} from './omni-kit';

// The Omni Union warp disruptor, 100 m: a stolen ship. The people who built
// her are gone. Of theirs are the slim fluted hull, the great ring round it
// and the curved ribs that carry the ring, all in pale metal and without one
// straight line. The Omni Union sawed off the ribs behind the ring, bit the
// hull between two half blocks and holds the ring with four square masts.
// From ahead or astern she is a cross in a circle.
// In metres from the middle of the ship.

const k = 4;
const outs: Vec3[] = [
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
];
const toUnits = (p: number[]) => p.map((n) => n * k) as Vec3;
/** A place round the long axis, by its angle from the crown. */
const around = (x: number, r: number, angle: number): Vec3 => [x, r * Math.sin(angle), r * Math.cos(angle)];

// ── What was stolen ─────────────────────────────────────────────────────

// Metres aft of the bow, then half beam, half height, the height of the
// middle and the depth of the flutes.
const lines = [
  [0, 0.05, 0.05, -2.2, 0],
  [5, 1.1, 0.9, -1.7, 0],
  [22, 4.5, 3.6, -0.4, 0.05],
  [42, 7.2, 5.9, 0.4, 0.08],
  [58, 7.4, 6.2, 0.4, 0.08],
  [78, 5, 4.4, 0, 0.06],
  [94, 1.9, 1.7, -0.8, 0.03],
  [100, 0.05, 0.05, -1.4, 0],
];
const flutes = 8,
  // Points across one flute. The first and the last cell are its valley.
  fine = 8;
function spindle(b: HullBuilder) {
  const rings = Array.from({ length: 73 }, (_, j) => {
    const s = (j / 72) * 100,
      [, wide, high, z, deep] = ease(lines, s);
    return Array.from({ length: flutes * fine }, (_, i) => {
      const a = ((i / fine - 0.5) * Math.PI * 2) / flutes,
        r = 1 - deep * (1 - Math.abs(Math.cos((a * flutes) / 2)));
      return toUnits([50 - s, wide * r * Math.sin(a), z + high * r * Math.cos(a)]);
    });
  });
  b.shell(rings, (j, i) => ((i % fine) % (fine - 1) || j < 3 || j > 69 ? stolen : edge));
}

/** A smooth lens on a surface: `along` and `across` are its half axes and `out` its height. */
function lens(b: HullBuilder, at: Vec3, along: Vec3, across: Vec3, out: Vec3, paint: number, glow = 0) {
  const rings = [0, 0.3, 0.6, 0.85, 1].map((t) => {
    const r = Math.cos((t * Math.PI) / 2),
      h = Math.sin((t * Math.PI) / 2);
    return Array.from({ length: 20 }, (_, i) => {
      const a = (i * Math.PI) / 10;
      return toUnits(at.map((n, m) => n + r * (along[m] * Math.cos(a) + across[m] * Math.sin(a)) + h * out[m]));
    });
  });
  b.shell(rings, paint, { glow });
}
/** An emitter: a boss in a lit eye with a dark rim. It looks along the angle, to the ring or back at the hull. */
function emitter(
  b: HullBuilder,
  at: Vec3,
  angle: number,
  way: 1 | -1,
  [long, wide]: [number, number],
  turned: boolean,
) {
  const radial = around(0, way, angle),
    tangent = around(0, 1, angle + Math.PI / 2);
  const axes = (grow: number): [Vec3, Vec3] => {
    const x: Vec3 = [(turned ? wide : long) + grow, 0, 0],
      t = tangent.map((n) => n * ((turned ? long : wide) + grow)) as Vec3;
    return [x, t];
  };
  lens(b, at, ...axes(0.55), radial.map((n) => n * 0.75) as Vec3, edge);
  lens(b, at, ...axes(0), radial.map((n) => n * 1.1) as Vec3, drive, seamGlow);
  lens(b, at, ...axes(-0.55), radial.map((n) => n * 1.6) as Vec3, stolen);
}

// The ring: sixteen swollen coils with a lit neck between each two. The
// profile gives the place along one coil and how thick it is there.
const radius = 40.6,
  coils = 16;
const profile = [
  [0, 0.68],
  [0.026, 0.68],
  [0.05, 0.88],
  [0.1, 0.96],
  [0.2, 1],
  [0.3, 1],
  [0.315, 0.94],
  [0.355, 0.94],
  [0.37, 1],
  [0.5, 1.02],
  [0.63, 1],
  [0.645, 0.94],
  [0.685, 0.94],
  [0.7, 1],
  [0.8, 1],
  [0.9, 0.96],
  [0.95, 0.88],
  [0.974, 0.68],
];
function ring(b: HullBuilder) {
  const steps = profile.length,
    pitch = (Math.PI * 2) / coils;
  const rings = Array.from({ length: coils * steps + 1 }, (_, j) => {
    const [t, thick] = profile[j % steps],
      angle = (Math.floor(j / steps) - 0.5 + t) * pitch;
    return Array.from({ length: 22 }, (_, i) => {
      const a = (i * Math.PI) / 11;
      return toUnits(around(5.4 * thick * Math.cos(a), radius + 3.3 * thick * Math.sin(a), angle));
    });
  });
  const lit = (j: number) => j % steps === 0 || j % steps === steps - 1;
  b.shell(rings, (j) => (lit(j) ? seam : [6, 11].includes(j % steps) ? edge : stolen), {
    glow: (j) => (lit(j) ? seamGlow : 0),
  });
}

/** A rib from the hull to the ring, a quarter of an ellipse. The part from `from` to 1 is left of it. */
function rib(b: HullBuilder, angle: number, way: 1 | -1, from: number) {
  const reach = 30,
    foot = 2.2,
    n = Math.ceil((1 - from) * 24);
  const rings = Array.from({ length: n + 1 }, (_, j) => {
    const t = from + ((1 - from) * j) / n,
      a = (t * Math.PI) / 2,
      x = way * reach * (1 - Math.sin(a)),
      r = foot + (radius - 2 - foot) * (1 - Math.cos(a));
    // Across the rib in the plane of its curve, and square to that plane.
    const slope = Math.atan2((radius - 2 - foot) * Math.sin(a), reach * Math.cos(a)),
      // It grows out of the hull like a vein and spreads again at the ring.
      root = Math.min(1, 0.12 + t * 3),
      broad = (1.1 + 1.6 * Math.max(0, t - 0.4)) * root,
      thin = (0.62 + 0.5 * t) * root;
    return Array.from({ length: 14 }, (_, i) => {
      const p = (i * Math.PI) / 7,
        u = broad * Math.cos(p),
        v = thin * Math.sin(p),
        [, y, z] = around(0, r + u * Math.cos(slope), angle),
        [, ty, tz] = around(0, v, angle + Math.PI / 2);
      return toUnits([x + way * u * Math.sin(slope), y + ty, z + tz]);
    });
  });
  b.skin(rings, stolen, edge);
}

// ── What holds it ───────────────────────────────────────────────────────

const jaw: { x: Span; y: number; z: number } = { x: [-44, -18], y: 13, z: 10 };
/** A box on one side of the ship: its reach along x, across, and out from the long axis. */
const beside = (out: Vec3, x: Span, across: Span, up: Span): Box => {
  const rise: Span = out[1] + out[2] > 0 ? up : [-up[1], -up[0]];
  return out[1] ? [x, rise, across] : [x, across, rise];
};

/** A mast from the jaws to the ring, in lengths with a lit seam between each two, and the clamp at its head. */
function mast(b: HullBuilder, out: Vec3) {
  const foot = out[1] ? jaw.y : jaw.z,
    head = 42.8,
    n = 4,
    pitch = (head - foot) / n;
  const put = (x: Span, half: number, up: Span, paint: number, glow = 0) =>
    bar(b, k, beside(out, x, [-half, half], up), paint, glow);
  put([-25.4, -18.4], 3.6, [foot - 0.2, foot + 1.2], second);
  for (let i = 0; i < n; i++) {
    const [lo, hi] = [foot + i * pitch, foot + (i + 1) * pitch];
    put([-24, -19.6], 2.2, [lo + 0.25, hi - 0.25], block);
    put([-24.5, -19.1], 2.7, [lo + 0.6, lo + 1.9], second);
    put([-24.5, -19.1], 2.7, [hi - 1.9, hi - 0.6], second);
    // Conduits on both sides, and the seam.
    for (const x of [-22.9, -21.1]) put([x - 0.4, x + 0.4], 2.55, [lo + 1.9, hi - 1.9], edge);
    if (i) put([-23.8, -19.8], 2, [lo - 0.17, lo + 0.17], seam, seamGlow);
  }
  // The arm to the clamp.
  put([-19.6, -13.9], 2.2, [38.2, 42.6], block);
  put([-13.9, -13.56], 2, [38.4, 42.4], seam, seamGlow);
  put([-13.56, -7.8], 2.2, [38.2, 42.6], block);
  put([-9.6, -7.8], 3.1, [37.3, 43.5], second);

  // Two jaws about the ring that all but meet, and the bolts through them.
  put([-7.8, 7.8], 5.6, [35.8, 40.35], block);
  put([-7.8, 7.8], 5.6, [40.85, 45], block);
  for (const side of [-1, 1]) {
    const x: Span = side > 0 ? [6.3, 7.5] : [-7.5, -6.3];
    bar(b, k, beside(out, x, [-5.3, 5.3], [40.35, 40.85]), seam, seamGlow);
    for (const v of [-3.9, 3.9])
      bar(b, k, beside(out, side > 0 ? [7.6, 8.5] : [-8.5, -7.6], [v - 0.9, v + 0.9], [36.6, 44.2]), second);
  }
  const top = place(k, out.map((n) => n * 45) as Vec3, out),
    inner = place(k, out.map((n) => n * 35.8) as Vec3, out);
  for (const u of [-5.4, 5.4]) plate(b, top, [u - 1.9, u + 1.9], [-5, 5], [0, 0.45], second);
  // The bite: a plate that wedges the inner jaw.
  plate(b, (u, v, w) => inner(u, v, -w), [-6.6, 6.6], [-4.4, 4.4], [0, 0.9], second, { cut: 0.6 });
}

const lasers = [1, -1].map((side): [Vec3, Vec3] => [
  [0, side * 45, 0],
  [0, side, 0],
]);
const hatches = [1, -1].map((side) => {
  const out: Vec3 = [0, side, 0];
  return { out, box: hatchBox([-34, side * jaw.y, -5], out) };
});
const spare: Vec3 = [-35, 0, jaw.z];

export function geometry() {
  const b = new HullBuilder();
  const diagonals = [1, 3, 5, 7].map((n) => (n * Math.PI) / 4);

  spindle(b);
  ring(b);
  for (const angle of diagonals) {
    rib(b, angle, 1, 0);
    // The stub the saw left behind the ring.
    rib(b, angle, -1, 0.8);
  }
  // The emitters: eight in the ring that look in, four on the hull that look out.
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) * Math.PI) / 4;
    emitter(b, around(0, radius - 3, angle), angle, -1, [3.4, 1.9], true);
  }
  for (const [angle, r] of [
    [0, 6.3],
    [Math.PI, 5.5],
    [Math.PI / 2, 7.15],
    [-Math.PI / 2, 7.15],
  ])
    emitter(b, around(-7.5, r, angle), angle, 1, [3.6, 1.2], false);

  // One block sawn in two. The halves bite the hull, with the seam between them.
  stack(b, k, {
    at: [jaw.x[1], 0, -jaw.z],
    size: [26, 26, 10],
    layers: [['#'], ['#']],
    cuts: hatches.map((h) => h.box),
    clear: [
      // The hull goes in at the bow face and comes out between the vents.
      [
        [jaw.x[1] - 1, jaw.x[1] + 1],
        [-13, 13],
        [-10, 10],
      ],
      [
        [jaw.x[0] - 1, jaw.x[0] + 1],
        [-13, 13],
        [-10, 10],
      ],
      ...outs.map((out) => beside(out, [-26, -18], [-4.4, 4.4], out[1] ? [12, 14] : [9, 11])),
      [
        [spare[0] - 4, spare[0] + 4],
        [-4, 4],
        [9, 11],
      ],
    ],
    patterns: ['rack', 'split', 'ports', 'duct'],
    seed: 'jaws',
  });
  for (const { out, box } of hatches) trapHatch(b, k, box, out);
  for (const out of outs) mast(b, out);

  // A square collar further forward, and four straight conduits that feed it.
  const collar: Span = [1.5, 5.5];
  for (const out of outs) {
    const near = out[1] ? 8.2 : 7.4,
      // The uprights stand between the beams.
      wide = out[1] ? 7.4 : 10.4;
    bar(b, k, beside(out, collar, [-wide, wide], [near, near + 2.2]), out[1] ? block : second);
    // A jack that presses on the hull, and a clamp at the mouth of the jaws.
    bar(b, k, beside(out, [2.3, 4.7], [-1.6, 1.6], [5, near + 3]), edge);
    bar(b, k, beside(out, [-18, -15.4], [-wide, wide], [near, near + 1.8]), second);
  }
  for (const y of [-9.3, 9.3])
    for (const z of [-8.5, 8.5]) {
      bar(
        b,
        k,
        [
          [-15.6, 1.6],
          [y - 0.6, y + 0.6],
          [z - 0.6, z + 0.6],
        ],
        block,
      );
      for (const x of [-11, -3.4])
        bar(
          b,
          k,
          [
            [x - 0.7, x + 0.7],
            [y - 0.95, y + 0.95],
            [z - 0.95, z + 0.95],
          ],
          second,
        );
    }

  for (const y of [-8.4, 8.4])
    for (const z of [-5.2, 5.2]) vents(b, k, [jaw.x[0], y, z], [-1, 0, 0], [5.6, 4.6], 1, 1, 3);
  for (const [at, out] of lasers) pad(b, k, at, out, 6.4, 0.6);
  pad(b, k, spare, [0, 0, 1], 6.4, 0.6);
  return b.geometry();
}
