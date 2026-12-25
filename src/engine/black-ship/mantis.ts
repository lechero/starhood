import type { Vec3 } from '../../lib/astro/kepler';
import { block, drum, extrude, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard, type Yard } from '../new-species/craft-kit';
import { dark, run, wide } from './civil-kit';

// The Mantis, the tank of Noir Navio, 12 m long, 6 m wide and 4 m high. Book
// one only names her. Book three describes her, and this follows it: four
// large armored treads with lifting engines between them, a turret with one
// long cannon, a heavy coil gun turret on each side of that, and small guns on
// the roof. Her paint is deep purple with gold, white and green, and the
// shield of House Astor stands on both her sides. Everything is in metres.
const paint = {
  purple: 0x33204f,
  shade: 0x231738,
  gold: 0xb8903f,
  white: 0xd9d5c8,
  green: 0x2f6b48,
  raven: 0x0a0a0d,
  steel: 0x2a2d33,
  tread: 0x15161a,
};
type Point = [s: number, up: number];

/** A shape seen from the side, by station and height, drawn out across the tank. Its points run round it once. */
function side(y: Yard, points: Point[], across: [number, number], tint: number, cut = 0, cap = tint, glow = 0) {
  const outline = points.map(([s, z]) => [y.x(s), z]);
  extrude(y.pen, 'y', upward(outline), across, tint, { cut, cap, glow });
}
/** A shape seen from above, by station and how far to port, from one height to another. */
function flat(y: Yard, points: Point[], up: [number, number], tint: number, cut = 0, cap = tint) {
  extrude(y.pen, 'z', upward(points.map(([s, v]) => [y.x(s), v])), up, tint, { cut, cap, foot: true });
}
/** The points the other way round, if they ran clockwise. */
function upward(outline: number[][]) {
  const area = outline.reduce((sum, [u, v], i) => {
    const [p, q] = outline[(i + 1) % outline.length];
    return sum + u * q - p * v;
  }, 0);
  return area < 0 ? [...outline].reverse() : outline;
}
/** Both sides of a plan, from the half that lies to port. */
const both = (half: Point[]): Point[] => [...half, ...[...half].reverse().map(([s, v]): Point => [s, -v])];

/** One tread with its armor, from its front station. `way` is 1 for the front pair and -1 for the after pair. */
function tread(y: Yard, port: number, middle: number, way: number) {
  const at = (s: number) => middle + way * s;
  const track: Point[] = [
    [-2.35, -1.05],
    [-1.8, -0.46],
    [1.9, -0.46],
    [2.4, -1],
    [1.7, -1.93],
    [-1.35, -1.93],
  ];
  const belt = track.map(([s, z]): Point => [at(s), z]);
  side(y, belt, wide(port, 1.72, 2.84), paint.tread, 0.05);
  // Cleats, all the way round.
  belt.forEach(([s0, z0], i) => {
    const [s1, z1] = belt[(i + 1) % belt.length],
      long = Math.hypot(s1 - s0, z1 - z0),
      [ds, dz] = [(s1 - s0) / long, (z1 - z0) / long];
    // Out of the belt, whichever way its points run.
    const [ns, nz] = way > 0 ? [-dz, ds] : [dz, -ds],
      out = nz * ((z0 + z1) / 2 + 1.2) + ns * ((s0 + s1) / 2 - middle) > 0 ? 1 : -1;
    for (const d of spread(Math.max(2, Math.round(long / 0.3)), 0.14, long - 0.14)) {
      const put = (a: number, b: number): Point => [s0 + ds * (d + a) + ns * out * b, z0 + dz * (d + a) + nz * out * b];
      side(y, [put(-0.06, -0.02), put(0.06, -0.02), put(0.045, 0.07), put(-0.045, 0.07)], wide(port, 1.76, 2.8), paint.steel); // prettier-ignore
    }
  });
  // The road wheels look out under the armor.
  for (const s of spread(4, -1.25, 1.5)) {
    const hub: Vec3 = [y.x(at(s)), port * 2.8, -1.55];
    rod(y.pen, hub, [hub[0], port * 2.9, hub[2]], 0.33, paint.steel, { n: 14 });
    rod(y.pen, hub, [hub[0], port * 2.93, hub[2]], 0.13, paint.gold, { n: 8 });
  }
  // Two plates of armor hang over it, one lapping the other, with a line of gold.
  const plate = (from: number, to: number, reach: number, tint: number) => {
    side(y, [[at(from + 0.12), -0.42], [at(to - 0.12), -0.42], [at(to), -0.7], [at(to - 0.1), -1.3], [at(from + 0.1), -1.3], [at(from), -0.7]], wide(port, 2.84, reach), tint, 0.03); // prettier-ignore
    side(y, [[at(from + 0.14), -1.2], [at(to - 0.14), -1.2], [at(to - 0.13), -1.27], [at(from + 0.13), -1.27]], wide(port, 2.86, reach + 0.012), paint.gold); // prettier-ignore
  };
  plate(-2.1, 0.3, 2.95, paint.purple);
  plate(0.22, 2.12, 2.985, paint.shade);
}

/** The shield of House Astor: a black raven with spread wings, and two swords in its claws. */
function shield(y: Yard, port: number, middle: number) {
  const z = -0.98,
    face = 2.9;
  const heater = (k: number): Point[] => [
    [middle - 0.5 * k, z + 0.56 * k],
    [middle + 0.5 * k, z + 0.56 * k],
    [middle + 0.5 * k, z - 0.02 * k],
    [middle + 0.3 * k, z - 0.42 * k],
    [middle, z - 0.68 * k],
    [middle - 0.3 * k, z - 0.42 * k],
    [middle - 0.5 * k, z - 0.02 * k],
  ];
  side(y, heater(1), wide(port, 2.7, face), paint.gold, 0.03);
  side(y, heater(0.9), wide(port, face - 0.02, face + 0.012), paint.white);
  // The lower field is green.
  side(y, [[middle - 0.43, z - 0.06], [middle + 0.43, z - 0.06], [middle + 0.27, z - 0.37], [middle, z - 0.6], [middle - 0.27, z - 0.37]], wide(port, face, face + 0.02), paint.green); // prettier-ignore
  const draw = (points: Point[], tint: number, lift: number) =>
    side(
      y,
      points.map(([s, up]) => [middle + s, z + up]),
      wide(port, face, face + lift),
      tint,
    );
  // Swords first, crossed under the bird.
  for (const e of sides) {
    draw([[e * 0.3, -0.36], [e * 0.34, -0.31], [e * -0.26, 0.02], [e * -0.29, -0.02]], paint.gold, 0.03); // prettier-ignore
    draw([[e * 0.24, -0.36], [e * 0.29, -0.4], [e * 0.36, -0.24], [e * 0.31, -0.21]], paint.gold, 0.034); // prettier-ignore
    // Three long feathers in each wing.
    for (const [a, b, c] of [
      [0.4, 0.42, 0.24],
      [0.36, 0.27, 0.12],
      [0.27, 0.14, 0.02],
    ])
      // prettier-ignore
      draw([[e * 0.03, c - 0.04], [e * 0.05, c + 0.1], [e * a, b], [e * (a - 0.02), b - 0.1]], paint.raven, 0.042);
  }
  draw([[-0.07, 0.2], [0.07, 0.2], [0.06, -0.08], [0, -0.22], [-0.06, -0.08]], paint.raven, 0.046); // prettier-ignore
  draw([[-0.15, 0.32], [-0.03, 0.36], [0.06, 0.3], [0.05, 0.18], [-0.05, 0.2]], paint.raven, 0.046); // prettier-ignore
}

export function geometry() {
  const y = yard(12),
    { x, m, pen } = y;
  // ── The hull ──
  side(y, [[0, -1.12], [1.2, -0.42], [11.2, -0.42], [12, -0.75], [11.7, -1.45], [10.9, -1.62], [1.3, -1.62], [0.5, -1.42]], [-1.7, 1.7], paint.shade, 0.08); // prettier-ignore
  flat(y, both([[0.72, 1.25], [1.45, 2.72], [11, 2.86], [11.72, 1.9]]), [-0.46, -0.1], paint.purple, 0.12); // prettier-ignore
  // Three broad plates over the nose, each one sharp toward the bow.
  for (const [i, s] of [0.42, 0.86, 1.3].entries())
    flat(y, both([[s, 0.02], [s + 0.55, 1.1 + 0.3 * i], [s + 0.95, 1.15 + 0.3 * i], [s + 0.62, 0.02]]), [-0.98 + 0.24 * i, -0.84 + 0.32 * i], i % 2 ? paint.shade : paint.purple, 0.04); // prettier-ignore
  for (const port of sides) {
    for (const [middle, way] of [
      [2.95, 1],
      [9.1, -1],
    ])
      tread(y, port, middle, way);
    // Gold along the edge of the deck, and a slot for the eyes of the driver.
    block(pen, run(y, 1.75, 10.9), wide(port, 2.7, 2.76), [-0.13, -0.075], paint.gold, { cut: 0 });
    block(pen, run(y, 0.98, 1.14), wide(port, 0.35, 0.95), [-0.52, -0.42], dark.void, { cut: 0.02 });
    m.box(x(0.96), port * 0.65, -0.46, 0.05, 0.44, 0.04, dark.fire.drive, 0.9);
    // Lamps between two bars, and hooks that a shuttle holds her by.
    m.box(x(0.79), port * 1.55, -0.3, 0.1, 0.36, 0.14, dark.slate);
    m.box(x(0.73), port * 1.55, -0.3, 0.05, 0.28, 0.08, 0xffe9c4, 1.6);
    for (const s of [2.4, 10.4]) rod(pen, [x(s - 0.16), port * 2.5, -0.02], [x(s + 0.16), port * 2.5, -0.02], 0.07, paint.steel, { n: 8 }); // prettier-ignore

    // ── Between the treads ──
    // A lifting engine carries most of her weight. Its light falls on the ground.
    side(y, [[5.42, -0.5], [6.62, -0.5], [6.74, -0.9], [6.5, -1.5], [5.54, -1.5], [5.3, -0.9]], wide(port, 1.6, 2.72), paint.steel, 0.05); // prettier-ignore
    block(pen, run(y, 5.62, 6.42), wide(port, 1.78, 2.6), [-1.56, -1.48], dark.void, { cut: 0.08 });
    m.box(x(6.02), port * 2.19, -1.57, 0.6, 0.6, 0.03, dark.fire.drive, 1.7);
    shield(y, port, 6.02);

    // ── The coil gun turrets on her shoulders ──
    flat(y, [[3.05, port * 1.78], [3.05, port * 2.78], [3.7, port * 2.9], [5.3, port * 2.84], [5.55, port * 2.3], [5.2, port * 1.82]], [-0.1, 0.62], paint.purple, 0.16, paint.shade); // prettier-ignore
    block(pen, run(y, 3, 3.6), wide(port, 1.86, 2.76), [0.04, 0.5], dark.void, { cut: 0.05 });
    block(pen, run(y, 4, 4.7), wide(port, 2.05, 2.62), [0.6, 0.67], paint.white, { cut: 0.1 });
    block(pen, run(y, 4.16, 4.54), wide(port, 2.2, 2.47), [0.66, 0.69], paint.green, { cut: 0.05 });

    // ── The shelves for the pulse lasers, on the cheeks of the turret ──
    flat(y, [[6.15, port * 1.5], [6.4, port * 2.36], [7.7, port * 2.42], [8.2, port * 1.5]], [0.02, 0.5], paint.shade, 0.1, paint.steel); // prettier-ignore
    // Heat leaves through her stern, beside the hatch of the crew.
    for (const z of [-0.72, -0.88, -1.04]) m.box(x(11.9 - (z + 0.72) * -0.44), port * 1.15, z, 0.1, 0.8, 0.07, dark.ember, 0.8); // prettier-ignore
    m.box(x(11.76), port * 1.75, -0.28, 0.08, 0.2, 0.12, 0xff3a2c, 1.1);
  }
  m.box(x(11.96), 0, -0.86, 0.06, 0.96, 0.5, paint.steel);
  m.box(x(12) + 0.01, 0, -0.75, 0.02, 0.2, 0.05, 0xffd9a0, 1.2);
  // Two more lifting engines under her belly.
  for (const s of [2.9, 9.2]) {
    block(pen, run(y, s - 0.75, s + 0.75), [-1.2, 1.2], [-1.72, -1.6], dark.void, { cut: 0.2 });
    m.box(x(s), 0, -1.72, 1.1, 1.8, 0.03, dark.fire.drive, 1.6);
  }

  // ── The turret ──
  drum(pen, [[-0.12, 1.72], [0.02, 1.72]], dark.void, { x: x(7.2), n: 28 }); // prettier-ignore
  const plan: Point[] = [[4.25, 0.62], [5.35, 1.42], [8.4, 1.68], [9.95, 1.05]]; // prettier-ignore
  flat(y, both(plan), [-0.02, 0.95], paint.purple, 0.36, paint.shade);
  // The mouth of the cannon.
  side(
    y,
    [
      [4, 0.18],
      [4.7, 0.05],
      [4.7, 0.98],
      [4.16, 0.86],
    ],
    [-0.5, 0.5],
    paint.steel,
    0.08,
  );
  // A white and a green band over the roof, with gold between them.
  for (const [s, long, tint] of [
    [8.02, 0.34, paint.white],
    [8.4, 0.06, paint.gold],
    [8.5, 0.34, paint.green],
  ])
    block(pen, run(y, s, s + long), [-1.05, 1.05], [0.94, 0.968], tint, { cut: 0 });
  for (const port of sides) {
    // The hatches of the crew, and a periscope before each.
    drum(pen, [[0.93, 0.34], [1.02, 0.34], [1.05, 0.28]], paint.steel, { x: x(7.55), y: port * 0.86, n: 16, ends: 'last' }); // prettier-ignore
    block(pen, run(y, 6.92, 7.12), wide(port, 0.72, 1), [0.93, 1.1], dark.slate, { cut: 0.03 });
    m.box(x(6.91), port * 0.86, 1.04, 0.03, 0.2, 0.06, dark.fire.drive, 1);
    // Whips for the radio. They are the highest thing on her.
    rod(pen, [x(9.55), port * 0.7, 0.9], [x(9.8), port * 0.74, 2], 0.02, paint.steel, { n: 5 });
    drum(pen, [[0.9, 0.08], [1.04, 0.05]], paint.steel, { x: x(9.55), y: port * 0.7, n: 8, ends: 'last' }); // prettier-ignore
  }
  // The rings of the small gun and of the missile pod.
  drum(pen, [[0.9, 0.62], [1.02, 0.6]], paint.steel, { x: x(6.35), n: 20, ends: 'last' }); // prettier-ignore
  block(pen, run(y, 8.92, 9.62), [-0.42, 0.42], [0.88, 1.02], paint.steel, { cut: 0.06 });
  return y.done();
}
