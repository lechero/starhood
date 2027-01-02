import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import { body, coarse, level, wing } from '../../aurora/surfaces';
import { shutDoors } from '../bay-kit';
import { dragon } from '../plans/dragon';
import type { HullOptions } from '../types';
import {
  amber,
  blued,
  bone,
  brass,
  cannon,
  coal,
  copper,
  decal,
  graphite,
  iron,
  openBay,
  plate,
  plum,
  rust,
  shoe,
  skinOf,
  tube,
} from './dragon-kit';
import {
  barrel,
  cockpit,
  collars,
  cutCockpit,
  eye,
  fin,
  jets,
  pinion,
  scales,
  throat,
  type Cockpit,
  type Pinion,
} from './dragon-parts';

const sides = [1, -1];

// Head, neck, shoulders and engine deck in one sweep: station, half beam,
// crown, keel, and how square the crown and the keel are.
const hull = [
  [-10.7, 3.15, 0.5, -0.7, 3, 3],
  [-9.2, 3.45, 0.86, -0.92, 2.8, 3],
  [-7.6, 3.55, 1.42, -1, 2.7, 3],
  [-6, 3.45, 1.78, -1.05, 2.6, 3],
  [-3, 3.05, 2.02, -1.15, 2.5, 3],
  [0, 2.42, 1.94, -1.1, 2.4, 2.8],
  [2.5, 1.66, 1.66, -0.85, 2.3, 2.6],
  [5, 1.02, 1.5, -0.38, 2.3, 2.5],
  [7.6, 0.84, 1.4, -0.16, 2.3, 2.5],
  [9.5, 1.04, 1.24, -0.36, 2.5, 2.8],
  [11, 1.1, 0.96, -0.62, 2.7, 3],
  [12.7, 0.84, 0.48, -0.74, 2.9, 3],
  [13.9, 0.52, 0.06, -0.68, 2.9, 3],
  [14.42, 0.32, -0.2, -0.58, 2.9, 3],
];
// The trunk under her: the throat ahead and the weapons bays behind it. Its
// floor and its walls are flat where the doors are.
const trunk = [
  [-8.8, 1.1, -0.7, -1.35, 4],
  [-7.3, 1.62, -0.62, -2.12, 5],
  [-5.6, 1.9, -0.6, -2.5, 7],
  [3, 1.9, -0.55, -2.5, 7],
  [4.7, 1.82, -0.62, -2.44, 6],
];
// Pilot and gunner sit side by side, the weapons officer behind and above.
const cabin: Cockpit = {
  hull,
  canopy: [
    [8.35, 0, 0],
    [8.9, 0.5, 0.3],
    [9.8, 0.74, 0.56],
    [10.7, 0.74, 0.56],
    [11.5, 0.56, 0.38],
    [12.25, 0, 0],
  ],
  floor: 0.06,
  rows: [
    { x: 10.62, z: 0.34, across: [-0.35, 0.35], suit: graphite },
    { x: 9.5, z: 0.64, across: [0], suit: rust },
  ],
  hoops: [8.95, 10.08, 11.14],
};
const wings: Pinion = {
  wrist: 6.4,
  shoulder: 1.5,
  root: [0.4, 3.55],
  edge: [
    [0.7, 6.9, 0.4, 0.1],
    [1.1, 5.9, 0.44, 0.34],
    [1.7, 4.7, 0.5, 0.7],
    [2.6, 3.35, 0.64, 0.95],
    [4, 1.9, 1.02, 0.92],
    [5.4, 0.75, 1.5, 0.74],
    [6.4, -0.3, 1.68, 0.6],
    [8, -2.5, 1.5, 0.46],
    [9.8, -5, 0.9, 0.34],
    [11.4, -7.5, 0.1, 0.24],
    [12.9, -10.6, -0.85, 0.1],
  ],
  tips: [
    [0.7, -8.8, 0],
    [3.5, -9.5, 0],
    [6.4, -10.7, 0.5],
    [9.8, -11.5, 1.5],
    [12.9, -12.9, 1.5],
  ],
};
// Steel that has been hot, from the cool end at the neck to the drives.
const heat = [0x3b3c42, 0x63402f, copper, 0x9c5228, rust, plum, blued];
const engines: [y: number, x: number, r: number][] = [
  [0, -10.75, 0.98],
  [1.86, -10.55, 0.86],
  [3.4, -9.95, 0.66],
];

// The Dragon: a gull-winged strike craft with her crew at the end of a long
// armored neck, an open throat under it, and five drives in a row.
export function dragonGeometry({ detail = 1, openBays = false }: HullOptions = {}) {
  return coarse(detail, () => airframe(openBays));
}
function airframe(openBays: boolean) {
  const b = new HullBuilder(),
    fine = level() > 0.6,
    skin = skinOf(hull);
  // Under the scales the hull is dark. A parked row shows their color and no scales.
  body(
    b,
    hull,
    (x, up) =>
      x > 13.8 || up < 0.24
        ? coal
        : up > 0.6 && x < 4.8 && x > -7
          ? fine
            ? coal
            : copper
          : (x < -8.6 && up > 0.4) || (x > 9 && up > 0.8)
            ? iron
            : graphite,
    { n: 40, step: 0.45, fore: 0.22, capAft: coal },
  );
  const duct = body(b, trunk, (_, up) => (up < 0.1 || up > 0.9 ? coal : iron), { n: 40, step: 0.7, aft: 0.3 });

  // Every cut comes before the parts that are laid on the hull.
  if (fine) cutCockpit(b, cabin);
  for (const bay of dragon.bays) if (openBays) openBay(b, bay);
  if (!openBays) for (const bay of dragon.bays) shutDoors(b, bay);

  throat(b, duct.rings.at(-1)!, {
    deep: [1.7, -1.74],
    fans: [0.6, -0.6],
    fan: 0.58,
    vanes: [-1.05, -0.35, 0.35, 1.05],
  });
  cockpit(b, cabin);
  eye(b, [11.5, 0, -0.66]);
  if (fine) {
    collars(b, skin, { from: 4.45, n: 7, pitch: 0.58 });
    scales(b, skin, { from: -8.1, rows: 21, pitch: 0.6, width: 0.094, reach: 0.385, heat });
    // The wedge that splits the slow air under the neck from the throat.
    wing(
      b,
      [
        { le: [3.7, -1.15, -0.55], te: [3.6, -1.15, -0.55], t: 0.04 },
        { le: [6, 0, -0.36], te: [3.6, 0, -0.55], t: 0.12 },
        { le: [3.7, 1.15, -0.55], te: [3.6, 1.15, -0.55], t: 0.04 },
      ],
      coal,
      { up: [0, 0, 1], m: 4, cut: 0.6, tip: 0 },
    );
  }
  for (const [y, x, r] of engines)
    for (const s of y ? sides : [1]) barrel(b, [x, s * y, y ? 0.12 : 0.32], r, r > 0.8 ? 11 : 9);
  for (const s of sides) {
    face(b, s);
    flank(b, s, fine);
    pinion(b, s, wings);
    fin(
      b,
      s,
      [
        { le: [-5.6, s * 2.5, 0.9], te: [-10.1, s * 2.62, 0.9], t: 0.5 },
        { le: [-7.6, s * 3.2, 2.5], te: [-10.9, s * 3.28, 2.5], t: 0.32 },
        { le: [-9.9, s * 3.95, 4.3], te: [-12, s * 4, 4.3], t: 0.14 },
      ],
      '07',
    );
  }
  for (const at of dragon.guns) cannon(b, at, { r: 0.33 });
  return b.geometry();
}

// One side of the head: cheek plates with the slit of a wide sensor between
// them, and a long aerial raked back from the brow.
function face(b: HullBuilder, s: number) {
  const skin = skinOf(hull);
  plate(b, skin, s, [11.3, 13.6], [0.56, 0.74], graphite, { lift: 0.07, nx: 4, nu: 3 });
  plate(b, skin, s, [10.2, 13.7], [0.26, 0.47], iron, { lift: 0.08, nx: 5, nu: 3 });
  decal(b, skin, s, [11.7, 13.45], [0.49, 0.54], amber, { lift: 0.03, glow: 1.5, nu: 1 });
  const root = skin(9.9, 0.72, s);
  const path: Vec3[] = [
    [root[0] + 0.5, root[1] * 0.92, root[2] - 0.1],
    root,
    [8.4, s * 1.28, 1.62],
    [7.1, s * 1.46, 1.94],
    [6, s * 1.5, 2.1],
  ];
  tube(b, path, [0.05, 0.13, 0.1, 0.055, 0], (k) => (k > 1 ? bone : iron), { n: 10, flat: 0.8 });
}

// What lies on one side of the trunk and the hull: the shoulder of the gun,
// landing shoes, armor, jets and markings.
function flank(b: HullBuilder, s: number, fine: boolean) {
  const skin = skinOf(hull),
    box = skinOf(trunk);
  body(
    b,
    [
      [-4.4, 0.12, 0.2, -0.1],
      [-3, 0.5, 0.46, -0.42],
      [0, 0.64, 0.56, -0.56],
      [2.4, 0.56, 0.52, -0.52],
      [3.5, 0.44, 0.44, -0.44],
    ],
    (x, up) => (x > 3 ? iron : up > 0.55 ? graphite : coal),
    { y: s * 2.5, z: -0.3, n: 20, crown: 2.2, step: 0.9, aft: 0.1, capFore: coal },
  );
  for (const x of [2.3, -6.35]) shoe(b, [x, s * 1.34, x > 0 ? -2.45 : -2.3], -3.2, s, 1.3);
  if (!fine) return;
  // Armor on the trunk, clear of the bay doors.
  plate(b, box, s, [0.1, 2.9], [0.44, 0.66], graphite, { lift: 0.05, nx: 3 });
  plate(b, box, s, [3.05, 4.5], [0.4, 0.68], bone, { lift: 0.05, nx: 3 });
  plate(b, box, s, [-6.1, -3.1], [0.44, 0.66], graphite, { lift: 0.05, nx: 4 });
  for (let i = 0; i < 4; i++)
    decal(b, box, s, [3.3 + i * 0.28, 3.44 + i * 0.28], [0.43, 0.65], rust, { rake: 0.3, lift: 0.066 });
  // A thin brass line round the belly doors, for the crew that loads them.
  for (const [x0, x1, y0, y1] of [
    [-4.58, -0.22, 1.33, 1.38],
    [-4.58, -4.53, 0, 1.38],
    [-0.27, -0.22, 0, 1.38],
  ])
    b.quad([x0, s * y0, -2.515], [x1, s * y0, -2.515], [x1, s * y1, -2.515], [x0, s * y1, -2.515], brass);
  // The hatch the crew climbs in by, under the head.
  decal(b, skin, s, [10.3, 11], [0.2, 0.23], amber, { glow: 0.4 });
  jets(b, skin, s, 9, 0.45);
  jets(b, skin, s, -8.4, 0.38);
}
