import type { Vec3 } from '../../../lib/astro/kepler';
import {
  ball,
  block,
  bore,
  brass,
  coaming,
  dark,
  door,
  drum,
  ember,
  extrude,
  eye,
  flame,
  glass,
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
  type Span,
} from '../shapes';

// Bays and docks: a rim round an opening, a lit floor, and something inside
// whose size everyone knows. The floor lies just above the plating, so a bay
// also looks right on a hull that has no hole cut for it.
export type Room = readonly [length: number, beam: number, height: number];
// Freight containers, faded by the sun of many ports.
const paint = [0x6d5a4a, 0x55687a, 0x7c8590, 0x4d5b52, 0x8a7a55];

/** The rim, the floor and the lights. Gives the clear half length and half beam. */
export function hall(pen: Pen, l: number, [long, wide]: Room, top: number): [number, number] {
  const x = long / 2,
    y = wide / 2,
    rim = l / 2 - x,
    floor = 0.006 * l;
  coaming(
    pen,
    [l / 2, y + rim],
    { foot: -0.05 * l, top, floor, lean: 0.55 * rim, wide: 0.45 * rim, cut: 1.2 * rim },
    shell,
    dark,
  );
  if (!pen.near) return [x, y];
  const lamps = Math.min(12, Math.max(4, Math.round(l / 9)));
  for (const at of spread(lamps, -0.92 * x, 0.92 * x))
    for (const side of [-1, 1])
      pen.b.box(at, side * 0.992 * y, 0.8 * top, 0.5 * (x / lamps), 0.012 * y, 0.05 * top, lamp, 1.3);
  // Ribs up the slope outside, lamps between them.
  const ribs = Math.round(3 + l / 45),
    slope = (0.55 * rim) / (top + 0.05 * l);
  const wall = (z: number, off: number) => y + rim - slope * (z + 0.05 * l) + off;
  for (const at of spread(ribs, 1.3 * rim - 0.96 * x, 0.96 * x - 1.3 * rim))
    for (const side of [-1, 1]) {
      const [foot, head] = [-0.05 * l, 0.86 * top];
      extrude(
        pen,
        'x',
        [
          [side * wall(foot, -0.1 * rim), foot],
          [side * wall(foot, 0), foot],
          [side * wall(0.2 * top, 0.16 * rim), 0.2 * top],
          [side * wall(head, 0), head],
          [side * wall(head, -0.1 * rim), head],
        ],
        [at - 0.16 * rim, at + 0.16 * rim],
        dark,
      );
    }
  return [x, y];
}
/** Roof doors that slide lengthways. They cover the bay as far as they have closed. */
function roof(pen: Pen, [x0, x1]: Span, y: number, top: number, leaves: number) {
  const step = (x1 - x0) / leaves,
    thick = 0.12 * top;
  for (let i = 0; i < leaves; i++) {
    const z = top - thick * (1.05 + 0.5 * (i % 2));
    block(
      pen,
      [x0 + i * step, x0 + (i + 1.04) * step],
      [-0.995 * y, 0.995 * y],
      [z, z + thick],
      i % 2 ? plate : shell,
      { cut: 0.25 * thick },
    );
    if (!pen.near) continue;
    for (const v of spread(5, -0.8 * y, 0.8 * y))
      pen.b.box(x0 + (i + 0.5) * step, v, z + thick, 0.8 * step, 0.03 * y, 0.25 * thick, dark);
  }
  if (pen.near) pen.b.box(x1 + 0.02 * step, 0, top - thick, 0.05 * step, 1.98 * y, 0.5 * thick, warning);
}

/** A fighter 16 m long with her wings folded, on her wheels. */
function fighter({ b }: Pen, x: number, y: number, z: number) {
  const at = (u: number, v: number, w: number): Vec3 => [x + u, y + v, z + w];
  for (const s of [-1, 1]) {
    b.quad(at(8, 0, 1.3), at(1, s * 1.5, 1.2), at(1, 0, 2.7), at(8, 0, 1.4), shell);
    b.quad(at(8, 0, 1.3), at(1, s * 1.5, 1.2), at(1, 0, 0.7), at(8, 0, 1.2), dark);
    b.quad(at(1, s * 1.5, 1.2), at(-7.4, s * 1.5, 1.3), at(-7.4, 0, 2.4), at(1, 0, 2.7), shell);
    // The wing goes out a little way and then stands up.
    b.quad(at(0, s * 1.4, 1.3), at(-7, s * 1.4, 1.3), at(-7.4, s * 2.8, 1.5), at(-3.4, s * 2.8, 1.5), plate);
    b.quad(at(-3.4, s * 2.8, 1.5), at(-7.4, s * 2.8, 1.5), at(-7.7, s * 2.2, 3.9), at(-5.6, s * 2.2, 3.9), plate);
  }
  b.quad(at(4.4, 0, 2.12), at(1.4, 0.55, 2.5), at(0.4, 0, 3.1), at(1.4, -0.55, 2.5), glass, 0.5);
  b.quad(at(-7.45, 1.1, 1.3), at(-7.45, -1.1, 1.3), at(-7.45, -0.7, 2.1), at(-7.45, 0.7, 2.1), flame, 0.5);
}
/** A shuttle about 24 m long, with room for a platoon. */
function shuttle(pen: Pen, x: number, y: number, z: number) {
  const body = [
    [x - 11, z + 0.9],
    [x + 9, z + 0.9],
    [x + 12, z + 1.7],
    [x + 7.5, z + 4.3],
    [x - 9, z + 4.6],
    [x - 11, z + 3.8],
  ];
  extrude(pen, 'y', body, [y - 2.9, y + 2.9], plate, { cut: 0.7 });
  if (!pen.near) return;
  extrude(
    pen,
    'y',
    [
      [x + 8.0, z + 3.6],
      [x + 10.1, z + 2.7],
      [x + 10.3, z + 2.75],
      [x + 7.8, z + 4.2],
    ],
    [y - 1.9, y + 1.9],
    glass,
    { glow: 0.25 },
  );
  for (const s of [-1, 1]) {
    extrude(
      pen,
      'z',
      [
        [x - 10, y + s * 2.8],
        [x + 3, y + s * 2.8],
        [x - 3, y + s * 5.4],
        [x - 9.5, y + s * 5.4],
      ],
      [z + 1.8, z + 2.2],
      shell,
    );
    tube(
      pen,
      [
        [x - 4, 0.6],
        [x - 5, 0.95],
        [x - 11.6, 0.8],
      ],
      [steel, dark],
      { y: y + s * 3.7, z: z + 2.9, cap: flame, shine: 0.6, n: 10 },
    );
    pen.b.box(x + 2, y + s * 2.92, z + 2.4, 1.3, 0.08, 2.2, dark);
    pen.b.box(x - 4, y + s * 2.92, z + 3.6, 5, 0.06, 0.4, warning);
    for (const u of [-7, 6]) pen.b.box(x + u, y + s * 1.9, z + 0.45, 1.4, 0.4, 0.9, joint);
  }
}

export function shuttleBay(pen: Pen, l: number, room: Room) {
  const top = 0.124 * l,
    [x, y] = hall(pen, l, room, top),
    z = 0.007 * l;
  shuttle(pen, 0.16 * x, -0.48 * y, z);
  roof(pen, [-x, -0.45 * x], y, top, 2);
  if (!pen.near) return;
  // The other place stands empty, with its lines painted on the floor.
  for (const v of [0.14, 0.86]) pen.b.box(0.2 * x, v * y, z, 1.3 * x, 0.25, 0.04, lamp, 0.5);
  for (const u of [-0.45, 0.2, 0.85]) pen.b.box(u * x, 0.5 * y, z, 0.25, 0.72 * y, 0.04, lamp, 0.5);
  for (const u of [-0.2, 0.5]) block(pen, [u * x, u * x + 2.4], [0.9 * y, 0.98 * y], [z, z + 1.8], brass);
  for (const v of [-0.3, 0.3]) door(pen, [0.99 * x, v * y, z], 'x', -1);
  for (const side of [-1, 1])
    railing(
      pen,
      [
        [-0.4 * x, side * (y + 0.8), top],
        [x, side * (y + 0.8), top],
      ],
      10,
    );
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

export function troopBay(pen: Pen, l: number, room: Room) {
  const top = 0.12 * l,
    [x, y] = hall(pen, l, room, top),
    z = 0.007 * l;
  roof(pen, [-x, -0.35 * x], y, top, 2);
  if (!pen.near) {
    block(pen, [-0.2 * x, 0.9 * x], [-0.7 * y, 0.7 * y], [z, 0.05 * l], dark, { cut: 0 });
    return;
  }
  // Four drop hatches down the middle, and a platoon that waits beside them.
  for (const u of spread(4, -0.14 * x, 0.84 * x)) {
    pen.b.box(u, 0, z, 3.6, 3.6, 0.12, warning);
    pen.b.box(u, 0, z + 0.06, 3.1, 3.1, 0.12, bore);
    pen.b.box(u, 0, z + 0.1, 0.12, 3.1, 0.12, ember, 0.6);
  }
  for (const side of [-1, 1]) {
    for (const u of spread(12, -0.25 * x, 0.9 * x))
      for (const v of [0.42, 0.56]) {
        pen.b.box(u, side * v * y, z + 0.75, 0.35, 0.55, 1.5, dark);
        pen.b.box(u, side * v * y, z + 1.65, 0.28, 0.28, 0.3, steel);
      }
    block(pen, [-0.28 * x, 0.94 * x], side > 0 ? [0.8 * y, 0.97 * y] : [-0.97 * y, -0.8 * y], [z, z + 2.2], shell, {
      cap: plate,
      cut: 0.1,
    });
    for (const u of spread(7, -0.2 * x, 0.86 * x)) pen.b.box(u, side * 0.795 * y, z + 1.1, 1.5, 0.06, 1.7, joint);
    railing(
      pen,
      [
        [-0.3 * x, side * (y + 0.7), top],
        [x, side * (y + 0.7), top],
      ],
      8,
    );
  }
  door(pen, [0.99 * x, 0, z], 'x', -1);
}

/** Three troughs with a drone in each, all let go together. */
export function droneBay(pen: Pen, l: number, count: number) {
  const top = 0.105 * l,
    [x, y] = hall(pen, l, [0.9 * l, 0.5 * l, 0], top),
    z = 0.007 * l;
  roof(pen, [-x, -0.5 * x], y, top, 2);
  for (const v of spread(count, -0.64 * y, 0.64 * y)) {
    if (!pen.near) {
      block(pen, [-0.4 * x, 0.8 * x], [v - 0.2 * y, v + 0.2 * y], [z, 0.06 * l], steel, { cut: 0 });
      continue;
    }
    for (const side of [-1, 1])
      pen.b.box(0.22 * x, v + side * 0.1 * y, z + 0.02 * l, 1.45 * x, 0.03 * y, 0.03 * l, steel);
    // The drone: a flat dart with one eye and a warhead.
    const at = z + 0.06 * l;
    extrude(
      pen,
      'z',
      [
        [0.78 * x, v],
        [-0.1 * x, v + 0.25 * y],
        [-0.42 * x, v + 0.25 * y],
        [-0.34 * x, v],
        [-0.42 * x, v - 0.25 * y],
        [-0.1 * x, v - 0.25 * y],
      ],
      [at - 0.012 * l, at + 0.008 * l],
      shell,
      { cut: 0.004 * l },
    );
    tube(
      pen,
      [
        [-0.38 * x, 0.02 * l],
        [-0.3 * x, 0.03 * l],
        [0.3 * x, 0.028 * l],
        [0.62 * x, 0.012 * l],
      ],
      [steel, plate, dark],
      { y: v, z: at, cap: flame, shine: 0.6, n: 12 },
    );
    ball(pen, 0.62 * x, v, at, 0.013 * l, eye, 1, 8);
    pen.b.box(0.02 * x, v, at + 0.028 * l, 0.12 * x, 0.05 * y, 0.006 * l, warning);
    for (const u of [-0.2, 0.25])
      block(pen, [u * x - 0.02 * x, u * x + 0.02 * x], [v - 0.16 * y, v + 0.16 * y], [z, at - 0.012 * l], dark);
    pen.b.box(0.992 * x, v, 0.05 * l, 0.01 * x, 0.44 * y, 0.07 * l, bore);
    for (const side of [-1, 1])
      pen.b.box(0.98 * x, v + side * 0.25 * y, 0.05 * l, 0.012 * x, 0.02 * y, 0.07 * l, lamp, 1);
  }
  if (pen.near)
    for (const side of [-1, 1])
      railing(
        pen,
        [
          [-0.4 * x, side * (y + 0.03 * l), top],
          [x, side * (y + 0.03 * l), top],
        ],
        8,
      );
}

/** Fighters in rows, with lanes that lead to launch doors at the bow end. */
export function fighterBay(pen: Pen, l: number, room: Room) {
  const top = Math.max(9, 0.045 * l),
    [x, y] = hall(pen, l, room, top),
    z = 0.007 * l;
  const shut = -0.36 * x;
  roof(pen, [-x, shut], y, top, l > 200 ? 5 : 3);
  const lanes = l > 200 ? 3 : 1;
  const middles = spread(lanes, -0.62 * y * +(lanes > 1), 0.62 * y * +(lanes > 1));
  if (!pen.near) {
    for (const v of spread(2 * lanes, -0.8 * y, 0.8 * y))
      block(pen, [shut, 0.7 * x], [v - 0.1 * y, v + 0.1 * y], [z, z + 3], steel, { cut: 0 });
    return;
  }
  const columns = Math.floor((0.82 * x - shut) / 17.5),
    rows = Math.floor((2 * y) / 7);
  for (const v of spread(rows, 3.5 - y, y - 3.5)) {
    // The lanes stay clear.
    if (middles.some((m) => Math.abs(v - m) < 6)) continue;
    for (const u of spread(columns, shut + 9.5, 0.8 * x - 9)) fighter(pen, u, v, z);
  }
  for (const m of middles) {
    for (const side of [-1, 1]) pen.b.box((shut + x) / 2, m + side * 5.2, z, x - shut, 0.3, 0.05, lamp, 0.8);
    for (const u of spread(6, shut + 8, 0.86 * x)) pen.b.box(u, m, z, 5, 0.5, 0.05, warning, 0.5);
    // The launch door, 11 m wide.
    pen.b.box(0.994 * x, m, 0.5 * top, 0.4, 11, 0.8 * top, bore);
    for (const side of [-1, 1]) pen.b.box(0.992 * x, m + side * 6, 0.5 * top, 0.6, 0.7, 0.84 * top, lamp, 1.1);
    fighter(pen, 0.62 * x, m, z);
  }
  for (const side of [-1, 1]) {
    for (const u of spread(3, -0.2 * x, 0.8 * x)) door(pen, [u, side * 0.994 * y, z], 'y', -side);
    windows(pen, 14, [-0.1 * x, 0.7 * x], side * 0.994 * y, 0.62 * top);
    railing(
      pen,
      [
        [shut, side * (y + 1), top],
        [x, side * (y + 1), top],
      ],
      16,
    );
  }
}

/** A warship at rest: no real one, only her size and the cut of a frigate. */
function warship(pen: Pen, long: number, beam: number, high: number, z: number) {
  const n = pen.near ? 12 : 6;
  // Down the length: how wide, how tall and how high the middle of her is.
  const form = pen.near
    ? [
        [0.5, 0.16, 0.2, 0.4],
        [0.47, 0.34, 0.4, 0.42],
        [0.3, 0.62, 0.62, 0.42],
        [0.28, 0.72, 0.7, 0.42],
        [0.02, 0.8, 0.78, 0.43],
        [-0.02, 0.92, 0.84, 0.43],
        [-0.3, 1, 0.86, 0.43],
        [-0.33, 0.86, 0.78, 0.43],
        [-0.48, 0.74, 0.66, 0.43],
      ]
    : [
        [0.5, 0.2, 0.25, 0.4],
        [0, 0.85, 0.8, 0.43],
        [-0.48, 0.8, 0.72, 0.43],
      ];
  const rings = form.map(([u, w, h, mid]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      const flat = (v: number) => Math.sign(v) * Math.abs(v) ** 0.7;
      return [u * long, 0.5 * w * beam * flat(Math.cos(a)), z + (mid + 0.5 * h * flat(Math.sin(a))) * high];
    }),
  );
  pen.b.loft(rings, 0x5e6c7c, dark);
  const deck = z + 0.83 * high;
  block(pen, [-0.26 * long, -0.06 * long], [-0.17 * beam, 0.17 * beam], [deck, z + 0.99 * high], 0x8592a0, {
    cap: shell,
  });
  if (!pen.near) return;
  for (const side of [-1, 1]) {
    for (const [u, v, w] of [
      [0.2, 0.3, 0.1],
      [0.04, 0.37, 0.12],
      [-0.14, 0.44, 0.12],
      [-0.4, 0.39, 0.07],
    ])
      extrude(
        pen,
        'x',
        [
          [side * v * beam, z + 0.3 * high],
          [side * (v + 0.05) * beam, z + 0.36 * high],
          [side * (v + 0.05) * beam, z + 0.54 * high],
          [side * (v - 0.02) * beam, z + 0.64 * high],
        ],
        [(u - w) * long, (u + w) * long],
        0x8592a0,
        { cut: 0.4 },
      );
    windows(pen, 7, [-0.22 * long, -0.1 * long], side * 0.171 * beam, z + 0.93 * high);
    tube(
      pen,
      [
        [-0.46 * long, 0.11 * beam],
        [-0.5 * long, 0.14 * beam],
      ],
      dark,
      {
        y: side * 0.2 * beam,
        z: z + 0.43 * high,
        cap: flame,
        shine: 0.5,
        hole: 0.11 * beam,
        deep: -0.02 * long,
        ends: 'last',
      },
    );
  }
  for (const u of [0.2, 0.08]) {
    drum(
      pen,
      [
        [z + 0.72 * high, 0.1 * beam],
        [deck + 0.03 * high, 0.08 * beam],
      ],
      dark,
      { x: u * long, n: 12 },
    );
    rod(pen, [u * long, 0, deck], [(u + 0.07) * long, 0, deck], 0.018 * beam, steel, { n: 6 });
  }
}

/** One room for one ship: walls with galleries, arms that hold her, and a gate at the bow. */
export function shipDock(pen: Pen, l: number, room: Room, ship: Room) {
  const top = 0.115 * l,
    [x, y] = hall(pen, l, room, top),
    z = 0.007 * l,
    keel = z + 1.4;
  const [long, beam] = ship,
    high = Math.min(ship[2], 0.148 * l - keel);
  warship(pen, long, beam, high, keel);
  if (!pen.near) return;
  for (const u of spread(7, -0.36 * long, 0.36 * long))
    pen.b.box(u, 0, z + 0.8, 3, 0.3 * beam, 1.6 + 0.02 * high, joint);
  for (const side of [-1, 1]) {
    for (const u of spread(4, -0.3 * long, 0.24 * long)) {
      // An arm that holds her, with its foot in the wall.
      block(pen, [u - 3.5, u + 3.5], side > 0 ? [0.9 * y, y] : [-y, -0.9 * y], [z, 0.8 * top], shell);
      rod(pen, [u, side * 0.92 * y, 0.62 * top], [u, side * 0.49 * beam, keel + 0.45 * high], 1.1, brass, { n: 8 });
      ball(pen, u, side * 0.49 * beam, keel + 0.45 * high, 1.8, dark, 0, 8);
    }
    // Two galleries, 3 m wide, with their doors and windows.
    for (const h of [0.34, 0.68]) {
      pen.b.box(0, side * (y - 1.5), h * top, 1.94 * x, 3, 0.5, steel);
      railing(
        pen,
        [
          [-0.95 * x, side * (y - 3), h * top + 0.2],
          [0.95 * x, side * (y - 3), h * top + 0.2],
        ],
        14,
      );
      for (const u of spread(3, -0.8 * x, 0.7 * x)) door(pen, [u, side * 0.996 * y, h * top + 0.25], 'y', -side);
      windows(pen, 16, [-0.7 * x, 0.6 * x], side * 0.994 * y, h * top + 4.4);
    }
    // Roof doors, folded back on the rim.
    for (const i of [0, 1])
      extrude(
        pen,
        'x',
        [
          [side * (y + 0.6), top],
          [side * (y + 3.8), top],
          [side * (y + 3.2), top + 1.6],
          [side * (y + 1.2), top + 1.6],
        ],
        i ? [0.02 * x, 0.94 * x] : [-0.94 * x, -0.02 * x],
        plate,
      );
    pen.b.box(0, side * 0.62 * beam, z, 1.7 * x, 0.6, 0.1, lamp, 0.9);
  }
  // The gate she came in by, in three leaves, with light round it.
  for (const v of [-1, 0, 1]) pen.b.box(0.994 * x, v * 0.52 * y, 0.45 * top, 1, 0.5 * y, 0.84 * top, v ? shell : dark);
  for (const v of [-0.81, 0.81]) pen.b.box(0.988 * x, v * y, 0.45 * top, 1, 0.8, 0.86 * top, lamp, 1.1);
  pen.b.box(0.988 * x, 0, 0.9 * top, 1, 1.62 * y, 0.8, lamp, 1.1);
}

/** A block that lands by itself: legs and jets folded in, and a ramp at one end.
 * It hangs from its mount as large as it is, since nothing holds it but the locks. */
export function dropBlock(pen: Pen, l: number) {
  const h = 0.5 * l,
    w = 0.43 * l,
    top = 0.72 * l;
  block(pen, [-h, h], [-w, w], [-0.05 * l, top], shell, { cut: 0.05 * l, cap: plate });
  for (const u of [-0.36 * l, 0.36 * l])
    for (const v of [-0.3 * l, 0.3 * l]) {
      // A leg in its well, with the foot on top.
      block(pen, [u - 0.09 * l, u + 0.09 * l], [v - 0.07 * l, v + 0.07 * l], [top - 0.01 * l, top + 0.012 * l], dark, {
        cut: 0.02 * l,
      });
      if (!pen.near) continue;
      drum(
        pen,
        [
          [top + 0.01 * l, 0.055 * l],
          [top + 0.022 * l, 0.045 * l],
        ],
        steel,
        { x: u, y: v, n: 12 },
      );
      rod(pen, [u, v, top + 0.014 * l], [0.45 * u, v, top + 0.012 * l], 0.014 * l, steel, { n: 6 });
      drum(
        pen,
        [
          [top - 0.01 * l, 0.034 * l],
          [top + 0.012 * l, 0.04 * l],
        ],
        dark,
        { x: 0.3 * u, y: 1.05 * v, hole: 0.032 * l, deep: 0.012 * l, cap: ember, shine: 0.3, ends: 'last', n: 12 },
      );
    }
  if (!pen.near) return;
  // The hatch in the roof, a stripe round the walls, and the ramp.
  block(pen, [-0.13 * l, 0.13 * l], [-0.12 * l, 0.12 * l], [top - 0.01 * l, top + 0.02 * l], dark, { cap: shell });
  pen.b.box(0, 0, top + 0.021 * l, 0.012 * l, 0.22 * l, 0.004 * l, warning);
  for (const side of [-1, 1]) {
    for (const z of [0.07 * l, top - 0.045 * l]) pen.b.box(0, side * w, z, 0.8 * l, 0.006 * l, 0.018 * l, warning);
    for (const u of spread(4, -0.33 * l, 0.33 * l))
      block(
        pen,
        [u - 0.012 * l, u + 0.012 * l],
        [side * w - 0.012 * l, side * w + 0.012 * l],
        [-0.05 * l, top - 0.02 * l],
        dark,
      );
    // Panels between the ribs, and two rows of lights.
    for (const u of [-0.22 * l, 0, 0.22 * l])
      block(
        pen,
        [u - 0.08 * l, u + 0.08 * l],
        [side * w - 0.007 * l, side * w + 0.007 * l],
        [0.26 * l, 0.5 * l],
        plate,
      );
    for (const z of [0.17 * l, 0.58 * l]) windows(pen, 5, [-0.24 * l, 0.24 * l], side * (w + 0.005 * l), z);
  }
  extrude(
    pen,
    'x',
    [
      [-0.2 * l, 0.3 * l],
      [0.2 * l, 0.3 * l],
      [0.24 * l, top - 0.03 * l],
      [-0.24 * l, top - 0.03 * l],
    ],
    [h - 0.005 * l, h + 0.012 * l],
    plate,
  );
  pen.b.box(h + 0.01 * l, 0, 0.27 * l, 0.004 * l, 0.36 * l, 0.014 * l, lamp, 1.1);
}

/** Racks of freight containers, each 12 m by 2.4 m by 2.6 m. */
export function cargoFrame(pen: Pen, l: number, room: Room) {
  const x = room[0] / 2,
    y = room[1] / 2,
    top = 0.142 * l;
  coaming(
    pen,
    [l / 2, y + 0.05 * l],
    { foot: -0.05 * l, top: 0.03 * l, floor: 0.006 * l, lean: 0.03 * l, wide: 0.02 * l, cut: 0.015 * l },
    shell,
    dark,
  );
  const columns = pen.near ? Math.floor((2 * x) / 12.6) : 3,
    rows = pen.near ? Math.floor((2 * y) / 2.75) : 3,
    layers = Math.max(1, Math.floor((0.131 * l) / 2.6));
  const long = pen.near ? 6 : 0.3 * x,
    half = pen.near ? 1.22 : 0.28 * y;
  for (const [i, u] of spread(columns, long + 0.3 - x, x - long - 0.3).entries())
    for (const [j, v] of spread(rows, half + 0.2 - y, y - half - 0.2).entries()) {
      // Whole stacks in one paint, with some of them not full.
      const n = layers - ((i * 7 + j * 5) % 4 === 0 ? 1 : 0) - ((i * 3 + j) % 7 === 0 ? 1 : 0);
      if (n < 1) continue;
      pen.b.box(u, v, 0.006 * l + 1.3 * n, 2 * long, 2 * half, 2.58 * n, paint[(i * 3 + j * 2) % paint.length]);
    }
  if (!pen.near) return;
  // Posts and beams of the frame round the stacks, open above.
  for (const side of [-1, 1]) {
    for (const u of spread(columns + 1, -x, x))
      block(
        pen,
        [u - 0.007 * l, u + 0.007 * l],
        side > 0 ? [y, y + 0.018 * l] : [-y - 0.018 * l, -y],
        [0, top],
        steel,
        { cut: 0 },
      );
    pen.b.box(0, side * (y + 0.009 * l), top, 2 * x + 0.02 * l, 0.02 * l, 0.012 * l, plate);
    for (const u of spread(2, -0.9 * x, 0.9 * x))
      pen.b.box(u, side * (y + 0.02 * l), 0.1 * l, 0.02 * l, 0.004 * l, 0.012 * l, lamp, 1.2);
  }
  for (const u of spread(columns + 1, -x, x)) pen.b.box(u, 0, top, 0.012 * l, 2 * y, 0.01 * l, warning);
  door(pen, [0.485 * l, 0, 0.03 * l], 'x', 1);
}
