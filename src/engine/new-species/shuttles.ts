import type { Vec3 } from '../../lib/astro/kepler';
import { block as slab, pipe, rod, spread, type Span } from '../fitting/shapes';
import { fillet, mirror, sides, sweep } from '../hull-kit';
import {
  body,
  intake,
  lay,
  moved,
  nozzle,
  panel,
  strip,
  thousandths,
  upon,
  wing,
  yard,
  type Cut,
  type Rib,
  type Yard,
} from './craft-kit';
import { bark, cutMouth, dockMouth, hatch, hullNumber, paint, turretPad } from './us-kit';

// The two shuttles of the United Systems. They share a frame: a cabin
// between four engine pods, the fore pair low and the after pair high, on two
// long skids. The Marines get an armored box with a hatch in its stern. The
// envoys get a smooth skin and a band of windows. Everything is in metres.
type Pod = { s: Span; y: number; z: number; half: number };
type Frame = { pods: Pod[]; skid: { s: Span; y: number; z: number; under: number } };

const RED = 0xff3b30,
  AMBER = 0xff9a3c;
const DOWN: Vec3 = [0, 0, -1];

/** Pods, their arms and the skids. The cabin goes between them. */
function frame(y: Yard, { pods, skid }: Frame, armored: boolean) {
  const { x, pen } = y;
  for (const side of sides) {
    for (const { s, y: out, z, half } of pods) {
      const [s0, s1] = s,
        along = (share: number) => s0 + (s1 - s0) * share;
      const cut = (share: number, size: number, square: number, rake = 0): Cut => {
        const h = half * size;
        return [along(share), h, z + h, z - h, z, armored ? square : Math.min(3, square), rake];
      };
      const end = 1 - (half * 0.9) / (s1 - s0);
      const pod = body(
        y,
        [cut(0, 0.7, 3, 0.12), cut(0.14, 0.95, 5), cut(0.5, 1, 6), cut(0.8, 0.86, 3), cut(end, 0.72, 2)],
        side * out,
      );
      const joints = [along(0.16), along(0.44), along(0.72)];
      const coat = (at: number, turn: number) => {
        if (at > joints[2]) return paint.deep;
        if (at < joints[0]) return paint.weathered;
        return armored || turn > 0.5 ? paint.plate : paint.pale;
      };
      lay(y, pod, coat, { seams: joints, n: 32 });
      intake(y, pod, (s1 - s0) * 0.16, 0.16, 32);
      nozzle(y, s1, side * out, z, half * 0.66, half * 1.05, { petals: 10 });

      // A lifting jet in the belly, for a landing without a runway.
      const jet = pod.spot(along(0.4), 0.75);
      panel(y, jet, 1.44, half * 1.2, [-0.1, 0.12], paint.deep, { round: 0.2 });
      for (const f of [-0.42, 0, 0.42])
        panel(y, moved(y, jet, f, 0, 0.12), 0.24, half * 0.9, [-0.02, 0.02], paint.drive, { glow: 1 });
      if (armored)
        for (const [share, tint] of [
          [0.3, paint.plate],
          [0.58, paint.weathered],
        ])
          panel(y, pod.spot(along(share), side > 0 ? 0 : 0.5), (s1 - s0) * 0.24, half * 1.24, [-0.2, 0.09], tint, {
            round: 0.12,
            bevel: 0.05,
          });

      // The arm that carries it, and a lamp on its shoulder.
      const chord = (s1 - s0) * 0.2;
      const arm: Rib[] = [
        [0, along(0.45) - chord * 1.2, along(0.45) + chord * 1.2, 0.9, side * (skid.y - 0.3), z * 0.72],
        [1, along(0.45) - chord, along(0.45) + chord, 0.62, side * (out - half * 0.6), z],
      ];
      wing(y, arm, [0, 0, 1], (_, c) => (c < 0.05 ? paint.deep : paint.plate), { hinge: 0.7 });
      panel(y, pod.spot(along(0.24), side > 0 ? 0.09 : 0.41), 0.4, 0.1, [-0.05, 0.03], paint.dock, { glow: 1.6 });
    }

    // A skid with turned-up ends, on three legs.
    const { s, z, under } = skid,
      at = (d: number, h: number): Vec3 => [x(d), side * skid.y, h];
    const runner = [at(s[0] - 0.9, z + 0.7), at(s[0], z + 0.14), at(s[1], z + 0.14), at(s[1] + 0.5, z + 0.4)];
    pipe(pen, runner, 0.14, paint.deep, { n: 8 });
    for (const leg of spread(3, s[0] + 0.6, s[1] - 0.6)) {
      rod(pen, at(leg, z + 0.14), [x(leg - 0.5), side * (skid.y - 0.35), under + 0.1], 0.16, paint.weathered);
      const foot: Span = [side * skid.y - 0.24, side * skid.y + 0.24];
      slab(pen, [x(leg + 0.5), x(leg - 0.5)], foot, [z, z + 0.16], paint.plate);
    }
  }
}
/** A flat door for people of over 2.2 m, with a window and a lamp over it. */
function sideDoor(y: Yard, s: number, out: number, z: number, side: number) {
  const p = upon(y, s, side * out, z, [0, side, 0]);
  panel(y, p, 1.5, 2.56, [-0.4, 0.08], paint.pale, { round: 0.25, bevel: 0.04 });
  panel(y, p, 1.16, 2.2, [0, 0.13], paint.weathered, { round: 0.2, bevel: 0.03 });
  panel(y, moved(y, p, 0, 0.6, 0.13), 0.44, 0.34, [-0.02, 0.02], paint.window, { round: 0.08, glow: 1 });
  panel(y, moved(y, p, 0, 1.45), 0.7, 0.1, [-0.3, 0.12], paint.dock, { glow: 1.5 });
}

// ── The Marines ─────────────────────────────────────────────────────────

const lander: Frame = {
  pods: [
    { s: [3.6, 10.6], y: 4.25, z: -0.75, half: 1.22 },
    { s: [13.4, 22.6], y: 4.2, z: 2.2, half: 1.28 },
  ],
  skid: { s: [8, 18.4], y: 2.3, z: -3.5, under: -2 },
};
// The cabin: station, half beam, top and bottom.
const HATCH = 21.4;
const box = [
  [0.06, 1.5, 0.35, -1.1],
  [1.1, 1.95, 0.9, -1.6],
  [3.9, 2.55, 2.1, -1.95],
  [5.6, 2.8, 2.3, -2],
  [19.6, 2.8, 2.3, -2],
  [HATCH, 2.7, 2.2, -1.95],
];
const FLOOR = -1.7;

export function dropShuttle() {
  const y = yard(24),
    { x, m, pen } = y,
    t = (v: number) => thousandths(y, v);
  const knots = box.map((row) => row.map(t));
  const section = ([, half, top, bottom]: number[]) =>
    fillet(
      mirror([
        [half * 0.74, bottom],
        [half, bottom + (top - bottom) * 0.26],
        [half, top - (top - bottom) * 0.3],
        [half * 0.7, top],
      ]),
      t(0.4),
      3,
    );
  // No plate lies on the windscreen, the side doors, her number, the ring of
  // the gun or the roof hatch: from station to station and from height to height, in
  // to a distance from the keel line.
  const bare = [
    [1.2, 4, 0.55, 3, 9],
    [6, 7.8, -1.75, 1.25, 9],
    [10.9, 13.5, -0.6, 0.8, 9],
    [1.9, 6.8, -3, -1.5, 2.6],
    [8, 10.2, 1.7, 3, 1.2],
  ].map((row) => row.map(t));
  sweep(y.b, knots, section, paint.deep, { step: t(0.4) });
  bark(y.b, knots, section, {
    seed: 'drop shuttle',
    from: t(0.3),
    to: t(21.3),
    width: t(0.95),
    length: t(3.6),
    lift: [t(0.05), t(0.11)],
    clear: (s, out, z) => bare.some(([s0, s1, z0, z1, wide]) => s > s0 && s < s1 && z > z0 && z < z1 && out < wide),
  });

  // The hatch, 4 m wide. Behind it is a cabin with red lamps and a seat along
  // the wall for twelve. The leader sits on the bulkhead.
  const mouth = { p: upon(y, HATCH, 0, -0.25, [-1, 0, 0]), w: t(4), h: t(2.9), depth: t(6.4), proud: t(0.16) };
  cutMouth(y.b, mouth);
  dockMouth(y.b, mouth);
  for (const side of sides) {
    for (const s of spread(6, 16, 20.6)) {
      const seat = (d: number, half: number): Span => [side * d - half, side * d + half];
      slab(pen, [x(s + 0.36), x(s - 0.36)], seat(1.68, 0.3), [FLOOR, FLOOR + 0.5], paint.weathered);
      slab(pen, [x(s + 0.36), x(s - 0.36)], seat(1.88, 0.1), [FLOOR + 0.5, FLOOR + 1.7], paint.deep);
    }
    m.box(x(18.3), side * 1.9, 0.95, 5, 0.08, 0.1, RED, 1.6);
  }
  slab(pen, [x(15.7), x(15.1)], [-0.36, 0.36], [FLOOR, FLOOR + 0.5], paint.weathered);

  // The ramp, let down to the ground, with ribs for boots.
  const lip = x(HATCH) - 0.2,
    toe = -12;
  const ramp = (side: number) =>
    [
      [lip, FLOOR],
      [toe, -3.3],
      [toe, -3.42],
      [lip, FLOOR - 0.26],
    ].map(([along, z]): Vec3 => [along, side * 1.95, z]);
  m.loft([ramp(-1), ramp(1)], paint.weathered);
  for (const k of spread(4, 0.2, 0.8))
    m.box(lip + (toe - lip) * k, 0, FLOOR + (-3.3 - FLOOR) * k + 0.03, 0.1, 3.5, 0.07, paint.deep);
  // The frame that throws a shield across the hatch, with an emitter at each corner.
  const post: Span = [lip - 0.24, lip + 0.3];
  for (const side of sides) {
    slab(pen, post, [side * 2.42 - 0.17, side * 2.42 + 0.17], [-1.95, 1.75], paint.deep);
    for (const z of [-1.5, 1.35]) {
      const knob: Span = [side * 2.42 - 0.24, side * 2.42 + 0.24];
      slab(pen, [lip - 0.36, lip + 0.1], knob, [z - 0.26, z + 0.26], paint.pale);
      m.box(lip - 0.38, side * 2.42, z, 0.06, 0.26, 0.26, AMBER, 1.5);
    }
  }
  slab(pen, post, [-2.3, 2.3], [1.56, 1.86], paint.deep);

  // Two slits of armored glass, the side doors, her number and a roof hatch.
  const screen = upon(y, 2.72, 0, 1.62, [0.4, 0, 0.92]);
  panel(y, screen, 3, 1.24, [-0.3, 0.1], paint.deep, { round: 0.25, bevel: 0.06 });
  for (const side of sides) {
    panel(y, moved(y, screen, side * 0.7, 0.06, 0.1), 1.12, 0.5, [-0.05, 0.02], paint.window, {
      round: 0.08,
      glow: 0.8,
    });
    sideDoor(y, 6.9, 2.8, -0.35, side);
    const board = upon(y, 12.2, side * 2.93, 0.1, [0, side, 0]);
    panel(y, board, 2.3, 1.1, [-0.3, 0.05], paint.deep, { round: 0.12, bevel: 0.03 });
    hullNumber(y.b, moved(y, board, 0, 0, 0.05), '30-1', t(0.72));
    // Lugs for the clamps of a carrier's dock.
    for (const s of [11.4, 17])
      slab(pen, [x(s + 0.5), x(s - 0.5)], [side * 1.2 - 0.2, side * 1.2 + 0.2], [2.2, 2.72], paint.weathered);
  }
  // The blunt nose, with a lamp on either side of the sensor.
  const nose = upon(y, 0.06, 0, -0.36, [1, 0, 0]);
  panel(y, nose, 2.3, 0.9, [-0.3, 0.04], paint.plate, { round: 0.3, bevel: 0.03 });
  panel(y, nose, 0.9, 0.44, [-0.1, 0.06], paint.recess, { round: 0.2 });
  for (const side of sides)
    panel(y, moved(y, nose, side * 0.78, 0), 0.34, 0.2, [-0.1, 0.06], paint.dock, { round: 0.06, glow: 1.6 });
  hatch(y.b, upon(y, 9.1, 0, 2.32, [0.001, 0, 1]), t(0.68));
  // The chin, where the gun hangs.
  turretPad(y.b, upon(y, 4.3, 0, -2.14, [0.001, 0, -1]), 'S', y.metres, { drop: t(0.9), flare: 1.16 });
  frame(y, lander, true);
  return y.done();
}

// ── The envoys ──────────────────────────────────────────────────────────

const liner: Frame = {
  pods: [
    { s: [4.6, 10.6], y: 3.55, z: -0.85, half: 0.95 },
    { s: [13.2, 22], y: 3.5, z: 1.98, half: 1 },
  ],
  skid: { s: [8, 16.4], y: 1.9, z: -3, under: -1.85 },
};
const cabin: Cut[] = [
  [0, 0.12, -0.42, -0.68, -0.55, 2, 0],
  [0.7, 0.95, 0.05, -1.15, -0.5, 2.2, 0],
  [2, 1.6, 0.85, -1.55, -0.35, 2.4, 0],
  [4, 2.15, 1.75, -1.82, -0.1, 2.7, 0],
  [6.6, 2.42, 2.1, -1.9, 0, 3, 0],
  [15, 2.42, 2.1, -1.9, 0, 3, 0],
  [18.4, 1.9, 1.85, -1.3, 0.3, 2.7, 0],
  [20.6, 0.95, 1.4, -0.1, 0.7, 2.3, 0],
];
const GLASS = 0x2c3a44;

export function envoyShuttle() {
  const y = yard(22),
    hull = body(y, cabin);
  const coat = (s: number, turn: number) =>
    turn > 0.54 && turn < 0.96 ? paint.plate : s > 18.6 ? paint.pale : paint.marking;
  lay(y, hull, coat, { seams: [5.4, 16.6, 18.6], n: 64, bow: paint.marking, tail: paint.deep });
  for (const side of sides) {
    const turns = (a: number, c: number): Span => (side > 0 ? [a, c] : [0.5 - a, 0.5 - c]);
    // The band of windows: dark glass from end to end, and warm light in six wide panes.
    strip(y, hull, [5.7, 16.3], turns(0.012, 0.135), GLASS, { lift: 0.02 });
    for (const i of [0, 1, 2, 3, 4, 6])
      strip(y, hull, [5.85 + i * 1.5, 7.17 + i * 1.5], turns(0.026, 0.121), paint.window, { lift: 0.04, glow: 0.55 });
    strip(y, hull, [2.2, 18.5], turns(-0.03, -0.016), paint.deep, { lift: 0.02 });
    // A curved door, where the seventh pane would be, with a lamp over it.
    strip(y, hull, [13.35, 14.85], turns(-0.13, 0.06), paint.deep, { lift: 0.05 });
    strip(y, hull, [13.45, 14.75], turns(-0.122, 0.052), paint.marking, { lift: 0.065 });
    strip(y, hull, [13.85, 14.35], turns(0.008, 0.035), paint.window, { lift: 0.08, glow: 0.8 });
    strip(y, hull, [13.7, 14.5], turns(0.066, 0.074), paint.dock, { lift: 0.06, glow: 1.5 });
  }
  // The windscreen in three panes, and a skylight over the cabin.
  for (const pane of [
    [0.115, 0.185],
    [0.195, 0.305],
    [0.315, 0.385],
  ] as Span[])
    strip(y, hull, [2.1, 3.9], pane, GLASS, { lift: 0.03, along: 0.2 });
  strip(y, hull, [7.6, 12.6], [0.215, 0.285], GLASS, { lift: 0.02 });
  for (let i = 0; i < 4; i++)
    strip(y, hull, [7.72 + i * 1.22, 8.78 + i * 1.22], [0.222, 0.278], paint.window, { lift: 0.035, glow: 0.4 });
  // A small landing lamp under the nose.
  panel(y, upon(y, 2.6, 0, -1.64, DOWN), 0.6, 0.3, [-0.1, 0.05], paint.dock, { round: 0.1, glow: 1.5 });
  frame(y, liner, false);
  return y.done();
}
