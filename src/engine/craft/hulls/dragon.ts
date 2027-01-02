import type { Vec3 } from '../../../lib/astro/kepler';
import { black, HullBuilder } from '../../aurora/mesh';
import { block, body, coarse, foil, level, spin, wing, type P2, type Rib } from '../../aurora/surfaces';
import { ease, stops } from '../../hull-kit';
import { shutDoors } from '../bay-kit';
import { dragon } from '../plans/dragon';
import type { HullOptions } from '../types';
import {
  across,
  add,
  amber,
  blend,
  blued,
  bone,
  brass,
  cannon,
  chance,
  coal,
  copper,
  crew,
  decal,
  drive,
  ember,
  graphite,
  iron,
  lamp,
  mix,
  openBay,
  pitch,
  plate,
  plum,
  ramp,
  rust,
  sailOf,
  shoe,
  skinOf,
  stencil,
  straw,
  tube,
  veins,
  type Sail,
} from './dragon-kit';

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
// The canopy: station, half width and height over the hull.
const canopy = [
  [8.35, 0, 0],
  [8.9, 0.5, 0.3],
  [9.8, 0.74, 0.56],
  [10.7, 0.74, 0.56],
  [11.5, 0.56, 0.38],
  [12.25, 0, 0],
];
const sail: Sail = {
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
    fine = level() > 0.6;
  const skin = skinOf(hull),
    box = skinOf(trunk);

  body(
    b,
    hull,
    (x, up) =>
      x > 13.8
        ? coal
        : up < 0.24
          ? coal
          : up > 0.6 && x < 4.8 && x > -7
            ? fine
              ? coal
              : copper
            : x < -8.6 && up > 0.4
              ? iron
              : x > 9 && up > 0.8
                ? iron
                : graphite,
    { n: 40, step: 0.45, fore: 0.22, capAft: coal },
  );
  const duct = body(b, trunk, (_, up) => (up < 0.1 || up > 0.9 ? coal : iron), { n: 40, step: 0.7, aft: 0.3 });

  // Every cut comes before the parts that are laid on the hull.
  const plan = stops(canopy, 0.5, 8.75, 11.95).map((x): P2 => [x, ease(canopy, x)[1] - 0.05]);
  const floor = 0.06;
  if (fine) b.cutWell([...plan, ...plan.map(([x, y]): P2 => [x, -y]).reverse()], floor);
  if (openBays) for (const bay of dragon.bays) openBay(b, bay);
  else for (const bay of dragon.bays) shutDoors(b, bay);

  throat(b, duct.rings.at(-1)!);
  head(b, fine, plan, floor);

  if (fine) {
    // The neck is armored in collars, each one under the edge of the next.
    for (let i = 0; i < 7; i++) {
      const x = 4.45 + i * 0.58;
      plate(b, skin, 1, [x, x + 0.7], [0.3, 1.7], blend(iron, graphite, 0.35 + 0.5 * chance(i, 3)), { lift: 0.11, fore: 0.02, nu: 12, round: 0.14, edge: 0.05 }); // prettier-ignore
    }
    // Heat scales from the shoulders to the engine deck. They overlap like
    // tiles, and what the reactor cannot put through the wings leaves under
    // their aft edges. The color is that of steel that has been hot.
    const rows = 21;
    for (let j = 0; j < rows; j++) {
      const x = -8.1 + j * 0.6,
        near = 1 - j / (rows - 1);
      for (let i = -4; i <= 4; i++) {
        const u = 1 + (i + (j % 2 ? 0.5 : 0)) * 0.094;
        if (Math.abs(u - 1) > 0.385) continue;
        const pick = chance(j * 1.7, Math.abs(u - 1) * 37),
          tone = ramp(heat, near + 0.16 * (pick - 0.5), 0.84 + 0.3 * chance(j, Math.abs(u - 1) * 53)),
          hot = near > 0.4 && near < 0.92 && Math.abs(u - 1) < 0.3;
        plate(b, skin, 1, [x - 0.3, x + 0.56], [u - 0.045, u + 0.045], tone, {
          lift: 0.11 + 0.03 * pick,
          fore: 0.015,
          round: 0.2,
          nu: 3,
          ...(hot ? { rim: { paint: ember, glow: 1.1 + 0.6 * pick } } : {}),
        });
      }
    }
  }

  // Five engine barrels, half sunk in the deck, and the drives on them.
  for (const [off, x, r] of engines)
    for (const s of off ? sides : [1]) {
      const y = s * off;
      body(
        b,
        [
          [x - 0.02, r, r, -r, 2, 2],
          [x + 1.2, r * 1.1, r * 1.1, -r * 1.05, 2, 2],
          [x + 3, r * 1.02, r * 1.12, -r * 0.9, 2, 2],
          [x + 4.4, r * 0.62, r * 0.9, -r * 0.5, 2, 2],
          [x + 5.3, r * 0.2, r * 0.55, 0, 2, 2],
        ],
        (at, up) => (at < x + 0.5 ? plum : at < x + 1.1 ? blued : up > 0.34 ? graphite : coal),
        { y, z: 0.12 + (off ? 0 : 0.2), n: 24, step: 1, fore: 0.1 },
      );
      drive(b, [x, y, 0.12 + (off ? 0 : 0.2)], r * 0.94, { petals: r > 0.8 ? 11 : 9 });
      // Gills over each combustion chamber.
      if (fine)
        for (let i = 0; i < 4; i++)
          block(b, x + 1.55 + i * 0.3, y, 0.1 + (off ? 0 : 0.2) + r * 1.1, 0.12, r * (1 - i * 0.12), 0.1, i % 2 ? iron : brass, { n: 8 }); // prettier-ignore
    }

  for (const s of sides) {
    flank(b, s, fine);
    pinion(b, s, fine);
    fin(b, s, fine);
  }
  for (const at of dragon.guns) cannon(b, at, { r: 0.33 });
  return b.geometry();
}

// The throat: a raked mouth with a bone lip, a grille of vanes against
// debris, and the face of the compressor glowing at the end of the duct.
function throat(b: HullBuilder, ring: Vec3[]) {
  const mid = -1.53;
  const at = (scale: number, reach: number, rake = 0.5): Vec3[] =>
    ring.map(([x, y, z]) => [x + reach + rake * (z - mid), y * scale, mid + (z - mid) * scale]);
  const deep = (scale: number, x: number, low = mid): Vec3[] =>
    ring.map(([, y, z]) => [x, y * scale, low + (z - mid) * scale]);
  const tones = [iron, bone, bone, bone, bone, coal, iron, coal, pitch];
  b.shell(
    [ring, at(1, 0.34), at(1, 0.34), at(1.015, 0.5), at(0.985, 0.6), at(0.93, 0.56), at(0.88, 0.3), deep(0.78, 3.4, -1.62), deep(0.68, 1.7, -1.74), deep(0, 1.7, -1.74)], // prettier-ignore
    (j) => tones[j],
  );
  // Two fans at the end of the duct, lit from behind by the heat of the plant.
  for (const s of sides) {
    const [y, z] = [s * 0.6, -1.74];
    spin(
      b,
      [1.76, y, z],
      [
        [0.58, 0.04],
        [0.5, 0.06],
        [0.2, 0],
      ],
      (k) => (k ? ember : brass),
      { n: 24, glow: (k) => (k ? 0.9 : 0) },
    );
    spin(
      b,
      [1.78, y, z],
      [
        [0.2, 0],
        [0.17, 0.2],
        [0, 0.34],
      ],
      iron,
      { n: 12 },
    );
    for (let i = 0; i < (level() > 0.6 ? 14 : 0); i++) {
      const a = (Math.PI * 2 * i) / 14,
        blade = (r: number, turn: number, x: number): Vec3 => [x, y + r * Math.cos(a + turn), z + r * Math.sin(a + turn)];
      b.quad(blade(0.18, 0, 1.94), blade(0.52, -0.1, 1.9), blade(0.52, 0.2, 1.8), blade(0.18, 0.34, 1.82), iron);
    }
  }
  if (level() < 0.6) return;
  for (const y of [-1.05, -0.35, 0.35, 1.05])
    wing(
      b,
      [
        { le: [5.1, y, mid + 0.8], te: [4.1, y, mid + 0.8], t: 0.1 },
        { le: [4.3, y, mid - 0.86], te: [3.4, y, mid - 0.86], t: 0.1 },
      ],
      (_, chord) => (chord < 0.12 ? straw : iron),
      { up: [0, 1, 0], m: 5, cut: 1, tip: 0 },
    );
  // The wedge that splits the slow air under the neck from the mouth.
  wing(
    b,
    [
      { le: [6, 0, -0.36], te: [3.6, 1.1, -0.56], t: 0.12 },
      { le: [6, 0, -0.36], te: [3.6, -1.1, -0.56], t: 0.12 },
    ],
    coal,
    { up: [0, 0, 1], m: 4, cut: 0.6, tip: 0 },
  );
}

// The head: an open cockpit for three under a framed canopy, sensor slits
// along the cheeks, and an eye in a ball under the chin.
function head(b: HullBuilder, fine: boolean, plan: P2[], floor: number) {
  const skin = skinOf(hull);
  // Where the canopy stands on the hull, and its shape over that.
  const deck = (x: number, y: number) => {
    const [, half, top, bottom, power] = ease(hull, x),
      mid = (top + bottom) / 2;
    return mid + (top - mid) * (1 - Math.min(1, Math.abs(y) / half) ** power) ** (1 / power);
  };
  const glass = (x: number, a: number, lift = 0): Vec3 => {
    const [, half, height] = ease(canopy, x),
      c = Math.cos(a),
      d = Math.sin(a),
      sill = deck(x, half) - 0.02;
    return [x, (half + lift) * Math.sign(c) * Math.abs(c) ** 0.85, sill + (height + deck(x, 0) - sill + lift) * d ** 0.85];
  };
  const pane = (x0: number, x1: number, a0: number, a1: number, paint: number, glow: number) =>
    b.patch(
      Array.from({ length: 7 }, (_, j) =>
        Array.from({ length: 7 }, (_, i) => glass(x0 + ((x1 - x0) * j) / 6, a0 + ((a1 - a0) * i) / 6)),
      ),
      paint,
      glow,
    );
  const blue = 0x1672a6,
    sky = 0x53cafa;
  if (!fine) {
    pane(8.4, 12.2, 0, Math.PI, blue, 0);
  } else {
    // The well: its walls, the floor, and the coaming round its edge.
    const rim = [...plan, ...plan.map(([x, y]): P2 => [x, -y]).reverse()];
    const loop = [...rim, rim[0]];
    b.patch([loop.map(([x, y]): Vec3 => [x, y, deck(x, y) + 0.01]), loop.map(([x, y]): Vec3 => [x, y * 0.94, floor + 0.02])], iron); // prettier-ignore
    for (let i = 1; i < plan.length; i++) {
      const [x0, y0] = plan[i - 1],
        [x1, y1] = plan[i];
      b.quad([x0, -y0, floor + 0.03], [x0, y0, floor + 0.03], [x1, y1, floor + 0.03], [x1, -y1, floor + 0.03], coal);
    }
    // Pilot and gunner side by side, the weapons officer behind and above.
    crew(b, [10.62, 0.35, 0.34], graphite);
    crew(b, [10.62, -0.35, 0.34], graphite);
    crew(b, [9.5, 0, 0.64], rust, lamp);
    // Consoles, lit from below.
    b.box(11.28, 0, 0.4, 0.24, 0.9, 0.42, coal);
    for (const y of [-0.34, 0, 0.34]) b.box(11.15, y, 0.56, 0.03, 0.26, 0.15, y ? amber : sky, 0.9);
    b.box(10.1, 0, 0.56, 0.1, 0.5, 0.5, coal);
    b.box(10.04, 0, 0.78, 0.02, 0.44, 0.18, sky, 0.8);
    for (const s of sides) {
      b.box(10.3, s * 0.62, 0.48, 1.5, 0.1, 0.12, coal);
      for (let i = 0; i < 5; i++) b.box(9.75 + i * 0.27, s * 0.61, 0.545, 0.14, 0.05, 0.02, i % 2 ? amber : sky, 0.8);
    }
    // The frame: a sill all round, three hoops, and a beam along the top.
    const arch = (x: number, r: number, paint: number) =>
      tube(b, Array.from({ length: 15 }, (_, i) => glass(x, 0.02 + ((Math.PI - 0.04) * i) / 14)), Array(15).fill(r), paint, { n: 8, up: [1, 0, 0] }); // prettier-ignore
    for (const s of sides) {
      const run = (a: number, r: number, paint: number, from = 8.4, to = 12.2) => {
        const xs = Array.from({ length: 19 }, (_, i) => from + ((to - from) * i) / 18);
        tube(b, xs.map((x) => glass(x, s > 0 ? a : Math.PI - a)), xs.map(() => r), paint, { n: 8 });
      };
      run(0.02, 0.055, brass);
      run(0.98, 0.032, iron, 8.5, 12.1);
      // Glass is clear, so only a thin line of what it mirrors is drawn.
      for (const x of [9.62, 10.72]) pane(x, x + 0.045, s > 0 ? 0.2 : Math.PI - 0.2, s > 0 ? 0.9 : Math.PI - 0.9, sky, 0);
    }
    arch(8.95, 0.05, iron);
    arch(10.08, 0.06, iron);
    arch(11.14, 0.055, iron);
    // The roof is tinted: a strong sun stands over it.
    pane(8.4, 10.02, 0.98, Math.PI - 0.98, blue, 0);
    pane(10.14, 11.08, 0.98, Math.PI - 0.98, blue, 0.06);
    pane(11.2, 12.2, 0.98, Math.PI - 0.98, blue, 0);
  }
  for (const s of sides) {
    // Cheek plates with the slit of a wide sensor between them.
    plate(b, skin, s, [11.3, 13.6], [0.56, 0.74], graphite, { lift: 0.07, nx: 4, nu: 3 });
    plate(b, skin, s, [10.2, 13.7], [0.26, 0.47], iron, { lift: 0.08, nx: 5, nu: 3 });
    decal(b, skin, s, [11.7, 13.45], [0.49, 0.54], amber, { lift: 0.03, glow: 1.5, nu: 1 });
    // Two long aerials raked back from the brow.
    const root = skin(9.9, 0.72, s);
    tube(
      b,
      [[root[0] + 0.5, root[1] * 0.92, root[2] - 0.1], root, [8.4, s * 1.28, 1.62], [7.1, s * 1.46, 1.94], [6, s * 1.5, 2.1]], // prettier-ignore
      [0.05, 0.13, 0.1, 0.055, 0],
      (k) => (k > 1 ? bone : iron),
      { n: 10, flat: 0.8 },
    );
  }
  spin(
    b,
    [11.5, 0, -0.66],
    [
      [0.3, 0.06],
      [0.34, -0.02],
      [0.3, -0.12],
      [0.3, -0.12],
      [0.27, -0.24],
      [0.18, -0.36],
      [0, -0.41],
    ],
    (k) => (k < 3 ? iron : k === 4 ? amber : pitch),
    { axis: 'z', n: 18, glow: (k) => (k === 4 ? 0.7 : 0) },
  );
}

// What lies on one side of the trunk and the hull: the gun and its shoulder,
// landing shoes, tanks, jets and markings.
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
  for (let i = 0; i < 4; i++) decal(b, box, s, [3.3 + i * 0.28, 3.44 + i * 0.28], [0.43, 0.65], rust, { rake: 0.3, lift: 0.066 }); // prettier-ignore
  // A thin brass line round the belly doors, for the crew that loads them.
  for (const [x0, x1, y0, y1] of [
    [-4.66, -0.14, 0.78, 0.83],
    [-4.66, -4.61, 0, 0.83],
    [-0.19, -0.14, 0, 0.83],
  ])
    b.quad([x0, s * y0, -2.515], [x1, s * y0, -2.515], [x1, s * y1, -2.515], [x0, s * y1, -2.515], brass);
  // A hatch in the neck, with the handles beside it.
  decal(b, skin, s, [10.3, 11], [0.2, 0.23], amber, { glow: 0.4 });
  // Attitude jets: one on the cheek and one at the shoulder.
  for (const [x, u] of [
    [9, 0.45],
    [-8.4, 0.38],
  ]) {
    const at = skin(x, u, s);
    for (const d of [-0.16, 0.16])
      spin(
        b,
        [at[0] + d, at[1], at[2]],
        [
          [0.11, -0.05 * s],
          [0.12, 0.07 * s],
          [0.085, 0.07 * s],
          [0.06, 0],
          [0, 0],
        ],
        (k) => (k > 1 ? black : brass),
        { axis: 'y', n: 12 },
      );
  }
}

// One wing. An armored arm runs along the leading edge to the wrist, and
// three fingers fan out from there to the points of the trailing edge. They
// carry the coolant, and the skin between them is the radiator.
function pinion(b: HullBuilder, s: number, fine: boolean) {
  const { rib, trail, on, lead } = sailOf(sail, s);
  const ys = stops([[0.7], [3.5], [6.4], [9.8], [12.9]], 0.36 / level()).sort((a, c) => a - c);
  const ribs = ys.map(rib),
    far = [0];
  const centre = (i: number) => ribs[i].le.map((v, k) => (v + ribs[i].te[k]) / 2);
  for (let i = 1; i < ribs.length; i++) far.push(far[i - 1] + Math.hypot(...centre(i).map((v, k) => v - centre(i - 1)[k])));
  const total = far.at(-1)! + 0.1;
  const out = (span: number) => {
    const i = Math.max(1, far.findIndex((v) => v >= span * total));
    return (ys[i - 1] + ys[i]) / 2;
  };
  wing(
    b,
    ribs,
    (span, chord, upper) => {
      const y = out(span);
      if (chord < 0.04) return y > 6.2 ? bone : iron;
      if (y < 3.5) return upper ? graphite : coal;
      if (chord > 0.94) return iron;
      return upper ? (fine ? pitch : 0x5a2c1a) : coal;
    },
    { up: [0, 0, 1], m: 14, cut: 9, tip: 0.1 },
  );
  const wrist: P2 = [lead(6.4) - 0.5, 6.35];
  const ends: P2[] = [
    [trail(6.4) + 0.05, 6.4],
    [trail(9.8) + 0.05, 9.8],
    [trail(12.9) + 0.1, 12.85],
  ];
  const faces = fine ? [1, -1] : [1];
  for (const face of faces) {
    for (const [i, end] of ends.entries()) {
      const n = 12,
        girth = [0.3, 0.27, 0.24][i];
      const radii = Array.from({ length: n + 1 }, (_, k) => 0.04 + (girth - 0.04) * (1 - k / n) ** 0.8);
      const path = across(on, wrist, end, face, n).map(([x, y, z], k): Vec3 => [x, y, z - face * radii[k] * 0.25]);
      tube(b, path, radii, (k) => (k > n - 2 ? bone : k === 1 ? brass : blend(graphite, iron, k / n)), { n: 8, flat: 0.62 });
    }
    // The arm, from the shoulder to the wrist.
    const arm = Array.from({ length: 13 }, (_, k) => 1.5 + (4.9 * k) / 12);
    tube(
      b,
      arm.map((y, k) => on(lead(y) - 0.5 - (k ? 0 : 0.3), y, face, -0.16)),
      arm.map((_, k) => (k ? Math.min(0.46, 0.2 + 0.09 * k) - 0.008 * k : 0)),
      (k) => (k % 5 === 4 ? iron : graphite),
      { n: 14, flat: 0.72 },
    );
  }
  // A horn on the wrist, for the jammers.
  const z = rib(6.4).le[2];
  tube(
    b,
    [
      [-1.1, s * 6.35, z],
      [-0.3, s * 6.42, z + 0.04],
      [0.5, s * 6.56, z + 0.02],
      [1.25, s * 6.62, z - 0.1],
      [1.75, s * 6.6, z - 0.24],
    ],
    [0.34, 0.35, 0.24, 0.12, 0],
    (k) => (k > 1 ? bone : k ? brass : graphite),
    { n: 14 },
  );
  // Running lights: red to port and green to starboard.
  const tip = rib(12.9);
  block(b, (tip.le[0] + tip.te[0]) / 2 - 0.1, s * 12.98, tip.le[2], 0.9, 0.12, 0.12, s > 0 ? 0xff3b30 : 0x35e07a, { n: 8, glow: 1.8 });
  if (!fine) return;
  const root: [P2, P2] = [
    [0.4, 3.55],
    [trail(3.6) + 0.1, 3.6],
  ];
  const line = (end: P2): [P2, P2] => [wrist, end];
  for (const face of [1, -1]) {
    const heat = face > 0 ? 1 : 0.35;
    veins(b, on, root, line(ends[0]), face, 9, { from: 0.2, heat, width: 0.06 });
    veins(b, on, line(ends[0]), line(ends[1]), face, 7, { from: 0.17, heat });
    veins(b, on, line(ends[1]), line(ends[2]), face, 7, { from: 0.17, heat });
  }
}

// Two canted fins with a bone leading edge, and her number on the outer face.
function fin(b: HullBuilder, s: number, fine: boolean) {
  const ribs: Rib[] = [
    { le: [-5.6, s * 2.5, 0.9], te: [-10.1, s * 2.62, 0.9], t: 0.5 },
    { le: [-7.6, s * 3.2, 2.5], te: [-10.9, s * 3.28, 2.5], t: 0.32 },
    { le: [-9.9, s * 3.95, 4.3], te: [-12, s * 4, 4.3], t: 0.14 },
  ];
  const { up } = wing(
    b,
    ribs,
    (span, chord) =>
      chord < 0.06 ? bone : span > 0.93 ? brass : span > 0.8 ? copper : chord > 0.74 ? iron : graphite,
    { m: 12, cut: 0.4, tip: 0.12 },
  );
  if (!fine) return;
  const [low, high] = ribs;
  // The fins lean out, so one face of each looks up and the other looks abeam.
  for (const face of [1, -1]) {
    const on = (chord: number, span: number): Vec3 => {
      const le = mix(low.le, high.le, span),
        te = mix(low.te, high.te, span);
      return add(mix(le, te, chord), up, face * ((low.t + (high.t - low.t) * span) * foil(chord) + 0.015));
    };
    // Whoever reads it has the bow at the left on one face and at the right on the other.
    const aft = s > 0 === face < 0;
    stencil(b, '07', (along, high) => on(aft ? 0.3 + along * 0.24 : 0.68 - along * 0.24, 0.42 + high * 0.5), bone);
  }
}
