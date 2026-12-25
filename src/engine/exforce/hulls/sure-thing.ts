import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, at, ball, barrel, bell, curve, finish, hoop, placed, slab, spot, truss, tube, turned, U, type P3 } from '../parts';
import { band, cavity, domeTurret, hide, husk, jade, joint, mint, shield, spark, trims } from '../kit-jeraptha';
import { block, body, dice, glints, knob, lay, lerp, over, patchOf, run, works, wrap } from '../kit-eco';
import { bayAt, heelOf, limb, saddle, type Paints } from '../kit-saddle';
import { clampFor, post } from '../clamps';
import { standing, type Bay } from '../docking';

// The Sure Thing, a star carrier so old that she was sold for cargo. No picture
// of her exists. What the books tell is what she has lost: of five reactors one
// is left, and it leaks, and of fourteen docking places three will still hold a
// container. So the hull is drawn from the ship she was, a thin old weevil of
// seven segments with a leg to each side, and then taken apart: plates gone or
// swapped for ones of another colour, legs cut off at the knee, reactor bays
// open to the dark. The dish on her back is new.
//
// She took light cruisers and what is smaller. Two segments make one berth of a
// row, so a berth of 470 metres makes a ship of 2,500. 1,000 is that length.

const metres = 2500,
  count = 7,
  first = 134,
  pitch = 94;
const start = (i: number) => first + i * pitch,
  middle = (i: number) => start(i) + pitch / 2;

const sea = 0x3f6f60,
  rust = 0x8a4526,
  primer = 0x8f928b,
  mustard = 0xa8862c,
  bone = 0x4a4d50,
  old = 0x5e5a50,
  pearl = trims.pearl,
  lamp = 0xffd08a,
  sick = 0xb6f23a,
  drums = 0x9fb2c4;

const core = body([[120, 27, 25, -29, -2], [806, 27, 25, -29, -2]], 2.4);
const back = body([[120, 48, 45, -30, -6], [806, 48, 45, -30, -6]], 2.3);

// The bays. The legs of a side reach up and down by turns: 60 + 31 is 91, and so
// is 122 - 31, so the two rows share the space between them.
const turn = Math.PI / 180,
  floor = 200,
  room = { fore: 240, aft: 226, floor, lean: 31 * turn, reach: 60 };
const raised = (i: number, side: number) => (i + (side > 0 ? 0 : 1)) % 2 === 1;
const angleOf = (i: number, side: number) => (raised(i, side) ? 60 : 122) * turn;
const nth = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];
const berths = [1, -1].flatMap((side) =>
  nth.map((name, i) => ({
    i,
    side,
    bay: bayAt(`bay-${i + 1 + (side > 0 ? 0 : count)}`, `${name} segment, ${side > 0 ? 'port' : 'starboard'}`, metres, middle(i), side * angleOf(i, side), room),
  })),
);
// Which legs of today still have a clamp that works, by segment.
const whole = [[1, 5], [3]];
const works_ = ({ i, side }: { i: number; side: number }) => whole[side > 0 ? 0 : 1].includes(i);

// What became of each plate: crown, then shoulder and skirt to port and to
// starboard. 0 is her own paint, 1 to 3 are plates from other ships, 4 is gone.
const fate = [
  [0, 0, 1, 0, 0],
  [2, 0, 0, 4, 2],
  [0, 4, 4, 0, 1],
  [3, 0, 2, 0, 0],
  [4, 0, 0, 3, 4],
  [0, 1, 4, 0, 0],
  [0, 0, 0, 2, 3],
];
const paint = [sea, rust, primer, mustard];

function segment(b: HullBuilder, i: number, fresh: boolean) {
  const s = start(i),
    end = s + pitch;
  // Ribs and stringers, which show wherever a plate is missing.
  for (const r of [s + 3, s + pitch / 2, end - 5])
    for (const side of [-1, 1])
      tube(b, Array.from({ length: 9 }, (_, k) => over(back, r, side * lerp(0, 1.72, k / 8), -2.5)), 1.7, old, { n: 4 });
  for (const u of [0.5, 1.1]) for (const side of [-1, 1]) tube(b, [over(back, s, side * u, -3), over(back, end - 3, side * u, -3)], 1.2, bone, { n: 4 });
  const cells: [number, number][] = [[-0.34, 0.34], [0.37, 1.0], [1.03, 1.74], [-1.0, -0.37], [-1.74, -1.03]];
  for (const [k, [u0, u1]] of cells.entries()) {
    const f = fresh ? 0 : fate[i][k];
    if (f === 4) continue;
    const turn = fresh || f === 0 ? 0 : ((i * 3 + k * 5) % 5) - 2;
    // A plate from another ship never quite fits.
    lay(b, back, (t, v) => [lerp(s - 2 + turn * v, end + 4 - turn * (1 - v), t), lerp(u0, u1, v)], paint[f], {
      lift: (t) => (f ? 2.6 : 1.4) + 3.6 * t, thick: 3, n: 4, m: 4, rim: fresh ? trims.scarlet : f ? bone : 0x2c4d43,
    });
    if (f && k) for (const t of [0.1, 0.9]) for (const v of [0.12, 0.88]) block(b, back, lerp(s, end, t), lerp(u0, u1, v), [4.5, 3.4, 5 + 3 * t], bone);
    const skin = (sx: number, u: number) => over(back, sx, u, (f ? 2.6 : 1.4) + (3.6 * (sx - s)) / pitch);
    // Fittings of a known size tell the eye how big she is: decks of windows,
    // hatches, vents, a boat bay. Many of the lamps have burnt out.
    if (k === 0) {
      for (let q = 0; q < 3; q++) block(b, skin, s + 16 + q * 27, 0, [15, 8, 0.7], fresh ? 0x4f8573 : [bone, old, primer][(i + q) % 3], { taper: 0.9 });
      const bay = fresh || i % 3 === 2;
      block(b, (sx, u) => over(back, sx, u, (f ? 3.2 : 2) + (3.6 * (sx - s)) / pitch), s + 43, 0, [8, 4.6, 0.4], bay ? lamp : cavity, { glow: bay ? 1.1 : 0, taper: 1 });
      for (const side of [-1, 1]) for (let q = 0; q < 7; q++) block(b, skin, s + 9 + q * 12, side * 0.27, [q % 2 ? 3 : 5.4, 2, 1], q % 3 ? bone : joint, { taper: 0.8 });
      continue;
    }
    const shoulder = k % 2 === 1;
    for (const [n, v] of (shoulder ? [0.3, 0.345, 0.5, 0.545, 0.7, 0.745] : [0.2, 0.245, 0.4, 0.445, 0.6, 0.645, 0.8]).entries())
      glints(b, skin, [s + 7, end - 7], lerp(u0, u1, v), 34 + (n % 3) * 3, [1.1, 0.62], lamp, { seed: i * 9 + k * 5 + n, dark: fresh ? 0.22 : 0.68 });
    for (let q = 0; q < 6; q++) block(b, skin, s + 12 + q * 14, lerp(u0, u1, shoulder ? 0.62 : 0.52), [q % 3 ? 2.2 : 5, 2, 0.9], !fresh && (q + i) % 4 === 0 ? rust : joint, { taper: 0.8 });
    // Gills on the shoulder. Only some of the old ones still glow.
    if (shoulder) for (let q = 0; q < 6; q++) lay(b, back, patchOf(s + 62 + q * 3.6, s + 64 + q * 3.6, lerp(u0, u1, 0.1), lerp(u0, u1, 0.24)), fresh || (q + i + k) % 3 === 0 ? jade : cavity, { lift: (f ? 2.6 : 1.4) + (3.6 * (62 + q * 3.6)) / pitch + 0.5, thick: 0.8, n: 1, m: 1, rim: bone, glow: fresh || (q + i + k) % 3 === 0 ? 0.9 : 0 });
  }
  works(b, core, [s, end - 4], [-1.5, 1.5], 14, 6, [old, bone, joint, hide], i + 3);
  for (const side of [-1, 1]) works(b, core, [s, end - 4], [side * 1.8, side * 2.9], 26, 3.4, [old, bone, joint, hide], i * 3 + side + 30);
  // The joint between two segments.
  hoop(b, s - 2, 0, -2, 31, 2.6, fresh ? jade : bone, { steps: 24, n: 5, glow: fresh ? 1 : 0 });
}

// A leg with its saddle, or what is left of it.
function berth(b: HullBuilder, { bay, i, side }: (typeof berths)[number], fresh: boolean) {
  const alive = fresh || works_({ i, side }),
    up = raised(i, side);
  const paints: Paints = {
    shell: fresh ? sea : [old, primer, sea][i % 3], crest: fresh ? 0x4f8573 : bone, paint: fresh ? husk : old, metal: joint, dark: cavity, trim: fresh ? trims.scarlet : alive ? mustard : bone, lit: spark, lamp,
  };
  limb(b, middle(i), side, {
    ...paints, r: 4.4, rake: 6, hip: up ? [27, -4] : [26, -13], knee: up ? [65, -2] : [63, -9], heel: heelOf(metres, angleOf(i, side), floor),
    torn: alive ? undefined : (i * 2 + (side > 0 ? 1 : 0)) % 3 ? 'heel' : 'knee',
  });
  if (alive) saddle(b, bay, metres, { ...paints, long: 92, wide: 24, pips: i + 1, flip: side < 0, worn: !fresh, seed: i * 2 + side });
}

// A cargo container, 200 metres of her, with a collar like that of a ship. Drawn
// in metres from the face of the clamp: ribbed walls, a frame round each end,
// doors and a row of lamps.
function container(b: HullBuilder, bay: Bay, hue: number, dark: number) {
  const one = new HullBuilder(),
    [l, w, h] = [102, 32, 64],
    foot = 6;
  const box = (x0: number, x1: number, y: number, half: number, z0: number, z1: number, paint: number, glow = 0) => one.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 2 * half, z1 - z0, paint, glow);
  box(-l + 3, l - 3, 0, w - 1.6, foot + 1.6, foot + h - 1.6, hue);
  for (let k = 0; k < 17; k++) box(-l + 13 + k * 11, -l + 16.4 + k * 11, 0, w, foot, foot + h, k % 8 === 0 ? pearl : hue);
  for (const d of [-1, 1]) {
    const x = d * (l - 3);
    // The frame: posts, beams and the castings at the corners.
    for (const s of [-1, 1]) {
      box(x - 4, x + 4, s * w, 2.6, foot - 1, foot + h + 1, dark);
      for (const z of [foot, foot + h]) box(x - 5, x + 5, s * w, 3.8, z - 4, z + 4, joint);
      for (const z of [foot, foot + h]) knob(one, [500 - (x + d * 5) / U, (s * w) / U, z / U], 1.7 / U, z > foot ? 0xff5a3a : 0xffe08a, 1.8, 5);
      // Doors at both ends, with bars.
      box(x + d * 3, x + d * 3.6, s * 13.6, 12.6, foot + 4, foot + h - 4, pearl);
      for (const y of [8, 19]) box(x + d * 3.6, x + d * 4.4, s * y, 0.6, foot + 6, foot + h - 6, dark);
    }
    for (const z of [foot, foot + h]) box(x - 4, x + 4, 0, w, z - 2.4, z + 2.4, dark);
  }
  for (const s of [-1, 1]) for (const z of [foot, foot + h]) box(-l, l, s * w, 1.7, z - 1.7, z + 1.7, dark);
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) box(-88 + k * 22, -85.4 + k * 22, s * (w + 0.5), 0.3, foot + 7, foot + 8.6, lamp, 1.6);
  // The saddle plate, with the collar.
  box(-26, 26, 0, 15, foot - 3, foot, joint);
  post(one, (x, y, z) => [x, y, z], [[foot - 1, 11.6], [1, 10], [0.1, 9.6], [0.1, 7.4, dark], [1.4, 7], [1.4, 0]], joint, { n: 20 });
  b.graft(one, standing(bay, metres));
}

const headKnots = [
  [70, 15, 8, -20, -5],
  [84, 32, 24, -32, -5],
  [108, 43, 36, -38, -5],
  [134, 38, 32, -36, -4],
  [146, 28, 26, -30, -3],
];
function head(b: HullBuilder, fresh: boolean): Vec3[] {
  const skull = body(headKnots, 2.2);
  wrap(b, skull, run(headKnots, 10), 26, (s, u) => (Math.abs(u) > 1.9 ? old : !fresh && u > 0.3 && s > 104 ? primer : sea), { cap: bone });
  const brow = shield(b, { from: 88, to: 150, half: 50, height: 47, z: -8, thick: 3, stations: 7, paint: sea, trim: fresh ? trims.scarlet : 0x2c4d43, under: hide, margin: 0.05, tilt: 0.05, outline: [[0, 0.62, 0.62, 0.1], [0.2, 0.86, 0.88, 0.04], [0.55, 1, 1, 0], [1, 1.02, 0.98, 0]] });
  // The snout, and through it the one maser cannon that still fires.
  const nose = curve([[84, 0, -8], [56, 0, -9], [28, 0, -13], [12, 0, -17]], 5);
  tube(b, nose, [19, 14.5, 12, 11, 13], fresh ? sea : rust, { n: 14 });
  for (const [k, r] of [[4, 15], [9, 12.6]] as const) hoop(b, nose[k][0], 0, nose[k][2], r, 1.6, fresh ? trims.scarlet : bone, { steps: 18, n: 5 });
  const bore = barrel(b, 16, 0, -17, 5.4, 16, joint, { lit: spark, n: 12 });
  // The painted face of a die: five for luck, touched up every year.
  for (const [s, u] of [[104, -0.24], [104, 0.24], [120, 0], [136, -0.21], [136, 0.21]]) block(b, (sx, v) => brow.point(1, brow.t(sx), v), s, u, [8.5, 8.5, 1.3], pearl, { glow: 0.35, taper: 0.9 });
  for (const side of [-1, 1]) {
    const eye = body([[80, 5, 6, -6, 0], [85, 13, 14, -14, 0], [96, 17, 18, -18, 0], [108, 13, 14, -14, 0], [113, 5, 6, -6, 0]], 2);
    const place = (s: number, u: number): P3 => {
      const p = eye(s, u);
      return [p[0], p[1] + side * 34, p[2] - 5];
    };
    // The starboard eye went dark long ago and is boarded up.
    const blind = !fresh && side < 0;
    const lit = (s: number, u: number) => !blind && (Math.floor(s / 3) + Math.floor((u + 7) * 2.6)) % 3 === 0;
    wrap(b, place, run([[80, 0], [85, 0], [96, 0], [108, 0], [113, 0]], 3.6), 18, (s, u) => (lit(s, u) ? lamp : 0x24383a), { glow: (s, u) => (lit(s, u) ? 1.4 : 0) });
    if (blind) {
      for (const [k, z] of [-13, -4, 6].entries()) placed(b, (c) => slab(c, 484, 516, 0, 3, -3.4, 3.4, [primer, mustard, rust][k], { round: 0.6 }), [96 + k, side * 52.4 + k * 0.6, z], { pitch: (k - 1) * 0.16 });
    }
    // Elbowed feelers on the snout. One is a stump with its wire showing.
    const feeler: P3[] = [[46, side * 12, -4], [38, side * 40, 14], [22, side * 50, 40], [58, side * 47, 92], [168, side * 44, 118]];
    if (blind) {
      tube(b, feeler.slice(0, 2), [2.4, 2], joint, { n: 6 });
      tube(b, curve([[40, -44, 14], [34, -49, 12], [38, -51, 4]], 3), 0.6, mustard, { n: 4 });
    } else {
      tube(b, curve(feeler, 5), [2.4, 2.2, 1.8, 1.4, 0.8], joint, { n: 6 });
      knob(b, feeler[2], 3.6, mustard, 0.2, 7);
      knob(b, feeler[4], 2.6, 0xff5a3a, 1.8, 6);
    }
  }
  return [bore];
}

// The sensor dish, clean and expensive, on a mast bolted over the crown.
function dish(b: HullBuilder) {
  truss(b, 246, 262, 0, 58, 18, 26, 2, joint, { thick: 1.4, brace: pearl });
  for (const y of [-9, 9]) tube(b, [[246, y, 71], [262, y * 0.4, 96]], 1.8, pearl, { n: 5 });
  placed(
    b,
    (c) => {
      const cup = (r: number, h: number): P3[] => Array.from({ length: 33 }, (_, i) => [500 + r * Math.cos((i * Math.PI) / 16), r * Math.sin((i * Math.PI) / 16), h]);
      const rows = (list: [number, number][]) => list.map(([r, h]) => cup(r, h).map(spot));
      const bowl: [number, number][] = [[8, 0], [22, 2], [38, 7.6], [50, 14], [58, 19.6]];
      c.shell(rows(bowl), (j, i) => (i % 4 === 0 && j ? 0xb9c4d0 : pearl), { open: true, glow: 0.06 });
      c.patch(rows([[58, 19.6], [59.6, 19.6], [59.6, 17.4], [50, 11], [38, 4.6], [22, -1.6], [10, -6]]), 0xaab6c4);
      c.patch(rows([[58.2, 20.1], [59.4, 20.1]]), 0x2f9bff, 1.2);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4,
          [ca, sa] = [Math.cos(a), Math.sin(a)];
        tube(c, [[500 + 56 * ca, 56 * sa, 16], [500 + 30 * ca, 30 * sa, 1], [500 + 9 * ca, 9 * sa, -6]], 1.1, joint, { n: 4 });
        if (k % 2) tube(c, [[500 + 50 * ca, 50 * sa, 14], [500 + 5 * ca, 5 * sa, 46]], 0.9, joint, { n: 4 });
      }
      c.patch(rows([[0.1, 40], [6, 42], [7, 47], [4, 51], [0.1, 52]]), 0x2f9bff, 0.7);
      knob(c, [500, 0, -8], 10, joint, 0, 10);
    },
    [256, 0, 100],
    { pitch: -0.62, scale: 0.8 },
  );
}

const reactors: [number, number, number, number][] = [
  [860, 0, 50, 27],
  [860, 46, -26, 27],
  [860, -46, -26, 27],
  [866, 45, 28, 17],
  [866, -45, 28, 17],
];
function engine(b: HullBuilder, fresh: boolean) {
  const trunk = body([[800, 27, 25, -29, -2], [826, 21, 20, -23, -2], [890, 24, 23, -26, -2]], 2);
  wrap(b, trunk, [800, 813, 826, 858, 890], 20, bone, { ends: false });
  works(b, trunk, [804, 888], [-3.1, 3.1], 40, 7, [old, bone, joint, hide], 77);
  for (const [k, [s, y, z, r]] of reactors.entries()) {
    const live = fresh || k === 1,
      d = Math.hypot(y, z + 2),
      out: P3 = [0, y / d, (z + 2) / d];
    // The bay: a cage of hoops on arms from the trunk.
    for (const e of [-0.72, 0.72]) hoop(b, s + r * e, y, z, r * 0.92, 2, fresh ? joint : old, { steps: 20, n: 5 });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      // A dead bay has lost some of its bars.
      if (!live && (i + k) % 3 === 0) continue;
      tube(b, [-0.72, 0, 0.72].map((e): P3 => [s + r * e, y + r * (e ? 0.94 : 1.12) * Math.cos(a), z + r * (e ? 0.94 : 1.12) * Math.sin(a)]), 1.7, fresh ? joint : old, { n: 5 });
    }
    for (const e of [-0.5, 0.5]) tube(b, [[s + r * e, y * 0.2, z * 0.2 - 1], [s + r * e, y - out[1] * r * 0.8, z - out[2] * r * 0.8]], 4, joint, { n: 6 });
    if (live) {
      const hot = fresh ? jade : sick;
      ball(b, s, y, z, r * 0.8, fresh ? 0x1b8f62 : 0x3c6b2c, { n: 20, glow: 0.3 });
      for (const e of [-0.4, 0, 0.4]) hoop(b, s + r * e, y, z, r * Math.sqrt(0.66 - e * e), 1.6, hot, { steps: 20, n: 4, glow: 1.5 });
      if (!fresh) {
        // The leak: cracks that let the light out, and what was used to stop it.
        const globe = body([[s - r, 0.1, 0.1, -0.1, 0], [s - r * 0.6, r * 0.66, r * 0.66, -r * 0.66, 0], [s, r * 0.83, r * 0.83, -r * 0.83, 0], [s + r * 0.6, r * 0.66, r * 0.66, -r * 0.66, 0], [s + r, 0.1, 0.1, -0.1, 0]]);
        const shifted = (sx: number, u: number): P3 => {
          const p = globe(sx, u);
          return [p[0], p[1] + y, p[2] + z];
        };
        for (const [s0, u0] of [[-0.5, 1.2], [0.2, 2.1], [-0.1, 0.6]]) tube(b, [0, 1, 2, 3].map((j) => shifted(s + r * (s0 + j * 0.13), u0 + (j % 2) * 0.24)), 0.9, 0xf0ffb0, { n: 4, glow: 2 });
        for (const [s0, u0, hue] of [[-0.25, 1.7, primer], [0.32, 1.3, mustard], [0.05, 2.7, rust]]) block(b, shifted, s + r * s0, u0, [11, 9, 2], hue);
      }
    } else {
      // Empty: the socket, blind flanges and pipes cut short.
      turned(b, y - out[1] * r * 0.62, z - out[2] * r * 0.62, [[s - r * 0.5, 5], [s - r * 0.46, r * 0.32], [s + r * 0.46, r * 0.32], [s + r * 0.5, 5]], hide, { n: 12, cap: cavity });
      const roll = dice(k + 5);
      for (let i = 0; i < 5; i++) {
        const e = lerp(-0.5, 0.5, roll()),
          a = (roll() - 0.5) * 1.5,
          far = r * (0.1 + 0.55 * roll());
        tube(b, [[s + r * e, y - out[1] * r * 0.5, z - out[2] * r * 0.5], [s + r * (e + 0.1), y - out[1] * r * 0.2 + a * 6, z - out[2] * r * 0.2], [s + r * (e + 0.25 * roll()), y - out[1] * (r * 0.2 - far) + a * 12, z - out[2] * (r * 0.2 - far)]], 1.4, i % 2 ? mustard : joint, { n: 4, cap: cavity });
      }
    }
  }
  // The thrust block and its drives.
  const mass = body([[884, 44, 42, -46, -2], [896, 64, 58, -62, -2], [950, 66, 58, -64, -2], [966, 58, 50, -56, -2]], 3.2);
  wrap(b, mass, [884, 890, 896, 914, 932, 950, 966], 28, (s, u) => (fresh ? sea : s > 914 && u > 0.6 && u < 2.1 ? primer : Math.abs(u) > 2.2 ? old : u < -1.2 && s < 930 ? rust : sea), { cap: cavity });
  for (const side of [-1, 1]) {
    lay(b, mass, patchOf(900, 946, side * 0.2, side * 0.72, 4), fresh ? sea : side > 0 ? mustard : sea, { lift: 3, thick: 4, n: 3, m: 4, rim: bone });
    lay(b, mass, patchOf(900, 946, side * 1.3, side * 1.86, 4), fresh ? sea : old, { lift: 3, thick: 4, n: 3, m: 4, rim: bone });
    for (const u of [0.92, 0.95, 1.05, 1.08, 1.98, 2.01, 2.11, 2.14]) glints(b, mass, [898, 950], side * u, 32, [1.1, 0.62], lamp, { seed: 60 + u * 9 + side, dark: fresh ? 0.15 : 0.6 });
    works(b, mass, [898, 948], [side * 2.3, side * 3.0], 9, 8, [old, joint, bone], 41 + side);
  }
  const dead = 0x12151a;
  for (const [s, y, z, r, on] of [[1000, 0, -2, 27, true], [992, 40, -2, 19, false], [988, 19, 36, 12, true], [988, 19, -41, 12, false]] as const)
    for (const side of y ? [-1, 1] : [1]) {
      const lit = fresh || on;
      band(b, side * y, z, [[954, r * 1.26], [968, r * 1.2], [s - r * 0.5, r * 1.08], [s - r * 0.44, r * 0.98]], old, { n: 18 });
      if (lit) bell(b, s, side * y, z, r, r * 1.4, joint, jade, mint, { n: 20 });
      else {
        // A cold bell, with a plug in its throat.
        band(b, side * y, z, [[s - r * 1.2, r * 0.8], [s - r * 0.2, r], [s, r * 0.97], [s, r * 0.84], [s - r * 0.5, r * 0.72]], bone, { n: 20 });
        turned(b, side * y, z, [[s - r * 0.56, r * 0.74], [s - r * 0.5, r * 0.7]], dead, { n: 14 });
        for (const a of [0.7, -0.7]) tube(b, [-1, 1].map((e): P3 => [s - r * 0.46, side * y + e * r * 0.66 * Math.cos(a), z + e * r * 0.66 * Math.sin(a)]), 1.3, mustard, { n: 4 });
      }
    }
  // Radiators above and below, with cells missing.
  for (const [sign, tall] of [[1, 5], [-1, 3]])
    for (let j = 0; j < tall; j++) {
      const z = sign * (57 + j * 13);
      tube(b, [[898 + j * 5, 0, z], [956 + j * 6, 0, z]], 1.5, joint, { n: 5 });
      for (let i = 0; i < 4; i++) {
        if (j === tall - 1 || (!fresh && [2, 5, 7, 11, 13].includes(j * 4 + i + (sign < 0 ? 3 : 0)))) continue;
        const s = 899 + j * 5.5 + i * 14.4;
        slab(b, s, s + 13, 0, 1.8, Math.min(z, z + sign * 12), Math.max(z, z + sign * 12), !fresh && (i + j) % 4 === 1 ? primer : 0x5a3a34, { round: 0.6, glow: (i + j) % 3 ? 0 : 0.35 });
      }
      if (j === 0) for (const s of [898, 956]) tube(b, [[s, 0, sign * 50], [s + (tall - 1) * (s > 900 ? 6 : 5), 0, sign * (57 + (tall - 1) * 13)]], 1.9, joint, { n: 5 });
    }
}

// Strings of coloured lamps from mast to mast. Somebody loves this ship.
function festoon(b: HullBuilder) {
  const masts = [150, 330, 420, 512, 606, 700, 790];
  const hues = [0xff5a4a, 0xffc24a, 0x6fe08a, 0x5ab4ff, 0xff8adf];
  for (const s of masts) tube(b, [[s, 0, 40], [s, 0, 66]], [1.3, 0.8], joint, { n: 4 });
  for (let i = 0; i + 1 < masts.length; i++) {
    if (i === 0) continue;
    const [a, c] = [masts[i], masts[i + 1]];
    const line = Array.from({ length: 9 }, (_, j): P3 => [lerp(a, c, j / 8), 0, 66 - 9 * (1 - ((j - 4) / 4) ** 2)]);
    tube(b, line, 0.35, bone, { n: 3 });
    for (let j = 1; j < 8; j++) knob(b, [line[j][0], 0, line[j][2] - 1.6], 1.5, hues[(i * 7 + j) % 5], 1.9, 5);
  }
}

function build(fresh: boolean) {
  const b = new HullBuilder();
  const bores = head(b, fresh);
  wrap(b, core, [122, 460, 806], 24, (_, u) => (Math.abs(u) > 2 ? 0x34383c : bone), { ends: false });
  for (let i = 0; i < count; i++) segment(b, i, fresh);
  for (const one of berths) berth(b, one, fresh);
  engine(b, fresh);
  // A few mismatched turrets for the look of the thing.
  for (const [i, side, hue] of [[0, 1, sea], [0, -1, rust], [3, 1, primer], [3, -1, sea], [6, 1, sea], [6, -1, mustard]] as const) {
    if (!fresh && fate[i][side > 0 ? 1 : 3] === 4) continue;
    const p = over(back, start(i) + 60, side * 0.62, 4);
    domeTurret(b, p, 6.5, { normal: [side * 0.5, 0.86], paint: fresh ? sea : hue, trim: fresh ? trims.scarlet : bone, reach: 1.5 });
  }
  if (fresh) for (const side of [-1, 1]) turned(b, side * 13, -30, [[88, 4], [84, 6], [60, 6], [58, 3.4], [24, 3.4]], joint, { n: 10, cap: cavity });
  else {
    dish(b);
    festoon(b);
    for (const [k, { bay }] of berths.filter(works_).entries()) container(b, bay, [0xff7a1e, 0xffd02e, 0x2a90ff][k], [0x7d3a10, 0x6e5a12, 0x173f73][k]);
    // Ruhar fuel cells, lashed under the belly: rows of blue-grey drums.
    for (const s of [530, 562, 594])
      for (const y of [-15, 0, 15]) {
        turned(b, y, -40 + Math.abs(y) * 0.14, [[s, 4], [s + 1.6, 6.9], [s + 25, 6.9], [s + 27, 4]], drums, { n: 10 });
        hoop(b, s + 8, y, -40 + Math.abs(y) * 0.14, 7, 0.9, y ? bone : 0x5ab4ff, { steps: 12, n: 4, glow: y ? 0 : 0.6 });
      }
    for (const s of [540, 572, 604]) tube(b, [[s, -25, -24], [s, -23, -47], [s, 0, -49], [s, 23, -47], [s, 25, -24]], 1, mustard, { n: 4 });
  }
  return finish(b, bores);
}

// As she was built she took fourteen ships of the smaller classes.
const docked = ['ruhar-frigate', 'jeraptha-light-cruiser', 'jeraptha-destroyer', 'ruhar-light-cruiser', 'jeraptha-frigate', 'jeraptha-light-cruiser', 'ruhar-destroyer', 'jeraptha-light-cruiser', 'jeraptha-frigate', 'ruhar-light-cruiser', 'ruhar-destroyer', 'jeraptha-destroyer', 'ruhar-frigate', 'jeraptha-destroyer'];

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 1.35, plates: [5.5, 2.6], gloss: 0.55, sheen: 0x7fa890 },
  glow: jade,
  drives: [
    [0, -2 * U, 36, -200],
    [19 * U, 36 * U, 16, at(988)],
  ],
  close: [
    { label: 'Snout and dish', pose: [at(150), 0, 14, 0.85, 1.15, 200] },
    { label: 'Reactor bays', pose: [at(860), 12, 0, 2.5, 1.35, 150] },
  ],
  guns: { name: 'Maser cannon', bolt: 'pulse', color: 0x9dff7a, volleys: 2, gap: 1.2 },
  still: 'As she is now',
  bays: berths.filter(works_).map(({ bay }) => ({ ...bay, load: 'a cargo container' })),
  clamp: clampFor(metres, { reach: 60, stages: 3, mast: [13, 9.4], paint: old, metal: joint, dark: cavity, lit: spark, lamp }),
  states: [
    {
      id: 'built',
      label: 'As she was built',
      geometry: () => build(true),
      bays: berths.map(({ bay }) => bay),
      docked: Object.fromEntries(docked.map((ship, k) => [berths[k].bay.id, ship])),
    },
  ],
};
