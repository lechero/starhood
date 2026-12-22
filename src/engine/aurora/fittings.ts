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
import { landingMark, laneDoor, liftPlatform } from './deck-markings';
import { apron, apronDeck, apronX, launchTubes, lift, liftTop, locks, slot } from './airframes';
import { fixtures, placed } from './canon';
import { cells, tubes, tubeLip, tubeRadius, cellRadius, plasmaPorts } from './launchers';
import { breadth, driveOffsets, plating, section, sides, skin } from './shell';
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

// The four quad rail guns ride lifts in tunnels through the waist, forward
// pair then aft. Each rises through an opening 13 m across.
export const turrets = sides.flatMap((side) =>
  [...fixtures.quadRails].reverse().map((gun) => {
    const { x, y } = placed(gun);
    return { x, y: side * y, z: plating(x, y), side };
  }),
);
export const quadScale = 0.27;
const breech = 4.95;
const well = 1.05;
// The gun is built at the size of the old deck turret and scaled to fit
// the tunnel. Bores are in its own frame, muzzles in the ship's.
const bores = sides.flatMap((row) => sides.map((column) => [row * 0.99, 14, 9.25 + column * 0.78] as const));
// Gun geometry and rehearsal tracers use the same local muzzle coordinates.
export const muzzles = bores.map(([dx, reach, h]) => [dx * quadScale, reach * quadScale, (h - breech) * quadScale] as const);

// Sixteen mini rail guns at the doors in the plating, bow to stern a side.
// At rest each lies along the keel, pointing away from the rising deck.
export const miniScale = 0.6;
export const defenses = sides.flatMap((side) =>
  fixtures.miniRails.map((gun) => {
    const { x, y } = placed(gun);
    return { x, y: side * y, z: plating(x, y), side, rest: x < -100 ? Math.PI : 0 };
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
  b.box(x, y + side * 0.375, z, 1.5, 0.75, 0.07, graphite);
  b.box(x, y + side * 0.07, z + 0.04, 1.3, 0.06, 0.03, gold, 0.5);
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
export function mountGeometry(part: 'quad' | 'defense' | 'cover' | 'barrel' | 'leaf' | 'cap') {
  const b = new HullBuilder();
  if (part === 'quad') quad(b, 0, 0, 1);
  else if (part === 'barrel') barrel(b, 0, 0, 0, 1);
  else if (part === 'defense') defense(b, 0, 0, 0);
  else if (part === 'leaf') leaf(b, 0, 0, 0, 1);
  else if (part === 'cap') cap(b, 0, 0, 0);
  else cover(b, 0, 0, 0);
  const geometry = b.geometry();
  if (part === 'cover') geometry.translate(0, -cellRadius, 0);
  if (part === 'quad') geometry.translate(0, 0, -breech);
  if (part === 'quad' || part === 'barrel') geometry.scale(quadScale, quadScale, quadScale);
  return geometry;
}
function plasmaCannons(b: HullBuilder, detailed: boolean) {
  for (const { x, y, z } of plasmaPorts) {
    // A faired collar let into the bow plating, its bore closed by a cap.
    b.lathe(
      x,
      y,
      z,
      [
        [1.05, -4.2],
        [1.3, -1.4],
        [1.25, 0],
        [0.98, 0.04],
        [0.84, -0.7],
        [0, -0.7],
      ],
      gunmetal,
      0,
      'x',
      12,
    );
    b.lathe(
      x,
      y,
      z,
      [
        [1.14, 0.05],
        [1, 0.05],
      ],
      bronze,
      0,
      'x',
      12,
    );
    b.lathe(
      x,
      y,
      z,
      [
        [0.8, -0.66],
        [0, -0.66],
      ],
      blue,
      1.26,
      'x',
      12,
    );
    if (!detailed) cap(b, x, y, z);
  }
}
function armament(b: HullBuilder, articulated: boolean) {
  plasmaCannons(b, articulated);
  for (const { x, y, z } of turrets) {
    // The dorsal and ventral openings of the tunnel. The gun stays below
    // its doors until a drill or an alert raises it.
    b.lathe(
      x,
      y,
      z,
      [
        [1.34, -0.5],
        [1.34, 0.1],
        [well, 0.1],
        [well, 0.03],
        [0, 0.03],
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
    if (!articulated) for (const side of sides) leaf(b, x, y, z + 0.1, side);
    const keel = plating(x, y, true);
    b.lathe(
      x,
      y,
      keel,
      [
        [1.34, 0.5],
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
      b.lathe(
        x,
        y,
        z,
        [
          [2.1 * k, -1.5 * k],
          [1.9 * k, 0.65 * k],
          [0, 0.65 * k],
        ],
        graphite,
        0,
        'z',
        10,
      );
      b.lathe(
        x,
        y,
        z,
        [
          [1.6 * k, 0.65 * k],
          [1.26 * k, 1.55 * k],
          [0, 1.55 * k],
        ],
        silver,
        0,
        'z',
        10,
      );
      if (!articulated) defense(b, x, y, z, rest);
    }
    // Two forward tubes on each shoulder of the aft ramp, one aft tube on
    // each quarter above the outer drive.
    for (const { x, y, z, side, aft } of tubes) {
      if (side !== s) continue;
      const dir = aft ? -1 : 1;
      const tube = (p: number[][], color: number, glow = 0) =>
        b.lathe(
          x,
          y,
          z,
          p.map(([r, d]) => [r, d * dir]),
          color,
          glow,
          'x',
        );
      tube(
        [
          [1.4, -12],
          [2.1, -4],
          [2.05, 1],
          [1.8, 1.2],
        ],
        gunmetal,
      );
      tube(
        [
          [1.82, 1],
          [1.8, 1.26],
          [0, 1.26],
        ],
        black,
      );
      tube(
        [
          [1.7, 1.3],
          [1.4, 1.3],
        ],
        gold,
        0.76,
      );
      // Recessed launch throat and four alignment marks.
      tube(
        [
          [1.38, 1.29],
          [1.27, tubeLip],
          [tubeRadius, tubeLip],
        ],
        navy,
      );
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2;
        b.box(x + dir * 1.41, y + 1.55 * Math.cos(a), z + 1.55 * Math.sin(a), 0.18, 0.28, 0.28, ice, 1.42);
      }
      for (const d of [-3.3, -1.7])
        tube(
          [
            [2.14, d],
            [2.14, d + 0.41],
          ],
          d === -3.3 ? bronze : slate,
        );
    }
  }
  // A single four-cell missile launcher under the doors of the foredeck.
  const deck = placed(fixtures.missileDoors),
    [long, wide] = fixtures.missileDoors.size!.map((m) => m / 6.28);
  const floor = Math.min(...cells.map((c) => c.z));
  b.box(deck.x, 0, floor - 0.45, long, wide, 0.9, steel);
  for (const { x, y, z, side } of cells) {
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
    b.box(x, y + 1.13 * side, z + 0.03, 1.2, 0.1, 0.07, gold, 0.6);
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
export function hangars(b: HullBuilder, flying = false) {
  // The flight apron: a plate laid in the notch, three stands and the
  // three pressure locks of the main hangar in its forward wall.
  const x = apron.fore,
    length = apron.fore - apron.aft;
  b.box(apronX, 0, apronDeck - 0.35, length - 0.2, 2 * apron.half - 0.2, 0.7, slate);
  for (const [n, { y }] of locks.entries()) landingMark(b, apronX, y, apronDeck, n + 1, true);
  for (let i = 0; i < 9; i++) b.box(apron.aft + 0.9, (i - 4) * 1.3, apronDeck + 0.01, 0.5, 0.7, 0.03, white, 0.7);
  for (const { y, w, h } of locks) {
    const z = apronDeck + h / 2;
    b.box(x - 0.05, y, z + 0.12, 0.5, w + 0.5, h + 0.45, steel);
    b.box(x - 0.32, y, z, 0.1, w, h, black);
    b.box(x - 0.36, y, z + h / 2 + 0.16, 0.12, w, 0.14, ice, 2);
    for (const s of sides) {
      b.box(x - 0.36, y + s * (w / 2 + 0.1), z, 0.12, 0.12, h, bronze);
      b.box(x - 0.4, y + s * (w / 2 - 0.22), z, 0.05, 0.08, h * 0.92, gold, 0.65);
    }
    for (let i = 0; i < 5; i++) b.box(x - 0.385, y, apronDeck + (h * (i + 0.6)) / 5.4, 0.05, w * 0.84, h / 9, i === 4 ? steel : navy);
  }
  for (const s of sides) {
    // Coaming and corner lights around the recovery lift.
    const [aft, fore] = [lift.x - lift.half, lift.x + lift.half],
      [inner, outer] = [lift.y - lift.half, lift.y + lift.half];
    for (const y of [inner - 0.2, outer + 0.2]) plate(b, [aft - 0.3, fore + 0.3], [s * (y - 0.1), s * (y + 0.1)], gold, 0.6);
    for (const at of [aft - 0.2, fore + 0.2]) plate(b, [at - 0.1, at + 0.1], [s * inner, s * outer], gold, 0.6);
    for (const at of [aft - 0.2, fore + 0.2])
      for (const y of [inner - 0.2, outer + 0.2]) b.box(at, s * y, plating(at, y) + 0.12, 0.3, 0.3, 0.2, ice, 1.8);
    // Two launch lanes in the slot: a tube mouth each in the aft wall, a
    // rail down the floor and a kerb between them.
    if (!flying) {
      liftPlatform(b, s, lift.x, s * lift.y, liftTop);
      for (const lead of [true, false]) laneDoor(b, s, lead);
    }
    const [{ floor }] = launchTubes,
      middle = (slot.inner + slot.outer) / 2;
    b.box(slot.aft + 3.4, s * middle, floor + 0.12, 6.6, 0.14, 0.24, steel);
    for (const { y, z } of launchTubes) {
      b.box(slot.aft + 0.04, s * y, z + 0.1, 0.1, 2.06, 1.5, black);
      for (const edge of sides) {
        b.box(slot.aft + 0.08, s * y + edge * 1.07, z + 0.1, 0.12, 0.08, 1.6, bronze, 0.5);
        b.box(slot.aft + 3.3, s * y + edge * 0.9, floor + 0.03, 6.2, 0.1, 0.05, ice, 1.24);
      }
      b.box(slot.aft + 0.08, s * y, z + 0.92, 0.12, 2.2, 0.1, ice, 1.7);
    }
  }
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
export function outfit(b: HullBuilder, articulated = false, flying = articulated) {
  engineering(b);
  hangars(b, flying);
  armament(b, articulated);
}

// Pass articulated when a drill moves the guns, and flying when a flight
// deck moves the lifts and lane doors.
export function explorerGeometry(articulated = false, flying = articulated) {
  const b = new HullBuilder();
  skin(b);
  outfit(b, articulated, flying);
  return b.geometry();
}
