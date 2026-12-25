import type { Vec3 } from '../../../../lib/astro/kepler';
import {
  ball,
  block,
  brass,
  charge,
  dark,
  door,
  drum,
  ember,
  extrude,
  eye,
  glass,
  hoop,
  joint,
  lamp,
  plate,
  railing,
  rod,
  shell,
  spread,
  steel,
  tube,
  warning,
  windows,
  type Pen,
} from '../../shapes';
import { hall, type Room } from '../bays';

// Rooms and racks of The Black Ship, open on top. A person of 1.8 m stands in
// some of them, because nothing else shows so well how large a room is.

function person({ b }: Pen, x: number, y: number, z: number, coat = 0xc9ccc8) {
  b.box(x, y, z + 0.42, 0.26, 0.4, 0.84, 0x2f3a46);
  b.box(x, y, z + 1.14, 0.28, 0.5, 0.62, coat);
  b.box(x, y, z + 1.64, 0.22, 0.2, 0.26, 0xb98a68);
}

/** An open hall with a gantry: ore goes in at the stern end, and parts come out at the other. */
export function fabricator(pen: Pen, l: number, large: boolean) {
  const w = 0.3 * l,
    high = 0.3 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.008 * l], dark, { cap: joint, cut: 0.02 * l });
  // The back wall and the melter, with a mouth that glows.
  block(pen, [-0.48 * l, 0.48 * l], [-w, -0.92 * w], [0, 0.72 * high], shell, { cap: plate });
  block(pen, [-0.48 * l, -0.24 * l], [-0.8 * w, 0.6 * w], [0, 0.8 * high], dark, { cap: shell });
  pen.b.box(-0.238 * l, -0.1 * w, 0.3 * high, 0.006 * l, 0.7 * w, 0.26 * high, ember, 1.4);
  drum(
    pen,
    [
      [0.78 * high, 0.1 * l],
      [0.95 * high, 0.055 * l],
      [1.15 * high, 0.05 * l],
    ],
    [shell, dark],
    { x: -0.37 * l, y: -0.1 * w, ends: 'last', cap: joint, n: 14 },
  );
  // The belt, with three parts on it that are nearly done.
  block(pen, [-0.22 * l, 0.48 * l], [-0.3 * w, 0.3 * w], [0.01 * l, 0.045 * l], steel, { cap: dark });
  for (const [i, x] of [-0.08 * l, 0.14 * l, 0.36 * l].entries()) {
    tube(
      pen,
      [
        [x - 0.07 * l, 0.018 * l],
        [x - 0.02 * l, 0.03 * l],
        [x + 0.02 * l, 0.03 * l],
        [x + 0.075 * l, 0.012 * l],
      ],
      [plate, i ? shell : ember, steel],
      { z: 0.08 * l, glow: i ? 0 : 0.5, n: 12 },
    );
  }
  const frames = large ? 4 : 2;
  for (const x of spread(frames, -0.14 * l, 0.42 * l)) {
    for (const side of [-1, 1])
      block(
        pen,
        [x - 0.012 * l, x + 0.012 * l],
        [side * 0.6 * w - 0.012 * l, side * 0.6 * w + 0.012 * l],
        [0, high],
        warning,
      );
    block(pen, [x - 0.016 * l, x + 0.016 * l], [-0.66 * w, 0.66 * w], [high - 0.03 * l, high], plate);
    rod(pen, [x, 0.1 * w, high - 0.02 * l], [x + 0.02 * l, 0, 0.13 * l], 0.008 * l, steel, { n: 6 });
    ball(pen, x + 0.02 * l, 0, 0.125 * l, 0.012 * l, charge, 1.6, 8);
  }
  // Shelves with stock against the wall.
  for (const x of spread(large ? 8 : 5, -0.18 * l, 0.42 * l))
    for (const z of [0.05 * l, 0.12 * l])
      pen.b.box(x, -0.86 * w, z, 0.045 * l, 0.05 * l, 0.04 * l, z > 0.1 * l ? brass : 0x6d5a4a);
  for (const x of [0.05 * l, 0.28 * l]) person(pen, x, 0.5 * w, 0.008 * l);
  railing(
    pen,
    [
      [-0.2 * l, 0.92 * w, 0.008 * l],
      [0.47 * l, 0.92 * w, 0.008 * l],
    ],
    10,
  );
  door(pen, [0.46 * l, -0.91 * w, 0.008 * l], 'y', 1);
  windows(pen, 8, [-0.1 * l, 0.4 * l], -0.915 * w, 0.58 * high);
}

/** Four beds under glass lids, with a light at the head of each. */
export function medicare(pen: Pen, l: number) {
  const w = 0.24 * l,
    top = 0.1 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.06 * l, 0.02 * l], shell, { cap: 0xdfe6ea });
  for (const x of spread(4, -0.36 * l, 0.36 * l)) {
    if (!pen.near) {
      block(pen, [x - 0.08 * l, x + 0.08 * l], [-0.18 * l, 0.12 * l], [0.02 * l, top], glass, { cut: 0, glow: 0.2 });
      continue;
    }
    block(pen, [x - 0.045 * l, x + 0.045 * l], [-0.14 * l, 0.1 * l], [0.02 * l, 0.05 * l], plate, { cap: 0xeef3f5 });
    extrude(
      pen,
      'y',
      [
        [x - 0.04 * l, 0.05 * l],
        [x + 0.04 * l, 0.05 * l],
        [x + 0.034 * l, 0.085 * l],
        [x + 0.014 * l, top],
        [x - 0.014 * l, top],
        [x - 0.034 * l, 0.085 * l],
      ],
      [-0.13 * l, 0.09 * l],
      glass,
      { cut: 0.008 * l, glow: 0.35 },
    );
    block(pen, [x - 0.04 * l, x + 0.04 * l], [0.1 * l, 0.15 * l], [0.02 * l, 0.12 * l], shell, { cap: dark });
    pen.b.box(x, 0.099 * l, 0.105 * l, 0.05 * l, 0.004 * l, 0.014 * l, eye, 1.2);
    pen.b.box(x, -0.17 * l, 0.022 * l, 0.06 * l, 0.02 * l, 0.004 * l, lamp, 0.8);
  }
  if (pen.near)
    for (const side of [-1, 1]) pen.b.box(0, side * 0.97 * w, 0.022 * l, 0.92 * l, 0.012 * l, 0.012 * l, charge, 0.4);
}

/** Two rows of cells along one passage. */
export function brig(pen: Pen, l: number) {
  const w = 0.32 * l,
    top = 0.14 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.06 * l, 0.01 * l], dark, { cap: joint });
  for (const side of [-1, 1]) {
    // Walls between the cells, and a lintel that runs along all of them.
    pen.b.box(0, side * 0.96 * w, 0.075 * l, 0.98 * l, 0.02 * l, 0.13 * l, shell);
    pen.b.box(0, side * 0.36 * w, top - 0.01 * l, 0.98 * l, 0.03 * l, 0.02 * l, plate);
    const walls = spread(pen.near ? 6 : 3, -0.48 * l, 0.48 * l);
    for (const x of walls) pen.b.box(x, side * 0.66 * w, 0.075 * l, 0.014 * l, 0.6 * w, 0.13 * l, shell);
    if (!pen.near) continue;
    for (const x of walls.slice(1)) {
      const at = x - 0.096 * l;
      for (const z of [0.045 * l, 0.095 * l]) pen.b.box(at, side * 0.84 * w, z, 0.15 * l, 0.06 * l, 0.01 * l, steel);
      // Bars of light in place of a door.
      for (const u of spread(4, -0.06 * l, 0.06 * l))
        pen.b.box(at + u, side * 0.36 * w, 0.065 * l, 0.004 * l, 0.004 * l, 0.12 * l, lamp, 0.7);
    }
  }
  // The guard's desk, by the way in.
  if (!pen.near) return;
  block(pen, [0.42 * l, 0.46 * l], [-0.1 * l, 0.1 * l], [0.01 * l, 0.07 * l], plate, { cap: dark });
  pen.b.box(0.415 * l, 0, 0.085 * l, 0.004 * l, 0.1 * l, 0.03 * l, eye, 0.9);
}

/** Beds of green under long lamps, and one tree at the end of the path. */
export function garden(pen: Pen, l: number) {
  const w = 0.3 * l,
    green = [0x4f7d3a, 0x6a9a45, 0x3d6a3a, 0x86a94c];
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.01 * l], dark, { cap: joint, cut: 0.02 * l });
  for (const [i, y] of [-0.7 * w, -0.28 * w, 0.28 * w, 0.7 * w].entries()) {
    block(pen, [-0.46 * l, 0.32 * l], [y - 0.13 * w, y + 0.13 * w], [0.01 * l, 0.04 * l], steel, { cap: 0x3a2f26 });
    for (const [k, x] of spread(12, -0.43 * l, 0.29 * l).entries())
      pen.b.box(
        x,
        y,
        0.05 * l + 0.004 * l * ((k + i) % 3),
        0.045 * l,
        0.2 * w,
        0.02 * l + 0.008 * l * ((k * 3 + i) % 4),
        green[(i + k) % 4],
      );
    pen.b.box(-0.07 * l, y, 0.2 * l, 0.76 * l, 0.03 * w, 0.006 * l, lamp, 1.4);
  }
  for (const x of [-0.46 * l, -0.07 * l, 0.32 * l]) {
    for (const side of [-1, 1])
      rod(pen, [x, side * 0.95 * w, 0], [x, side * 0.95 * w, 0.21 * l], 0.006 * l, plate, { n: 6 });
    rod(pen, [x, -0.95 * w, 0.21 * l], [x, 0.95 * w, 0.21 * l], 0.006 * l, plate, { n: 6 });
  }
  drum(
    pen,
    [
      [0.01 * l, 0.06 * l],
      [0.035 * l, 0.065 * l],
    ],
    brass,
    { x: 0.41 * l, cap: 0x3a2f26, ends: 'last', n: 14 },
  );
  rod(pen, [0.41 * l, 0, 0.03 * l], [0.412 * l, 0, 0.12 * l], 0.008 * l, 0x5a4334, { n: 6 });
  for (const [dx, dy, z, r] of [
    [0, 0, 0.15, 0.045],
    [0.025, 0.02, 0.125, 0.034],
    [-0.022, -0.02, 0.13, 0.036],
  ])
    ball(pen, 0.41 * l + dx * l, dy * l, z * l, r * l, green[Math.round(z * 100) % 4], 0, 10);
  for (const x of [0.36 * l, -0.2 * l]) person(pen, x, 0, 0.01 * l, 0x59603a);
}

/** Black drop pods in two rows, noses down in their cradles. */
export function dropRack(pen: Pen, l: number, room: Room, pods: number) {
  const top = 0.12 * l,
    [x, y] = hall(pen, l, room, top),
    floor = 0.007 * l,
    across = 2,
    along = pods / across;
  const r = Math.min(0.42 * (x / along) * 2, 0.36 * y);
  for (const at of spread(along, -x + (1.1 * x) / along, x - (1.1 * x) / along))
    for (const side of [-1, 1]) {
      const v = side * 0.48 * y;
      if (!pen.near) {
        block(pen, [at - 0.8 * r, at + 0.8 * r], [v - 0.8 * r, v + 0.8 * r], [floor, 0.8 * top], dark, { cut: 0 });
        continue;
      }
      drum(
        pen,
        [
          [floor, 0.6 * r],
          [floor + 0.25 * top, 0.95 * r],
          [0.72 * top, 0.9 * r],
          [0.96 * top, 0.42 * r],
        ],
        [0x14171d, 0x07080b, 0x14171d],
        { x: at, y: v, ends: 'last', cap: joint, n: 10 },
      );
      hoop(pen, 'z', [at, v, 0.4 * top], 1.04 * r, 0.12 * r, 0.05 * top, warning, { n: 10 });
      pen.b.box(at, v - side * 0.93 * r, 0.62 * top, 0.5 * r, 0.08 * r, 0.1 * top, eye, 0.7);
    }
  if (!pen.near) return;
  person(pen, 0, 0, floor);
  door(pen, [0.985 * x, 0, floor], 'x', -1);
}

/** Two rows of larger pods on rails that lead to the doors. */
export function podRack(pen: Pen, l: number, room: Room, pods: number) {
  const top = 0.1 * l,
    [x, y] = hall(pen, l, room, top),
    floor = 0.007 * l,
    along = pods / 2,
    step = (1.92 * x) / along;
  for (const side of [-1, 1]) {
    for (const u of [-0.25, 0.25])
      pen.b.box(0, side * 0.5 * y + u * 0.4 * y, floor + 0.002 * l, 1.9 * x, 0.02 * y, 0.006 * l, steel);
    for (const at of spread(pen.near ? along : 3, -0.96 * x + step / 2, 0.96 * x - step / 2)) {
      if (!pen.near) {
        block(
          pen,
          [at - 0.4 * step, at + 0.4 * step],
          [side * 0.5 * y - 0.3 * y, side * 0.5 * y + 0.3 * y],
          [floor, 0.7 * top],
          shell,
          { cut: 0 },
        );
        continue;
      }
      extrude(
        pen,
        'x',
        [
          [side * 0.5 * y - 0.3 * y, floor + 0.2 * top],
          [side * 0.5 * y - 0.22 * y, floor + 0.08 * top],
          [side * 0.5 * y + 0.22 * y, floor + 0.08 * top],
          [side * 0.5 * y + 0.3 * y, floor + 0.2 * top],
          [side * 0.5 * y + 0.18 * y, 0.72 * top],
          [side * 0.5 * y - 0.18 * y, 0.72 * top],
        ],
        [at - 0.38 * step, at + 0.38 * step],
        shell,
        { cut: 0.06 * step, cap: dark },
      );
      pen.b.box(at, side * 0.5 * y, 0.725 * top, 0.4 * step, 0.1 * y, 0.02 * top, warning, 0.5);
    }
  }
  if (!pen.near) return;
  for (const u of [-0.5, 0, 0.5]) person(pen, u * x, 0, floor);
  door(pen, [0.985 * x, 0, floor], 'x', -1);
}

/** A hundred drones in a grid, a drill on every nose, and a chute for what they bring home. */
export function droneYard(pen: Pen, l: number, room: Room) {
  const top = 0.12 * l,
    [x, y] = hall(pen, l, room, top),
    floor = 0.007 * l;
  if (!pen.near) {
    for (const v of [-0.5 * y, 0.5 * y])
      block(pen, [-0.9 * x, 0.6 * x], [v - 0.36 * y, v + 0.36 * y], [floor, 0.4 * top], warning, { cut: 0 });
    return;
  }
  for (const u of spread(10, -0.92 * x, 0.56 * x))
    for (const v of spread(10, -0.88 * y, 0.88 * y)) {
      pen.b.box(u, v, floor + 0.16 * top, 0.075 * x, 0.1 * y, 0.16 * top, warning);
      // The wall hides the drills of the outer rows.
      if (Math.abs(v) < 0.8 * y) pen.b.box(u + 0.055 * x, v, floor + 0.14 * top, 0.04 * x, 0.03 * y, 0.05 * top, steel);
    }
  // The chute, half full.
  block(pen, [0.72 * x, 0.94 * x], [-0.7 * y, 0.7 * y], [floor, 0.5 * top], dark, { cap: 0x5b5148 });
  ball(pen, 0.83 * x, 0.2 * y, 0.5 * top, 0.09 * x, 0x6b5f52, 0, 4);
  person(pen, 0.64 * x, 0, floor);
}

/** Two padded jaws on a plate, with the magnets between them. */
export function clamp(pen: Pen, l: number) {
  block(pen, [-0.4 * l, 0.4 * l], [-0.4 * l, 0.4 * l], [-0.03 * l, 0.07 * l], dark, { cap: shell });
  for (const side of [-1, 1]) {
    extrude(
      pen,
      'y',
      [
        [side * 0.26 * l, 0.05 * l],
        [side * 0.42 * l, 0.05 * l],
        [side * 0.5 * l, 0.24 * l],
        [side * 0.36 * l, 0.44 * l],
        [side * 0.3 * l, 0.42 * l],
        [side * 0.38 * l, 0.24 * l],
      ],
      [-0.14 * l, 0.14 * l],
      warning,
      { cut: pen.near ? 0.015 * l : 0 },
    );
    if (!pen.near) continue;
    pen.b.box(side * 0.32 * l, 0, 0.415 * l, 0.03 * l, 0.24 * l, 0.05 * l, joint);
    for (const y of [-0.09 * l, 0.09 * l])
      rod(pen, [side * 0.14 * l, y, 0.09 * l], [side * 0.38 * l, y, 0.22 * l], 0.022 * l, steel, { n: 8 });
  }
  if (!pen.near) return;
  for (const x of [-0.13 * l, 0.13 * l])
    for (const y of [-0.22 * l, 0.22 * l]) {
      drum(
        pen,
        [
          [0.06 * l, 0.1 * l],
          [0.12 * l, 0.1 * l],
          [0.13 * l, 0.08 * l],
        ],
        [brass, steel],
        { x, y, ends: 'last', cap: joint, n: 14 },
      );
      hoop(pen, 'z', [x, y, 0.13 * l], 0.06 * l, 0.012 * l, 0.012 * l, charge, { glow: 0.7, n: 12 });
    }
}

/** A pier with four arms. A ship lies between them, and the walkway meets her door. */
export function shipClamps(pen: Pen, l: number) {
  const w = 0.055 * l,
    high = 0.1 * l;
  block(pen, [-0.5 * l, 0.5 * l], [-w, w], [-0.02 * l, 0.05 * l], shell, { cap: dark, cut: 0.01 * l });
  for (const x of pen.near ? [-0.38 * l, -0.14 * l, 0.14 * l, 0.38 * l] : [-0.32 * l, 0.32 * l])
    for (const side of [-1, 1]) {
      extrude(
        pen,
        'x',
        [
          [side * 0.8 * w, 0.0],
          [side * 0.8 * w, 0.05 * l],
          [side * 0.17 * l, 0.085 * l],
          [side * 0.2 * l, high + 0.05 * l],
          [side * 0.225 * l, high + 0.05 * l],
          [side * 0.21 * l, 0.045 * l],
        ],
        [x - 0.022 * l, x + 0.022 * l],
        plate,
        { cut: 0.004 * l },
      );
      if (!pen.near) continue;
      pen.b.box(x, side * 0.198 * l, high + 0.03 * l, 0.06 * l, 0.012 * l, 0.045 * l, joint);
      pen.b.box(x, side * 0.226 * l, high + 0.052 * l, 0.02 * l, 0.004 * l, 0.004 * l, warning, 1.4);
      rod(pen, [x, side * 0.9 * w, 0.02 * l], [x, side * 0.18 * l, 0.06 * l], 0.006 * l, steel, { n: 6 });
    }
  if (!pen.near) return;
  // The walkway for people, with lamps along it.
  block(pen, [-0.03 * l, 0.03 * l], [-0.5 * w, 0.5 * w], [0.05 * l, high + 0.02 * l], shell, { cap: dark });
  for (const side of [-1, 1]) {
    for (const x of spread(22, -0.47 * l, 0.47 * l))
      pen.b.box(x, side * 1.01 * w, 0.03 * l, 0.008 * l, 0.002 * l, 0.003 * l, lamp, 1.2);
    railing(
      pen,
      [
        [-0.48 * l, side * 0.8 * w, 0.05 * l],
        [0.48 * l, side * 0.8 * w, 0.05 * l],
      ],
      24,
    );
  }
  for (const x of [-0.25 * l, 0.25 * l])
    hoop(pen, 'z', [x, 0, 0.052 * l], 0.03 * l, 0.004 * l, 0.003 * l, lamp, { glow: 0.8, n: 20 });
  const at: Vec3 = [0.031 * l, 0, 0.05 * l];
  door(pen, at, 'x', 1);
}

/** Shuttles by tens on both sides of the lane they come in by. The hall about it belongs to the station. */
export function shuttleHall(pen: Pen, l: number, [long, wide]: Room, count: number) {
  const z = 0.004 * l,
    rows = count / 4;
  block(pen, [-l / 2, l / 2], [-wide / 2, wide / 2], [-z, z], shell, { cap: dark, cut: 0 });
  for (const side of [-1, 1]) {
    pen.b.box(0, side * 0.26 * wide, z, long, 1.6, 0.4, warning, 0.5);
    for (const [column, v] of [0.32, 0.435].entries()) {
      if (!pen.near) {
        // From afar a row is one low strip.
        const y = side * v * wide;
        block(pen, [-0.47 * long, 0.47 * long], [y - 5, y + 5], [z, z + 5], column ? plate : shell, { cut: 0 });
        continue;
      }
      for (const [i, x] of spread(rows, -0.45 * long, 0.45 * long).entries()) {
        const y = side * v * wide,
          tint = [shell, steel, plate][(5 * i + column + +(side > 0)) % 3];
        block(pen, [x - 12, x + 9], [y - 5, y + 5], [z + 0.6, z + 7], tint, { cut: 1.6 });
        pen.b.box(x - 6.5, y, z + 2.8, 9, 22, 1.4, dark);
        pen.b.box(x + 9.2, y, z + 5, 0.8, 6.6, 2.2, lamp, 0.35);
        // The lines each one parks between.
        for (const edge of [-15, 15]) pen.b.box(x + edge, y, z, 0.5, 26, 0.3, lamp, 0.5);
      }
    }
  }
}
