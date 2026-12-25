import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { clampFor, wedge, type Draw } from '../clamps';
import type { Bay } from '../docking';
import type { Halo, ShipModel } from '../model';
import {
  HullBuilder, U, at, ball, bell, both, curve, fillet, finish, hoop, maser, mirror, spot, strand, sweep, tube, turned,
  type P2, type P3,
} from '../parts';
import {
  amber, bark, bird, brown, bronze, candle, copper, coverts, fittings, hollow, horn, panel, pointed, quill,
  sand, skinned, slanted, sting, tan, umber, verdigris, whiteheat, type Skin,
} from '../kit-bosphuraq';

// The Bosphuraq star carrier: a roost. A hooked head full of lit decks, a keel
// three kilometres long like a great branch, and a fan of tail feathers over
// the drives. Warships settle on perches along the branch, feet first. Two
// great perches at each of four stations take a battlecruiser with her wings
// open, and two slim ones above and below take what is narrower.
//
// The books only say that she exists, so all of this is ours. Everything here
// is drawn in metres. `m` turns a metre into thousandths of her length.
const metres = 3800,
  m = 1000 / metres;
const scaled = (rows: number[][]) => rows.map((r) => r.map((v) => v * m));
const p3 = (s: number, y: number, z: number): P3 => [s * m, y * m, z * m];
const point = (s: number, y: number, z: number) => spot(p3(s, y, z));
const tau = 2 * Math.PI;
const jade = 0x59d8b4;

// ---- The stations, and the room at each of them.

// Behind the head and ahead of the tail nothing may stand further than this
// from the keel line on any of the four sides.
const floor = 110,
  clear = 14;
const stations = [850, 1610, 2370, 3130];
const order = ['First', 'Second', 'Third', 'Fourth'];
const quarters = [
  { name: 'port', out: [0, 1, 0] as Vec3, half: 390 },
  { name: 'starboard', out: [0, -1, 0] as Vec3, half: 390 },
  { name: 'above', out: [0, 0, 1] as Vec3, half: 105 },
  { name: 'below', out: [0, 0, -1] as Vec3, half: 105 },
];
const bays: Bay[] = stations.flatMap((s, i) =>
  quarters.map(({ name, out, half }, j): Bay => {
    const face = (floor + clear) * m * U;
    return {
      id: `bay-${i * 4 + j + 1}`,
      name: `${order[i]} perch, ${name}`,
      kind: 'clamp',
      at: [at(s * m), out[1] * face, out[2] * face],
      out,
      ahead: [1, 0, 0],
      room: { fore: 410, aft: 330, half, clear },
      reach: 72,
    };
  }),
);

// ---- The hull.

// Head, branch and rump are one skin: station, half beam, crown, bottom and the
// height of the widest line. The branch swells where the perches grow out of it.
const swell = stations.flatMap((s, i) => {
  const k = 1 + i * 0.04;
  return [
    [s - 130, 59 * k, 62 * k, -67 * k, 0],
    [s, 73 * k, 74 * k, -78 * k, 0],
    [s + 130, 59 * k, 62 * k, -67 * k, 0],
    ...(i < 3 ? [[s + 380, 51 * k, 55 * k, -60 * k, 0]] : []),
  ];
});
const body = scaled([
  [150, 44, 66, -40, 12],
  [190, 74, 102, -68, 16],
  [250, 102, 134, -90, 16],
  [320, 112, 140, -99, 12],
  [390, 106, 118, -97, 5],
  [440, 94, 97, -92, 1],
  [520, 72, 78, -80, 0],
  [600, 62, 67, -72, 0],
  ...swell,
  [3370, 74, 78, -84, 0],
  [3460, 90, 94, -98, 0],
  [3530, 122, 126, -124, -2],
  [3620, 132, 128, -132, -4],
  [3690, 116, 112, -120, -6],
  [3730, 98, 94, -104, -8],
  [3754, 76, 68, -86, -12],
]);
const hide = skinned(body, bird, 3, 0, 0, 3);

// The upper half of the beak hooks down over the chin.
const beak = scaled([
  [0, 2.5, -136, -154],
  [12, 9, -104, -160],
  [36, 21, -56, -138],
  [80, 37, 6, -92],
  [140, 57, 60, -54],
  [200, 82, 104, -38],
  [262, 98, 131, -34],
]);
const bill = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.55, bottom],
      [half, bottom + (top - bottom) * 0.3],
      [half * 0.74, bottom + (top - bottom) * 0.72],
      [half * 0.17, top],
    ]),
    3,
    2,
  );
const cere = skinned(beak, bill, 2, 0, 0, 1);
// The lower half stands open. The gap between them is the mouth of the hangar.
const chin = scaled([
  [84, 4, -126, -136],
  [100, 17, -112, -146],
  [150, 38, -93, -148],
  [220, 58, -84, -142],
  [300, 62, -76, -128],
  [370, 44, -70, -108],
  [420, 20, -70, -90],
]);
const jawbone = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.24, bottom],
      [half * 0.8, bottom + (top - bottom) * 0.36],
      [half, top - (top - bottom) * 0.2],
      [half * 0.7, top],
    ]),
    3,
    2,
  );
const throat = skinned(chin, jawbone, 2, 0, 0, 1.5);

// A turned part that stands out of a skin: rows of radius and height in metres.
type Row = [r: number, lift: number, paint?: number, glow?: number];
function boss(b: HullBuilder, skin: Skin, s: number, u: number, side: number, rows: Row[], n = 24) {
  const o = new Vector3(...skin(s * m, u, side)),
    normal = new Vector3(...skin(s * m, u, side, 1)).sub(o).normalize();
  const f = new Vector3(1, 0, 0).addScaledVector(normal, -normal.x).normalize(),
    v = new Vector3().crossVectors(normal, f);
  const ringed = rows.map(([r, lift]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * tau) / n;
      return o.clone().addScaledVector(normal, lift * m * U).addScaledVector(f, Math.cos(a) * r * m * U).addScaledVector(v, Math.sin(a) * r * m * U).toArray() as Vec3;
    }),
  );
  b.shell(ringed, (j) => rows[j][2] ?? copper, { glow: (j) => rows[j][3] ?? 0 });
}

// A row of windows in metres. The skin is only asked at every eighth pane, and
// the ones between stand in line: there are thousands of them.
function row(b: HullBuilder, skin: Skin, [s0, s1]: [number, number], u: number, high: number, o: { pitch?: number; lift?: number; skip?: number; tint?: number; band?: number } = {}) {
  const { pitch = 6, lift = 1.7, skip = 8, tint = amber, band } = o,
    count = Math.floor((s1 - s0) / pitch);
  for (const side of [-1, 1]) {
    if (band !== undefined) panel(b, skin, [(s0 - pitch) * m, (s1 + pitch) * m], [u - high * 1.1, u + high * 1.1], side, band, { lift: (lift - 1.2) * m, step: 20, cols: 1 });
    for (let j = 0; j < count; j += 8) {
      const end = Math.min(count, j + 8),
        [a, c] = [s0 + j * pitch, s0 + end * pitch];
      const edge = [u - high / 2, u + high / 2].map((v) => [skin(a * m, v, side, lift * m), skin(c * m, v, side, lift * m)]);
      const p = (k: number, i: number) => edge[k][0].map((v, q) => v + ((edge[k][1][q] - v) * (i - j)) / (end - j)) as Vec3;
      for (let i = j; i < end; i++) if (i % skip !== skip - 2) b.quad(p(0, i + 0.2), p(0, i + 0.78), p(1, i + 0.78), p(1, i + 0.2), i % 5 === 1 ? candle : tint, 1.6);
    }
  }
}
// A point defence gun that sits on the skin and points straight out of it.
function perched(b: HullBuilder, s: number, u: number, side: number, size: number, lift: number) {
  const o = new Vector3(...hide(s * m, u, side, lift)),
    n = new Vector3(...hide(s * m, u, side, lift + 1)).sub(o).setX(0).normalize();
  sting(b, [s * m, o.y / U, o.z / U], size, [n.y, n.z]);
}
// Many decks of windows, one row to a deck.
function decks(b: HullBuilder, skin: Skin, [s0, s1]: [number, number], [u0, u1]: [number, number], rows: number, o: { pitch?: number; taper?: number; high?: number } = {}) {
  const { pitch = 5.2, taper = 0, high = 0.5 } = o,
    step = (u1 - u0) / rows;
  for (const side of [-1, 1]) panel(b, skin, [s0 * m - 1, s1 * m + 1], [u0, u1], side, bark, { lift: 0.12, step: 9, aft: slanted(-taper * m), rim: bark });
  for (let i = 0; i < rows; i++)
    row(b, skin, [s0 + ((i * 7) % 3) * pitch, s1 - (taper * i) / rows], u0 + (i + 0.5) * step, step * high, { pitch, lift: 1.3, skip: 6 + ((i * 5) % 7) });
}

function head(b: HullBuilder, muzzles: Vec3[]) {
  sweep(b, beak, bill, horn, { step: 9, cap: bark });
  sweep(b, chin, jawbone, horn, { step: 12, cap: bark });
  both((side) => {
    // The beak: a ridge in plates, a pale cutting edge, a nostril, slits of light.
    for (const [s0, s1, paint] of [[40, 76, bark], [80, 128, umber], [132, 186, bark]] as const)
      panel(b, cere, [s0 * m, s1 * m], [2.1, 3.5], side, paint, { lift: [0.5, 1], rim: hollow, aft: slanted(3), step: 5 });
    panel(b, cere, [6 * m, 236 * m], [0.72, 1.02], side, tan, { lift: 0.4, rim: bark, cols: 1, step: 6 });
    panel(b, cere, [112 * m, 142 * m], [1.62, 1.98], side, hollow, { lift: 0.3, cols: 2, step: 4, fore: pointed(-3), aft: pointed(-2) });
    panel(b, cere, [106 * m, 112 * m], [1.5, 2.06], side, tan, { lift: 0.9, rim: bark, cols: 2, fore: pointed(-3), aft: pointed(-3) });
    for (let i = 0; i < 6; i++) panel(b, cere, [(54 + i * 8) * m, (57 + i * 8) * m], [1.24, 1.56 + i * 0.03], side, i % 2 ? amber : candle, { lift: 0.3, glow: 1.5, fore: slanted(1.6), aft: slanted(1.6), cols: 1 });
    // Cheek, crown and the heavy brow over the eye.
    panel(b, cere, [146 * m, 214 * m], [1.12, 1.56], side, brown, { lift: [0.5, 0.9], rim: bark, fore: slanted(-4), aft: slanted(6), step: 6 });
    panel(b, hide, [236 * m, 304 * m], [2.9, 3.62], side, bronze, { lift: [1, 1.5], rim: bark, fore: slanted(-8), aft: pointed(-4), step: 6, cols: 4 });
    panel(b, hide, [310 * m, 372 * m], [2.9, 3.62], side, brown, { lift: [0.8, 1.3], rim: bark, fore: pointed(-4), aft: pointed(-4), step: 6, cols: 4 });
    panel(b, hide, [208 * m, 330 * m], [2.62, 2.84], side, tan, { lift: [5, 1.4], rim: copper, aft: slanted(-8), fore: slanted(4), step: 6, cols: 2 });
    panel(b, hide, [214 * m, 268 * m], [3.7, 4.5], side, copper, { lift: 1.4, rim: bark, fore: slanted(3), cols: 1 });
    // The eye is the dome of flight control: an iris of light in a deep socket.
    boss(b, hide, 254, 2.34, side, [
      [30, -6, copper], [28, 4], [26, 6.5, tan], [24, 6.5, bark], [22.5, 1.5, bark], [21, 2.5, copper], [19.5, 3, amber, 1.1],
      [12.6, 6.6, bark], [11.6, 7.2, candle, 1.7], [10.6, 7.6, hollow], [6, 9, umber], [2.2, 9.8, candle, 1.8], [0, 10],
    ], 32);
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16,
        [c, d] = [Math.cos(a), Math.sin(a)];
      const spoke = (r: number, w: number, lift: number) => hide((254 + r * c - w * d) * m, 2.34 + (r * d + w * c) / 72, side, lift * m);
      b.quad(spoke(12.6, -0.5, 7.4), spoke(20.6, -0.8, 4), spoke(20.6, 0.8, 4), spoke(12.6, 0.5, 7.4), bark);
    }
    // The jaw: plates, and teeth of light along the lip.
    panel(b, throat, [110 * m, 210 * m], [0.5, 1.7], side, brown, { lift: 0.7, rim: bark, fore: slanted(-5), aft: slanted(-5), step: 6 });
    panel(b, throat, [216 * m, 296 * m], [0.5, 1.7], side, bronze, { lift: 0.7, rim: bark, fore: slanted(-5), aft: slanted(-5), step: 6 });
    panel(b, throat, [302 * m, 366 * m], [0.5, 1.7], side, brown, { lift: 0.7, rim: bark, fore: slanted(-5), aft: slanted(-5), step: 6 });
    panel(b, throat, [104 * m, 250 * m], [1.98, 2.2], side, tan, { lift: 0.4, rim: bark, cols: 1, step: 8 });
    // Two masers in the cheeks and two in the jaw.
    for (const [s, u] of [[196, 0.86], [178, 1.42]]) {
      const skin = s === 196 ? hide : throat;
      const [, y, z] = skin(s * m, u, side, 0.2),
        n = new Vector3(...skin(s * m, u, side, 1)).sub(new Vector3(...skin(s * m, u, side))).setX(0).normalize();
      muzzles.push(maser(b, s * m, y / U, z / U, 3.1, [n.y, n.z], bronze, bark, amber));
    }
  });
  // Crew decks: in front of the eye, behind it, and down the cheek.
  decks(b, cere, [168, 226], [1.64, 1.98], 6, { taper: -10 });
  decks(b, hide, [296, 428], [1.98, 2.56], 11, { taper: 34 });
  decks(b, hide, [236, 420], [1.42, 1.9], 9);
  row(b, throat, [130, 300], 1.84, 0.07, { pitch: 5.2, band: bark });
  row(b, throat, [140, 340], 0.36, 0.05, { pitch: 5.2, band: bark, skip: 9 });
  fittings(b, hide, [240 * m, 370 * m], [2.95, 3.5], m * 1.5, 9, 3, 1.4);
  fittings(b, throat, [130 * m, 350 * m], [0.7, 1.5], m * 1.5, 12, 6, 0.7);
  coverts(b, hide, [250 * m, 436 * m], [0.1, 1.36], 4, 42 * m, [bronze, brown, copper], { lift: 1.1 });
  coverts(b, hide, [374 * m, 440 * m], [2.62, 4.3], 5, 26 * m, [brown, bronze], { lift: 0.9 });

  // The hangar in the mouth: a dark hall with a lit floor and a row of lamps
  // that runs in. Dropships come and go between the halves of the beak.
  turned(b, 0, -76 * m, [[330 * m, 46 * m], [128 * m, 44 * m]], hollow, { n: 20, squash: 0.52 });
  both((side) => {
    for (let i = 0; i < 9; i++) {
      const s = 122 + i * 8.6;
      b.quad(point(s, side * 5, -91.5), point(s + 3.4, side * 5, -91.5), point(s + 3.4, side * 8, -91.5), point(s, side * 8, -91.5), i % 3 ? amber : candle, 1.9);
    }
    tube(b, [p3(126, side * 24, -84), p3(127, side * 35, -76), p3(128, side * 38, -66), p3(128, side * 24, -56), p3(128, 0, -53)], 1.6 * m, tan, { n: 6 });
    tube(b, [p3(126.4, side * 23, -83), p3(127.4, side * 33.4, -76), p3(128, side * 36, -66), p3(128, side * 23, -57.5), p3(128, 0, -54.8)], 0.8 * m, candle, { n: 5, glow: 1.7 });
  });

  // The crest: nine feathers that stand up and lean back, like the tail in small.
  for (let i = 8; i >= 0; i--) {
    const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1),
      a = k * 0.17,
      long = 270 - Math.abs(k) * 34,
      s = 262 + Math.abs(k) * 13;
    const out = (t: number): P3 => p3(s + 160 * t ** 1.7 * (1 - Math.abs(k) * 0.07), (18 * k) / 4 + Math.sin(a) * long * t, 126 - Math.abs(k) * 5 + Math.cos(a) * long * t);
    quill(b, [out(0), out(0.33), out(0.68), out(1)], [36 * m, 24 * m], 1.5, [-0.9, Math.cos(a), -Math.sin(a)], k % 2 ? brown : bronze, { tip: verdigris, shaft: tan, belly: copper, barbs: 9, twice: true, heat: i ? undefined : amber });
  }
  both((side) => {
    perched(b, 284, 3.3, side, 1.7, 1.2);
    perched(b, 396, 3.2, side, 1.7, 1);
    perched(b, 340, 0.7, side, 1.7, 1);
  });
}

// ---- The branch.

// A place on the skin by its angle round the keel line, so that a vine can
// cross from one side to the other.
const wound = (s: number, turn: number, lift: number): Vec3 => {
  const t = ((turn % 2) + 2) % 2;
  return t < 1 ? hide(s, -0.5 + 5 * t, 1, lift) : hide(s, -0.5 + 5 * (2 - t), -1, lift);
};

function branch(b: HullBuilder) {
  // Bark in long scales on the back and under the keel, windows between them.
  coverts(b, hide, [470 * m, 3440 * m], [3.0, 4.2], 2, 90 * m, [bronze, brown, bronze, copper], { lift: 1 });
  coverts(b, hide, [470 * m, 3440 * m], [-0.1, 1.0], 2, 90 * m, [brown, copper, bronze, brown], { lift: 1 });
  for (const [u, skip, tint] of [[1.28, 11, amber], [1.46, 7, amber], [2.38, 8, amber], [2.55, 13, amber]] as const)
    row(b, hide, [500 + u * 30, 3420 - u * 20], u, 0.056, { pitch: 6.4, band: bark, skip, tint });
  // The long walk: one tall row of panes from the head to the tail.
  row(b, hide, [480, 3440], 1.96, 0.1, { pitch: 9, band: copper, lift: 2.6, skip: 14, tint: candle });
  // Hatches, louvres and lockers on the scales, more of them near the stations.
  for (const [i, s] of stations.entries()) {
    fittings(b, hide, [(s - 190) * m, (s + 200) * m], [3.05, 3.7], m * 1.6, 9, i + 2, 0.9);
    fittings(b, hide, [(s - 190) * m, (s + 200) * m], [0.3, 0.9], m * 1.6, 7, i + 12, 0.9);
  }

  // Four vines wind round the branch, two each way: the mains for power and
  // fuel. They carry on the look of a thing that has grown.
  for (const way of [-1, 1])
    for (const start of [0.3, 1.3]) {
      const thick = start < 1 ? 6 : 4.6;
      const path = Array.from({ length: 104 }, (_, i): Vec3 => {
        const s = 430 + i * 29.4;
        return wound(s * m, way * (start + (s - 850) / 760 + 0.06 * Math.sin(s / 90)), thick * 0.35 * m);
      });
      strand(b, path, thick * m * U, start < 1 ? copper : umber, { n: 5 });
    }

  // Clutches of fuel eggs between the stations, four round the branch.
  for (const [i, s] of [1230, 1990, 2750].entries())
    for (const [ny, nz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]])
      for (const [ds, r] of [[-62, 20], [0, 25], [62, 20]]) {
        const [y, z] = [ny * (48 + i * 1.5 + r * 0.32), nz * (49 + i * 1.5 + r * 0.32)];
        // Blunt ahead, pointed aft, with a painted girdle and a filler cap.
        const egg = [[-1.06, 0.02], [-0.8, 0.6], [-0.4, 0.92], [0, 1.01], [0.02, 1.04], [0.17, 1.03], [0.6, 0.78], [1.05, 0.42], [1.32, 0.02]];
        const loops = egg.map(([t, q]) => Array.from({ length: 12 }, (_, k) => point(s + ds + t * r, y + q * r * Math.cos((k * tau) / 12), z + q * r * Math.sin((k * tau) / 12))));
        b.shell(loops, (j) => (j === 3 ? bark : j === 4 ? verdigris : j === 7 ? copper : ds ? tan : sand));
        // A nest of ribs holds each one to the branch.
        tube(b, curve([p3(s + ds - r * 1.1, y * 0.55, z * 0.55), p3(s + ds - r * 0.5, y + ny * r * 0.8, z * 0.86), p3(s + ds + r * 0.4, y * 0.9, z + nz * r * 0.86), p3(s + ds + r * 1.2, y * 0.55, z * 0.55)], 3), 1.9 * m, umber, { n: 4 });
      }

  // Buds: sensor domes, and point defence on short stalks.
  for (const [i, s] of [690, 1240, 1980, 2740, 3310].entries())
    both((side) => {
      perched(b, s, i % 2 ? 0.7 : 3.3, side, 1.5, 1);
      const [, v, w] = hide((s + 40) * m, 2.9, side, 0.6);
      ball(b, (s + 40) * m, v / U, w / U, 6 * m, sand, { n: 8 });
    });
}

// ---- The perches.

// One perch is drawn as if it stood on the back, and then turned to its side.
// `f` is metres aft of the station, `w` across and `h` out from the keel line.
function perch(whole: HullBuilder, s: number, turn: number, flip: number, count: number, slim: boolean) {
  const b = new HullBuilder();
  const [long, wide] = slim ? [82, 31] : [120, 47],
    deck = 103;
  const p = (f: number, w: number, h: number): P3 => p3(s + f, flip * w, h),
    v = (f: number, w: number, h: number) => spot(p(f, w, h));
  const block = ([f0, f1]: number[], [w0, w1]: number[], [h0, h1]: number[], paint: number, o: { top?: number; draw?: number; glow?: number } = {}) => {
    const d = o.draw ?? 0,
      level = (h: number, k: number) => [v(f0 + k, w0 + k, h), v(f1 - k, w0 + k, h), v(f1 - k, w1 - k, h), v(f0 + k, w1 - k, h)];
    const [low, high] = [level(h0, 0), level(h1, d)];
    for (let i = 0; i < 4; i++) b.quad(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i], paint, o.glow);
    b.quad(high[0], high[1], high[2], high[3], o.top ?? paint, o.glow);
  };
  const lamp = (f0: number, f1: number, w0: number, w1: number, h: number, tint: number, glow = 1.8) => b.quad(v(f0, w0, h), v(f1, w0, h), v(f1, w1, h), v(f0, w1, h), tint, glow);

  // The limb that carries it: a trunk, two boughs along the keel and twigs that
  // spread under the deck.
  const n = slim ? 32 : 36;
  const round = (r: number, h: number, count = n) => Array.from({ length: count }, (_, i) => v(r * Math.cos((i * tau) / count), r * Math.sin((i * tau) / count), h));
  b.shell([round(slim ? 27 : 36, 44, 18), round(slim ? 21 : 28, 58, 18), round(slim ? 18 : 22, 68, 18), round(slim ? 19 : 23, 82, 18)], (_, i) => (i % 3 ? umber : copper));
  for (const d of [-1, 1]) {
    tube(b, curve([p(d * long * 0.98, 0, 40), p(d * long * 0.92, 0, 62), p(d * long * 0.8, 0, 80), p(d * long * 0.62, 0, 95)], 3), (slim ? [9, 8, 6.5, 5] : [13, 11, 9, 7]).map((r) => r * m), brown, { n: 8 });
    for (const side of [-1, 1]) {
      tube(b, curve([p(d * 14, side * 8, 58), p(d * long * 0.26, side * wide * 0.3, 76), p(d * long * 0.44, side * wide * 0.66, 95)], 3), [7 * m, 5 * m, 3.4 * m], umber, { n: 6 });
      tube(b, [p(d * long * 0.85, side * 3, 72), p(d * long * 0.7, side * wide * 0.5, 95)], [4.4 * m, 2.6 * m], umber, { n: 5 });
    }
  }

  // The deck is a leaf with a well in it for the telescope of the clamp.
  const rim = (k: number, h: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * tau) / n,
        [c, d] = [Math.cos(a), Math.sin(a)];
      return v(k * long * Math.sign(c) * Math.abs(c) ** 0.8, k * wide * Math.sign(d) * Math.abs(d) ** 0.8, h);
    });
  const blend = (t: number, h: number, r = 20) => {
    const [a, c] = [rim(0.965, h), round(r, h)];
    return a.map((q, i) => q.map((x, k) => x + (c[i][k] - x) * t) as Vec3);
  };
  const leaf = [round(19, 74), round(23, 82), blend(0.45, 90), rim(0.86, 94), rim(1, 97.5), rim(1, 101.4), rim(0.965, deck), blend(0.1, deck), blend(0.52, deck), blend(0.9, deck), round(20, deck), round(19.6, 106.4), round(16.4, 106.8), round(15.6, 105.6), round(15.4, 82)];
  b.shell(leaf, (j, i) => {
    if (j < 3) return i % 4 ? umber : copper;
    if (j === 3) return copper;
    if (j === 4) return bark;
    if (j === 5) return tan;
    if (j === 6) return i % 2 ? sand : bark;
    if (j === 7) return i % 6 < 3 ? brown : umber;
    if (j === 8) return i % 6 < 3 ? umber : 0x5c4a3a;
    if (j === 9) return bark;
    return j < 12 ? tan : hollow;
  });
  // Lamps round the rim, round the well, and arrows that lead in from both ends.
  const [low, high] = [rim(1.004, 98.4), rim(1.004, 100.4)];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      mid = (a: Vec3, c: Vec3, t: number) => a.map((x, q) => x + (c[q] - x) * t) as Vec3;
    const end = i === 0 || i === n - 1 || i === n / 2 || i === n / 2 - 1;
    b.quad(mid(low[i], low[k], 0.34), mid(low[i], low[k], 0.66), mid(high[i], high[k], 0.66), mid(high[i], high[k], 0.34), end ? jade : i % 4 ? amber : candle, 1.9);
  }
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) * tau) / 20,
      q = (r: number, w: number) => v(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), 107);
    b.quad(q(16.9, -0.7), q(19.2, -0.8), q(19.2, 0.8), q(16.9, 0.7), i % 5 ? amber : candle, 1.9);
  }
  for (const d of [-1, 1])
    for (let f = 25, i = 0; f < long - 13; f += 8.5, i++)
      for (const side of [-1, 1])
        b.quad(v(d * f, 0, deck + 0.3), v(d * (f + 2.2), 0, deck + 0.3), v(d * (f + 5), side * 4, deck + 0.3), v(d * (f + 2.8), side * 4, deck + 0.3), i % 3 ? amber : candle, 1.7);
  // The number of the station, as strokes of paint at the head of the deck.
  for (let i = 0; i < count; i++) lamp(-long * 0.8 - 1.4, -long * 0.8 + 6, (i - (count - 1) / 2) * 3.6 - 1.1, (i - (count - 1) / 2) * 3.6 + 1.1, deck + 0.35, sand, 0.25);

  // Two gangways lie folded on the deck, each a lit tunnel with a bellows at
  // the end that swings up to the ship.
  for (const side of slim ? [1] : [-1, 1]) {
    const d = side * (count % 2 ? 1 : -1),
      [w0, w1] = [side * (slim ? 9 : 13), side * (slim ? 13.4 : 18)].sort((a, c) => a - c);
    const [f0, f1] = [d * 26, d * (slim ? 58 : 82)].sort((a, c) => a - c);
    block([f0, f1], [w0, w1], [deck, 107.4], bronze, { top: brown, draw: 0.8 });
    block(d > 0 ? [f0 - 4, f0] : [f1, f1 + 4], [w0 - 0.7, w1 + 0.7], [deck, 108.4], bark, { top: copper, draw: 0.5 });
    for (let f = f0 + 3, i = 0; f < f1 - 4; f += 5, i++) for (const w of [w0 + 0.32, w1 - 0.32]) b.quad(v(f, w, 104.8), v(f + 3, w, 104.8), v(f + 3, w, 106.2), v(f, w, 106.2), i % 4 ? amber : candle, 1.7);
  }
  // Hoses on their drums, laid out to the well.
  for (const side of slim ? [-1] : [-1, 1]) {
    const f = side * (count % 2 ? -27 : 27),
      w = side * (slim ? 17 : 27),
      wheel = (q: number, r: number) => Array.from({ length: 12 }, (_, i) => v(f + r * Math.cos((i * tau) / 12), w + q, 105.2 + r * 0.95 * Math.sin((i * tau) / 12)));
    b.shell([wheel(-3.4, 0.1), wheel(-3.4, 4), wheel(-2.6, 4), wheel(-2.6, 2.9), wheel(2.6, 2.9), wheel(2.6, 4), wheel(3.4, 4), wheel(3.4, 0.1)], (j) => (j === 3 ? verdigris : copper));
    const e = -Math.sign(f);
    for (const [q, tint] of [[-1.3, verdigris], [1.3, tan]])
      tube(b, curve([p(f, w + q, 108.2), p(f - e * 7, w + q, 104.6), p(f - e * 13, w + q - side * 5, 103.9), p(f - e * 4, w + q - side * 11, 103.9), p(f + e * 5, side * 15 + q, 104.2), p(e * 11 + f * 0.4, side * 14.4 + q * 0.4, 107.4)], 3), 0.85 * m, tint, { n: 5 });
  }
  // The control cabin hangs over the edge of the deck, all glass towards the clamp.
  const e = count % 2 ? 1 : -1,
    cab = e * long * 0.5,
    edge = wide * 0.98;
  block([cab - 13, cab + 13], [edge - 11, edge + 5], [94, 102], copper);
  block([cab - 12, cab + 12], [edge - 10, edge + 4], [102, 109.4], brown, { top: tan, draw: 1.6 });
  for (let i = 0; i < 6; i++) {
    const f = cab - 10.4 + i * 3.6;
    for (const [h0, h1] of [[103, 104.8], [105.8, 107.8]]) {
      const pane = (w: number, d: number) => {
        const k0 = ((h0 - 102) / 7.4) * 1.6,
          k1 = ((h1 - 102) / 7.4) * 1.6;
        b.quad(v(f, w + d * (k0 - 0.15), h0), v(f + 2.7, w + d * (k0 - 0.15), h0), v(f + 2.7, w + d * (k1 - 0.15), h1), v(f, w + d * (k1 - 0.15), h1), i % 3 ? amber : candle, 1.8);
      };
      pane(edge - 10, 1);
      pane(edge + 4, -1);
    }
  }
  // Fenders where a hull may touch, and what the deck crew left standing.
  for (const d of [-1, 1])
    for (const side of [-1, 1]) {
      const [f, w] = [d * long * 0.7, side * wide * 0.42];
      block([f - 6, f + 6], [w - 3, w + 3], [deck, 106], bark);
      block([f - 7, f + 7], [w - 3.8, w + 3.8], [106, 109.2], umber, { top: sand, draw: 1 });
    }
  for (let i = 0; i < (slim ? 4 : 8); i++) {
    const f = -e * (long * 0.3 + (i % 4) * 8.6),
      w = -(wide * 0.62) + (i > 3 ? 7 : 0) + ((i * count) % 3);
    block([f - 3.4, f + 3.4], [w - 2.2, w + 2.2], [deck, 105.6 + ((i + count) % 2) * 2.2], [tan, copper, verdigris, brown][(i + count) % 4], { draw: 0.3 });
  }
  whole.graft(b, new Matrix4().makeRotationX(turn));
}

// ---- The tail.

const drives: [y: number, z: number, r: number, end: number][] = [
  [0, -26, 58, 3800],
  [106, -8, 42, 3790],
  [188, 30, 29, 3776],
  [62, -118, 31, 3780],
];

function tail(b: HullBuilder) {
  // The rump: bands of scales, hoops, and the last lit decks.
  coverts(b, hide, [3476 * m, 3690 * m], [2.9, 4.3], 4, 44 * m, [brown, bronze], { lift: 1.2 });
  coverts(b, hide, [3476 * m, 3690 * m], [0, 1.3], 4, 44 * m, [bronze, brown, copper], { lift: 1.2 });
  decks(b, hide, [3490, 3680], [2.1, 2.7], 8, { taper: 20 });

  // The drives stand in an arc like a gliding bird. The outer ones have a
  // nacelle of their own on a short wing.
  for (const [y, z, r, end] of drives)
    for (const side of y ? [-1, 1] : [1]) {
      const [cy, cz, q] = [side * y * m, z * m, r * m];
      const nose = end - (y > 150 ? 250 : y ? 210 : 120);
      turned(b, cy, cz, [[nose, 0.02], [nose + 12, 0.34], [nose + 34, 0.66], [nose + 66, 0.9], [nose + 90, 0.98]].map(([s, k]) => [s * m, k * q]), bronze, { n: 18 });
      turned(b, cy, cz, [[nose + 90, 0.98], [nose + 91, 0.9], [nose + 98, 0.9], [nose + 99, 1.02], [end - 62, 1.04], [end - 60, 0.92], [end - 52, 0.92], [end - 50, 1.03], [end - 42, 1.0]].map(([s, k]) => [s * m, k * q]), brown, { n: 18 });
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) * tau) / 12,
          put = (s: number, k: number, w: number) => point(s, side * y + r * (k * Math.cos(a) - w * Math.sin(a)), z + r * (k * Math.sin(a) + w * Math.cos(a)));
        // Fins of the cooling jacket, and a lamp between each pair.
        b.skin([[put(nose + 104, 1, -0.05), put(nose + 104, 1, 0.05), put(nose + 104, 1.1, 0.03), put(nose + 104, 1.1, -0.03)], [put(end - 66, 1, -0.05), put(end - 66, 1, 0.05), put(end - 66, 1.13, 0.03), put(end - 66, 1.13, -0.03)]], i % 2 ? copper : tan);
        b.quad(put(end - 58, 0.95, 0.2), put(end - 54, 0.95, 0.2), put(end - 54, 0.95, 0.32), put(end - 58, 0.95, 0.32), amber, 1.6);
      }
      bell(b, end * m, cy, cz, q, 46 * m, copper, amber, whiteheat, { n: 20 });
      hoop(b, (end - 13) * m, cy, cz, q, 1.8 * m, tan, { n: 4, steps: 20 });
      if (!y) continue;
      // The wing that ties the nacelle to the rump: two feathers thick.
      for (const [ds, dz, paint] of [[0, 0, brown], [46, 10, bronze]] as const)
        quill(b, [p3(end - 200 + ds, side * 60, z * 0.5 + dz * 0.5), p3(end - 170 + ds, side * (60 + (y - 60) * 0.5), z * 0.8 + dz * 0.5), p3(end - 142 + ds * 0.9, side * y, z + dz * 0.4)], [120 * m, 84 * m], 4.4, [1, 0, 0.1], paint, { barbs: 5, belly: copper });
    }

  // The stern between the drives: ribs, exhaust slots and a door for the tugs.
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18,
      put = (s: number, r: number, w: number) => point(s, r * Math.cos(a) - w * Math.sin(a), -10 + (r * Math.sin(a) + w * Math.cos(a)) * 0.95);
    b.skin([[put(3728, 98, -2.4), put(3728, 98, 2.4), put(3728, 92, 2.4), put(3728, 92, -2.4)], [put(3759, 72, -2), put(3759, 72, 2), put(3752, 66, 2), put(3752, 66, -2)]], i % 3 ? copper : tan);
    if (i % 3) b.quad(put(3757, 74, 5), put(3757, 74, 10), put(3757, 64, 9), put(3757, 64, 5), amber, 1.3);
  }

  // The fan. The longest feather stands seven hundred metres over the keel. They
  // are the radiators: warm along the spine, and each with an eye of lamps near
  // the tip that the shuttles steer by. All tiers lie on one bowl, so that the
  // short ones stay clear of the long ones.
  const bowl = (r: number) => 3500 + 290 * (r / 640) ** 1.75;
  type Tier = { count: number; spread: number; long: (t: number) => number; shift: number };
  const tier = ({ count, spread, long, shift }: Tier, draw: (points: P3[], across: P3, i: number, out: (r: number, w?: number, up?: number) => P3, l: number) => void) => {
    for (let i = 0; i < count; i++) {
      const t = (2 * i) / (count - 1) - 1,
        a = t * spread,
        l = long(t),
        // Both halves of the fan lean away from the middle.
        way = t < 0 ? -1 : 1;
      const out = (r: number, w = 0, up = 0) => p3(bowl(r) + shift + (i % 2) * 6 + up, Math.sin(a) * (58 + r) + w * Math.cos(a), 34 + Math.cos(a) * (58 + r) - w * Math.sin(a));
      draw([out(0), out(l * 0.3), out(l * 0.65), out(l)], [0, way * Math.cos(a), -way * Math.sin(a)], i, out, l);
    }
  };
  tier({ count: 13, spread: 1.32, long: (t) => 640 - 200 * t * t, shift: 0 }, (points, across, i, out, l) => {
    quill(b, points, [118 * m, 98 * m], 3.2, across, i % 2 ? brown : bronze, { tip: verdigris, from: 0.86, shaft: tan, belly: copper, heat: amber, barbs: 14, twice: true, steps: 4 });
    // The eye, and beacons down the spine, on both faces.
    for (const face of [-1, 1]) {
      const disc = (r: number, up: number) => Array.from({ length: 12 }, (_, k) => spot(out(l * 0.78 + r * 1.25 * Math.sin((k * tau) / 12), r * Math.cos((k * tau) / 12), face * up)));
      b.shell([disc(25, 6), disc(18, 9.6), disc(11, 10.4), disc(6, 11), disc(0.1, 11.4)], (j) => [verdigris, amber, bark, candle][j], { glow: (j) => [0, 1.2, 0, 1.8][j] });
      for (let r = 90; r < l * 0.7; r += 62) b.quad(...([[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([d, w]) => spot(out(r + d, w, face * 9.5))) as [Vec3, Vec3, Vec3, Vec3]), candle, 1.9);
    }
  });
  tier({ count: 12, spread: 1.24, long: (t) => 330 - 80 * t * t, shift: -13 }, (points, across, i) =>
    quill(b, points, [98 * m, 84 * m], 2.6, across, i % 2 ? tan : sand, { tip: bronze, shaft: copper, belly: brown, barbs: 8, barb: brown }),
  );
  tier({ count: 11, spread: 1.2, long: (t) => 170 - 40 * t * t, shift: -24 }, (points, across, i) =>
    quill(b, points, [84 * m, 72 * m], 2.4, across, i % 2 ? copper : brown, { shaft: tan, belly: copper, barbs: 5 }),
  );
  tier({ count: 12, spread: 1.24, long: (t) => 250 - 60 * t * t, shift: 16 }, (points, across, i) =>
    quill(b, points, [98 * m, 84 * m], 2.6, across, umber, { shaft: umber, belly: i % 2 ? brown : tan, barbs: 6, twice: true }),
  );
  both((side) => {
    perched(b, 3640, 3.2, side, 2, 1.2);
    perched(b, 3600, 0.8, side, 2, 1.2);
  });
}

function geometry() {
  const b = new HullBuilder(),
    muzzles: Vec3[] = [];
  sweep(b, body, bird, umber, { step: 18, cap: bark });
  head(b, muzzles);
  branch(b);
  for (const [i, s] of stations.entries()) {
    perch(b, s, -Math.PI / 2, 1, i + 1, false);
    perch(b, s, Math.PI / 2, -1, i + 1, false);
    perch(b, s, 0, 1, i + 1, true);
    perch(b, s, Math.PI, 1, i + 1, true);
  }
  tail(b);
  return finish(b, muzzles);
}

// ---- The clamp.

// The jaws are talons. A knuckle on the hinge, a curved claw that comes up over
// the edge of the head, and a tip that closes on the rim of the collar.
const talon: Draw = (b, q) => {
  const f = q(1, 0, 0)[0];
  const claw = (points: [number, number][], radii: number[], paint: number, n: number) =>
    strand(b, curve(points.map(([x, z]): P3 => [x, 0, z]), 3).map(([x, y, z]) => q(x, y, z)), radii.map((r) => r * f), paint, { n, up: [0, 1, 0], flat: 0.86 });
  claw([[12.4, -7.6], [15.8, -6.6], [17, -3.4], [14.8, -0.7], [11.6, 0.3], [8.55, 0.6]], [2.6, 2.7, 2.5, 1.9, 1.15, 0.2], horn, 8);
  // A pale ridge along the back of the claw, and scales on the knuckle.
  claw([[16.8, -8], [18.9, -4.4], [17.2, -0.6], [13.6, 0.9]], [0.5, 0.9, 0.7, 0.2], sand, 5);
  for (const [i, x] of [13.4, 15.4, 17.2].entries()) wedge(b, q, [[-9.4 + i * 0.9, x - 1.6, x + 1.4, 3.2 - i * 0.3], [-6.4 + i * 1.3, x - 1.2, x + 1, 2.9 - i * 0.3]], i % 2 ? bronze : brown, tan);
  for (const y of [-1, 1]) {
    const pin = (r: number, w: number) => Array.from({ length: 10 }, (_, i) => q(12.2 + r * Math.cos((i * tau) / 10), y * w, -5 + r * Math.sin((i * tau) / 10)));
    b.shell([pin(2.2, 2.4), pin(2.2, 3.6), pin(1.5, 4), pin(0.01, 4)], bark);
  }
};

const halos: Halo[] = drives.map(([y, z, r, end]) => [y * m * U, z * m * U, r * 1.5 * m * U, at(end * m) + 3]);

// Who came on the day of the Alibi. The books count two battlecruisers, three
// light cruisers and four destroyers. We have no model of the smaller two, so
// heavy cruisers stand in, and four destroyers of the client Wurgalan.
const squadron = Object.fromEntries([
  ...stations.flatMap((_, i) => [1, 2].map((j) => [`bay-${i * 4 + j}`, i === 1 ? 'bosphuraq-battlecruiser' : 'bosphuraq-heavy-cruiser'])),
  ...[3, 8, 11, 16].map((j) => [`bay-${j}`, 'wurgalan-destroyer']),
]) as Record<string, string>;

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.9, plates: [2.6, 1.2], gloss: 1.1, sheen: 0xc08a4a },
  glow: 0xffa53a,
  drives: halos,
  close: [
    { label: 'Head', pose: [174, 0, 4, 0.72, 1.16, 110] },
    { label: 'Perch', pose: [at(stations[1] * m), 11, 4, 2.2, 0.95, 62] },
  ],
  guns: { name: 'Cheek masers', bolt: 'pulse', color: 0xffb04a },
  bays,
  clamp: clampFor(metres, { reach: 72, paint: bronze, metal: copper, dark: bark, lit: amber, lamp: candle, jaw: talon }),
  states: [
    {
      id: 'docked',
      label: 'Ships docked',
      docked: squadron,
      shot: { label: 'The roost', pose: [20, 0, 8, 0.7, 1.05, 420] },
    },
  ],
};
