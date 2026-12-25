import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, at, blade, both, finish, spot, tube, type P2, type P3, type Rib } from '../parts';
import { bead, block, cylinder, garland, leg, mark, paints, panel, roundDoor, snout, spun, strut } from '../kit-thuranin';
import { casing, fitting, foil, fuselage, intake, over, rounded, sentry, tile, topHatch, warDrive, type Fitting } from '../kit-thuranin-war';

// The Thuranin Falcon, the Condor's little brother and the fast one. The same
// sealed nose on a short arrow of a body, wings swept back, and at each tip an
// engine that turns to push down. The humans left her nose shut and fly her by
// cameras. By the port door they painted a small pirate flag.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, lamp, cold } = paints;
const primer = 0xc08a45,
  raw = 0x9aa0a0,
  black = 0x14161a,
  white = 0xf4f6f2;
const tau = 2 * Math.PI,
  up = Math.PI / 2;
// She is 36 m long. A man is 50 units tall, and her door 80 wide.
const m = 1000 / 36;

// Station, half beam, height above and below the widest line, its height, and
// how square the section is.
const body = [
  [0, 26, 26, 25, -4, 2],
  [10, 44, 43, 40, -4, 2],
  [46, 68, 66, 60, -3, 2],
  [116, 90, 84, 73, 0, 2],
  [220, 100, 90, 78, 0, 2.15],
  [520, 96, 88, 74, 0, 2.3],
  [700, 78, 76, 58, 6, 2.2],
  [850, 50, 54, 36, 14, 2],
  [924, 32, 36, 22, 18, 2],
];
const skin = rounded(body),
  hull = over(skin, 3.4);
const hub: Vec3 = [830, 330, -4];
const ground = -202;

// The flag beside the door: a skull over crossed bones on black cloth, laid on
// the plates so that it follows their curve.
function flag(b: HullBuilder, s: number, side: number, z: number, h: number) {
  const w = h * 1.5;
  // On the starboard side the picture runs the other way, so it reads right.
  const p = (u: number, v: number, lift: number) => {
    const a = (z + v * h) / 92;
    return spot(skin(s + u * w * side, side > 0 ? a : Math.PI - a, 4.6 + lift));
  };
  const tile = (u0: number, v0: number, u1: number, v1: number, lift: number, paint: number) => b.patch([[p(u0, v0, lift), p(u1, v0, lift)], [p(u0, (v0 + v1) / 2, lift), p(u1, (v0 + v1) / 2, lift)], [p(u0, v1, lift), p(u1, v1, lift)]], paint);
  tile(-0.54, -0.54, 0.54, 0.54, 0, steel);
  tile(-0.5, -0.5, 0.5, 0.5, 0.4, black);
  for (const d of [-1, 1]) {
    b.quad(p(-0.32, -0.2 - d * 0.16, 0.8), p(-0.32, -0.12 - d * 0.16, 0.8), p(0.32, -0.12 + d * 0.16, 0.8), p(0.32, -0.2 + d * 0.16, 0.8), white);
    for (const u of [-0.33, 0.33]) for (const v of [-0.05, 0.05]) tile(u - 0.035, -0.2 + d * 0.16 + v, u + 0.035, -0.12 + d * 0.16 + v, 0.8, white);
  }
  // The skull is a row of widths from the jaw to the crown.
  const bone = [[-0.17, 0.08], [-0.03, 0.09], [0, 0.17], [0.16, 0.2], [0.3, 0.16], [0.38, 0.07]];
  b.patch(bone.map(([v, u]) => [p(-u, v, 1.2), p(u, v, 1.2)]), white);
  for (const u of [-0.09, 0.09]) tile(u - 0.05, 0.08, u + 0.05, 0.21, 1.6, black);
  tile(-0.018, 0, 0.018, 0.06, 1.6, black);
  for (const u of [-0.04, 0.012]) tile(u, -0.16, u + 0.026, -0.07, 1.6, black);
}

function wing(b: HullBuilder, side: number, turn: number) {
  const rib = (s0: number, s1: number, y: number, z: number, thick: number): Rib => ({ lead: spot([s0, side * y, z]), trail: spot([s1, side * y, z]), thick: thick * U });
  const ribs = [rib(300, 720, 60, 22, 40), rib(372, 742, 104, 20, 32), rib(660, 860, 292, -2, 20)];
  blade(b, ribs, [0, 0, 1], slate, steel, 0.08);
  const on = foil(ribs, [0, 0, 1]);
  // Skin plates on both faces, a slat along the front and a split flap behind.
  for (const f of [1, -1]) {
    const tones = f > 0 ? [pale, bone, bone, pale, sage, pale] : [bone, slate, slate, bone, slate, slate];
    ([[1.03, 1.32, 0.12, 0.42], [1.03, 1.32, 0.44, 0.78], [1.34, 1.64, 0.12, 0.42], [1.34, 1.64, 0.44, 0.78], [1.66, 1.93, 0.12, 0.42], [1.66, 1.93, 0.44, 0.78]] as const).forEach(([u0, u1, c0, c1], i) => tile(b, on, [u0, u1], [c0, c1], f, 1.8, tones[i], { rim: frame }));
    for (const [u0, u1] of [[1.05, 1.47], [1.5, 1.92]] as P2[]) tile(b, on, [u0, u1], [0.82, 0.97], f, 1.2, f > 0 ? steel : slate, { rim: frame });
    // Studs of the stealth field.
    for (const u of [1.2, 1.5, 1.8]) tile(b, on, [u, u + 0.03], [0.05, 0.09], f, 1.6, cold, { glow: 0.9 });
  }
  for (const u of [1.26, 1.7]) {
    const [p, q, d, e] = [on(u, 0.6, -1, 1), on(u, 1.03, -1, 1), on(u, 0.95, -1, 8), on(u, 0.62, -1, 9)];
    for (const w of [-1, 1]) b.quad([p[0], p[1] + w * 1.6, p[2]], q, d, e, slate);
  }
  // The hub the engine turns on: a housing at the wing tip, a toothed wheel
  // with bolts, and the ram that turns it.
  casing(b, [[700, side * 282, -2, 12, 9, 4], [748, side * 285, -3, 18, 27, 9], [852, side * 285, -3, 18, 27, 9], [884, side * 281, -2, 10, 10, 4]], (f) => (f === 4 ? bone : f === 0 ? steel : slate), slate);
  strut(b, [hub[0], side * 288, hub[2]], [hub[0], side * (hub[1] - 32), hub[2]], 30, steel, 16);
  strut(b, [hub[0], side * 296, hub[2]], [hub[0], side * (hub[1] - 28), hub[2]], 23, frame, 12);
  strut(b, [708, side * 262, 16], [772, side * 285, 25], 4.4, bone, 6);

  const pod = new HullBuilder();
  const [, y, z] = [0, side * hub[1], hub[2]];
  intake(pod, 660, 782, y, z, 44, { n: 14, petals: 8 });
  warDrive(pod, 772, 1000, y, z, 43.4, { n: 14, petals: 8, rings: 3, ns: 1, m: 6 });
  // A canted fin on the pod steers in air.
  casing(pod, [[752, y, z + 41, 4, 5, 2], [776, side * (hub[1] + 1), z + 43, 8, 8, 3], [900, side * (hub[1] + 2), z + 43, 8, 8, 3], [930, side * (hub[1] + 1), z + 40, 4, 5, 2]], slate);
  const fin: Rib[] = [
    { lead: spot([770, side * (hub[1] + 2), z + 46]), trail: spot([910, side * (hub[1] + 2), z + 46]), thick: 4.4 },
    { lead: spot([856, side * (hub[1] + 34), z + 118]), trail: spot([922, side * (hub[1] + 34), z + 118]), thick: 1.6 },
  ];
  blade(pod, fin, [0, 1, 0], bone, steel, 0.12);
  const sail = foil(fin, [0, 1, 0]);
  for (const f of [1, -1]) {
    tile(pod, sail, [0.1, 0.52], [0.16, 0.66], f, 0.6, f === side ? pale : slate, { rim: frame });
    tile(pod, sail, [0.55, 0.94], [0.16, 0.66], f, 0.6, f === side ? sage : slate, { rim: frame });
    tile(pod, sail, [0.1, 0.92], [0.72, 0.96], f, 0.7, steel);
  }
  const tip = (h: number, s: number, o = 46.2) => spot([s, side * (hub[1] + o), z + h]);
  casing(pod, [[728, side * (hub[1] + 43), z, 2.8, 8, 2], [774, side * (hub[1] + 43), z, 2.8, 8, 2]], frame);
  pod.quad(tip(-4, 734), tip(-4, 768), tip(4, 768), tip(4, 734), side > 0 ? red : cold, 1.8);
  const pivot = spot([hub[0], y, z]);
  b.graft(
    pod,
    new Matrix4()
      .makeTranslation(...pivot)
      .multiply(new Matrix4().makeRotationY(-turn))
      .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2])),
  );
}

type Look = { turn?: number; gear?: boolean };
function build({ turn = 0, gear = false }: Look = {}) {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  fuselage(b, skin, [5, 14, 46, 116, 220, 520, 700, 850, 924], 16, 0.6);
  snout(b, body, [16, 74, 150], 8, { lift: 3.4 });

  // The eyes of the pilots: three cameras in a hood of raw plate. The cable
  // runs back to a hole that somebody cut and then sealed with primer.
  panel(b, skin, 84, 142, up - 0.38, up + 0.38, primer, { lift: 6, ns: 1, na: 4, bevel: 1.6 });
  panel(b, skin, 89, 137, up - 0.31, up + 0.31, raw, { lift: 7, ns: 1, na: 4, bevel: 1.6, rim: steel });
  for (const y of [-15, 0, 15]) {
    spun(b, [[91, 5.2], [89, 6.8, slate], [104, 6.8], [118, 3]], frame, { n: 10, y, z: 94 });
    spun(b, [[91, 5.4], [92, 0]], cold, { n: 10, y, z: 94, glow: 1.5 });
  }
  casing(b, [[93, 0, 102, 24, 1.4, 0.6], [112, 0, 101, 24, 1.8, 0.6], [122, 0, 97, 20, 2, 0.6]], raw);
  tube(b, [[116, 6, 94], [132, 9, 95], [148, 16, 93], [160, 20, 89], [164, 21, 84]], 1.8, frame, { n: 5 });
  for (let i = 0; i < 6; i++) for (const s of [94, 132]) mark(b, skin, s, up - 0.27 + i * 0.108, 2.4, 2.4, frame, 0, 7.5);

  // Rows of plates down the body, open where the doors are.
  const rows: P2[] = [[153, 206], [209, 262], [266, 372], [376, 446], [449, 520], [524, 606], [609, 694], [698, 770], [773, 846]];
  const fits: (Fitting | undefined)[] = ['hatch', undefined, 'studs', undefined, 'vent', undefined, 'lamps', undefined, 'jets', 'cover', undefined];
  rows.forEach(([s0, s1], row) => {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * tau) / 8,
        mid = a + tau / 16,
        high = Math.sin(mid),
        rank = Math.round((high + 1) * 2);
      if (row === 2 && (i === 3 || i === 7)) continue;
      const paint = high > 0.5 ? (row % 4 === 1 ? bone : pale) : high < -0.5 ? (row % 3 ? slate : steel) : row % 4 === 3 ? bone : pale;
      panel(b, skin, s0, s1, a + 0.026, a + tau / 8 - 0.026, paint, { lift: 3.4, ns: 1, na: high < 0 || row > 6 ? 2 : 3, bevel: 2 });
      const kind = fits[(rank * 4 + row * 3) % fits.length];
      // The flag and the masers have their plates to themselves.
      if (kind && !(row < 2 && high < 0.5) && Math.abs(high) < 0.8) fitting(b, hull, s0 + (s1 - s0) * (0.38 + 0.06 * ((row + rank) % 4)), mid, m * 0.3, kind);
    }
  });
  both((side) => {
    const a = side > 0 ? 0 : Math.PI;
    for (const [s0, s1] of [[266, 276], [362, 372]]) panel(b, skin, s0, s1, a - tau / 16 + 0.026, a + tau / 16 - 0.026, bone, { lift: 3.4, ns: 1, na: 3, bevel: 2 });
    roundDoor(b, 319, side, 100, -6, 40, gear && side > 0);
    mark(b, hull, 319, a + side * 0.6, 14, 3.4, lamp, 1.6, 0.8);
    flag(b, 212, side, 6, 34);
    // A maser on each side of the nose, half sunk in a cheek of armour.
    const [y, z] = [side * 88, -36];
    casing(b, [[108, side * 80, -38, 6, 9, 3], [126, side * 84, -38, 13, 19, 6], [186, side * 86, -38, 13, 19, 6], [214, side * 86, -36, 5, 8, 3]], (f) => (f === 0 ? steel : f === 4 ? bone : slate), slate);
    spun(b, [[30, 4, pit], [28, 8, steel], [40, 8], [42, 5.6], [98, 6], [102, 11, slate], [110, 13.4], [176, 13.4], [210, 4]], steel, { n: 9, y, z });
    spun(b, [[30, 4.2], [32, 0]], red, { n: 8, y, z, glow: 2 });
    for (const s of [50, 66, 82]) spun(b, [[s, 5.6], [s + 1.4, 8.4], [s + 8, 8.4], [s + 9.4, 5.6]], bone, { n: 8, y, z });
    for (const s of [134, 160]) spun(b, [[s, 13.4], [s + 4, 16.4], [s + 8, 13.4]], steel, { n: 9, y, z });
    muzzles.push(spot([27.8, y, z]));
    wing(b, side, turn);
    // The root of the wing is faired into the body. The heat of the plant
    // leaves through slots on top.
    casing(b, [[306, side * 84, 34, 8, 9, 4], [352, side * 88, 40, 18, 22, 9], [410, side * 88, 44, 23, 27, 12], [640, side * 82, 42, 22, 26, 11], [736, side * 72, 36, 10, 14, 6]], (f, j) => (f === 4 ? (j === 2 ? bone : pale) : f > 2 && f < 6 ? bone : slate), slate);
    for (let i = 0; i < 8; i++) block(b, 420 + i * 25, 434 + i * 25, side * (87.6 - i * 0.7), 25, 68.6, 72.4, i % 4 === 3 ? steel : pit, { bevel: 0 });
    for (const s of [376, 390]) b.quad(...([[-3, -5], [3, -5], [3, 5], [-3, 5]].map(([d, w]) => spot([s + d, side * 88 + w, 66 + (s + d - 376) * 0.155 + 0.5])) as [Vec3, Vec3, Vec3, Vec3]), lamp, 1.4);
  });

  // The back: a hatch, a spine of pipes under hoops, and a gun.
  topHatch(b, 440, 90, 30);
  casing(b, [[496, 0, 84, 16, 8, 4], [514, 0, 86, 25, 12, 5], [668, 0, 78, 25, 12, 5], [690, 0, 74, 16, 10, 4]], (f) => (f === 4 ? steel : slate));
  for (const [y, tint] of [[-13, bone], [-4.4, rust], [4.4, bone], [13, sage]] as const) strut(b, [518, y, 99], [674, y, 91], y * y > 100 ? 4.4 : 3.2, tint, 6);
  for (let i = 0; i < 4; i++) casing(b, [[528 + i * 42, 0, 98 - i * 2.1, 22, 7, 3], [537 + i * 42, 0, 97.6 - i * 2.1, 22, 7, 3]], i % 2 ? steel : bone);
  sentry(b, 756, 67, 14);
  for (const y of [-12, 12]) strut(b, [232, y, 88], [252, y * 1.2, 112], 1.6, steel, 5, 0.4);
  bead(b, 188, 0, 88, 6, red, 1.5);

  // The belly: a keel box with doors, a camera that looks down, and one jet
  // under the nose that holds it up while the tip engines carry the rest.
  casing(b, [[214, 0, -72, 24, 8, 4], [238, 0, -76, 38, 14, 6], [532, 0, -74, 38, 14, 6], [560, 0, -68, 24, 8, 4]], (f) => (f === 0 ? steel : slate));
  for (let i = 0; i < 3; i++)
    both((side) => {
      block(b, 250 + i * 94, 338 + i * 94, side * 15, 28, -87, -91.6, i % 2 ? frame : steel, { bevel: 2 });
      b.quad(spot([328 + i * 94, side * 7, -91.8]), spot([333 + i * 94, side * 7, -91.8]), spot([333 + i * 94, side * 22, -91.8]), spot([328 + i * 94, side * 22, -91.8]), lamp, 0.8);
    });
  const round = (s: number, q: number, h: number) => Array.from({ length: 12 }, (_, i) => spot([s + q * Math.cos((i * tau) / 12), q * Math.sin((i * tau) / 12), h]));
  b.shell([round(112, 24, -62), round(112, 23, -76), round(112, 19, -80), round(112, 19, -80), round(112, 16, -80), round(112, 14, -66)], (j) => (j < 3 ? slate : frame));
  b.patch([round(112, 15, -69), round(112, 0, -69.4)], red, gear ? 0.2 : 0.8);
  for (const d of [-7, 0, 7]) b.quad(spot([98, d - 1.2, -74]), spot([126, d - 1.2, -74]), spot([126, d + 1.2, -74]), spot([98, d + 1.2, -74]), under);
  b.shell([round(588, 13, -64), round(588, 12, -78), round(588, 7, -85), round(588, 0, -86)], (j) => (j < 1 ? bone : frame));
  for (const [s, a] of [[166, -up], [626, -up + 0.9], [626, -up - 0.9]]) panel(b, skin, s - 26, s + 30, a - 0.2, a + 0.2, steel, { lift: 4.8, ns: 1, na: 2, bevel: 1.6 });

  // The tail is a ring of cooling slots round one blue eye.
  spun(b, [[914, 37], [926, 36], [930, 31, frame], [930, 24]], slate, { n: 16, z: 18 });
  spun(b, [[926, 25], [958, 21, slate], [963, 17, pit], [948, 14]], under, { n: 16, z: 18 });
  spun(b, [[944, 33], [946, 36], [954, 34], [955, 30], [944, 33]], bone, { n: 16, z: 18 });
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * tau) / 10,
      p = (s: number, r: number) => spot([s, r * Math.cos(a), 18 + r * Math.sin(a)]);
    b.quad(p(928, 24), p(928, 35), p(950, 34), p(952, 22), i % 2 ? steel : slate);
  }
  spun(b, [[950, 15], [948, 0]], cold, { n: 12, z: 18, glow: 1.3 });
  garland(b, cylinder(35.4, 0, 18), 921, 10, 5, 5, lamp, { glow: 1.1, h: 1.6, skip: 5 });
  for (let i = 0; i < 8; i++) mark(b, skin, 884, ((i + 0.5) * tau) / 8, 34, 9, i % 4 === 1 ? red : pit, i % 4 === 1 ? 0.7 : 0, 1);

  if (gear) {
    leg(b, 176, 0.01, -66, ground, 19);
    both((side) => leg(b, 600, side * 62, -46, ground, 23, 20));
    // The lids of the wells hang open beside the legs.
    both((side) => {
      b.quad(spot([146, side * 17, -74]), spot([200, side * 17, -74]), spot([198, side * 26, -102]), spot([148, side * 26, -102]), bone);
      b.quad(spot([598, side * 76, -46]), spot([658, side * 74, -44]), spot([654, side * 92, -72]), spot([602, side * 94, -74]), bone);
    });
    // Steps let down from the port door, with a rail.
    const step = (t: number, w: number, h = 0): P3 => [319 + w * 26, 106 + t * 78, -40 + (ground + 42) * t + h];
    for (const w of [-1, 1]) {
      strut(b, step(0, w), step(1, w), 3.4, steel, 5);
      strut(b, step(0.02, w, 28), step(0.86, w, 28), 1.6, pale, 5);
      for (const t of [0.04, 0.44, 0.84]) strut(b, step(t, w), step(t, w, 28), 1.3, steel, 4);
    }
    for (let i = 0; i < 9; i++) b.quad(spot(step(i / 9, -1)), spot(step(i / 9, 1)), spot(step(i / 9 + 0.055, 1)), spot(step(i / 9 + 0.055, -1)), i % 2 ? slate : bone);
    for (const y of [-1, 1]) bead(b, 196, y * 30, -80, 7, lamp, 1.6);
  }
  return finish(b, muzzles);
}

const feet = ground * U;
export const model: ShipModel = {
  geometry: () => build(),
  skin: { seams: 0.9, plates: [24, 12], gloss: 1, sheen: 0x5f8f98 },
  glow: red,
  drives: [[hub[1] * U, hub[2] * U, 43.4 * 1.5 * U, -200]],
  close: [
    { label: 'Nose and flag', pose: [124, 14, 0, 2.62, 1.12, 150] },
    { label: 'Tip engine', pose: [-126, 128, 0, -2.45, 1.05, 170] },
  ],
  guns: { name: 'Nose masers', bolt: 'pulse', color: 0xff5a3c },
  states: [
    {
      id: 'landed',
      label: 'Landed',
      geometry: () => build({ turn: up, gear: true }),
      dark: true,
      people: [
        [at(262), 78, feet],
        [at(214), 92, feet],
        [at(420), 74, feet],
      ],
      shot: { label: 'Landed', pose: [50, 20, -16, 2.6, 1.28, 330] },
    },
  ],
};
