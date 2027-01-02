import type { Vec3 } from '../../../lib/astro/kepler';
import type { HullBuilder } from '../../aurora/mesh';
import { black } from '../../aurora/mesh';
import { block, body, foil, level, spin, wing, type P2, type Rib } from '../../aurora/surfaces';
import { ease, stops } from '../../hull-kit';
import {
  across,
  add,
  amber,
  blend,
  blued,
  bone,
  brass,
  chance,
  coal,
  copper,
  crew,
  drive,
  ember,
  graphite,
  iron,
  lamp,
  mix,
  pitch,
  plate,
  plum,
  ramp,
  sailOf,
  skinOf,
  stencil,
  straw,
  tube,
  veins,
  type Sail,
  type Skin,
} from './dragon-kit';

// The large parts that the Dragon and the Super Dragon have in common, each
// drawn from the figures of the craft that wears it.

const sides = [1, -1];
const glassBlue = 0x1672a6,
  sky = 0x53cafa;

/** Armor round a neck, in collars: each one lies under the edge of the next. */
export function collars(
  b: HullBuilder,
  skin: Skin,
  o: { from: number; n: number; pitch: number; low?: number; dark?: number; light?: number },
) {
  const { from, n, pitch, low = 0.3, dark = iron, light = graphite } = o;
  for (let i = 0; i < n; i++) {
    const x = from + i * pitch;
    plate(b, skin, 1, [x, x + pitch * 1.2], [low, 2 - low], blend(dark, light, 0.35 + 0.5 * chance(i, 3)), {
      lift: 0.11,
      fore: 0.02,
      nu: 12,
      round: 0.14,
      edge: 0.05,
    });
  }
}

/**
 * Heat scales. They overlap like tiles, each row under the aft edge of the
 * one ahead. What the plant cannot put through the wings leaves between
 * them, so the edges over the reactor glow.
 */
export function scales(
  b: HullBuilder,
  skin: Skin,
  o: {
    /** The middle of the aftmost row. */
    from: number;
    rows: number;
    pitch: number;
    /** The width of one scale and of the whole field each side of the crown, in shares of the way up. */
    width: number;
    reach: number;
    /** Paint from the fore end to the aft end. */
    heat: number[];
    lift?: number;
  },
) {
  const { from, rows, pitch, width, reach, heat, lift = 0.11 } = o,
    wide = Math.ceil(reach / width);
  for (let j = 0; j < rows; j++) {
    const x = from + j * pitch,
      near = 1 - j / (rows - 1);
    for (let i = -wide; i <= wide; i++) {
      const off = (i + (j % 2 ? 0.5 : 0)) * width,
        far = Math.abs(off);
      if (far > reach) continue;
      // Both sides take the same figures, so the field is even about the crown.
      const pick = chance(j * 1.7, far * 37),
        hot = near > 0.4 && near < 0.92 && far < reach * 0.78;
      plate(
        b,
        skin,
        1,
        [x - pitch * 0.5, x + pitch * 0.93],
        [1 + off - width * 0.48, 1 + off + width * 0.48],
        ramp(heat, near + 0.16 * (pick - 0.5), 0.84 + 0.3 * chance(j, far * 53)),
        {
          lift: lift * (1 + 0.27 * pick),
          fore: 0.015,
          round: pitch * 0.33,
          nu: 3,
          tuck: true,
          ...(hot ? { rim: { paint: ember, glow: 1.1 + 0.6 * pick } } : {}),
        },
      );
    }
  }
}

export type Cockpit = {
  hull: number[][];
  /** Station, half width and height over the hull. The ends close to a point. */
  canopy: number[][];
  floor: number;
  /** Rows of chairs: where, how high, and the places across. */
  rows: { x: number; z: number; across: number[]; suit: number }[];
  /** Stations of the hoops. */
  hoops: number[];
};
const wellOf = ({ canopy }: Cockpit): P2[] =>
  stops(canopy, 0.5, canopy[1][0] - 0.15, canopy.at(-2)![0] + 0.45).map((x) => [x, ease(canopy, x)[1] - 0.05]);
const mirrored = (half: P2[]): P2[] => [...half, ...half.map(([x, y]): P2 => [x, -y]).reverse()];

/** Open the hull for the crew. Like every cut it comes before any other part. */
export const cutCockpit = (b: HullBuilder, o: Cockpit) => b.cutWell(mirrored(wellOf(o)), o.floor);

/** The cabin under a framed canopy: its glass is clear, so one looks at the crew. */
export function cockpit(b: HullBuilder, o: Cockpit) {
  const { hull, canopy, floor, rows, hoops } = o,
    [aft, fore] = [canopy[0][0], canopy.at(-1)![0]];
  const deck = (x: number, y: number) => {
    const [, half, top, bottom, power] = ease(hull, x),
      mid = (top + bottom) / 2;
    return mid + (top - mid) * (1 - Math.min(1, Math.abs(y) / half) ** power) ** (1 / power);
  };
  const glass = (x: number, a: number): Vec3 => {
    const [, half, height] = ease(canopy, x),
      c = Math.cos(a),
      sill = deck(x, half) - 0.02;
    return [x, half * Math.sign(c) * Math.abs(c) ** 0.85, sill + (height + deck(x, 0) - sill) * Math.sin(a) ** 0.85];
  };
  const pane = (x0: number, x1: number, a0: number, a1: number, paint: number, cells = 6) =>
    b.patch(
      Array.from({ length: cells + 1 }, (_, j) =>
        Array.from({ length: 7 }, (_, i) => glass(x0 + ((x1 - x0) * j) / cells, a0 + ((a1 - a0) * i) / 6)),
      ),
      paint,
    );
  // In a parked row nobody looks in.
  if (level() < 0.6) return pane(aft, fore, 0, Math.PI, glassBlue, 8);
  // The well: its walls and the floor.
  const half = wellOf(o),
    rim = mirrored(half),
    loop = [...rim, rim[0]];
  b.patch(
    [loop.map(([x, y]): Vec3 => [x, y, deck(x, y) + 0.01]), loop.map(([x, y]): Vec3 => [x, y * 0.94, floor + 0.02])],
    iron,
  );
  for (let i = 1; i < half.length; i++) {
    const [[x0, y0], [x1, y1]] = [half[i - 1], half[i]],
      z = floor + 0.03;
    b.quad([x0, -y0, z], [x0, y0, z], [x1, y1, z], [x1, -y1, z], coal);
  }
  // The crew, each row with a lit console ahead of it.
  for (const [i, { x, z, across: places, suit }] of rows.entries()) {
    const wide = Math.max(...places) - Math.min(...places) + 0.34;
    for (const y of places) crew(b, [x, y, z], suit, i ? lamp : amber);
    b.box(x + 0.66, 0, z + 0.06, 0.2, wide, 0.42, coal);
    for (const y of places) b.box(x + 0.55, y, z + 0.22, 0.03, 0.28, 0.15, i ? sky : amber, 0.9);
    if (places.length > 1) b.box(x + 0.55, 0, z + 0.22, 0.03, 0.2, 0.15, sky, 0.9);
  }
  const wall = ease(canopy, rows[0].x)[1] - 0.12,
    shelf = rows[0].z + 0.14;
  for (const s of sides) {
    b.box(rows[0].x - 0.3, s * wall, shelf, 1.5, 0.1, 0.12, coal);
    for (let i = 0; i < 5; i++)
      b.box(rows[0].x - 0.86 + i * 0.27, s * (wall - 0.01), shelf + 0.065, 0.14, 0.05, 0.02, i % 2 ? amber : sky, 0.8);
  }
  // The frame: a sill all round, hoops, and a beam along each edge of the roof.
  const roof = 0.98;
  for (const s of sides) {
    const along = (a: number, r: number, paint: number, inset: number) => {
      const xs = Array.from({ length: 15 }, (_, i) => aft + inset + ((fore - aft - 2 * inset) * i) / 14);
      tube(
        b,
        xs.map((x) => glass(x, s > 0 ? a : Math.PI - a)),
        xs.map(() => r),
        paint,
        { n: 8 },
      );
    };
    along(0.02, 0.055, brass, 0);
    along(roof, 0.032, iron, 0.1);
  }
  for (const x of hoops)
    tube(
      b,
      Array.from({ length: 15 }, (_, i) => glass(x, 0.02 + ((Math.PI - 0.04) * i) / 14)),
      Array(15).fill(0.055),
      iron,
      { n: 8, up: [1, 0, 0] },
    );
  // The roof is tinted, for a strong sun stands over it.
  const edges = [aft, ...hoops, fore];
  for (let i = 1; i < edges.length; i++)
    pane(
      edges[i - 1] + (i > 1 ? 0.06 : 0),
      edges[i] - (i < edges.length - 1 ? 0.06 : 0),
      roof,
      Math.PI - roof,
      glassBlue,
    );
}

// An open throat on the end of a trunk: a raked mouth with a bone lip, a
// grille against debris, and fans at the end of the duct, lit from behind by
// the heat of the plant. `deep` is where the duct ends, and its middle there.
export function throat(
  b: HullBuilder,
  ring: Vec3[],
  o: { deep: [x: number, z: number]; shrink?: number; fans: number[]; fan: number; vanes: number[]; rake?: number },
) {
  const { deep, shrink = 0.68, fans, fan, vanes, rake = 0.5 } = o;
  const spanOf = (k: number) => {
    const all = ring.map((p) => p[k]);
    return [Math.min(...all), Math.max(...all)];
  };
  const [y0, y1] = spanOf(1),
    [z0, z1] = spanOf(2),
    cy = (y0 + y1) / 2,
    mid = (z0 + z1) / 2,
    high = (z1 - z0) / 2,
    x = ring[0][0];
  const at = (scale: number, reach: number): Vec3[] =>
    ring.map(([, y, z]) => [x + reach + rake * (z - mid), cy + (y - cy) * scale, mid + (z - mid) * scale]);
  const back = (scale: number, to: number, low: number): Vec3[] =>
    ring.map(([, y, z]) => [to, cy + (y - cy) * scale, low + (z - mid) * scale]);
  const [end, low] = deep,
    half = (x + end) / 2 - 0.1,
    tones = [iron, bone, bone, bone, bone, coal, iron, coal, pitch];
  b.shell(
    [
      ring,
      at(1, 0.34),
      at(1, 0.34),
      at(1.015, 0.5),
      at(0.985, 0.6),
      at(0.93, 0.56),
      at(0.88, 0.3),
      back((0.88 + shrink) / 2, half, (mid + low) / 2),
      back(shrink, end, low),
      back(0, end, low),
    ],
    (j) => tones[j],
  );
  if (level() < 0.6) return;
  for (const s of fans) {
    spin(
      b,
      [end + 0.06, s, low],
      [
        [fan, 0.04],
        [fan * 0.86, 0.06],
        [fan * 0.34, 0],
      ],
      (k) => (k ? ember : brass),
      { n: 24, glow: (k) => (k ? 0.9 : 0) },
    );
    spin(
      b,
      [end + 0.08, s, low],
      [
        [fan * 0.34, 0],
        [fan * 0.3, 0.2],
        [0, 0.34],
      ],
      iron,
      { n: 12 },
    );
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14,
        blade = (r: number, turn: number, to: number): Vec3 => [
          end + to,
          s + fan * r * Math.cos(a + turn),
          low + fan * r * Math.sin(a + turn),
        ];
      b.quad(blade(0.31, 0, 0.24), blade(0.9, -0.1, 0.2), blade(0.9, 0.2, 0.1), blade(0.31, 0.34, 0.12), iron);
    }
  }
  for (const y of vanes)
    wing(
      b,
      [
        { le: [x + 0.4, y, mid + high * 0.88], te: [x - 0.6, y, mid + high * 0.88], t: 0.1 },
        { le: [x - 0.4, y, mid - high * 0.94], te: [x - 1.3, y, mid - high * 0.94], t: 0.1 },
      ],
      (_, chord) => (chord < 0.12 ? straw : iron),
      { up: [0, 1, 0], m: 5, cut: 1, tip: 0 },
    );
}

/** An engine barrel, half sunk in the deck, with gills over the chamber and a drive at its end. */
export function barrel(b: HullBuilder, [x, y, z]: Vec3, r: number, petals: number) {
  body(
    b,
    [
      [x - 0.02, r, r, -r, 2, 2],
      [x + 1.2, r * 1.1, r * 1.1, -r * 1.05, 2, 2],
      [x + 3, r * 1.02, r * 1.12, -r * 0.9, 2, 2],
      [x + 4.4, r * 0.62, r * 0.9, -r * 0.5, 2, 2],
      [x + 5.3, r * 0.2, r * 0.55, 0, 2, 2],
    ],
    (at, up) => (at < x + 0.5 ? plum : at < x + 1.1 ? blued : up > 0.34 ? graphite : coal),
    { y, z, n: 24, step: 2 },
  );
  drive(b, [x, y, z], r * 0.94, { petals });
  if (level() < 0.6) return;
  for (let i = 0; i < 3; i++)
    block(b, x + 1.6 + i * 0.36, y, z + r * 1.1 - 0.02, 0.14, r * (1 - i * 0.14), 0.1, i % 2 ? iron : brass, { n: 8 });
}

export type Pinion = Sail & {
  /** How far out the arm ends and the fingers begin. */
  wrist: number;
  /** Where the arm leaves the shoulder, and where the inner radiator starts. */
  shoulder: number;
  root?: P2;
  girth?: number;
  /** Pipes between two fingers. */
  pipes?: number;
  step?: number;
  /** Points along the chord. */
  m?: number;
};
// One wing. An armored arm runs along the leading edge to the wrist, and
// fingers fan out from there to the points of the trailing edge. They carry
// the coolant, and the skin between them is the radiator.
export function pinion(b: HullBuilder, s: number, o: Pinion) {
  const { wrist: bend, shoulder, root, girth = 1, pipes = 7, step = 0.36, m = 14, edge, tips } = o,
    fine = level() > 0.6,
    { rib, trail, on, lead } = sailOf(o, s),
    last = edge.at(-1)![0];
  const ys = stops(
    tips.map(([y]) => [y]),
    step / level(),
  );
  const ribs = ys.map(rib),
    far = [0],
    centre = (r: Rib) => mix(r.le, r.te, 0.5);
  for (let i = 1; i < ribs.length; i++)
    far.push(far[i - 1] + Math.hypot(...add(centre(ribs[i]), centre(ribs[i - 1]), -1)));
  const total = far.at(-1)! + 0.1;
  const out = (span: number) => {
    const i = Math.max(
      1,
      far.findIndex((v) => v >= span * total),
    );
    return (ys[i - 1] + ys[i]) / 2;
  };
  const inner = root ? root[1] : shoulder;
  wing(
    b,
    ribs,
    (span, chord, upper) => {
      const y = out(span);
      if (chord < 0.04) return y > bend - 0.2 ? bone : iron;
      if (y < inner) return upper ? graphite : coal;
      if (chord > 0.94) return iron;
      return upper ? (fine ? pitch : 0x5a2c1a) : coal;
    },
    { up: [0, 0, 1], m, cut: 9, tip: 0.1 },
  );
  const wrist: P2 = [lead(bend) - 0.5 * girth, bend - 0.05],
    ends = tips.filter(([y]) => y >= bend).map(([y]): P2 => [trail(y) + 0.05, Math.min(y, last - 0.05)]);
  for (const face of fine ? [1, -1] : [1]) {
    for (const [i, end] of ends.entries()) {
      const n = 9,
        full = (0.3 - 0.03 * i) * girth,
        radii = Array.from({ length: n + 1 }, (_, k) => 0.04 + (full - 0.04) * (1 - k / n) ** 0.8);
      tube(
        b,
        across(on, wrist, end, face, n).map(([x, y, z], k): Vec3 => [x, y, z - face * radii[k] * 0.25]),
        radii,
        (k) => (k > n - 2 ? bone : k === 1 ? brass : blend(graphite, iron, k / n)),
        { n: 10, flat: 0.62, half: face },
      );
    }
    // The arm closes into the shoulder at its inner end.
    const arm = Array.from({ length: 13 }, (_, k) => shoulder + ((bend - shoulder) * k) / 12);
    tube(
      b,
      arm.map((y, k) => on(lead(y) - 0.5 * girth - (k ? 0 : 0.3), y, face, -0.16 * girth)),
      arm.map((_, k) => (k ? girth * (Math.min(0.46, 0.2 + 0.09 * k) - 0.008 * k) : 0)),
      (k) => (k % 5 === 4 ? iron : graphite),
      { n: 14, flat: 0.72, half: face },
    );
  }
  // A horn on the wrist, for the jammers.
  const { le } = rib(bend),
    horn = (x: number, y: number, z: number): Vec3 => [le[0] + x * girth, s * (bend + y * girth), le[2] + z * girth];
  tube(
    b,
    [horn(-0.8, -0.05, 0), horn(0, 0.02, 0.04), horn(0.8, 0.16, 0.02), horn(1.55, 0.22, -0.1), horn(2.05, 0.2, -0.24)],
    [0.34, 0.35, 0.24, 0.12, 0].map((r) => r * girth),
    (k) => (k > 1 ? bone : k ? brass : graphite),
    { n: 14 },
  );
  // Running lights: red to port and green to starboard.
  const tip = rib(last);
  block(
    b,
    (tip.le[0] + tip.te[0]) / 2 - 0.1,
    s * (last + 0.08),
    tip.le[2],
    0.9,
    0.12,
    0.12,
    s > 0 ? 0xff3b30 : 0x35e07a,
    {
      n: 8,
      glow: 1.8,
    },
  );
  if (!fine) return;
  const line = (end: P2): [P2, P2] => [wrist, end];
  for (const face of [1, -1]) {
    // The lower side faces the deck when she is home, so it runs cooler.
    const heat = face > 0 ? 1 : 0.35;
    if (root)
      veins(b, on, [root, [trail(root[1]) + 0.1, root[1] + 0.05]], line(ends[0]), face, pipes + 2, {
        from: 0.2,
        heat,
        width: 0.06 * girth,
      });
    for (let i = 1; i < ends.length; i++)
      veins(b, on, line(ends[i - 1]), line(ends[i]), face, pipes, { from: 0.17, heat, width: 0.05 * girth });
  }
}

/** A fin with a bone leading edge, and her number on both faces, a unit high. Its ribs run from the root up. */
export function fin(b: HullBuilder, s: number, ribs: Rib[], number?: string, trim = copper) {
  const { up } = wing(
    b,
    ribs,
    (span, chord) => (chord < 0.06 ? bone : span > 0.93 ? brass : span > 0.8 ? trim : chord > 0.74 ? iron : graphite),
    { m: 12, cut: 0.4, tip: 0.12 },
  );
  if (!number || level() < 0.6) return;
  const low = ribs[0],
    high = ribs.at(-1)!;
  // The fins lean out, so one face of each looks up and the other looks abeam.
  for (const face of [1, -1]) {
    const on = (chord: number, span: number): Vec3 => {
      // The fin bends at each rib, and a number on it bends with it.
      const along = span * (ribs.length - 1),
        i = Math.min(ribs.length - 2, Math.floor(along)),
        [a, c] = [ribs[i], ribs[i + 1]],
        k = along - i;
      const middle = mix(mix(a.le, c.le, k), mix(a.te, c.te, k), chord);
      return add(middle, up, face * ((a.t + (c.t - a.t) * k) * foil(chord) + 0.02));
    };
    // Whoever reads it has the bow at the left on one face and at the right on the other.
    const aft = s > 0 === face < 0,
      tall = 1 / Math.hypot(...add(low.le, high.le, -1)),
      wide = 1 / Math.hypot(...add(mix(low.le, high.le, 0.5), mix(low.te, high.te, 0.5), -1)),
      from = 0.4 - 0.69 * wide;
    stencil(
      b,
      number,
      (along, rise) => on(aft ? from + along * wide : from + (1.38 - along) * wide, 0.42 + rise * tall),
      bone,
    );
  }
}

/** A pair of attitude jets in a skin. */
export function jets(b: HullBuilder, skin: Skin, s: number, x: number, u: number, size = 1) {
  const at = skin(x, u, s);
  for (const d of [-0.16, 0.16])
    spin(
      b,
      [at[0] + d * size, at[1], at[2]],
      [
        [0.11, -0.05],
        [0.12, 0.07],
        [0.085, 0.07],
        [0.06, 0],
        [0, 0],
      ].map(([r, out]) => [r * size, out * s * size]),
      (k) => (k > 1 ? black : brass),
      { axis: 'y', n: 12 },
    );
}

/** A ball under the chin with a wide eye in it. */
export function eye(b: HullBuilder, at: Vec3, size = 1) {
  spin(
    b,
    at,
    [
      [0.3, 0.06],
      [0.34, -0.02],
      [0.3, -0.12],
      [0.3, -0.12],
      [0.27, -0.24],
      [0.18, -0.36],
      [0, -0.41],
    ].map(([r, d]) => [r * size, d * size]),
    (k) => (k < 3 ? iron : k === 4 ? amber : pitch),
    { axis: 'z', n: 18, glow: (k) => (k === 4 ? 0.7 : 0) },
  );
}

/** A skin for plates, from the same knots as the body they lie on. */
export const skinFrom = (knots: number[][], y = 0, z = 0): Skin => {
  const skin = skinOf(knots);
  return (x, u, side, lift) => add(skin(x, u, side, lift), [0, y, z]);
};
