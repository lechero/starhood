import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { U, at, fillet, mirror, sides, sweep, type P2 } from '../hull-kit';
import {
  block,
  cutMouth,
  decks,
  dockMouth,
  hullNumber,
  jet,
  mainDrive,
  metre,
  on,
  paint,
  place,
  rod,
  shift,
  turretPad,
  type Mouth,
  type Place,
  wall,
} from './us-kit';

// USSS Tripoli, a squared bar 4,800 m long that is all guns. Raised collars
// stand every 400 m, and between them each of her four faces repeats one grid
// of seats, so she has no weak side. A cannon runs along her axis and opens in
// the bow. Everything is in thousandths of the length from the bow, and one
// metre is 0.208. Decks 3.5 m apart and shuttle docks carry her size.
const LENGTH = 4800;
const M = metre(LENGTH);
/** Half the beam and half the height of the bar between her collars. */
const HALF = { y: 29.6, z: 23.2 };
const PITCH = 1000 / 12;
/** How far her collars stand off the bar. */
const COLLAR = 3;
const bays = Array.from({ length: 10 }, (_, k) => (k + 1.5) * PITCH);
const collars = Array.from({ length: 11 }, (_, k) => (k + 1) * PITCH);

const squared = (y: number, z: number, round: number) =>
  fillet(
    mirror([
      [y, -z],
      [y, z],
    ]),
    round,
    4,
  );

/** The four faces. A place on one is a station, a distance across from the
 * middle of the face, and a height over the plating of the bar. */
type Face = { out: Vec3; half: number; deck: boolean };
export const faces: Face[] = [
  { out: [0, 0, 1], half: 23.6, deck: true },
  { out: [0, 0, -1], half: 23.6, deck: true },
  { out: [0, 1, 0], half: 17.2, deck: false },
  { out: [0, -1, 0], half: 17.2, deck: false },
];
export const spot = ({ out, deck }: Face, s: number, across: number, h = 0): Place =>
  deck ? place(s, across, out[2] * (HALF.z + h), out) : place(s, out[1] * (HALF.y + h), across, out);

/** The grid of one face between two collars. Stations count aft from the
 * middle of the bay, and `h` is the height of the seat over the plating. */
export const grid = {
  mega: { s: -14, h: 2.7, bays: [2, 7] },
  mac: { s: 24, h: 1.8 },
  cells: { s: 8, h: 1 },
  mini: { s: [-27, -27 + PITCH / 2], across: { deck: 17, side: 12.5 }, h: 1.5 },
  chain: { s: 20, across: { deck: 11.5, side: 10 }, h: 1.1 },
  laser: { s: -8, across: { deck: 21, side: 15.6 }, h: 1.1 },
  /** Before each cannon lies a casemate, a shuttle dock, a free bed or the bridge. */
  casemate: -14,
};
/** The bridge is buried under this bay of the crown, with a low hump over it. */
export const BRIDGE = 4;
const freeBeds = [
  [0, 8],
  [1, 4],
];
const dockBays = [1, 6];
const dock = (face: Face, k: number): Mouth => ({
  // The same place as `spot` gives, with the floor of the hall under its roof on both sides.
  p: wall(bays[k] + grid.casemate, face.out[1] * HALF.y, 0, face.out),
  w: 60 * M,
  h: 24 * M,
  depth: 50 * M,
  proud: 1.5,
  decks: 2,
});

export function geometry() {
  const b = new HullBuilder();
  const bar = [
    [14, HALF.y, HALF.z],
    [962, HALF.y, HALF.z],
    [970, HALF.y - 3, HALF.z - 3],
  ];
  sweep(b, bar, ([, y, z]) => squared(y, z, 6), paint.deep, { step: 40 });
  // The two sides are alike, and so are the crown and the keel apart from the bridge.
  for (const face of faces) bays.forEach((s, k) => plating(b, face, `${face.deck}-${k}`, s - 35.4, s + 35.4));
  // The cuts, before anything stands on the armor. It lies over the shuttle docks too.
  b.cutBore(0, 0, 7.6 * U, at(20), at(8), 20);
  for (const face of faces.slice(2)) for (const k of dockBays) cutMouth(b, dock(face, k));

  bow(b);
  faces.forEach((face, i) => {
    bays.forEach((s, k) => bay(b, face, i, s, k));
    // The two short bays at her ends carry plating and rods only.
    plating(b, face, `${face.deck}-bow`, 21, 74);
    plating(b, face, `${face.deck}-stern`, 926, 962);
    for (const side of sides) rod(b, spot(face, 48, side * 7.5, 0.2), [-26, 27], 0.7, paint.weathered);
  });
  collars.forEach((s, k) => collar(b, s, k % 2 === 0));
  // Heavy rods fill the four edges between the collars.
  for (let k = 0; k < 12; k++)
    for (const y of sides)
      for (const z of sides) {
        const s0 = k ? k * PITCH + 5.6 : 18,
          s1 = k < 11 ? (k + 1) * PITCH - 5.6 : 958;
        const edge = place((s0 + s1) / 2, y * (HALF.y - 2.2), z * (HALF.z - 2.2), [0, y, z]);
        rod(b, edge, [(s0 - s1) / 2, (s1 - s0) / 2], 2, k % 3 === 1 ? paint.weathered : paint.plate);
        for (const f of [-0.22, 0.24]) rod(b, shift(edge, f * (s1 - s0), 0), [-1.6, 1.6], 2.5, paint.pale);
      }

  // Four square drives, and the last cannon over them, facing aft.
  for (const y of sides)
    for (const z of sides) mainDrive(b, 1000, y * 14.6, z * 11.4, 26, 20.4, 42, { square: 1, petals: 8 });
  block(b, place(975, 0, 0), [-10, 10], [-3, 3], [-21, 21], paint.deep, { round: 0 });
  seat(b, spot(faces[0], 945, 0, grid.mac.h), 17 * M * 1.25, paint.plate);
  return b.geometry();
}

// A square seat for a turret, its flat top at the place.
function seat(b: HullBuilder, p: Place, r: number, tint: number, drop = 2.4) {
  block(b, p, [-r * 1.16, r * 1.16], [-r * 1.16, r * 1.16], [-drop, -r * 0.16], tint, { round: 0, bevel: r * 0.14 });
  block(b, p, [-r, r], [-r, r], [-r * 0.2, 0], paint.pale, { round: 0, cap: paint.deep });
}

// Armor slabs in lanes across a face. The same on both sides of its middle line.
function plating(b: HullBuilder, face: Face, seed: string, s0: number, s1: number) {
  const roll = random('tripoli-' + seed);
  const lanes: P2[] = face.deck
    ? [
        [0, 5.8],
        [9.3, 15.4],
        [15.9, 23],
      ]
    : [
        [0, 5.8],
        [9.3, 17],
      ];
  for (const [near, far] of lanes) {
    let s = s0;
    while (s < s1 - 3) {
      const end = s1 - s < 24 ? s1 : s + 10 + roll() * 14,
        r = roll(),
        h = 0.35 + roll() * 0.45;
      const tint = r < 0.25 ? paint.pale : r < 0.42 ? paint.weathered : r < 0.52 ? paint.deep : paint.plate;
      const middle = (s + end) / 2,
        half = (end - s) / 2 - 0.3;
      // The middle lane is one slab wide.
      const spans: P2[] = near
        ? [
            [near, far],
            [-far, -near],
          ]
        : [[-far, far]];
      for (const span of spans)
        block(b, spot(face, middle, 0), [-half, half], span, [-0.3, h], tint, { round: 0, bevel: 0.3 });
      s = end;
    }
  }
}

// What stands on one bay of one face: pipes, the seats of the grid and lit decks.
function bay(b: HullBuilder, face: Face, i: number, s: number, k: number) {
  const width = face.deck ? 'deck' : 'side',
    roll = random(`tripoli-bay-${face.deck}-${k}`);
  const mega = grid.mega.bays.includes(k);
  if (mega) turretPad(b, spot(face, s + grid.mega.s, 0, grid.mega.h), 'XL', LENGTH, { drop: 3 });
  seat(b, spot(face, s + grid.mac.s, 0, grid.mac.h), 17 * M * 1.1, paint.plate);
  // The bed of the missile cells, 30 m by 19 m.
  const cells = spot(face, s + grid.cells.s, 0, grid.cells.h);
  block(b, cells, [-4, 4], [-2.8, 2.8], [-1.4, 0], paint.pale, { round: 0, bevel: 0.2, cap: paint.recess });
  for (const side of sides) {
    for (const a of grid.mini.s)
      seat(b, spot(face, s + a, side * grid.mini.across[width], grid.mini.h), 6 * M * 1.15, paint.plate);
    // Two chain guns or lasers a bay stand on low plinths.
    for (const { s: a, across, h } of [grid.chain, grid.laser])
      block(b, spot(face, s + a, side * across[width], h), [-0.75, 0.75], [-0.75, 0.75], [-1.4, 0], paint.pale, {
        round: 0,
        bevel: 0.15,
        cap: paint.deep,
      });
    // Pipes from collar to collar, clear of the great turrets, in brackets.
    const pipe = spot(face, s, side * 7.5, 0.2);
    for (const run of mega ? ([[-36, -4]] as P2[]) : ([[-36, 36]] as P2[])) {
      // Both ends of a long pipe are inside the collars.
      rod(b, pipe, run, 0.7, k % 2 ? paint.weathered : paint.pale, { open: !mega });
      for (let f = run[0] + 8; f < run[1]; f += 18.4)
        block(b, shift(pipe, f, 0), [-0.8, 0.8], [-1.1, 1.1], [-0.6, 1.1], paint.deep, { round: 0 });
    }
    // Lit decks, 3.5 m apart, in most bays.
    if (roll() < 0.72) {
      const n = 12 + Math.floor(roll() * 6),
        rows = 4 + Math.floor(roll() * 2);
      decks(b, spot(face, s - 17 + roll() * 6, side * 12.4, 1), n * 0.7, rows * 3.5 * M, rows, n, {
        seed: `${i}-${k}`,
        drop: 1.2,
      });
    }
    // Vents and junction boxes, some of the many bumps.
    for (let j = 0; j < 2; j++) {
      const f = -31 + roll() * 56,
        w = 0.7 + roll() * 0.9;
      block(
        b,
        spot(face, s + f, side * (face.deck ? 14.6 : 9.4)),
        [-w * 1.6, w * 1.6],
        [-w * 0.6, w * 0.6],
        [0, 1 + roll() * 0.3],
        j ? paint.plate : paint.weathered,
        {
          round: 0,
          bevel: 0.2,
          cap: paint.deep,
        },
      );
    }
  }
  if (mega) return;
  const p = spot(face, s + grid.casemate, 0);
  if (freeBeds.some(([f, n]) => f === i && n === k)) {
    block(b, shift(p, 0, 0, 1.6), [-9, 9], [-5.6, 5.6], [-2, 0], paint.pale, {
      round: 0.8,
      bevel: 0.3,
      cap: paint.recess,
    });
  } else if (i === 0 && k === BRIDGE) hump(b, p);
  else if (!face.deck && dockBays.includes(k)) dockMouth(b, dock(face, k));
  else if (!face.deck && k === BRIDGE) {
    block(b, p, [-11, 11], [-5.6, 5.6], [-0.4, 1.4], paint.deep, { round: 1, bevel: 0.4 });
    // Right way up on either side.
    const board = place(s + grid.casemate, face.out[1] * (HALF.y + 1.4), 0, face.out, [-face.out[1], 0, 0]);
    hullNumber(b, board, '12', 7.5);
  } else casemate(b, p, k);
}

// A squared casemate over a reactor vent or a magazine.
function casemate(b: HullBuilder, p: Place, k: number) {
  block(b, p, [-10, 10], [-5.7, 5.7], [-0.4, 1.1], paint.plate, { round: 1, bevel: 0.5 });
  if (k % 2) {
    // The louvers of a vent.
    block(b, p, [-8, 8], [-4, 4], [1, 1.3], paint.recess, { round: 0 });
    for (let j = 0; j < 7; j++)
      block(b, shift(p, (j - 3) * 2.2, 0), [-0.5, 0.5], [-3.8, 3.8], [1, 1.9], paint.weathered, { round: 0 });
    return;
  }
  // Two armored lids with a seam between them and a lamp at each end.
  for (const end of sides) {
    block(b, p, end > 0 ? [0.25, 8.4] : [-8.4, -0.25], [-4.2, 4.2], [1, 1.9], end > 0 ? paint.pale : paint.weathered, {
      round: 0.6,
      bevel: 0.35,
    });
    block(b, shift(p, end * 9.2, 0, 1), [-0.2, 0.2], [-0.9, 0.9], [0, 0.3], paint.dock, { round: 0, glow: 1.5 });
  }
}

// The low hump over the buried bridge. Its flat back takes the sensors, and
// the watch has two rows of windows under the brow.
function hump(b: HullBuilder, p: Place) {
  block(b, p, [-13, 12], [-8.4, 8.4], [-0.4, 1.4], paint.plate, { round: 2, bevel: 0.6 });
  block(b, p, [-10.4, 10], [-6, 6], [1.2, 2.7], paint.weathered, { round: 1.6, bevel: 0.5, cap: paint.pale });
  for (const [f, l, u] of [
    [1, 0, 0],
    [-1, 0, 0],
  ]) {
    const front: Place = {
      o: on(p, f > 0 ? 10 : -10.4, l, 1.95 + u),
      f: p.l,
      l: p.u,
      u: p.f.map((v) => v * f) as Vec3,
    };
    decks(b, shift(front, 0, 0, 0.12), 8.4, 0.9, 2, 14, { seed: 'watch' + f, drop: 0.4 });
  }
  for (const side of sides)
    decks(b, { o: on(p, 0, side * 6, 1.95), f: p.f, l: p.u, u: p.l.map((v) => v * side) as Vec3 }, 15, 0.9, 2, 24, {
      seed: 'watch',
      drop: 0.4,
    });
}

// A raised collar: four slabs and four corner posts over a dark ring. Every
// other one has thruster blocks set into it, two on each face.
function collar(b: HullBuilder, s: number, thrusters: boolean) {
  const ringOf = (lift: number): number[] => [HALF.y + lift, HALF.z + lift];
  sweep(
    b,
    [
      [s - 5.4, ...ringOf(1.6)],
      [s + 5.4, ...ringOf(1.6)],
    ],
    ([, y, z]) => squared(y, z, 7),
    paint.recess,
    { step: 20 },
  );
  for (const y of sides)
    for (const z of sides) {
      const post = place(s, y * (HALF.y - 1.9), z * (HALF.z - 1.9), [0, y, z]);
      block(b, post, [-6, 6], [-4.6, 4.6], [-2, 3.4], paint.pale, { round: 1.2, bevel: 0.8 });
    }
  for (const face of faces) {
    const p = spot(face, s, 0),
      reach = face.half - 2.2;
    for (const side of sides) {
      const cheek = (a: number, c: number): P2 => (side > 0 ? [a, c] : [-c, -a]);
      block(b, p, [-6, 6], cheek(0.9, reach), [-0.4, COLLAR], paint.plate, { round: 1, bevel: 0.6 });
      // The dim blue of the coil inside shows along the foot of each slab.
      for (const end of sides)
        block(b, p, end > 0 ? [5.9, 6.25] : [-6.25, -5.9], cheek(4, reach - 3), [0.9, 1.4], paint.drive, {
          round: 0,
          glow: 0.35,
        });
      if (thrusters) {
        const bed = shift(p, 0, side * (reach * 0.52), COLLAR);
        block(b, bed, [-4.4, 4.4], [-3.4, 3.4], [-0.4, 0.16], paint.deep, {
          round: 0,
          bevel: 0.2,
          cap: paint.weathered,
        });
        for (const f of sides) jet(b, shift(bed, f * 2.05, 0, 0.1), 1.35, { n: 7 });
      } else {
        block(b, p, [-3.6, 3.6], cheek(4, reach - 3), [COLLAR - 0.4, COLLAR + 0.4], paint.weathered, {
          round: 0,
          bevel: 0.3,
        });
        block(b, shift(p, 0, side * reach * 0.5, COLLAR + 0.4), [-2.2, 2.2], [-0.25, 0.25], [-0.1, 0.2], paint.dock, {
          round: 0,
          glow: 1.4,
        });
      }
    }
  }
}

// The square bow with the muzzle of the spinal cannon: a stepped frame of
// four beams round a barrel of coils.
function bow(b: HullBuilder) {
  const front = place(8, 0, 0, [1, 0, 0], [0, 1, 0]);
  const frame = (hole: number, y: number, z: number, u: P2, tint: number, round: number) => {
    for (const side of sides) {
      const span = (a: number, c: number): P2 => (side > 0 ? [a, c] : [-c, -a]);
      block(b, front, [-y, y], span(hole, z), u, tint, { round, bevel: 0.7 });
      block(b, front, span(hole, y), [-hole, hole], u, tint, { round: 0, bevel: 0 });
    }
  };
  frame(16, HALF.y + COLLAR - 0.4, HALF.z + COLLAR - 0.4, [-8, 0], paint.plate, 3);
  frame(11.4, 24, 18.4, [-4, 4], paint.weathered, 2);
  frame(8.4, 15.4, 12.6, [-4, 7], paint.pale, 1.4);
  // The barrel, with a dim ring at every coil.
  const x = (s: number) => at(s);
  const tube = (r: number, s0: number, r1: number, s1: number, tint: number, glow = 0) =>
    b.lathe(
      0,
      0,
      0,
      [
        [r * U, x(s0)],
        [r1 * U, x(s1)],
      ],
      tint,
      glow,
      'x',
      20,
    );
  tube(9.4, 0.6, 8.6, 0, paint.pale);
  tube(8.6, 0, 7.2, 1.4, paint.plate);
  for (let i = 0; i < 6; i++) {
    const s = 1.4 + i * 7;
    tube(7.2, s, 7.2, s + 5.4, i % 2 ? paint.recess : paint.deep);
    tube(7.2, s + 5.4, 6.6, s + 5.8, paint.deep);
    tube(6.6, s + 5.8, 6.6, s + 6.6, paint.drive, 0.9 - i * 0.12);
    tube(6.6, s + 6.6, 7.2, s + 7, paint.deep);
  }
  tube(7.2, 43.4, 0.01, 43.6, paint.recess);
  // Bolts and lamps on the frame, and windows of the forward watch.
  for (const y of sides)
    for (const z of sides) {
      block(b, shift(front, y * 28, z * 21.6, 0), [-1.6, 1.6], [-1.6, 1.6], [-0.2, 0.9], paint.pale, { round: 0.6 });
      block(b, shift(front, y * 19.6, z * 15.4, 4), [-0.5, 0.5], [-0.5, 0.5], [-0.1, 0.4], paint.dock, {
        round: 0,
        glow: 1.6,
      });
      decks(b, shift(front, y * 13, z * 21.4, 0.3), 11, 5 * 3.5 * M, 5, 16, { seed: 'fore', drop: 0.4 });
    }
}
