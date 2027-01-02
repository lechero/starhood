import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import { block, body, coarse, level, wing } from '../../aurora/surfaces';
import { shutDoors } from '../bay-kit';
import { superDragon } from '../plans/super-dragon';
import type { HullOptions } from '../types';
import {
  amber,
  bone,
  brass,
  cannon,
  coal,
  decal,
  graphite,
  iron,
  lamp,
  openBay,
  plate,
  ramp,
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
  skinFrom,
  throat,
  type Cockpit,
  type Pinion,
} from './dragon-parts';

const sides = [1, -1];

// Head, neck, shoulders and engine deck in one sweep: station, half beam,
// crown, keel, and how square the crown and the keel are.
const hull = [
  [-12.4, 4.7, 0.6, -0.9, 3, 3],
  [-10.6, 5, 1.2, -1.15, 2.8, 3],
  [-8.4, 5, 2.05, -1.35, 2.6, 3],
  [-5, 4.75, 2.75, -1.5, 2.5, 3],
  [-1, 4.2, 2.95, -1.55, 2.4, 3],
  [3, 3.1, 2.6, -1.35, 2.3, 2.8],
  [6, 2.1, 2.2, -0.95, 2.3, 2.6],
  [8.6, 1.55, 2, -0.55, 2.3, 2.5],
  [10.8, 1.5, 1.82, -0.55, 2.5, 2.8],
  [12.6, 1.62, 1.45, -0.85, 2.7, 3],
  [14.4, 1.4, 0.9, -1.1, 2.9, 3],
  [16, 0.95, 0.3, -1.1, 3, 3],
  [17.1, 0.55, -0.12, -0.92, 3, 3],
  [17.42, 0.38, -0.28, -0.82, 3, 3],
];
// The keel trunk, one long weapons bay from end to end, and the ram that
// closes it between the throats.
const keel = [
  [-10.4, 0.7, -0.9, -1.6, 4],
  [-8.6, 1.25, -0.8, -2.7, 5],
  [-7, 1.45, -0.8, -3.1, 7],
  [1.8, 1.45, -0.8, -3.1, 7],
  [4, 1.3, -0.75, -2.9, 5],
  [6.4, 0.85, -0.7, -2.1, 3.4],
  [7.8, 0.4, -0.68, -1.3, 2.8],
];
// A throat trunk on either side of it, drawn about its own middle line.
const trunk = [
  [-9.2, 0.7, -0.7, -1.2, 4],
  [-7.6, 1.15, -0.5, -2.35, 5],
  [-6, 1.3, -0.35, -2.85, 7],
  [3.4, 1.3, -0.3, -2.85, 7],
  [5.6, 1.24, -0.36, -2.76, 6],
];
const trunkAt = 2.9;
// A gun horn on each shoulder. Its crown is flat where the bay doors lie.
const horn = [
  [-7.4, 0.25, 0.5, 0.05, 3],
  [-6.2, 0.7, 1.05, -0.3, 4],
  [-4, 0.92, 1.5, -0.5, 6],
  [3, 0.92, 1.5, -0.5, 6],
  [5.6, 0.84, 1.22, -0.46, 4.6],
  [8.4, 0.72, 0.86, -0.34, 3.4],
  [10.4, 0.66, 0.66, -0.2, 3],
];
const hornAt = 5;
const tail = [
  [-18, 0.1, 0.42, 0.18, 2.4, 2.4],
  [-17.4, 0.34, 0.66, -0.04, 2.6, 3],
  [-15.8, 0.62, 0.96, -0.62, 3, 7],
  [-13, 0.74, 1.2, -0.62, 2.8, 7],
  [-11, 0.9, 1.5, -0.62, 2.6, 5],
  [-9, 0.8, 1.9, 0, 2.6, 3],
];
// Two pilots ahead, and two at the weapons behind and above them.
const cabin: Cockpit = {
  hull,
  canopy: [
    [9.9, 0, 0],
    [10.6, 0.72, 0.36],
    [11.7, 1.02, 0.66],
    [12.9, 1.02, 0.64],
    [13.9, 0.78, 0.44],
    [14.9, 0, 0],
  ],
  floor: 0.2,
  rows: [
    { x: 13.05, z: 0.72, across: [-0.42, 0.42], suit: graphite },
    { x: 11.6, z: 1.08, across: [-0.4, 0.4], suit: rust },
  ],
  hoops: [10.7, 12.24, 13.6],
};
// Steel that has been hotter than her sister's: black at the neck, gold over
// the plant, and blue at the drives.
const heat = [0x25282f, 0x2f2a2e, 0x5a241c, 0x8a3019, 0xa4622a, 0x7a3326, 0x4f3049, 0x2c3d68];
const great: Pinion = {
  wrist: 9.4,
  shoulder: 4.6,
  root: [-0.6, 6.3],
  girth: 1.28,
  pipes: 6,
  step: 0.65,
  m: 10,
  edge: [
    [3.6, 5.4, 0.3, 0.4],
    [4.8, 4, 0.36, 0.9],
    [6.1, 2.5, 0.6, 1.1],
    [7.4, 1.2, 1.15, 1],
    [8.5, 0.2, 1.75, 0.84],
    [9.4, -0.9, 1.98, 0.72],
    [11, -3.1, 1.8, 0.56],
    [13, -6.2, 1.15, 0.42],
    [14.4, -9.4, 0.3, 0.28],
    [15.6, -12.8, -0.66, 0.12],
  ],
  tips: [
    [3.6, -10.6, 0],
    [6.2, -11.6, 0],
    [9.4, -12.8, 0.6],
    [11.9, -13.9, 1.3],
    [13.8, -14.7, 1.3],
    [15.6, -15.6, 1.1],
  ],
};
// The fore pair. They trim the long hull in air and cool the guns.
const small: Pinion = {
  wrist: 7.4,
  shoulder: 5.5,
  girth: 0.66,
  pipes: 3,
  step: 0.7,
  m: 7,
  edge: [
    [5.2, 8.6, 0.2, 0.3],
    [5.9, 8.1, 0.25, 0.44],
    [6.7, 7.5, 0.5, 0.42],
    [7.4, 6.9, 0.66, 0.36],
    [8.6, 5.4, 0.5, 0.26],
    [10, 3.1, 0.05, 0.1],
  ],
  tips: [
    [5.2, 4.6, 0],
    [7.4, 3.6, 0.25],
    [8.9, 2.5, 0.6],
    [10, 1.5, 0.5],
  ],
};
const engines: [y: number, x: number, r: number][] = [
  [1.85, -12.5, 1.06],
  [3.75, -12.3, 0.94],
  [5.35, -11.5, 0.7],
];

// The Super Dragon: the Dragon grown up, and not merely grown. A short neck,
// two throats, two gun horns ahead of the shoulders, two pairs of wings, and
// a finned tail between six drives.
export function superDragonGeometry({ detail = 1, openBays = false }: HullOptions = {}) {
  return coarse(detail, () => airframe(openBays));
}
function airframe(openBays: boolean) {
  const b = new HullBuilder(),
    fine = level() > 0.6,
    skin = skinOf(hull);
  body(
    b,
    hull,
    (x, up) =>
      x > 16.9 || up < 0.24
        ? coal
        : up > 0.58 && x < 7.4 && x > -9
          ? fine
            ? coal
            : ramp(heat, (7.4 - x) / 16)
          : (x < -10 && up > 0.4) || (x > 11 && up > 0.8)
            ? coal
            : iron,
    { n: 32, step: 0.95, fore: 0.24, capAft: coal },
  );
  body(b, keel, (x, up) => (x > 6 ? bone : up < 0.1 ? coal : iron), { n: 28, step: 1.8, aft: 0.3, fore: 0.3 });
  const ducts = sides.map(
    (s) =>
      body(b, trunk, (_, up) => (up < 0.1 || up > 0.9 ? coal : iron), { y: s * trunkAt, n: 28, step: 1.8, aft: 0.2 })
        .rings,
  );
  for (const s of sides)
    body(b, horn, (x, up) => (x > 9.6 ? coal : up > 0.52 ? graphite : iron), {
      y: s * hornAt,
      n: 24,
      step: 1.3,
      aft: 0.15,
      capFore: coal,
    });
  body(b, tail, (x, up) => (up < 0.24 ? coal : x < -17 ? brass : iron), { n: 24, step: 0.7, aft: 0.12 });

  // Every cut comes before the parts that are laid on the hull.
  if (fine) cutCockpit(b, cabin);
  for (const bay of superDragon.bays) if (openBays) openBay(b, bay);
  if (!openBays) for (const bay of superDragon.bays) shutDoors(b, bay);

  sides.forEach((s, i) =>
    throat(b, ducts[i].at(-1)!, {
      deep: [2.2, -1.75],
      fans: [s * trunkAt],
      fan: 0.78,
      vanes: [-0.66, 0, 0.66].map((y) => s * trunkAt + y),
      rake: 0.42,
    }),
  );
  cockpit(b, cabin);
  eye(b, [14.2, 0, -1.02], 1.25);
  if (fine) {
    collars(b, skin, { from: 7.3, n: 4, pitch: 0.72, low: 0.28, dark: coal, light: iron });
    scales(b, skin, { from: -9.6, rows: 21, pitch: 0.82, width: 0.093, reach: 0.4, heat, lift: 0.14 });
    // Keel plates along the crown, over the main coolant line.
    for (let i = 0; i < 13; i++) {
      const x = -9.4 + i * 1.3;
      plate(b, skin, 1, [x - 0.62, x + 0.62], [0.965, 1.035], i % 4 === 1 ? brass : iron, {
        lift: 0.34,
        fore: 0.2,
        round: 0.16,
        nu: 3,
      });
    }
  }
  for (const [y, x, r] of engines) for (const s of sides) barrel(b, [x, s * y, 0.1], r, r > 0.9 ? 8 : 7);
  for (const s of sides) {
    face(b, s);
    flank(b, s, fine);
    pinion(b, s, great);
    pinion(b, s, small);
    fin(
      b,
      s,
      [
        { le: [-6.6, s * 3.5, 1.4], te: [-11.8, s * 3.7, 1.2], t: 0.6 },
        { le: [-9.2, s * 4.5, 3.4], te: [-13, s * 4.6, 3.4], t: 0.38 },
        { le: [-12.2, s * 5.5, 5.6], te: [-14.7, s * 5.55, 5.6], t: 0.16 },
      ],
      '01',
      brass,
    );
    // The vanes of the tail.
    wing(
      b,
      [
        { le: [-13.4, s * 0.4, 0.5], te: [-17.3, s * 0.3, 0.4], t: 0.4 },
        { le: [-15.3, s * 1.7, 0.2], te: [-17.9, s * 1.7, 0.2], t: 0.24 },
        { le: [-17.2, s * 2.9, -0.3], te: [-18.4, s * 2.9, -0.3], t: 0.1 },
      ],
      (_, chord, upper) => (chord < 0.07 ? bone : chord > 0.8 ? brass : upper ? graphite : coal),
      { up: [0, 0, 1], m: 10, cut: 0.5, tip: 0.1 },
    );
  }
  // One upright fin on the tail, with the stern lamp at its foot.
  wing(
    b,
    [
      { le: [-12.4, 0, 1.1], te: [-17, 0, 0.5], t: 0.4 },
      { le: [-15.2, 0, 2.5], te: [-17.6, 0, 2.4], t: 0.24 },
      { le: [-17.1, 0, 3.7], te: [-18.3, 0, 3.7], t: 0.1 },
    ],
    (span, chord) => (chord < 0.07 ? bone : span > 0.86 ? brass : iron),
    { up: [0, 1, 0], m: 10, cut: 0.5, tip: 0.1 },
  );
  block(b, -18.05, 0, 0.3, 0.3, 0.16, 0.16, lamp, { n: 8, glow: 1.8 });
  for (const at of superDragon.guns) cannon(b, at, { r: 0.29, coil: amber, n: 12 });
  return b.geometry();
}

// One side of the head: a heavy jaw and brow, a sensor slit between them,
// and two aerials raked back.
function face(b: HullBuilder, s: number) {
  const skin = skinOf(hull);
  plate(b, skin, s, [12.9, 16.6], [0.57, 0.77], graphite, { lift: 0.1, nx: 5, nu: 3 });
  plate(b, skin, s, [11, 16.8], [0.22, 0.46], graphite, { lift: 0.13, nx: 6, nu: 4 });
  decal(b, skin, s, [13.6, 16.5], [0.49, 0.545], amber, { lift: 0.04, glow: 1.5, nu: 1 });
  for (const [x, u, long] of [
    [11.3, 0.72, 1],
    [11.7, 0.52, 0.72],
  ]) {
    const [rx, ry, rz] = skin(x, u, s);
    const path: Vec3[] = [
      [rx + 0.6, ry * 0.93, rz - 0.08],
      [rx, ry, rz],
      [rx - 1.8 * long, ry + s * 0.42, rz + 0.3 * long],
      [rx - 3.4 * long, ry + s * 0.66, rz + 0.62 * long],
      [rx - 4.6 * long, ry + s * 0.7, rz + 0.8 * long],
    ];
    tube(b, path, [0.06, 0.2, 0.15, 0.08, 0], (k) => (k > 1 ? bone : coal), { n: 10, flat: 0.8 });
  }
}

// What lies on one side of her: landing shoes, armor, jets and markings.
function flank(b: HullBuilder, s: number, fine: boolean) {
  for (const x of [3.3, -6.6]) shoe(b, [x, s * 2.9, x > 0 ? -2.8 : -2.7], -3.95, s, 1.75);
  if (!fine) return;
  const box = skinFrom(trunk, s * trunkAt),
    gun = skinFrom(horn, s * hornAt),
    skin = skinOf(hull);
  // Armor on the trunk and the horn, clear of the bay doors.
  plate(b, box, s, [-0.7, 2.9], [0.4, 0.68], graphite, { lift: 0.06, nx: 3 });
  plate(b, box, s, [3.1, 5.4], [0.36, 0.7], bone, { lift: 0.06, nx: 3 });
  for (let i = 0; i < 5; i++)
    decal(b, box, s, [3.4 + i * 0.34, 3.58 + i * 0.34], [0.4, 0.66], rust, { rake: 0.4, lift: 0.076 });
  plate(b, gun, 1, [2.2, 4.8], [0.66, 1.34], iron, { lift: 0.08, nx: 4, nu: 6 });
  plate(b, gun, 1, [5, 7.2], [0.66, 1.34], bone, { lift: 0.08, nx: 4, nu: 6 });
  plate(b, gun, 1, [7.4, 9.5], [0.62, 1.38], iron, { lift: 0.08, nx: 4, nu: 6 });
  for (let i = 0; i < 3; i++)
    plate(b, gun, 1, [-3.9 + i * 1.02, -3 + i * 1.02], [0.72, 1.28], i % 2 ? iron : brass, { lift: 0.05, nu: 4 });
  // Thin brass lines round the keel doors and the shoulder doors.
  const line = (x0: number, x1: number, y0: number, y1: number, z: number) =>
    b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], brass);
  for (const x of [-0.4, -4.8]) {
    line(x - 2.14, x + 2.14, s * 0.74, s * 0.79, -3.115);
    for (const end of [-2.14, 2.09]) line(x + end, x + end + 0.05, 0, s * 0.79, -3.115);
  }
  for (const y of [-0.46, 0.42]) line(-0.72, 1.92, s * hornAt + y, s * hornAt + y + 0.05, 1.512);
  for (const x of [-0.72, 1.87]) line(x, x + 0.05, s * hornAt - 0.46, s * hornAt + 0.47, 1.512);
  // The hatch the crew climbs in by, under the head.
  decal(b, skin, s, [12.2, 13.1], [0.17, 0.2], amber, { glow: 0.4 });
  jets(b, skin, s, 10.3, 0.44, 1.2);
  jets(b, skin, s, -11, 0.36, 1.2);
}
