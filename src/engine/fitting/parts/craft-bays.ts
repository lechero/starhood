import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import {
  axle,
  ball,
  block,
  bore,
  brass,
  charge,
  dark,
  drum,
  ember,
  extrude,
  eye,
  glass,
  hoop,
  joint,
  lamp,
  pipe,
  plasma,
  plate,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  type Pen,
} from '../shapes';
import { missile } from './launchers';

// The modules that go in the weapons bay of a small craft. All of them are our
// own design. A module stands on the carriage of its trapeze, and what it
// shows comes in up to three pieces, so that the bay can move them: a frame, a
// piece that turns or slides, and the rounds it lets go. The model of the
// catalog is all three together. src/engine/craft/bays moves them.

type Move = {
  /** It turns round this axis, or slides along it. */
  axis: 'x' | 'z';
  how: 'turn' | 'slide';
  at: Vec3;
  draw(pen: Pen, l: number): void;
};
type Load = {
  /** One round round its own middle, looking along +X. */
  draw(pen: Pen, l: number): void;
  /** Where rounds can be seen on the module, in the order they leave. None where they lie in tubes. */
  seats(l: number): Vec3[];
  /** They go round with the piece that turns. */
  rides?: true;
};
export type Module = {
  frame(pen: Pen, l: number): void;
  move?: (l: number) => Move;
  load?: Load;
  /** Where shots and rounds leave along +X. */
  muzzles(l: number): Vec3[];
};

/** Cables and a plug at the aft end: every module takes its power from the same place. */
function plug(pen: Pen, x: number, z: number) {
  if (!pen.near) return;
  block(pen, [x, x + 0.16], [-0.09, 0.09], [0, z], joint);
  for (const y of [-0.05, 0.05]) rod(pen, [x + 0.02, y, z * 0.6], [x - 0.04, y, z * 0.6], 0.026, brass, { n: 6 });
}

// ── Missile rack ────────────────────────────────────────────────────────
const rack: Module = {
  frame(pen, l) {
    extrude(
      pen,
      'y',
      [
        [-0.44 * l, 0],
        [0.36 * l, 0],
        [0.32 * l, 0.1],
        [-0.38 * l, 0.1],
      ],
      [-0.13, 0.13],
      shell,
      { cut: 0.02 },
    );
    for (const y of [-0.21, 0.21]) {
      block(pen, [-0.36 * l, 0.3 * l], [y - 0.045, y + 0.045], [0.07, 0.17], plate, { cut: 0.015 });
      if (!pen.near) continue;
      for (const x of [-0.26 * l, -0.02 * l, 0.22 * l]) {
        // A sway brace holds the round on both sides, and a piston throws it off.
        for (const side of [-1, 1])
          rod(pen, [x, y + side * 0.03, 0.13], [x, y + side * 0.125, 0.245], 0.016, dark, { n: 5 });
        drum(
          pen,
          [
            [0.15, 0.03],
            [0.215, 0.03],
          ],
          brass,
          { x: x + 0.09, y, n: 8 },
        );
      }
      pipe(
        pen,
        [
          [-0.4 * l, y * 0.4, 0.1],
          [-0.38 * l, y, 0.15],
          [-0.33 * l, y, 0.215],
        ],
        0.014,
        warning,
        { n: 5 },
      );
      pen.b.box(0.27 * l, y, 0.172, 0.06, 0.05, 0.01, lamp, 1);
    }
    if (pen.near)
      for (const x of [-0.3, -0.1, 0.1, 0.26])
        block(pen, [x * l - 0.05, x * l + 0.05], [-0.25, 0.25], [0.02, 0.085], dark);
    plug(pen, -0.47 * l, 0.12);
  },
  load: {
    draw: (pen, l) => {
      const r = 0.115;
      missile(pen, [-0.49 * l, 0.49 * l], 0, 0, r, warning);
      if (!pen.near) return;
      ball(pen, 0.465 * l, 0, 0, 0.045, glass, 0.2, 8);
      for (const x of [-0.18, 0.04]) hoop(pen, 'x', [x * l, 0, 0], r * 1.02, 0.014, 0.03, dark, { n: 12 });
    },
    seats: () => [
      [0, 0.21, 0.335],
      [0, -0.21, 0.335],
    ],
  },
  muzzles: (l) => [
    [0.49 * l, 0.21, 0.335],
    [0.49 * l, -0.21, 0.335],
  ],
};

// ── Swarm pod ───────────────────────────────────────────────────────────
const cells = (l: number): Vec3[] =>
  spread(3, 0.1, 0.36).flatMap((z) => spread(8, -0.35, 0.35).map((y): Vec3 => [0.5 * l, y, z]));
const swarm: Module = {
  frame(pen, l) {
    const section = [
      [-0.35, 0],
      [0.35, 0],
      [0.41, 0.08],
      [0.41, 0.38],
      [0.35, 0.46],
      [-0.35, 0.46],
      [-0.41, 0.38],
      [-0.41, 0.08],
    ];
    extrude(pen, 'x', section, [-0.5 * l, 0.44 * l], shell, { cut: 0.04, cap: joint });
    if (!pen.near) {
      pen.b.box(0.47 * l, 0, 0.23, 0.06 * l, 0.8, 0.38, dark);
      return;
    }
    extrude(
      pen,
      'x',
      section.map(([y, z]) => [y * 0.96, 0.23 + (z - 0.23) * 0.94]),
      [0.43 * l, 0.485 * l],
      dark,
      { cut: 0.01, cap: joint },
    );
    for (const [x, y, z] of cells(l))
      tube(
        pen,
        [
          [0.48 * l, 0.045],
          [x, 0.045],
        ],
        plate,
        { y, z, hole: 0.034, deep: 0.14, ends: 'last', n: 8 },
      );
    for (const x of [-0.34, -0.1, 0.14, 0.34]) {
      pen.b.box(x * l, 0, 0.463, 0.04, 0.68, 0.012, dark);
      for (const side of [-1, 1]) pen.b.box(x * l, side * 0.413, 0.23, 0.04, 0.012, 0.3, dark);
    }
    // Service lids over the three layers of darts, and the vents that take the blast aft.
    for (const x of [-0.22, 0.02, 0.24])
      for (const side of [-1, 1]) {
        pen.b.box(x * l, side * 0.19, 0.463, 0.16 * l, 0.28, 0.01, plate);
        pen.b.box(x * l + 0.2, side * 0.19, 0.47, 0.03, 0.12, 0.008, warning, 0.3);
      }
    for (const z of spread(5, 0.1, 0.36)) pen.b.box(-0.503 * l, 0, z, 0.02, 0.62, 0.022, ember, 0.25);
    for (const side of [-1, 1]) pen.b.box(0.38 * l, side * 0.415, 0.34, 0.1, 0.01, 0.03, lamp, 1);
    plug(pen, -0.47 * l, 0.02);
  },
  load: {
    // Drawn larger than it is: a dart of 60 cm would be one pixel.
    draw: (pen) => missile(pen, [-0.42, 0.42], 0, 0, 0.055, ember),
    seats: () => [],
  },
  muzzles: cells,
};

// ── Rail pod ────────────────────────────────────────────────────────────
const RAIL_Y = 0.16,
  RAIL_Z = 0.34;
const railpod: Module = {
  frame(pen, l) {
    extrude(
      pen,
      'y',
      [
        [-0.5 * l, 0],
        [0.2 * l, 0],
        [0.14 * l, 0.14],
        [-0.04 * l, 0.2],
        [-0.09 * l, 0.5],
        [-0.42 * l, 0.5],
        [-0.5 * l, 0.36],
      ],
      [-0.36, 0.36],
      shell,
      { cut: 0.03 },
    );
    if (!pen.near) return;
    // Capacitors across the breech: what the shot takes in an instant is saved up here.
    for (const x of spread(4, -0.4 * l, -0.16 * l)) {
      axle(
        pen,
        [
          [-0.39, 0.075],
          [-0.35, 0.095],
          [0.35, 0.095],
          [0.39, 0.075],
        ],
        [dark, brass, dark],
        { x, z: 0.5, n: 12 },
      );
      pen.b.box(x, 0, 0.596, 0.03, 0.5, 0.008, charge, 0.8);
    }
    for (const side of [-1, 1]) {
      for (const z of spread(5, 0.12, 0.36)) pen.b.box(-0.27 * l, side * 0.375, z, 0.24 * l, 0.05, 0.016, dark);
      pipe(
        pen,
        [
          [-0.09 * l, side * 0.3, 0.3],
          [0.02 * l, side * 0.31, 0.24],
          [0.12 * l, side * 0.28, 0.16],
        ],
        0.022,
        brass,
        { n: 6 },
      );
      block(pen, [0.06 * l, 0.17 * l], [side * 0.26 - 0.05, side * 0.26 + 0.05], [0.1, 0.42], dark);
      pen.b.box(0.115 * l, side * 0.315, 0.34, 0.07, 0.01, 0.03, lamp, 1);
    }
    plug(pen, -0.51 * l, 0.1);
  },
  move: () => ({
    axis: 'x',
    how: 'slide',
    at: [0, 0, 0],
    draw(pen, l) {
      for (const y of [-RAIL_Y, RAIL_Y]) {
        block(pen, [-0.12 * l, 0.02 * l], [y - 0.085, y + 0.085], [RAIL_Z - 0.1, RAIL_Z + 0.1], plate, { cut: 0.025 });
        // Two rails with a gap between them. The slug lies in the gap and closes the circuit.
        for (const up of [-1, 1])
          block(
            pen,
            [0, 0.5 * l],
            [y - 0.05, y + 0.05],
            up > 0 ? [RAIL_Z + 0.032, RAIL_Z + 0.085] : [RAIL_Z - 0.085, RAIL_Z - 0.032],
            steel,
            { cut: 0.014 },
          );
        if (!pen.near) continue;
        pen.b.box(0.02 * l, y, RAIL_Z, 0.02, 0.09, 0.07, bore);
        for (const x of spread(6, 0.07 * l, 0.44 * l)) {
          for (const side of [-1, 1]) pen.b.box(x, y + side * 0.058, RAIL_Z, 0.06, 0.022, 0.2, dark);
          pen.b.box(x + 0.045, y, RAIL_Z + 0.088, 0.012, 0.06, 0.008, charge, 1.1);
        }
        for (const side of [-1, 1]) pen.b.box(0.49 * l, y + side * 0.055, RAIL_Z, 0.05, 0.016, 0.16, warning);
      }
      block(pen, [0.24 * l, 0.28 * l], [-0.24, 0.24], [RAIL_Z - 0.12, RAIL_Z - 0.088], dark);
    },
  }),
  muzzles: (l) => [
    [0.5 * l, RAIL_Y, RAIL_Z],
    [0.5 * l, -RAIL_Y, RAIL_Z],
  ],
};

// ── Decoy and jammer pod ────────────────────────────────────────────────
/** The cells that flares leave by, straight out of the bay. */
export const flareCells = (l: number): Vec3[] =>
  spread(6, -0.36 * l, 0.1 * l).flatMap((x) => [-0.2, 0.2].map((y): Vec3 => [x, y, 0.33]));
const decoy: Module = {
  frame(pen, l) {
    extrude(
      pen,
      'y',
      [
        [-0.5 * l, 0],
        [0.3 * l, 0],
        [0.3 * l, 0.22],
        [0.17 * l, 0.3],
        [-0.43 * l, 0.3],
        [-0.5 * l, 0.2],
      ],
      [-0.4, 0.4],
      shell,
      { cut: 0.03 },
    );
    // The jammer looks ahead through a pale cap.
    tube(
      pen,
      [
        [0.28 * l, 0.19],
        [0.36 * l, 0.19],
        [0.45 * l, 0.13],
        [0.5 * l, 0.02],
      ],
      [dark, plate, plate],
      { z: 0.2, ends: 'last' },
    );
    if (!pen.near) return;
    for (const [i, [x, y]] of flareCells(l).entries()) {
      block(pen, [x - 0.085, x + 0.085], [y - 0.15, y + 0.15], [0.29, 0.325], dark, { cut: 0.02 });
      for (const side of [-1, 1])
        pen.b.box(x, y + side * 0.07, 0.326, 0.12, 0.11, 0.01, i % 3 ? warning : steel, i % 3 ? 0.15 : 0);
    }
    for (const side of [-1, 1]) {
      // Flat plates that shout on every band, and blades that listen first.
      for (const z of [0.08, 0.16]) pen.b.box(-0.02 * l, side * 0.405, z, 0.42 * l, 0.012, 0.045, eye, 0.35);
      extrude(
        pen,
        'y',
        [
          [0.19 * l, 0.27],
          [0.27 * l, 0.27],
          [0.24 * l, 0.41],
          [0.22 * l, 0.41],
        ],
        [side * 0.24 - 0.012, side * 0.24 + 0.012],
        dark,
      );
      hoop(pen, 'x', [0.3 * l, side * 0.3, 0.1], 0.05, 0.02, 0.05, dark, { rim: eye, glow: 0.8, n: 10 });
    }
    hoop(pen, 'x', [0.35 * l, 0, 0.2], 0.196, 0.016, 0.03, brass, { n: 14 });
    plug(pen, -0.53 * l, 0.1);
  },
  muzzles: () => [],
};

// ── Sensor pod ──────────────────────────────────────────────────────────
const recon: Module = {
  frame(pen, l) {
    tube(
      pen,
      [
        [-0.49 * l, 0.1],
        [-0.43 * l, 0.17],
        [0.3 * l, 0.19],
        [0.38 * l, 0.17],
      ],
      [dark, shell, plate],
      { z: 0.2 },
    );
    ball(pen, 0.39 * l, 0, 0.2, 0.16, glass, 0.3, pen.near ? 12 : 6);
    if (!pen.near) {
      for (const side of [-1, 1]) pen.b.box(0, side * 0.3, 0.16, 0.6 * l, 0.24, 0.03, dark);
      return;
    }
    hoop(pen, 'x', [0.34 * l, 0, 0.2], 0.185, 0.03, 0.05, brass, { n: 16 });
    ball(pen, 0.44 * l, 0, 0.2, 0.075, bore, 0, 10);
    hoop(pen, 'x', [0.462 * l, 0, 0.2], 0.05, 0.012, 0.02, eye, { rim: eye, glow: 1.4, n: 12 });
    for (const side of [-1, 1]) {
      // A flat array on each side, one tile for each receiver.
      block(pen, [-0.32 * l, 0.26 * l], [side * 0.3 - 0.13, side * 0.3 + 0.13], [0.1, 0.15], dark, { cut: 0.02 });
      for (const x of spread(7, -0.28 * l, 0.22 * l))
        for (const y of [0.25, 0.35]) pen.b.box(x, side * y, 0.153, 0.17, 0.075, 0.012, glass, 0.35);
      rod(pen, [-0.2 * l, side * 0.14, 0.14], [-0.2 * l, side * 0.24, 0.12], 0.025, steel, { n: 6 });
      rod(pen, [0.14 * l, side * 0.14, 0.14], [0.14 * l, side * 0.24, 0.12], 0.025, steel, { n: 6 });
    }
    for (const x of [-0.4, -0.36, -0.32]) hoop(pen, 'x', [x * l, 0, 0.2], 0.2, 0.05, 0.016, dark, { n: 14 });
    block(pen, [-0.3 * l, 0.2 * l], [-0.07, 0.07], [0, 0.06], dark);
    plug(pen, -0.52 * l, 0.08);
  },
  move: (l) => ({
    axis: 'z',
    how: 'turn',
    at: [-0.06 * l, 0, 0.355],
    draw(pen) {
      drum(
        pen,
        [
          [0, 0.1],
          [0.03, 0.1],
        ],
        dark,
        { n: pen.near ? 12 : 6 },
      );
      // A turning head: one long face looks, and the back of it is ribbed.
      block(pen, [-0.07, 0.07], [-0.33, 0.33], [0.03, 0.115], shell, { cut: 0.02 });
      if (!pen.near) return;
      for (const y of spread(6, -0.27, 0.27)) pen.b.box(0.073, y, 0.072, 0.008, 0.085, 0.06, eye, 0.7);
      for (const y of spread(5, -0.26, 0.26)) pen.b.box(-0.08, y, 0.072, 0.03, 0.014, 0.07, dark);
      pen.b.box(0, 0, 0.117, 0.05, 0.05, 0.008, lamp, 1.2);
    },
  }),
  muzzles: () => [],
};

// ── Rotary launcher ─────────────────────────────────────────────────────
const AXIS = 0.5,
  RING = 0.3;
/** The drum turns by this much between one pair of missiles and the next. */
export const THIRD = (2 * Math.PI) / 3;
const rotary: Module = {
  frame(pen, l) {
    for (const x of pen.near ? [-0.475, 0, 0.475] : [-0.475, 0.475]) {
      extrude(
        pen,
        'x',
        [
          [-0.36, 0],
          [0.36, 0],
          [0.15, AXIS],
          [0.1, AXIS + 0.1],
          [-0.1, AXIS + 0.1],
          [-0.15, AXIS],
        ],
        [x * l - (x ? 0.055 : 0.04), x * l + (x ? 0.055 : 0.04)],
        shell,
        { cut: 0.015 },
      );
      if (pen.near) hoop(pen, 'x', [x * l, 0, AXIS], 0.13, 0.04, 0.15, brass, { n: 12 });
    }
    for (const side of [-1, 1]) {
      block(pen, [-0.47 * l, 0.47 * l], [side * 0.36 - 0.035, side * 0.36 + 0.035], [0, 0.075], dark);
      if (!pen.near) continue;
      pipe(
        pen,
        [
          [-0.46 * l, side * 0.33, 0.09],
          [-0.03 * l, side * 0.33, 0.09],
          [0, side * 0.3, 0.16],
        ],
        0.016,
        side > 0 ? warning : brass,
        { n: 5 },
      );
      for (const x of spread(6, -0.4, 0.4)) pen.b.box(x * l, side * 0.397, 0.045, 0.08, 0.008, 0.02, lamp, 0.9);
    }
    if (!pen.near) return;
    // The motor that turns the drum, geared to its aft end.
    block(pen, [-0.47 * l + 0.03, -0.47 * l + 0.3], [-0.3, -0.16], [0.02, 0.18], plate);
    plug(pen, -0.5 * l, 0.14);
  },
  move: () => ({
    axis: 'x',
    how: 'turn',
    at: [0, 0, AXIS],
    draw(pen, l) {
      tube(
        pen,
        [
          [-0.49 * l, 0.07],
          [-0.465 * l, 0.1],
          [0.465 * l, 0.1],
          [0.49 * l, 0.07],
        ],
        [dark, plate, dark],
      );
      if (!pen.near) return;
      for (const end of [-1, 1])
        for (const x of [-0.12, 0.09]) {
          const at = (end * 0.24 + x) * l;
          hoop(pen, 'x', [at, 0, 0], 0.13, 0.05, 0.09, dark, { n: 8 });
          for (let i = 0; i < 3; i++) {
            const a = Math.PI / 2 + i * THIRD,
              c = Math.cos(a),
              s = Math.sin(a);
            rod(pen, [at, 0.1 * c, 0.1 * s], [at, (RING - 0.13) * c, (RING - 0.13) * s], 0.03, brass, {
              n: 4,
              open: true,
            });
            // Two claws round each missile.
            for (const side of [-1, 1])
              rod(
                pen,
                [at, (RING - 0.14) * c, (RING - 0.14) * s],
                [at, (RING - 0.07) * c - side * 0.13 * s, (RING - 0.07) * s + side * 0.13 * c],
                0.016,
                steel,
                { n: 4, open: true },
              );
          }
        }
    },
  }),
  load: {
    rides: true,
    draw(pen, l) {
      const half = 0.225 * l;
      if (pen.near) missile({ ...pen, steps: 10 }, [-half, half], 0, 0, 0.13, warning);
      else
        tube(
          pen,
          [
            [-half, 0.13],
            [half, 0.05],
          ],
          steel,
          { n: 4 },
        );
    },
    // In pairs: the forward one of a pair leaves first, then the drum turns by a third.
    seats: (l) =>
      [0, 1, 2].flatMap((i) => {
        const a = Math.PI / 2 - i * THIRD,
          y = RING * Math.cos(a),
          z = RING * Math.sin(a);
        return [[0.25 * l, y, z] as Vec3, [-0.24 * l, y, z] as Vec3];
      }),
  },
  muzzles: (l) => [[0.475 * l, 0, AXIS + RING]],
};

// ── Torpedo cradle ──────────────────────────────────────────────────────
const FISH = 0.42,
  FISH_Z = 0.58;
const torpedo: Module = {
  frame(pen, l) {
    for (const side of [-1, 1]) {
      block(pen, [-0.44 * l, 0.4 * l], [side * 0.36 - 0.06, side * 0.36 + 0.06], [0, 0.13], shell, { cut: 0.03 });
      if (pen.near)
        pipe(
          pen,
          [
            [-0.42 * l, side * 0.24, 0.05],
            [0.1 * l, side * 0.24, 0.05],
            [0.13 * l, side * 0.2, 0.1],
          ],
          0.022,
          side > 0 ? brass : warning,
          { n: 6 },
        );
    }
    for (const x of pen.near ? [-0.34, -0.12, 0.1, 0.31] : [-0.3, 0.28]) {
      // A saddle that holds the round from below, with a jaw on each side of it.
      for (const side of [-1, 1]) {
        extrude(
          pen,
          'x',
          [
            [side * 0.16, 0.02],
            [side * 0.56, 0.02],
            [side * 0.6, 0.5],
            [side * 0.47, 0.62],
            [side * 0.44, 0.5],
          ],
          [x * l - 0.09, x * l + 0.09],
          dark,
          { cut: 0.015 },
        );
        if (!pen.near) continue;
        block(pen, [x * l - 0.13, x * l + 0.13], [side * 0.6 - 0.05, side * 0.6 + 0.05], [0.24, 0.42], plate);
        pen.b.box(x * l, side * 0.652, 0.33, 0.16, 0.008, 0.05, warning, 0.3);
        rod(pen, [x * l, side * 0.56, 0.1], [x * l, side * 0.6, 0.26], 0.035, steel, { n: 6 });
      }
      if (pen.near)
        for (const y of [-0.12, 0.12])
          drum(
            pen,
            [
              [0.05, 0.05],
              [0.17, 0.05],
            ],
            brass,
            { x: x * l, y, n: 8 },
          );
    }
    if (!pen.near) return;
    pen.b.box(0, 0, 0.035, 0.84 * l, 0.5, 0.03, joint);
    plug(pen, -0.48 * l, 0.16);
  },
  load: {
    draw(pen, l) {
      const r = FISH;
      if (!pen.near)
        return void tube(
          pen,
          [
            [-0.48 * l, 0.7 * r],
            [-0.38 * l, r],
            [0.34 * l, r],
            [0.49 * l, 0.16 * r],
          ],
          steel,
          { n: 6 },
        );
      tube(
        pen,
        [
          [-0.47 * l, 0.6 * r],
          [-0.42 * l, 0.84 * r],
          [-0.36 * l, r],
          [0.02 * l, r],
          [0.05 * l, r],
          [0.22 * l, r],
          [0.25 * l, r],
          [0.34 * l, r],
          [0.42 * l, 0.84 * r],
          [0.47 * l, 0.5 * r],
          [0.49 * l, 0.16 * r],
        ],
        [dark, dark, steel, warning, steel, joint, plate, plate, shell, glass],
        { cap: bore, n: 20 },
      );
      for (const x of [-0.3, -0.16, 0.14]) hoop(pen, 'x', [x * l, 0, 0], r * 1.005, 0.018, 0.05, dark, { n: 20 });
      // Four fins that carry a ring, and a cluster of nozzles inside it.
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) * Math.PI) / 2,
          at = (d: number, x: number): Vec3 => [x * l, d * Math.cos(a), d * Math.sin(a)];
        pen.b.quad(at(0.8 * r, -0.44), at(1.1 * r, -0.46), at(1.1 * r, -0.4), at(0.95 * r, -0.33), dark);
      }
      hoop(pen, 'x', [-0.43 * l, 0, 0], 1.1 * r, 0.02, 0.24, plate, { n: 20 });
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        tube(
          pen,
          [
            [-0.46 * l, 0.045],
            [-0.49 * l, 0.075],
          ],
          dark,
          { y: 0.17 * Math.cos(a), z: 0.17 * Math.sin(a), n: 8, hole: 0.06, deep: 0.01 },
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) * Math.PI) / 3;
        pen.b.box(0.36 * l, 0.985 * r * Math.cos(a), 0.985 * r * Math.sin(a), 0.1, 0.05, 0.05, eye, 0.9);
      }
    },
    seats: () => [[0, 0, FISH_Z]],
  },
  muzzles: (l) => [[0.49 * l, 0, FISH_Z]],
};

// ── Plasma lance ────────────────────────────────────────────────────────
const LANCE_Z = 0.52;
/** Where the rings of the lance stand, breech first. They fill with light one after the other. */
export const lanceRings = (l: number) => spread(8, -0.12 * l, 0.36 * l);
const lance: Module = {
  frame(pen, l) {
    const n = pen.near ? 16 : 6;
    extrude(
      pen,
      'y',
      [
        [-0.5 * l, 0],
        [0.3 * l, 0],
        [0.24 * l, 0.14],
        [-0.14 * l, 0.2],
        [-0.2 * l, 0.32],
        [-0.46 * l, 0.32],
        [-0.5 * l, 0.2],
      ],
      [-0.42, 0.42],
      shell,
      { cut: 0.03 },
    );
    // The chamber where the plasma is made, and the long throat that draws it out.
    tube(
      pen,
      [
        [-0.45 * l, 0.16],
        [-0.41 * l, 0.36],
        [-0.25 * l, 0.4],
        [-0.19 * l, 0.3],
        [-0.16 * l, 0.2],
      ],
      [dark, plate, plate, dark],
      { z: LANCE_Z, n },
    );
    tube(
      pen,
      [
        [-0.17 * l, 0.15],
        [0.38 * l, 0.11],
        [0.43 * l, 0.15],
        [0.46 * l, 0.14],
      ],
      [steel, dark, plate],
      { z: LANCE_Z, n, hole: 0.075, deep: 0.5 },
    );
    if (!pen.near) return;
    for (const x of lanceRings(l)) {
      hoop(pen, 'x', [x, 0, LANCE_Z], 0.2, 0.06, 0.07, dark, { rim: plasma, glow: 0.55, n: 16 });
      for (const side of [-1, 1])
        rod(pen, [x, side * 0.16, LANCE_Z - 0.13], [x, side * 0.26, 0.14], 0.022, dark, { n: 5 });
    }
    for (const x of [-0.38, -0.33, -0.28])
      hoop(pen, 'x', [x * l, 0, LANCE_Z], 0.4, 0.05, 0.05, dark, { rim: plasma, glow: 0.4, n: 18 });
    for (const side of [-1, 1]) {
      pipe(
        pen,
        [
          [-0.43 * l, side * 0.3, 0.3],
          [-0.36 * l, side * 0.46, 0.5],
          [-0.2 * l, side * 0.4, 0.42],
          [-0.13 * l, side * 0.2, LANCE_Z - 0.06],
        ],
        0.035,
        brass,
        { n: 7 },
      );
      // Fins along both sides: the heat of one shot has nowhere else to go.
      for (const x of spread(10, -0.1 * l, 0.24 * l)) pen.b.box(x, side * 0.4, 0.2, 0.05, 0.16, 0.14, dark);
      block(pen, [-0.11 * l, 0.25 * l], [side * 0.47 - 0.02, side * 0.47 + 0.02], [0.1, 0.3], plate);
      pen.b.box(-0.33 * l, side * 0.425, 0.16, 0.5, 0.01, 0.05, warning, 0.3);
    }
    // Four prongs hold the plasma together for the last half meter.
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2,
        at = (x: number, d: number): Vec3 => [x * l, d * Math.cos(a), LANCE_Z + d * Math.sin(a)];
      rod(pen, at(0.43, 0.15), at(0.47, 0.21), 0.03, steel, { n: 6 });
      rod(pen, at(0.47, 0.21), at(0.5, 0.16), 0.024, steel, { n: 6 });
    }
    plug(pen, -0.52 * l, 0.12);
  },
  muzzles: (l) => [[0.5 * l, 0, LANCE_Z]],
};

export const craftModules: Record<string, Module> = {
  'bay-rack': rack,
  'bay-swarm': swarm,
  'bay-railpod': railpod,
  'bay-decoy': decoy,
  'bay-recon': recon,
  'bay-rotary': rotary,
  'bay-torpedo': torpedo,
  'bay-lance': lance,
};

/** All pieces of a module in one, for the catalog. */
export function craftModule(pen: Pen, id: string, l: number): Vec3[] {
  const module = craftModules[id];
  module.frame(pen, l);
  const piece = (draw: (pen: Pen, l: number) => void) => {
    const b = new HullBuilder();
    draw({ ...pen, b }, l);
    return b;
  };
  const move = module.move?.(l),
    at = new Matrix4();
  if (move) pen.b.graft(piece(move.draw), at.makeTranslation(...move.at));
  const { load } = module;
  if (load) {
    const round = piece(load.draw);
    for (const [x, y, z] of load.seats(l)) {
      const [u, v, w] = load.rides && move ? move.at : [0, 0, 0];
      pen.b.graft(round, at.makeTranslation(x + u, y + v, z + w));
    }
  }
  return module.muzzles(l);
}
