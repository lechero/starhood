import type { Vec3 } from '../../lib/astro/kepler';
import {
  black,
  blue,
  bronze,
  gold,
  graphite,
  gunmetal,
  HullBuilder,
  ice,
  iron,
  navy,
  red,
  silver,
  slate,
  steel,
  white,
} from './mesh';
import { deckNumber, doorEdge, landingMark, laneDoor, liftPlatform, lockDoor, spotMark, towLine } from './deck-markings';
import {
  apron,
  apronDeck,
  apronRows,
  apronX,
  breech as catapultBreech,
  laneHalf,
  launchTubes,
  lift,
  liftTop,
  locks,
  slot,
  tubeBore,
  tubeNumber,
  type LaunchTube,
} from './airframes';
import { fixtures, placed, units } from './canon';
import {
  boreDepth,
  boreStation,
  cells,
  tubes,
  tubeMouth,
  tubeNormal,
  tubeRadius,
  cellRadius,
  missileBanks,
  plasmaFoot,
  plasmaPorts,
  plasmaReach,
  type Tube,
} from './launchers';
import { breadth, driveOffsets, plating, railWells, section, sides, skin, tubeBack, wellRadius as well } from './shell';
export { cells, tubes, plasmaPorts } from './launchers';

// Octagonal transverse sections of the armored fittings.
function rim(x: number, y: number, z: number, r: number, h: number): Vec3[] {
  return [
    [x, y - r * 0.8, z + h],
    [x, y + r * 0.8, z + h],
    [x, y + r, z + h * 0.58],
    [x, y + r, z - h * 0.58],
    [x, y + r * 0.8, z - h],
    [x, y - r * 0.8, z - h],
    [x, y - r, z - h * 0.58],
    [x, y - r, z + h * 0.58],
  ];
}
// A plate laid on the plating over a rectangle of the plan, following its
// camber: on the upper skin, or under the keel.
function plate(
  b: HullBuilder,
  [x0, x1]: number[],
  [y0, y1]: number[],
  paint: number,
  glow = 0,
  under = false,
  proud = 0.05,
) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 2)),
    ny = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 2));
  b.patch(
    Array.from({ length: nx + 1 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / nx;
      return Array.from({ length: ny + 1 }, (_, j): Vec3 => {
        const y = y0 + ((y1 - y0) * j) / ny;
        return [x, y, plating(x, y, under) + (under ? -proud : proud)];
      });
    }),
    paint,
    glow,
  );
}
// A panel on the flank of one side, between two heights.
function panel(b: HullBuilder, side: number, [x0, x1]: number[], [z0, z1]: number[], paint: number, glow = 0) {
  const n = Math.max(1, Math.ceil((x1 - x0) / 2));
  b.patch(
    Array.from({ length: n + 1 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / n;
      return [z0, (z0 + z1) / 2, z1].map((z): Vec3 => [x, side * (breadth(x, z) + 0.05), z]);
    }),
    paint,
    glow,
  );
}

// Reactor radiation domes, forward pair then aft, on a platform raised 4 m
// above the crown. Each is a lens 81 m across and 7 m high.
export const domes = sides.flatMap((side) =>
  [...fixtures.domes].reverse().map((dome) => {
    const { x, y } = placed(dome);
    return { x, y: side * y, z: section(x).top + 0.64, side };
  }),
);
// Four thrust ports in a row: the aft face of each cowl, its half width and
// its length. The outer pair stand a little ahead, where the quarters are
// still wide enough to carry them.
export const thrustPorts = driveOffsets.map((y) => {
  const inner = Math.abs(y) < 10;
  return { y, x: inner ? -116.77 : -114.4, r: inner ? 6.95 : 5.1, length: 9, half: 2.75 };
});
function engineering(b: HullBuilder) {
  for (const { x, y, r } of thrustPorts) {
    b.loft([rim(x, y, 0, r * 0.95, 2.45), rim(x + 2.6, y, 0, r, 2.75), rim(x + 9, y, 0, r * 0.9, 2.6)], graphite, iron);
    b.loft([rim(x - 0.1, y, 0, r * 0.87, 2.2), rim(x - 0.6, y, 0, r * 0.82, 2)], steel, black);
    b.box(x - 0.7, y, 0, 0.2, r * 1.48, 3.5, blue, 2);
    b.box(x - 0.9, y, 0, 0.25, r * 1.3, 2.7, ice, 2);
    for (const dy of [-0.48, -0.16, 0.16, 0.48]) b.box(x - 1.1, y + dy * r, 0, 0.26, 0.36, 2.9, white, 2);
  }
  // Four shallow, blue reactor radiation domes with armored collars.
  for (const { x, y, z } of domes) {
    const turn = (profile: number[][], paint: number, glow = 0) => b.lathe(x, y, z, profile, paint, glow, 'z', 32);
    turn(
      [
        [6.9, -2],
        [6.9, -0.12],
        [6.62, 0],
        [5.6, 0],
      ],
      graphite,
    );
    turn(
      [
        [6.6, -0.04],
        [6.45, 0.12],
        [6.15, 0.12],
      ],
      silver,
    );
    turn(
      [
        [6.15, 0.04],
        [5.6, 0.42],
        [4.4, 0.78],
        [2.9, 1],
        [1.4, 1.1],
        [0, 1.12],
      ],
      0x409de5,
      0.57,
    );
    turn(
      [
        [5.95, 0.2],
        [5.75, 0.33],
      ],
      ice,
      1.35,
    );
    for (let j = 0; j < 24; j++) {
      const arc = (u: number): Vec3[] => {
        const a = ((j + u) * Math.PI) / 12;
        return [6.2, 6.38].map((r) => [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.13]);
      };
      b.patch([arc(0), arc(0.63)], j % 3 ? bronze : ice, 1.1);
    }
  }
  for (const side of sides) {
    // Primary heat exchangers on the waist: an outer and an inner bank a
    // side, each seven panels by two.
    for (const bank of fixtures.heatExchangers) {
      const { x: cx, y: cy } = placed(bank),
        w = bank.size![1] / 6.28;
      plate(b, [cx - 7.8, cx + 7.8], [side * (cy - w / 2), side * (cy + w / 2)], iron);
      for (let i = 0; i < 7; i++)
        for (const j of [-0.25, 0.25]) {
          const x = cx + (i - 3) * 2.2,
            y = side * (cy + j * w),
            z = plating(x, y);
          b.box(x, y, z + 0.1, 1.9, w * 0.42, 0.34, bronze);
          b.box(x, y, z + 0.3, 1.5, w * 0.34, 0.08, slate);
          b.box(x - 0.6, y, z + 0.345, 0.3, w * 0.3, 0.05, gold, 0.42);
        }
    }
    // Utility bays in the aft deck, ahead of the domes.
    for (const [x, y] of [
      [-28, 5],
      [-28, 14],
      [-34, 23],
      [-76, 4],
    ]) {
      plate(b, [x - 1.3, x + 1.3], [side * (y - 0.9), side * (y + 0.9)], iron);
      plate(b, [x - 1.1, x + 1.1], [side * (y - 0.08), side * (y + 0.08)], bronze, 0.3, false, 0.07);
    }
    // Linear cooling plates on the ventral hull.
    for (let i = 0; i < 12; i++) {
      const x = -29 + i * 4;
      plate(b, [x - 1.5, x + 1.5], [side * 4.4, side * 9.6], graphite, 0, true, 0.12);
      plate(b, [x - 0.6, x + 0.6], [side * 4.8, side * 9.2], steel, 0, true, 0.2);
    }
    // Reverse thruster doors, manoeuvring thruster clusters and
    // illumination panels on the flank, where it stands near upright.
    const belt = (x: number) => section(x).belt;
    panel(b, side, [-32, -17], [belt(-24) - 1.5, belt(-24) + 1.3], iron);
    for (const x of [-30, -25, -20]) panel(b, side, [x - 0.08, x + 0.08], [belt(-24) - 1.4, belt(-24) + 1.2], bronze, 0.4);
    for (const x of [88, 2, -96]) {
      const z = belt(x) + 0.9;
      panel(b, side, [x - 1.6, x + 1.6], [z - 0.6, z + 0.6], iron);
      for (const dx of [-0.9, 0, 0.9]) b.box(x + dx, side * (breadth(x + dx, z) + 0.05), z, 0.5, 0.3, 0.5, bronze);
    }
    for (const [x, length] of [
      [97, 5],
      [-2, 6],
      [-84, 7],
    ]) {
      const z = belt(x) + 1.3;
      panel(b, side, [x - length / 2, x + length / 2], [z - 0.3, z + 0.3], ice, 0.9);
    }
    for (const x of [-95, 83]) {
      const { belt: z, w } = section(x);
      b.box(x, side * (w - 0.2), z, 2.2, 0.5, 0.6, side > 0 ? red : ice, 2.1);
    }
  }
}

// A horizontal gun race has to clear the entire footprint. On the steep
// quarters its downhill edge can be several metres above the plating.
const ringSteps = 20;
function perimeter(x: number, y: number, r: number, height: (x: number, y: number) => number) {
  return Array.from({ length: ringSteps + 1 }, (_, i): Vec3 => {
    const a = (i * 2 * Math.PI) / ringSteps;
    const u = x + r * Math.cos(a), v = y + r * Math.sin(a);
    return [u, v, height(u, v)];
  });
}
function seat(x: number, y: number, radius: number, under = false) {
  const rim = perimeter(x, y, radius, (u, v) => plating(u, v, under)).map((p) => p[2]);
  return under ? Math.min(...rim) - 0.1 : Math.max(...rim) + 0.1;
}
function skirt(b: HullBuilder, x: number, y: number, z: number, r: number, under = false) {
  const dir = under ? -1 : 1;
  b.patch([
    perimeter(x, y, r, (u, v) => plating(u, v, under) - dir * 0.25),
    perimeter(x, y, r, () => z),
  ], graphite);
}

// The four quad rail guns ride lifts in tunnels through the waist, forward
// pair then aft. Each rises through an opening 13 m across.
export const turrets = railWells.map(({ x, y, side }) => ({
  x, y, z: seat(x, y, 1.34), keel: seat(x, y, 1.34, true), side,
}));
// Allow for the corners of the rotating breech, not just its width.
export const quadScale = 0.215;
export const quadRise = 0.34;
export const shutterHeight = 0.15;
const breech = 4.95;
// The gun is built at the size of the old deck turret and scaled to fit
// the tunnel. Bores are in its own frame, muzzles in the ship's.
const bores = sides.flatMap((row) => sides.map((column) => [row * 0.99, 14, 9.25 + column * 0.78] as const));
// Gun geometry and rehearsal tracers use the same local muzzle coordinates.
export const muzzles = bores.map(([dx, reach, h]) => [dx * quadScale, reach * quadScale, (h - breech) * quadScale] as const);

// Sixteen mini rail guns at the doors in the plating, bow to stern a side.
// At rest each lies along the keel, pointing away from the rising deck.
export const miniScale = 0.6;
const miniFoot = 1.04;
export const miniRise = 0.29;
export const defenses = sides.flatMap((side) =>
  fixtures.miniRails.map((gun) => {
    const { x, y } = placed(gun);
    const rest = x < -100 ? side * Math.PI : 0;
    const z = seat(x, y, miniFoot);
    return { x, y: side * y, z, side, rest };
  }),
);
export const railSlope = 0.09;
function barrel(b: HullBuilder, x: number, y: number, h: number, side: number, detailed = true) {
  // The reference point is the mouth of the accelerator. Build the
  // breech, heat sinks, rails and open bore back towards the turret.
  const at = (d: number, r: number) =>
    rim(y + side * d, x, h + railSlope * d, r, r).map(([v, u, z]): Vec3 => [u, v, z]);
  b.loft([at(-12.4, 0.74), at(-9.2, 0.74), at(-8.6, 0.59)], steel);
  b.loft([at(-8.9, 0.51), at(-0.08, 0.44)], navy, black);
  if (detailed)
    for (const d of [-8.1, -6.82, -5.54, -4.26]) {
      b.loft([at(d - 0.36, 0.58), at(d + 0.12, 0.58)], slate);
      const v = y + d * side;
      b.box(x, v, h + d * railSlope + 0.591, 0.55, 0.158, 0.061, gold, 0.82);
    }
  for (const s of sides) {
    const high = h - 0.46;
    b.loft(
      [at(-8.41, 0.136), at(-1.26, 0.136)].map((row) => row.map(([u, v, z]): Vec3 => [u + 0.54 * s, v, z])),
      silver,
    );
    b.box(x + 0.54 * s, y - 9.17 * side, high - 0.35, 0.25, 1.93, 0.89, navy);
  }
  b.loft([at(-2.01, 0.57), at(-1.22, 0.57)], silver);
  b.loft([at(-0.82, 0.56), at(0, 0.61)], slate, black);
  const ring = (r: number) =>
    Array.from({ length: 9 }, (_, i): Vec3 => [
      x + Math.cos((i * Math.PI) / 4) * r,
      y + side * 0.012,
      h + Math.sin((i * Math.PI) / 4) * r,
    ]);
  b.patch([ring(0.52), ring(0.405)], bronze);
  b.patch([ring(0.354), ring(0.289)], gold, 1.64);
}
function quad(b: HullBuilder, x: number, y: number, side: number) {
  // A piston carries a bronze-banded turntable through the open well.
  b.lathe(x, y, breech, [[3.2, -3.1], [3.2, -1.02], [4.55, -0.85], [4.55, -0.24], [3.75, 0.18], [0, 0.18]], graphite, 0, 'z', 24);
  b.lathe(x, y, breech, [[4.58, -0.72], [4.58, -0.44]], bronze, 0.6, 'z', 24);
  b.loft(
    [
      rim(x - 3.5, y, 7.5, 2.5, 1.9),
      rim(x - 2, y, 7.5, 3.75, 2.55),
      rim(x + 2, y, 7.5, 3.75, 2.55),
      rim(x + 3.5, y, 7.5, 2.5, 1.9),
    ],
    silver,
    slate,
  );
  b.box(x, y - side * 2.1, 9.96, 3.6, 1.6, 0.46, navy);
  b.box(x, y - side * 2.1, 10.22, 2.5, 0.36, 0.15, ice, 1.5);
  for (const s of sides) {
    b.lathe(
      x + s * 3.35,
      y,
      7.61,
      [
        [1.27, -0.28 * s],
        [1.27, 0.28 * s],
        [0.89, 0.52 * s],
        [0, 0.52 * s],
      ],
      navy,
      0,
      'x',
      12,
    );
    b.lathe(
      x + s * 3.89,
      y,
      7.61,
      [
        [0.83, 0],
        [0.65, 0],
      ],
      gold,
      0.86,
      'x',
      12,
    );
    b.box(x + s * 2.15, y - 0.24 * side, 10.03, 0.62, 3.98, 0.51, steel);
    for (let i = 0; i < 5; i++) b.box(x + s * 2.15, y + side * (i * 0.67 - 1.6), 10.32, 0.52, 0.33, 0.13, navy);
    b.box(x + s * 3.51, y - 1.93 * side, 8.52, 0.21, 1.42, 0.39, gold, 0.65);
  }
  b.box(x, y + 0.67 * side, 10.11, 2.77, 1.64, 0.42, slate);
  b.box(x, y + 1.52 * side, 10.16, 1.94, 0.11, 0.21, ice, 1.88);
}
// One leaf of the door over a gun tunnel. Two of them meet on the keel line
// of the opening.
function leaf(b: HullBuilder, x: number, y: number, z: number, side: number) {
  const arc = (u: number) => {
    const a = (u / 10 - 0.5) * Math.PI;
    return [x + Math.sin(a) * well, y + side * Math.cos(a) * well, z] as Vec3;
  };
  b.patch(Array.from({ length: 11 }, (_, i) => [arc(i), [arc(i)[0], y, z] as Vec3]), graphite);
  b.box(x, y + side * 0.09, z + 0.018, 1.75, 0.065, 0.03, gold, 0.5);
  b.box(x, y + side * 0.53, z + 0.025, 0.72, 0.24, 0.05, slate);
}
function defense(b: HullBuilder, x: number, y: number, z: number, rest = 0, k = miniScale) {
  const ahead = Math.cos(rest) * k;
  const box = (dx: number, dy: number, dz: number, l: number, w: number, h: number, paint: number, glow = 0) =>
    b.box(x + dx * ahead, y + dy * ahead, z + dz * k, l * k, w * k, h * k, paint, glow);
  box(0.31, 0, 1.46, 2.21, 1.72, 1.63, steel);
  box(0.09, 0, 2.32, 1.28, 1.22, 0.22, navy);
  box(0.71, 0, 2.34, 0.1, 0.76, 0.14, ice, 1.77);
  box(1.65, 0, 1.36, 4.82, 0.74, 0.72, slate);
  for (const s of sides) {
    box(2.42, 0.42 * s, 1.36, 2.07, 0.15, 0.31, navy);
    box(2.42, 0.515 * s, 1.36, 1.72, 0.092, 0.17, ice, 1.37);
  }
  box(4.067, 0, 1.36, 0.018, 0.55, 0.55, black);
  box(3.5, 0, 1.36, 0.42, 0.8, 0.8, bronze);
}
function cover(b: HullBuilder, x: number, y: number, z: number) {
  const k = cellRadius / 1.71;
  b.lathe(
    x,
    y,
    z + 0.71 * k,
    [
      [0.58 * k, 0],
      [0.51 * k, 0.19 * k],
      [0, 0.19 * k],
    ],
    navy,
  );
  b.box(x, y, z + 0.93 * k, 0.54 * k, 0.19 * k, 0.09 * k, gold, 1.68);
  b.lathe(
    x,
    y,
    z,
    [
      [cellRadius, 0],
      [1.45 * k, 0.42 * k],
      [0.4 * k, 0.76 * k],
      [0, 0.79 * k],
    ],
    silver,
  );
}
// The cap over a plasma collar, built on the bore axis.
function cap(b: HullBuilder, x: number, y: number, z: number) {
  b.lathe(
    x,
    y,
    z,
    [
      [0.98, 0],
      [0.9, 0.09],
      [0, 0.12],
    ],
    graphite,
    0,
    'x',
    12,
  );
  b.box(x + 0.12, y, z, 0.04, 1.5, 0.07, gold, 0.5);
}
export function mountGeometry(part: 'quad' | 'defense' | 'cover' | 'barrel' | 'leaf' | 'cap' | 'plasma') {
  const b = new HullBuilder();
  if (part === 'quad') quad(b, 0, 0, 1);
  else if (part === 'barrel') barrel(b, 0, 0, 0, 1);
  else if (part === 'defense') defense(b, 0, 0, 0);
  else if (part === 'leaf') leaf(b, 0, 0, 0, 1);
  else if (part === 'plasma') plasmaTurret(b, 0, 0, 0);
  else if (part === 'cap') cap(b, 0, 0, 0);
  else cover(b, 0, 0, 0);
  const geometry = b.geometry();
  if (part === 'cover') geometry.translate(0, -cellRadius, 0);
  if (part === 'quad') geometry.translate(0, 0, -breech);
  if (part === 'quad' || part === 'barrel') geometry.scale(quadScale, quadScale, quadScale);
  return geometry;
}
// The armored breech, paired induction rails and recessed emitter all
// turn together. Build from the pivot, so the range can train the barrel.
function plasmaTurret(b: HullBuilder, x: number, y: number, z: number) {
  b.loft([
    rim(x - 1.68, y, z, 1.08, 0.73),
    rim(x - 1, y, z, 1.65, 1.17),
    rim(x + 0.86, y, z, 1.65, 1.17),
    rim(x + 1.68, y, z, 1.24, 0.93),
  ], gunmetal, slate);
  b.box(x, y, z + 1.2, 1.61, 1.26, 0.18, graphite);
  for (let i = -2; i <= 2; i++) b.box(x + 0.29 * i, y, z + 1.31, 0.12, 1, 0.08, steel);
  for (const side of sides) {
    b.box(x, y + side * 1.59, z, 1.38, 0.3, 0.99, navy);
    b.box(x, y + side * 1.76, z, 0.97, 0.07, 0.14, gold, 0.57);
    b.box(x + 2.5, y + side * 0.88, z, 2.42, 0.25, 0.48, steel);
    b.box(x + 2.55, y + side, z, 1.91, 0.05, 0.13, ice, 1.25);
  }
  const muzzle = x + plasmaReach;
  const turn = (rows: number[][], paint: number, light = 0) => b.lathe(muzzle, y, z, rows, paint, light, 'x');
  turn([[0.95, -3.2], [0.8, -0.75]], navy);
  for (const d of [-2.84, -2.35, -1.86, -1.37])
    turn([[0.98, d], [0.98, d + 0.18]], steel);
  turn([[0.88, -1.1], [1.23, -0.86], [1.25, -0.22], [1.14, 0], [0.98, 0]], slate);
  turn([[1.25, -0.69], [1.26, -0.54]], bronze);
  turn([[1.15, 0.02], [0.98, 0.02]], gold, 0.55);
  turn([[0.98, 0], [0.79, -0.58], [0, -0.58]], black);
  turn([[0.87, -0.25], [0.79, -0.25]], ice, 1.8);
  turn([[0.715, -0.54], [0, -0.54]], blue, 1.35);
}

// A ring on the plating about a torpedo bore, raised along the normal.
const doorSteps = 24;
function doorRing(tube: Tube, radius: number, proud: number): Vec3[] {
  const n = tubeNormal(tube);
  return tubeMouth(tube, radius, doorSteps).map(([x, y, z]): Vec3 => [x + n[0] * proud, y + n[1] * proud, z + n[2] * proud]);
}
// The door parts along the long axis of its oval: the step of the ring
// that lies furthest down the bore.
function seam(tube: Tube) {
  const lip = tubeMouth(tube, tubeRadius, doorSteps).slice(0, doorSteps).map((p) => (tube.aft ? -p[0] : p[0]));
  return lip.indexOf(Math.max(...lip));
}
// One leaf of the two that close a torpedo door, flush under the coaming.
function doorLeaf(b: HullBuilder, tube: Tube, half: number) {
  const first = seam(tube) + (half * doorSteps) / 2;
  b.patch(
    [1, 0.7, 0.36, 0].map((f) => {
      const ring = doorRing(tube, (tubeRadius + 0.1) * f, 0.035);
      return Array.from({ length: doorSteps / 2 + 1 }, (_, i) => ring[(first + i) % doorSteps]);
    }),
    half ? graphite : gunmetal,
  );
}
// Each leaf drops under the plating and slides across the short axis.
export function tubeLeaf(tube: Tube, half: number) {
  const b = new HullBuilder();
  doorLeaf(b, tube, half);
  const ring = tubeMouth(tube, tubeRadius, doorSteps),
    k = seam(tube) + (half * doorSteps) / 2 + doorSteps / 4;
  const out = ring[k % doorSteps], back = ring[(k + doorSteps / 2) % doorSteps];
  const chord = out.map((v, i) => v - back[i]),
    reach = 0.5 + 0.12 / Math.hypot(...chord);
  return {
    geometry: b.geometry(),
    slide: chord.map((v) => v * reach) as Vec3,
    sink: tubeNormal(tube).map((v) => -0.2 * v) as Vec3,
  };
}
// Brown's torpedo doors lie flush in the plating. Ours keep his places and
// add a coaming, launch rails down the bore and a lamp at each end.
function torpedoDoor(b: HullBuilder, tube: Tube, articulated: boolean) {
  const { y, z, aft } = tube,
    dir = aft ? -1 : 1,
    r = tubeRadius;
  b.patch([doorRing(tube, r + 0.42, 0.01), doorRing(tube, r + 0.34, 0.06), doorRing(tube, r + 0.07, 0.06)], steel);
  b.patch([doorRing(tube, r + 0.13, 0.07), doorRing(tube, r + 0.07, 0.07)], gold, 0.6);
  // The throat steps down from the coaming to the bore inside the liner.
  const throat = tubeMouth(tube, r - 0.015, doorSteps).map(([x, v, w]): Vec3 => [x - dir * 0.2, v, w]);
  b.patch([doorRing(tube, r + 0.07, 0.06), throat], bronze);
  // Four rails carry the round. Each stops short of its own part of the lip.
  const back = tube.x - dir * (boreDepth - 0.04);
  for (let k = 0; k < 4; k++) {
    const edges = [-0.07, 0.07].map((da) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2 + da,
        v = y + (r - 0.03) * Math.cos(a),
        w = z + (r - 0.03) * Math.sin(a);
      return [back, boreStation(aft, v, w) - dir * 0.4].map((x): Vec3 => [x, v, w]);
    });
    b.patch([[edges[0][0], edges[1][0]], [edges[0][1], edges[1][1]]], ice, 1.1);
  }
  // The rammer and its lit collar on the breech.
  b.lathe(back, y, z, [[0.66, 0], [0.52, 0]], gold, 0.5, 'x', doorSteps);
  b.lathe(back, y, z, [[0.34, 0], [0.3, dir * 0.14], [0, dir * 0.14]], steel, 0, 'x', 12);
  // A lamp past each end of the oval: red to port, green to starboard.
  const lamps = doorRing(tube, r + 0.62, 0.06), end = seam(tube);
  for (const k of [end, end + doorSteps / 2]) {
    const [u, v, w] = lamps[k % doorSteps];
    b.box(u, v, w, 0.24, 0.24, 0.12, tube.side > 0 ? red : ice, 1.5);
  }
  if (articulated) return;
  for (const half of [0, 1]) doorLeaf(b, tube, half);
}

function plasmaCannons(b: HullBuilder, articulated: boolean) {
  for (const { x, pivot, y, z } of plasmaPorts) {
    skirt(b, pivot, y, z - 1.32, plasmaFoot);
    b.lathe(pivot, y, z, [[plasmaFoot, -1.32], [2.03, -1.16], [1.8, -1.16], [1.7, -0.82], [0, -0.82]], steel, 0, 'z', ringSteps);
    b.lathe(pivot, y, z, [[1.82, -1.13], [1.82, -0.99]], bronze, 0, 'z', ringSteps);
    if (!articulated) {
      plasmaTurret(b, pivot, y, z);
      cap(b, x, y, z);
    }
  }
}
function armament(b: HullBuilder, articulated: boolean) {
  plasmaCannons(b, articulated);
  for (const { x, y, z, keel } of turrets) {
    skirt(b, x, y, z, 1.34);
    skirt(b, x, y, keel, 1.34, true);
    // The dorsal and ventral openings of the tunnel. The gun stays below
    // its doors until a drill or an alert raises it.
    b.lathe(
      x,
      y,
      z,
      [
        [1.34, 0],
        [1.34, 0.1],
        [well, 0.1],
        [well, -2.25],
        [0, -2.25],
      ],
      steel,
      0,
      'z',
      20,
    );
    b.lathe(
      x,
      y,
      z,
      [
        [1.26, 0.11],
        [1.13, 0.11],
      ],
      gold,
      0.55,
      'z',
      20,
    );
    if (!articulated) for (const side of sides) leaf(b, x, y, z + shutterHeight, side);
    b.lathe(
      x,
      y,
      keel,
      [
        [1.34, 0],
        [1.34, -0.1],
        [well, -0.1],
        [well, -0.03],
        [0, -0.03],
      ],
      steel,
      0,
      'z',
      20,
    );
  }
  for (const s of sides) {
    // Eight smaller defensive mounts per side distributed around the rim.
    for (const { x, y, z, side, rest } of defenses) {
      if (s !== side) continue;
      const k = miniScale;
      skirt(b, x, y, z, miniFoot);
      b.lathe(
        x,
        y,
        z,
        [
          [miniFoot, 0],
          [1.62 * k, 0.65 * k],
          [0, 0.65 * k],
        ],
        graphite,
        0,
        'z',
        ringSteps,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [1.6 * k, 0.65 * k],
          [1.26 * k, 1.03 * k],
          [0, 1.03 * k],
        ],
        silver,
        0,
        'z',
        ringSteps,
      );
      // A bearing under the receiver keeps the recoiling barrel above
      // the fixed silver collar throughout the sweep.
      b.lathe(x, y, z, [[0.59, 0.61], [0.59, 0.69], [0, 0.69]], bronze, 0, 'z', ringSteps);
      if (!articulated) defense(b, x, y, z + miniRise, rest);
    }
  }
  for (const tube of tubes) torpedoDoor(b, tube, articulated);
  // The author has the torpedo storage built to blow outward, away from
  // main propulsion. Three vent panels lie in the shoulder outboard of each
  // forward pair of doors, hinged on their inboard edge. Their place and
  // size are ours.
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const aft = -24.5 + 1.55 * i,
        fore = aft + 1.3;
      plate(b, [aft, fore], [s * 25.4, s * 26.9], iron, 0, false, 0.04);
      plate(b, [aft + 0.08, fore - 0.08], [s * 25.4, s * 25.54], bronze, 0.5, false, 0.07);
      for (const x of [aft + 0.25, fore - 0.25])
        plate(b, [x - 0.07, x + 0.07], [s * 26.72, s * 26.84], steel, 0, false, 0.07);
      plate(b, [aft + 0.2, fore - 0.2], [s * 26.1, s * 26.18], red, 0.9, false, 0.06);
    }
  // Each cassette has a stepped sill. All three use the door footprint
  // on the dorsal sheet, including the two refit banks.
  const [long, wide] = fixtures.missileDoors.size!.map(units);
  for (const bank of missileBanks) {
    const floor = plating(bank.x, bank.y);
    b.box(bank.x, bank.y, floor - 0.51, long, wide, 1.28, graphite);
    for (const s of sides)
      plate(b, [bank.x - long / 2, bank.x + long / 2],
        [bank.y + s * (wide / 2 + 0.03), bank.y + s * (wide / 2 + 0.15)], bronze, 0.55, false, 0.2);
  }
  for (const { x, y, z, hinge } of cells) {
    b.box(x, y, z - 0.66, 3.37, 2.38, 1.24, steel);
    b.lathe(
      x,
      y,
      z,
      [
        [cellRadius + 0.04, -0.3],
        [cellRadius + 0.04, 0],
        [0, 0],
      ],
      navy,
      0,
      'z',
      20,
    );
    b.lathe(
      x,
      y,
      z + 0.008,
      [
        [cellRadius + 0.03, 0],
        [cellRadius - 0.07, 0],
      ],
      bronze,
      0.54,
      'z',
      20,
    );
    if (!articulated) cover(b, x, y, z);
    b.box(x, y + 1.13 * hinge, z + 0.03, 1.2, 0.1, 0.07, gold, 0.6);
  }
  // The outline of the missile deck panel around them, and the deep space
  // array on the centreline astern of it.
  const panel = placed(fixtures.missileDeckPanel),
    [length, width] = fixtures.missileDeckPanel.size!.map((m) => m / 6.28);
  const [aft, fore] = [panel.x - length / 2, panel.x + length / 2];
  for (const s of sides) {
    plate(b, [aft, fore], [s * (width / 2 - 0.09), s * (width / 2 + 0.09)], steel, 0, false, 0.06);
    for (const x of [aft, fore]) plate(b, [x - 0.09, x + 0.09], [s * 0.2, s * (x > 80 ? slot.inner - 0.4 : width / 2)], steel, 0, false, 0.06);
  }
  const array = placed(fixtures.commArray),
    mast = plating(array.x, 0);
  b.lathe(
    array.x,
    0,
    mast,
    [
      [1.1, -0.3],
      [1.1, 0.12],
      [0.9, 0.2],
      [0.5, 0.1],
      [0.16, 0.1],
      [0.16, 0.9],
      [0, 0.95],
    ],
    silver,
    0,
    'z',
    16,
  );
  b.lathe(
    array.x,
    0,
    mast + 0.21,
    [
      [0.88, 0],
      [0.8, 0],
    ],
    ice,
    1.2,
    'z',
    16,
  );
}

// A ship without a moving flight deck gets its lifts raised and its lane
// doors shut.
// Patrol uses the two inner lanes and keeps the lifts and outer lanes shut.
type FlightDeck = boolean | 'patrol';
export function hangars(b: HullBuilder, flying: FlightDeck = false) {
  // The flight apron: a plate laid in the notch, three stands and the
  // three pressure locks of the main hangar in its forward wall.
  const x = apron.fore,
    length = apron.fore - apron.aft;
  b.box(apronX, 0, apronDeck - 0.35, length - 0.2, 2 * apron.half - 0.2, 0.7, slate);
  for (const [n, { y }] of locks.entries()) {
    landingMark(b, apronX, y, apronDeck, n + 1, true);
    // A fighter spot behind each stand, and the tow line through both to the lock.
    spotMark(b, apronRows.aft, y, apronDeck);
    towLine(b, y, apronDeck, apronRows.aft + 1.9, x - 0.4, apronX);
  }
  for (let i = 0; i < 9; i++) b.box(apron.aft + 0.3, (i - 4) * 1.3, apronDeck + 0.01, 0.32, 0.7, 0.03, white, 0.7);
  // A deck tractor stands in each forward corner, clear of the three tow
  // lines and of the Petrel stands. They are ours.
  for (const s of sides) {
    const at = x - 0.75,
      y = s * (apron.half - 0.5);
    b.box(at, y, apronDeck + 0.09, 0.56, 0.3, 0.12, slate);
    b.box(at - 0.1, y, apronDeck + 0.2, 0.26, 0.26, 0.12, gold, 0.35);
    b.box(at + 0.3, y, apronDeck + 0.07, 0.1, 0.34, 0.08, steel);
    b.box(at - 0.4, y, apronDeck + 0.05, 0.28, 0.05, 0.04, white, 0.5);
    b.box(at - 0.1, y, apronDeck + 0.275, 0.08, 0.08, 0.03, red, 1.4);
  }
  for (const lock of locks) {
    const { y, w, h } = lock;
    const z = apronDeck + h / 2;
    if (flying === true) {
      // A moving deck rolls the leaf up, so the frame is open on a dark lock.
      b.box(x - 0.05, y, apronDeck + h + 0.17, 0.5, w + 0.5, 0.35, steel);
      for (const s of sides) b.box(x - 0.05, y + s * (w / 2 + 0.125), z + 0.12, 0.5, 0.25, h + 0.45, steel);
      b.box(x - 0.02, y, z, 0.44, w, h, black);
    } else {
      b.box(x - 0.05, y, z + 0.12, 0.5, w + 0.5, h + 0.45, steel);
      lockDoor(b, lock, x - 0.32, y, apronDeck + h);
    }
    b.box(x - 0.36, y, z + h / 2 + 0.16, 0.12, w, 0.14, ice, 2);
    for (const s of sides) {
      b.box(x - 0.36, y + s * (w / 2 + 0.1), z, 0.12, 0.12, h, bronze);
      b.box(x - 0.4, y + s * (w / 2 - 0.22), z, 0.05, 0.08, h * 0.92, gold, 0.65);
    }
  }
  for (const s of sides) {
    // Coaming and corner lights around the recovery lift.
    const [aft, fore] = [lift.x - lift.half, lift.x + lift.half],
      [inner, outer] = [lift.y - lift.half, lift.y + lift.half];
    for (const y of [inner - 0.2, outer + 0.2]) plate(b, [aft - 0.3, fore + 0.3], [s * (y - 0.1), s * (y + 0.1)], gold, 0.6);
    for (const at of [aft - 0.2, fore + 0.2]) plate(b, [at - 0.1, at + 0.1], [s * inner, s * outer], gold, 0.6);
    for (const at of [aft - 0.2, fore + 0.2])
      for (const y of [inner - 0.2, outer + 0.2]) b.box(at, s * y, plating(at, y) + 0.12, 0.3, 0.3, 0.2, ice, 1.8);
    // The bay and the exterior share the same open tubes and launch rails.
    if (flying !== true) {
      liftPlatform(b, s, lift.x, s * lift.y, liftTop);
      if (!flying) laneDoor(b, s, true);
      laneDoor(b, s, false);
    }
    for (const [n, tube] of launchTubes.entries()) launchTube(b, s, tube, !n);
    // One coaming strip down each wall of the pair, from the after edge of
    // the door beside it to the forward one. The outer two lie clear of
    // the mouths and the middle one is no wider than the wall under it.
    const [inboard, outboard] = launchTubes;
    for (const [tube, wall, out, width] of [
      [inboard, 0, -0.08, 0.14],
      [inboard, 1, 0, 0.08],
      [outboard, 1, 0.08, 0.14],
    ] as const) {
      const y = tube.walls[wall] + out;
      deckStrip(b, [tube.door.aft[wall], s * y], [tube.door.fore[wall], s * y], width, gold, 0.6);
    }
  }
}

// A strip painted on the cambered plating between two points of the plan.
function deckStrip(b: HullBuilder, from: number[], to: number[], width: number, paint: number, glow = 0, proud = 0.07) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    n = Math.max(1, Math.ceil(length)),
    across = [((to[1] - from[1]) / length) * (width / 2), (-(to[0] - from[0]) / length) * (width / 2)];
  b.patch(
    Array.from({ length: n + 1 }, (_, i) =>
      [-1, 1].map((k): Vec3 => {
        const x = from[0] + ((to[0] - from[0]) * i) / n + k * across[0],
          y = from[1] + ((to[1] - from[1]) * i) / n + k * across[1];
        return [x, y, plating(x, y) + proud];
      }),
    ),
    paint,
    glow,
  );
}

// One launch tube of sheet six. In the bore: the catapult rails, an
// induction frame every nine metres and the two doors of the launch airlock.
// On deck: the coaming across each end of the door, a lamp at each corner
// and the tube's number ahead of it. The frames, lamps and number are ours.
function launchTube(b: HullBuilder, s: number, tube: LaunchTube, lead: boolean) {
  const { y, rail, floor, walls, door } = tube,
    lid = tubeBore.roof - 0.04;
  // The catapult rails stop where the plating comes down to them.
  for (const edge of sides) {
    const v = y + edge * 0.81,
      end = doorEdge(tube, 'fore', v) - 1.15;
    const run = end - tubeBack,
      centre = (end + tubeBack) / 2;
    b.box(centre, s * v, (rail + floor) / 2, run, 0.18, rail - floor, slate);
    b.box(centre, s * v, rail + 0.024, run, 0.1, 0.05, ice, 1.24);
  }
  // Frames with a clear span wider than a folded wing. In the mouth each
  // post stops under the plating, and the lintel goes when either does.
  const frame = (x: number, long: number, paint: number, glow: number) => {
    const fore = x + long / 2;
    const tops = walls.map((v) => (fore <= doorEdge(tube, 'aft', v) ? lid : Math.min(lid, plating(fore, v) - 0.04)));
    for (const [i, v] of walls.entries()) {
      if (tops[i] - floor < 0.3) continue;
      b.box(x, s * (v + (i ? -0.02 : 0.02)), (tops[i] + floor) / 2, long, 0.04, tops[i] - floor, paint, glow);
    }
    return tops.every((top) => top === lid);
  };
  for (let x = tubeBack + 1.1; x < Math.max(...door.fore) - 0.4; x += 1.48) {
    if (!frame(x, 0.12, bronze, 0.5)) continue;
    b.box(x, s * y, lid - 0.05, 0.12, 2 * laneHalf, 0.1, steel);
    b.box(x + 0.07, s * y, lid - 0.05, 0.03, 1.72, 0.05, ice, 1.6);
  }
  // The launch airlock holds one fighter on the catapult: a ribbed door
  // to the bay behind her and a heavy frame for the door ahead.
  const height = lid - floor;
  b.box(tubeBack + 0.03, s * y, floor + height / 2, 0.05, 2 * laneHalf - 0.1, height - 0.1, slate);
  for (let i = 0; i < 5; i++) {
    const z = floor + (height * (i + 0.6)) / 5.4;
    b.box(tubeBack + 0.07, s * y, z, 0.04, (2 * laneHalf - 0.1) * 0.84, height / 9, i === 4 ? steel : navy);
  }
  b.box(tubeBack + 0.1, s * y, lid - 0.16, 0.04, 1.5, 0.1, ice, 1.6);
  const lock = catapultBreech + 2.2;
  frame(lock, 0.36, steel, 0);
  b.box(lock, s * y, lid - 0.06, 0.36, 2 * laneHalf, 0.12, steel);
  b.box(lock + 0.19, s * y, lid - 0.07, 0.03, 2 * laneHalf - 0.3, 0.07, gold, 0.9);
  for (const [i, v] of walls.entries())
    b.box(lock + 0.19, s * (v + (i ? -0.02 : 0.02)), floor + height / 2, 0.03, 0.03, height * 0.8, gold, 0.9);
  // On deck.
  for (const edge of ['aft', 'fore'] as const) {
    const out = edge === 'aft' ? -0.04 : 0.04;
    deckStrip(b, [door[edge][0] + out, s * walls[0]], [door[edge][1] + out, s * walls[1]], 0.14, gold, 0.6);
    // A lamp at each outer corner of the pair: red to port, as at sea.
    const i = lead ? 0 : 1,
      x = door[edge][i] + out * 6,
      w = walls[i] + (i ? 0.26 : -0.26);
    b.box(x, s * w, plating(x, w) + 0.1, 0.3, 0.3, 0.2, s > 0 ? red : ice, 1.8);
  }
  const ahead = doorEdge(tube, 'fore', y) + 1.5;
  deckNumber(b, ahead, s * y, tubeNumber(s, lead), 1.7);
}

// Keep the actual silhouette and reactor domes on the small chart marker.
export function explorerSymbol() {
  const b = new HullBuilder();
  skin(b, true);
  for (const { x, y, z } of domes)
    b.lathe(
      x,
      y,
      z - 0.3,
      [
        [6.9, 0],
        [5, 1],
        [0, 1.4],
      ],
      ice,
      0.72,
      'z',
      8,
    );
  for (const y of driveOffsets) {
    const inner = Math.abs(y) < 10;
    b.box(inner ? -117 : -114.6, y, 0, 2, inner ? 12 : 9, 5, ice, 1.3);
  }
  return b.geometry();
}

// Everything that stands on the skin, kept apart from it so the anchoring
// test can ask each fitting whether it still touches the hull.
export function outfit(b: HullBuilder, articulated = false, flying: FlightDeck | 'separate' = articulated) {
  engineering(b);
  // The cutaway draws the apron separately so it can keep the locks
  // above a B-deck cut without drawing a second coplanar apron.
  if (flying !== 'separate') hangars(b, flying);
  armament(b, articulated);
}

// Pass articulated when a drill moves the guns, and flying when a flight
// deck moves the lifts and lane doors.
export function explorerGeometry(articulated = false, flying: FlightDeck | 'separate' = articulated) {
  const b = new HullBuilder();
  skin(b);
  outfit(b, articulated, flying);
  return b.geometry();
}
