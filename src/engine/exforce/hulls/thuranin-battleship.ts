import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, ball, both, ease, finish, spot, tube, type P2, type P3 } from '../parts';
import { block, cylinder, drum, garland, head, mark, number, paints, panel, seat, spun, strut, turnTo, turnedFace } from '../kit-thuranin';
import { casing, dock, fitting, gimbal, machinery, over, radiator, railgun, sentry, terrace, trenched, warDrive, type Fitting } from '../kit-thuranin-war';

// The Thuranin battleship: four long drums round a core, like the chambers of
// a revolver, with the sealed head in front of them. Each drum is a railgun
// from end to end, with a red drive behind it. Missiles stand in the gaps.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, lamp, cold } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2,
  // The way out from the core, in the frame a chamber is drawn in.
  out = Math.PI / 4;
const metres = 780,
  m = 1000 / metres;
// Half the distance between two drums.
const off = 57;
// The drum: a sharp shoulder, a slow swell and a waist where its coils show.
const jacket = [
  [184, 23],
  [192, 33],
  [206, 41],
  [226, 46],
  [262, 48.6],
  [340, 50],
  [560, 50],
  [660, 48.6],
  [716, 46],
];
const girth = (s: number) => ease(jacket, s)[1];
const shell = turnedFace(jacket.map(([s, r]) => [s, r - 2.2]));
// The slot along the outer side of a drum, where the gun shows.
const slot = { a: out, half: 7.4, deep: 12 };
const waist: P2 = [402, 456],
  yokes = [304, 616];
const still = new Matrix4();

// One chamber about its own line: gun, drum and drive. All of it is the same to
// both sides of the slot, so that port and starboard mirror.
function chamber(b: HullBuilder): Vec3[] {
  // The barrel runs past the head.
  const bore = railgun(b, 44, 190, 0, 0, 14.6, { coils: 5, n: 10 });
  spun(b, [[178, 19], [182, 25], [188, 25], [188, 20]], bone, { n: 20 });
  for (let i = 0; i < 6; i++) {
    const a = out + ((i + 0.5) * tau) / 6;
    strut(b, [150, 14 * Math.cos(a), 14 * Math.sin(a)], [194, 32 * Math.cos(a), 32 * Math.sin(a)], 2.2, i % 2 ? slate : bone, 6);
  }
  // The shoulder: ten leaves over a dark cone, and a ring of red behind them.
  spun(b, jacket.slice(0, 4).map(([s, r]) => [s, r - 2.2]), under, { n: 24 });
  for (let i = 0; i < 10; i++) {
    const a = out + (i * tau) / 10;
    panel(b, shell, 188, 222, a + 0.05, a + tau / 10 - 0.05, i % 5 === 2 ? slate : i % 5 === 1 || i % 5 === 3 ? pale : bone, { lift: 2, tilt: 1, ns: 2, na: 3, bevel: 1 });
  }
  garland(b, cylinder(girth(226) - 2), 226.4, 30, 1.6, 2.6, red, { glow: 1.3, skip: 5, h: 0.3 });

  // The drum fore and aft of the waist, under rows of plates.
  for (const [s0, s1] of [[230, waist[0]], [waist[1], 714]]) {
    trenched(b, jacket.map(([s, r]) => [s, r - 2.2]), s0, s1, [slot], { n: 20, step: 120 });
    spun(b, [[s0, girth(s0) - 16], [s0, girth(s0) - 2.2]], steel, { n: 20 });
    spun(b, [[s1, girth(s1) - 2.2], [s1, girth(s1) - 16]], steel, { n: 20 });
  }
  const rows: P2[] = [[230, 266], [268, yokes[0] - 1], [yokes[0] + 31, 369], [371, waist[0] - 1], [waist[1] + 1, 496], [498, 546], [548, yokes[1] - 1], [yokes[1] + 31, 680], [682, 713]];
  const fits: (Fitting | undefined)[] = ['hatch', undefined, 'vent', undefined, 'studs', 'cover', undefined, 'lamps', undefined, 'hatch', 'rungs'];
  rows.forEach(([s0, s1], row) => {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const wide = [0.5, 0.52, 0.56][i],
          near = 0.2 + [0, 0.52, 1.06][i];
        const [a0, a1] = [out + side * near, out + side * (near + wide)].toSorted((p, q) => p - q);
        panel(b, shell, s0 + 0.5, s1 - 0.5, a0, a1, [pale, bone, pale, slate, bone, pale, bone][(i * 2 + row) % 7], { lift: 2.2, ns: 1, na: i < 2 ? 3 : 2, bevel: 1 });
        const kind = fits[(i * 4 + row * 3) % fits.length];
        if (kind && i < 2 && !(row === 5 && i === 1)) fitting(b, over(shell, 2.2), s0 + (s1 - s0) * (0.3 + 0.1 * ((row + i) % 5)), (a0 + a1) / 2, m, kind);
      }
    if (row && row !== 4) garland(b, cylinder(girth(s0) - 2), s0 - 1, 24, 0.9, 1.2, lamp, { skip: 4, h: 0.3, from: out - 1.7, to: out + 1.7 });
  });
  number(b, over(shell, 2.2), 503, out - 0.72, '910027', 8, under, 0.3);

  // The gun in its slot: two rails, and coils that glow where they are hottest.
  turnTo(b, out, (b) => {
    for (const [s0, s1] of [[231, waist[0] - 1], [waist[1] + 1, 713]]) {
      for (const y of [-3.9, 3.9]) strut(b, [s0, y, girth(s0) - 9.6], [s1, y, girth(s1) - 9.6], 1.5, bone, 5);
      for (let s = s0 + 6, i = 0; s < s1 - 5; s += 11.4, i++) {
        const z = girth(s) - 14.4;
        block(b, s, s + 5.4, 0, 11.4, z, z + 9, i % 3 ? steel : slate, { bevel: 0 });
        if (i % 3 === 1) b.quad(spot([s + 6.4, -3.4, z + 4.8]), spot([s + 9.8, -3.4, z + 4.8]), spot([s + 9.8, 3.4, z + 4.8]), spot([s + 6.4, 3.4, z + 4.8]), red, 1.2);
      }
    }
  });

  // The waist: coil packs on a dark shaft, tied by longerons.
  spun(b, [[waist[0], 38], [waist[1], 38]], under, { n: 20 });
  for (let i = 0; i < 4; i++) {
    const s = waist[0] + 4.4 + i * 13;
    spun(b, [[s, 38], [s, 46.4], [s + 7.8, 46.4], [s + 7.8, 38]], i % 3 ? slate : steel, { n: 20 });
    if (i < 3) garland(b, cylinder(38), s + 10.4, 18, 2.2, 6, red, { glow: 1.1, h: 0.3 });
  }
  for (let i = 0; i < 8; i++) {
    const a = out + ((i + 0.5) * tau) / 8;
    strut(b, [waist[0] - 1, 47 * Math.cos(a), 47 * Math.sin(a)], [waist[1] + 1, 47 * Math.cos(a), 47 * Math.sin(a)], 1.7, i % 2 ? bone : sage, 5);
  }

  // The reactor behind the drum, in a cage, and then the drive.
  spun(b, [[712, 44], [716, 37, frame], [722, 34], [800, 34]], under, { n: 20 });
  for (let i = 0; i < 10; i++) {
    const a = out + ((i + 0.5) * tau) / 10;
    seat(b, (b) => {
      casing(b, [[718, 0, 39, 3.4, 5, 1], [800, 0, 39, 3.4, 5, 1]], i % 2 ? bone : slate, steel);
    }, { roll: a - up });
  }
  for (const s of [743, 769]) spun(b, [[s, 34], [s, 41.4], [s + 6, 41.4], [s + 6, 34]], steel, { n: 20 });
  for (const s of [733, 759, 786]) garland(b, cylinder(34), s, 20, 4, 3, red, { glow: 0.8, h: 0.3 });
  warDrive(b, 796, 1000, 0, 0, 45, { n: 22, petals: 8, rings: 3, m });
  return [bore];
}

// A yoke that holds the four drums: a bracket round each of them, and girders
// across the gaps from one to the next.
function yoke(b: HullBuilder, s: number, w: number) {
  const r = girth(s),
    n = 10;
  for (const [sy, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const place = (q: number, grow: number, t: number) => {
      const a = out + (t - 0.5) * 2.5;
      return spot([s + q, sy * (off + (r + grow) * Math.cos(a)), sz * (off + (r + grow) * Math.sin(a))]);
    };
    const line = (q: number, grow: number, t0 = 0, t1 = 1, k = n) => Array.from({ length: k + 1 }, (_, i) => place(q, grow, t0 + ((t1 - t0) * i) / k));
    b.patch([line(0, -3), line(0, 4)], steel);
    b.patch([line(0, 4), line(4, 7)], frame);
    b.patch([line(4, 7), line(w - 4, 7)], slate);
    b.patch([line(w - 4, 7), line(w, 4)], frame);
    b.patch([line(w, 4), line(w, -3)], steel);
    for (const t of [0, 1]) {
      b.quad(place(0, -3, t), place(0, 4, t), place(w, 4, t), place(w, -3, t), steel);
      b.quad(place(0, 4, t), place(4, 7, t), place(w - 4, 7, t), place(w, 4, t), steel);
    }
    // Shoes on the crown of the bracket, with bolts and lamps between them.
    for (let i = 0; i < 5; i++) {
      if (i === 2) continue;
      const [t0, t1] = [(i + 0.12) / 5, (i + 0.88) / 5];
      b.patch([line(6, 6.8, t0, t1, 2), line(7, 8.4, t0 + 0.006, t1 - 0.006, 2), line(w - 7, 8.4, t0 + 0.006, t1 - 0.006, 2), line(w - 6, 6.8, t0, t1, 2)], i % 4 ? pale : bone);
      for (const q of [1.6, w - 1.6])
        for (const t of [t0 + 0.02, t1 - 0.02]) {
          const g = 5.6;
          b.quad(place(q - 0.6, g, t - 0.004), place(q + 0.6, g, t - 0.004), place(q + 0.6, g, t + 0.004), place(q - 0.6, g, t + 0.004), lamp, 1.7);
        }
    }
  }
  for (let i = 0; i < 4; i++)
    turnTo(b, (i * tau) / 4, (b) => {
      // The girder lies low in the gap, so the back stays open for the clamp.
      for (const q of [1, w - 7]) casing(b, [[s + q, 0, 92, 31, 4, 1.4], [s + q + 6, 0, 92, 31, 4, 1.4]], q > 1 ? slate : bone);
      for (const y of [-19, -6.4, 6.4, 19]) strut(b, [s + 5, y, 92], [s + w - 5, y + (Math.abs(y) > 10 ? -Math.sign(y) * 9 : Math.sign(y) * 9), 92], 1.7, steel, 5);
      casing(b, [[s + 5, 0, 78, 12, 14, 3], [s + w - 5, 0, 78, 12, 14, 3]], frame);
      for (const e of [-1, 1]) strut(b, [s + w / 2, e * 10, 70], [s + w / 2, e * 27, 90], 2.6, slate, 6);
    });
}

// A rack of missiles: four doors abreast with a lit gangway down the middle.
function rack(b: HullBuilder, s0: number, s1: number, turn: number) {
  const top = 90;
  terrace(
    b,
    [[62, 0, 19.4], [86, 0, 19.4], [top, 2.4, 17.6]].map(([z, i, w]) => [spot([s0 + i, -w, z]), spot([s1 - i, -w, z]), spot([s1 - i, w, z]), spot([s0 + i, w, z])]),
    [frame, bone],
    slate,
  );
  const n = Math.floor((s1 - s0 - 6) / 7.6),
    pitch = (s1 - s0 - 6) / n;
  for (let i = 0; i < n; i++) {
    const s = s0 + 3 + (i + 0.5) * pitch;
    both((side) => {
      for (const j of [0, 1]) {
        const y = side * (5 + j * 7.7),
          tone = (i * 2 + j + turn) % 9 === 4 ? slate : (i + j) % 6 === 5 ? bone : pale;
        block(b, s - 3.2, s + 3.2, y, 6.6, top - 0.2, top + 1.5, steel, { bevel: 0, top: tone });
        if (j === i % 2) b.quad(spot([s + 1.4, y - 2.1, top + 1.62]), spot([s + 2.1, y - 2.1, top + 1.62]), spot([s + 2.1, y + 2.1, top + 1.62]), spot([s + 1.4, y + 2.1, top + 1.62]), frame);
      }
      if (i % 2) b.quad(spot([s - 0.6, side * 0.3, top + 0.2]), spot([s + 0.6, side * 0.3, top + 0.2]), spot([s + 0.6, side * 1.3, top + 0.2]), spot([s - 0.6, side * 1.3, top + 0.2]), i % 8 === 1 ? red : lamp, 1.7);
    });
  }
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  head(b, { k: 1.5, plain: true });
  drum(b, 154, 186, 55, { core: 28, plates: 10, n: 36, lamps: 30 });
  // The core that the drums turn round, seen in the gaps.
  spun(b, [[144, 34], [190, 34], [196, 44, frame], [226, 44], [230, 50, slate], [238, 50], [240, 42, under], [806, 42], [816, 34, frame], [846, 28], [850, 34, slate], [858, 34], [862, 24, frame], [884, 19], [890, 12, pit], [880, 0]], under, { n: 18 });
  garland(b, cylinder(44), 211, 30, 3, 4, lamp, { skip: 5, h: 0.4 });
  spun(b, [[886, 11], [884, 0]], red, { n: 16, glow: 0.9 });
  // One chamber is built once and turned to the other three places.
  const one = new HullBuilder(),
    bore = chamber(one);
  for (const [sy, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const roll = sy > 0 ? (sz > 0 ? 0 : -up) : sz > 0 ? up : Math.PI;
    muzzles.push(...seat(b, (b) => (b.graft(one, still), bore), { y: sy * off, z: sz * off, roll }));
  }
  for (const s of yokes) yoke(b, s, 30);

  // Racks of missiles fill the four gaps, with machinery before and behind.
  for (let i = 0; i < 4; i++)
    turnTo(b, (i * tau) / 4, (b) => {
      const back = i === 1;
      for (const [s0, s1] of back ? [[338, 398], [546, 610], [650, 710]] : i === 3 ? [[338, 398], [462, 520], [566, 610], [650, 710]] : [[338, 398], [462, 610], [650, 710]]) rack(b, s0, s1, i);
      machinery(b, 240, 302, 44, 82, 12, m * 2.2, i);
      machinery(b, 714, 806, 44, 78, 11, m * 2.8, i + 1);
      // Pipes over the waist.
      for (const [y, tint] of [[-10, sage], [-3, bone], [3, bone], [10, rust]] as const) strut(b, [394, y, 76], [468, y, 76], 2.2, tint, 6);
      for (const s of [410, 428, 446]) casing(b, [[s, 0, 74, 14, 2.6, 0], [s + 3, 0, 74, 14, 2.6, 0]], frame);
      // A radiator on edge between two drives.
      radiator(b, [[808, 0, 44], [832, 0, 98], [926, 0, 93], [946, 0, 44]], 1.6, 9, 0.5);
      strut(b, [830, 0, 98], [928, 0, 93], 2, bone, 6);
      for (const y of [-11, 11]) tube(b, [[800, y, 60], [826, y, 50], [850, y, 38], [872, y, 24]] as P3[], 2.2, rust, { n: 5 });
    });

  // The docking place lies on a bridge between the two upper drums.
  casing(b, [[456, 0, 88, 20, 10, 4], [466, 0, 91, 27, 13, 5], [534, 0, 91, 27, 13, 5], [544, 0, 88, 20, 10, 4]], (f) => (f === 4 ? slate : bone), slate);
  dock(b, 500, 105.4, metres, { long: 3.1, wide: 2.2, foot: 5, figure: '91' });
  both((side) => {
    for (const s of [474, 500, 526]) strut(b, [s, side * 25, 88], [s, side * 33, 82], 3, steel, 6);
  });
  // Under the keel the same place carries the listening gear.
  casing(b, [[520, 0, -84, 14, 10, 4], [530, 0, -92, 20, 14, 6], [560, 0, -92, 20, 14, 6], [568, 0, -86, 14, 10, 4]], (f) => (f === 0 ? pale : bone), slate);
  ball(b, 537, 0, -107, 7, pale, { n: 14 });
  both((side) => {
    ball(b, 552, side * 9, -105, 4, bone, { n: 10 });
    for (const y of [4, 13]) strut(b, [562, side * y, -104], [548, side * y * 1.6, -134 + y], 0.9, steel, 5, 0.25);
    // Point defence at the outer edge of each yoke.
    for (const z of [-1, 1])
      for (const s of yokes) seat(b, (b) => sentry(b, s + 15, girth(s) + 7.4, 6.6), { y: side * off, z: z * off, roll: Math.atan2(z, side) - up });
    // The two masers of the bow stand on arms in the shoulders of the neck.
    casing(b, [[196, side * 44, 0, 8, 8, 3], [206, side * 48, 0, 11, 12, 4], [232, side * 48, 0, 11, 12, 4], [240, side * 46, 0, 8, 9, 3]], slate);
    muzzles.push(...seat(b, (b) => [gimbal(b, 216, 58, 9)], { roll: -side * up }));
  });
  // Lights of place at the four corners of the stern.
  for (const y of [-1, 1]) for (const z of [-1, 1]) mark(b, cylinder(46, y * off, z * off), 806, Math.atan2(z, y), 3, 3, y > 0 ? red : cold, 1.7, -2.6);
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1, plates: [5.5, 2.8], gloss: 0.9, sheen: 0x5f8f98 },
  glow: red,
  drives: [
    [off * U, off * U, 45 * 1.5 * U, -200],
    [off * U, -off * U, 45 * 1.5 * U, -200],
  ],
  close: [
    { label: 'Railguns', pose: [128, 14, 8, 2.35, 1.2, 175] },
    { label: 'Missile racks', pose: [-5, 24, 26, 2.55, 0.8, 190] },
  ],
  guns: { name: 'Four heavy railguns', bolt: 'rail', color: 0xff8a5a },
};
