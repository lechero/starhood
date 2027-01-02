import type { Vec3 } from '../../../lib/astro/kepler';
import { body, wing } from '../../aurora/surfaces';
import { at, flat, paint, type Ctx } from '../kit';
import { gray } from './yellowjacket-ii-body';
import { FIN, finAt, FOLD, POD, ribAt, wingAt, wingPlan, type Plan } from './yellowjacket-ii-form';
import { both, jets, lathe, lid, pipe, rounded, sheet, swung } from './yellowjacket-ii-tools';

// Her wings, which carry missiles and lose heat, and fold; her fins; the two panels
// at her stern that look like tailplanes and are radiators; and the eight missiles.

const primer = 0x8f9a4a;

/** A low rounded ridge along a line of a surface. */
function ridge(
  c: Ctx,
  spot: (t: number, across: number, lift: number) => Vec3,
  n: number,
  half: number,
  tall: number,
  hex: number,
  out: Vec3,
) {
  const rows = Array.from({ length: n + 1 }, (_, j) => [
    spot(j / n, -half, -0.05),
    spot(j / n, -half * 0.5, tall),
    spot(j / n, half * 0.5, tall),
    spot(j / n, half, -0.05),
  ]);
  sheet(c, rows, out, hex);
}
/** What loses her heat: pipes in a frame on the dark part of a wing, and the hot end at the root. */
function cooler(
  c: Ctx,
  plan: Plan,
  [o0, o1]: [number, number],
  [c0, c1]: [number, number],
  upper: boolean,
  pipes: number,
) {
  const out: Vec3 = [0, 0, upper ? 1 : -1],
    span = (t: number) => o0 + (o1 - o0) * t,
    chord = (o: number, v: number) => v / (ribAt(plan, o).lead - ribAt(plan, o).trail);
  const hot = [0.25, 1.5].map((d) =>
    Array.from({ length: 9 }, (_, i) => wingAt(plan, o0 + d, c0 + ((c1 - c0) * (i + 0.15)) / 8.3, upper, 0.12)),
  );
  sheet(c, hot, out, paint.ember, 0.95);
  if (!c.fine) return;
  for (let i = 0; i < pipes; i++) {
    const v = c0 + ((c1 - c0) * (i + 0.5)) / pipes;
    ridge(
      c,
      (t, a, l) => wingAt(plan, span(0.1 + 0.88 * t), v - chord(span(t), a), upper, l),
      5,
      0.62,
      0.42,
      0x3b4248,
      out,
    );
  }
  for (const v of [c0, c1])
    ridge(c, (t, a, l) => wingAt(plan, span(t), v - chord(span(t), a), upper, l), 5, 0.7, 0.55, paint.shaded, out);
  for (const o of [o0, o1])
    ridge(c, (t, a, l) => wingAt(plan, o + a, c0 + (c1 - c0) * t, upper, l), 10, 0.7, 0.55, paint.shaded, out);
}
const ribs = (plan: Plan, outs: number[]) =>
  outs.map((o) => {
    const r = ribAt(plan, o);
    return { le: [at(r.lead), r.y, r.z] as Vec3, te: [at(r.trail), r.y, r.z] as Vec3, t: r.thick };
  });
/** Where the chords of a wing of sixteen cells fall, so that a panel ends on one. */
const on16 = (k: number) => (1 - Math.cos((Math.PI * k) / 16)) / 2;

/** The dark part of the inner wing: from where to where out along it, and along its chord. */
const PANEL: [number, number] = [36.4, 49.6];
const CHORDS: [number, number] = [on16(4), on16(12)];

function missile(c: Ctx, s: number, y: number, z: number, vane = 2) {
  const n = c.fine ? 12 : 5,
    foot: Vec3 = [at(s), y, z],
    fore: Vec3 = [1, 0, 0];
  if (!c.fine) {
    lathe(
      c,
      foot,
      fore,
      [
        [0, 0],
        [2, 0],
        [2, 40],
        [0, 48],
      ],
      (k) => (k ? paint.white : paint.tar),
      { n },
    );
    return;
  }
  const profile = [
    [0, 3],
    [0.9, 2.6],
    [1.35, 0],
    [1.35, 0],
    [1.6, 0],
    [1.6, 0],
    [1.7, 1.4],
    [2.05, 4],
    [2.05, 4],
    [2.05, 9],
    [2.05, 10.6],
    [2.05, 24],
    [2.05, 33],
    [2.05, 34.6],
    [2.05, 39],
    [1.95, 41.4],
    [1.62, 44],
    [1.62, 44],
    [1.3, 45.8],
    [0.8, 47.3],
    [0, 48],
  ];
  const tone = (k: number) =>
    k < 2
      ? paint.tar
      : k < 7
        ? paint.belt
        : k === 9
          ? 0x6d4a2c
          : k === 12
            ? paint.yellow
            : k === 14 || k === 15
              ? paint.pale
              : k > 16
                ? gray.nose
                : paint.white;
  lathe(c, foot, fore, profile, tone, { n, glow: (k) => (k < 1 ? 0.15 : 0) });
  for (let q = 0; q < 4; q++) {
    const t = Math.PI / 4 + (q * Math.PI) / 2,
      [u, v] = [Math.cos(t), Math.sin(t)];
    const p = (d: number, r: number, w = 0): Vec3 => [at(s + d), y + r * u - w * v, z + r * v + w * u];
    // A short vane with a nozzle at its tip: it steers by gas, and there is nothing else to steer by.
    for (const w of [-1, 1])
      sheet(
        c,
        [
          [p(3.4, 1.8, 0.24 * w), p(10, 1.8, 0.24 * w)],
          [p(3.8, 2 + vane, 0.14 * w), p(7.6, 2 + vane, 0.14 * w)],
        ],
        [0, -w * v, w * u],
        paint.belt,
      );
    sheet(
      c,
      [
        [p(10, 1.8, -0.24), p(10, 1.8, 0.24)],
        [p(7.6, 2 + vane, -0.14), p(7.6, 2 + vane, 0.14)],
      ],
      [1, 0, 0],
      paint.belt,
    );
    sheet(
      c,
      [
        [p(3.4, 1.8, -0.24), p(3.4, 1.8, 0.24)],
        [p(3.8, 2 + vane, -0.14), p(3.8, 2 + vane, 0.14)],
      ],
      [-1, 0, 0],
      paint.belt,
    );
    pipe(c, [p(3.2, 2 + vane), p(8, 2 + vane)], 0.4, paint.shaded, 4);
    sheet(
      c,
      [
        [p(29, 2.09, -0.5), p(30.6, 2.09, -0.5)],
        [p(29, 2.09, 0.5), p(30.6, 2.09, 0.5)],
      ],
      [0, u, v],
      paint.tar,
    );
  }
}
/** A thin post with a sharp front, from a height up into what it hangs from. */
function pylon(c: Ctx, s0: number, s1: number, y: number, z0: number, z1: number, thick: number, rake = 0) {
  const line = [
    [0, 0],
    [0.12, 0.7],
    [0.3, 1],
    [0.7, 0.9],
    [1, 0.3],
  ];
  const ring = (z: number, back: number): Vec3[] => {
    const spot = ([t, w]: number[], k: number): Vec3 => [
      at(s1 - back + (s0 - s1 + back * 0.4) * t),
      y + (k * w * thick) / 2,
      z,
    ];
    return [
      ...line.map((p) => spot(p, 1)),
      ...[...line]
        .reverse()
        .slice(0, -1)
        .map((p) => spot(p, -1)),
    ];
  };
  c.b.shell([ring(z0, rake), ring(z1, 0)], gray.low);
  const foot = ring(z0, rake);
  c.b.shell([foot.map((): Vec3 => [at((s0 + s1) / 2), y, z0]), foot], paint.shaded);
}

/** All of a wing outside the fold. It can stand up about its hinge. */
function outer(c: Ctx, side: number) {
  const { b } = c;
  const plane = wing(
    b,
    ribs(wingPlan, [FOLD + 0.5, 58, 76, 80]),
    (_, chord, upper) => (chord < on16(2) || chord > on16(14) ? gray.edge : upper ? gray.top : gray.low),
    { up: [0, 0, 1], m: c.fine ? 16 : 5, cut: c.fine ? 9 : 40, tip: 0 },
  );
  lid(c, plane.rings[0], [0, -1, 0], primer);
  const { y, z, r } = POD;
  // The pod: it turns her about her long axis, and shows which way she is going.
  const pod = body(
    b,
    [
      [at(55), r - 1, r - 1, 1 - r, 2.5],
      [at(63), r, r, -r, 2.7],
      [at(103), r, r, -r, 2.7],
      [at(111), r - 0.9, r - 0.9, 0.9 - r, 2.5],
    ],
    (x, rise) => (x > at(104) ? gray.nose : rise < 0.5 ? gray.low : gray.top),
    { y, z, step: 60, n: c.fine ? 24 : 6 },
  );
  lid(c, pod.rings[0], [-1, 0, 0], gray.low);
  const light = side > 0 ? paint.port : paint.starboard;
  lathe(
    c,
    [at(111), y, z],
    [1, 0, 0],
    [
      [r - 1, 0],
      [r - 1.3, 1.6],
      [r - 2.2, 3.4],
      [0, 4.4],
    ],
    light,
    { n: c.fine ? 20 : 8, glow: 1.9 },
  );
  lathe(
    c,
    [at(54.6), y, z],
    [-1, 0, 0],
    [
      [1.7, 0],
      [1.6, 0.9],
      [1, 1.6],
      [0, 1.9],
    ],
    paint.white,
    { n: c.fine ? 14 : 6, glow: 1.6 },
  );
  if (c.fine)
    for (const s of [66, 98])
      for (const out of ['port', 'up', 'down'] as const)
        jets(
          c,
          flat(
            s,
            y + (out === 'port' ? r - 0.15 : 0),
            z + (out === 'up' ? r - 0.15 : out === 'down' ? 0.15 - r : 0),
            out,
          ),
          2,
        );
  // One missile, well inside the pod.
  const s = 66,
    low = wingAt(wingPlan, s, 0.35, false)[2];
  pylon(c, 74, 98, 67, low - 2.2, low + 1.6, 1.5, 4);
  rounded(c, at(84), 67, low - 2.5, 27, 2, 1.5, paint.shaded, { n: c.fine ? 12 : 4 });
  missile(c, 63, 67, low - 5.3);
}

/** Both wings. `fold` stands the outer parts up, as far as is asked. */
export function wings(c: Ctx, fold = 0) {
  both(c, (c, side) => {
    const { b } = c;
    const dark = (o: number, chord: number) => o > PANEL[0] && o < PANEL[1] && chord > CHORDS[0] && chord < CHORDS[1];
    const from = wingPlan[0].out,
      to = FOLD - 0.5,
      // The span is asked about as a share of the whole, along the middle of the chord.
      outs = [from, 32, PANEL[0], 43, PANEL[1], to];
    const mid = (o: number) => {
      const r = ribAt(wingPlan, o);
      return [(r.lead + r.trail) / 2, r.y, r.z];
    };
    const runs = outs.map((o) => Math.hypot(...mid(o).map((v, i) => v - mid(from)[i])));
    const back = (share: number) => {
      const run = share * runs[runs.length - 1];
      let i = 1;
      while (i < runs.length - 1 && runs[i] < run) i++;
      return outs[i - 1] + ((outs[i] - outs[i - 1]) * (run - runs[i - 1])) / (runs[i] - runs[i - 1]);
    };
    wing(
      b,
      ribs(wingPlan, outs),
      (share, chord, upper) =>
        dark(back(share), chord)
          ? paint.panel
          : chord < on16(2) || chord > on16(14)
            ? gray.edge
            : upper
              ? gray.top
              : gray.low,
      { up: [0, 0, 1], m: c.fine ? 16 : 8, cut: c.fine ? 7 : 40, tip: 0, end: primer },
    );
    for (const upper of [true, false]) cooler(c, wingPlan, PANEL, CHORDS, upper, 7);

    // The fold: a hinge above, latches below, and hoses across the gap.
    const skin = (chord: number, upper: boolean) => wingAt(wingPlan, FOLD, chord, upper);
    if (c.fine) {
      for (const chord of [0.14, 0.26, 0.38, 0.5, 0.62]) {
        const [x, y, z] = skin(chord, true);
        pipe(
          c,
          [
            [x - 3, y, z - 0.15],
            [x + 3, y, z - 0.15],
          ],
          1.05,
          paint.pale,
          10,
        );
        pipe(
          c,
          [
            [x - 3.5, y, z - 0.15],
            [x + 3.5, y, z - 0.15],
          ],
          0.5,
          paint.tar,
          5,
        );
        for (const k of [-1, 1]) b.box(x - k * 1.4, y + k * 1.9, z - 0.25, 2.4, 2.6, 0.9, gray.edge);
      }
      for (const chord of [0.2, 0.44, 0.66]) {
        const [x, y, z] = skin(chord, false);
        rounded(c, x, y, z, 4, 4.4, 1.5, gray.edge, { n: 8 });
        c.b.box(x, y, z - 0.8, 1.2, 1.2, 0.3, paint.alarm);
      }
      for (const chord of [0.1, 0.32, 0.56, 0.74]) {
        const x = at(ribAt(wingPlan, FOLD).lead - chord * 54),
          z = ribAt(wingPlan, FOLD).z;
        pipe(
          c,
          [
            [x, FOLD - 1, z],
            [x, FOLD + 1, z],
          ],
          0.8,
          chord < 0.3 ? paint.yellow : paint.tar,
          8,
        );
      }
    }
    const [, hy, hz] = skin(0.3, true);
    outer(fold ? swung(c, hy, hz, fold) : c, side);

    // Two more missiles inside the fold, on one rack.
    const y = 43.4,
      low = wingAt(wingPlan, y, 0.4, false)[2];
    pylon(c, 74, 110, y, low - 2.4, low + 2, 2, 6);
    rounded(c, at(91), y, low - 3, 24, 9.4, 1.5, paint.shaded, { n: c.fine ? 16 : 4 });
    for (const k of [-1, 1]) {
      if (c.fine) rounded(c, at(91), y + k * 4, low - 3.9, 28, 1.5, 1.2, gray.low, { n: 8 });
      missile(c, 70, y + k * 4.1, low - 6.3);
    }
    // And one in the tunnel between the engines.
    if (c.fine) for (const s of [74, 96]) rounded(c, at(s), 3.9, -3.7, 6, 2.4, 2.2, paint.shaded, { n: 10 });
    missile(c, 60.4, 3.9, -6.5, 1.3);
  });
}

// ---- Tails ---------------------------------------------------------------

/** The panels at her stern. */
const sternPlan: Plan = [
  { out: 37.6, lead: 50, trail: 13, y: 37.6, z: 0.6, thick: 4 },
  { out: 64.5, lead: 27, trail: 8.4, y: 64.5, z: -3.8, thick: 2.2 },
];
export function tails(c: Ctx) {
  both(c, (c) => {
    const { b } = c;
    // The top of a fin is yellow with two black bars.
    const marks = [0, 6, 33.2, 35, 37, 39, FIN.tall],
      bars = (share: number) => {
        const up = share * FIN.tall;
        return up > 33.2 && up < 35 ? 0x1b1e22 : up > 37 && up < 39 ? 0x1b1e22 : up > 33 ? paint.yellow : 0;
      };
    const rib = (up: number) => {
      const r = finAt(up);
      return { le: [at(r.lead), r.y, r.z] as Vec3, te: [at(r.trail), r.y, r.z] as Vec3, t: r.thick };
    };
    wing(
      b,
      marks.map(rib),
      (share, chord) => bars(share) || (chord < on16(2) || chord > on16(13) ? gray.edge : gray.top),
      { m: c.fine ? 16 : 4, cut: c.fine ? 12 : 60, tip: 0, end: paint.yellow },
    );
    // A foot that carries it, and a listener at its tip.
    const tip = finAt(FIN.tall);
    const ear = body(
      b,
      [
        [at(11), 1, 1, -1],
        [at(13), 1.5, 1.5, -1.5],
        [at(18), 1.75, 1.75, -1.75],
        [at(31.9), 1.75, 1.75, -1.75],
        [at(32.1), 1.75, 1.75, -1.75],
        [at(36), 1.3, 1.3, -1.3],
        [at(38.2), 0.7, 0.7, -0.7],
        [at(38.9), 0.1, 0.1, -0.1],
      ],
      (x) => (x > at(32) ? gray.nose : gray.top),
      { y: tip.y, z: tip.z + 0.4, step: 60, n: c.fine ? 14 : 6 },
    );
    lid(c, ear.rings[0], [-1, 0, 0], gray.edge);
    const root = finAt(1.2);
    body(
      b,
      [
        [at(20), 0.6, 1, -2],
        [at(30), 2.6, 2, -2],
        [at(58), 3, 2.2, -2],
        [at(74), 1.4, 1.2, -2],
        [at(79), 0.2, 0.3, -2],
      ],
      gray.top,
      { y: root.y - 0.6, z: root.z, step: c.fine ? 8 : 60, n: c.fine ? 16 : 6 },
    );

    const [o0, o1, c0, c1] = [42, 62, on16(4), on16(13)];
    const outs = [sternPlan[0].out, o0, o1, sternPlan[1].out],
      total = Math.hypot(
        ...[0, 1, 2].map((i) => wingAt(sternPlan, outs[3], 0.5, true)[i] - wingAt(sternPlan, outs[0], 0.5, true)[i]),
      );
    const edge = (o: number) =>
      Math.hypot(
        ...[0, 1, 2].map((i) => wingAt(sternPlan, o, 0.5, true)[i] - wingAt(sternPlan, outs[0], 0.5, true)[i]),
      ) / total;
    const [e0, e1] = [edge(o0), edge(o1)];
    wing(
      b,
      ribs(sternPlan, outs),
      (share, chord, upper) =>
        share > e0 * 0.98 && share < e1 * 0.97 && chord > c0 && chord < c1
          ? paint.panel
          : chord < on16(2)
            ? gray.edge
            : upper
              ? gray.top
              : gray.low,
      { up: [0, 0, 1], m: c.fine ? 16 : 6, cut: c.fine ? 10 : 60, tip: c.fine ? 1 : 0, end: gray.top },
    );
    for (const upper of [true, false]) cooler(c, sternPlan, [o0, o1], [c0, c1], upper, 4);
  });
}
