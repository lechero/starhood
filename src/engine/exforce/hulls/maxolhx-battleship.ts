import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, HullBuilder, slab, spot, U } from '../parts';
import * as h from '../kit-maxolhx-heavy';
import * as m from '../kit-maxolhx';

// The battleship, a lion lying down. The hull is wide and low, the head rests
// between two pairs of raised forelegs, and each leg ends in a heavy gun. Ten
// drums stand on her back in two arcs, behind a thick collar of armour, and a
// citadel lies along the spine between them.
const metres = 1200;
const hull: h.Big = {
  metres,
  knots: [
    [180, 22, 8, -30, -8, 2.6, 2.2],
    [234, 36, 20, -36, -7, 2.7, 2.2],
    [264, 82, 36, -41, -6, 2.8, 2.3],
    [330, 122, 46, -46, -4, 2.9, 2.4],
    [440, 142, 52, -48, -4, 2.9, 2.4],
    [580, 136, 47, -45, -3, 2.9, 2.4],
    [700, 116, 39, -39, -2, 2.8, 2.4],
    [800, 114, 36, -36, 0, 2.9, 2.6],
    [900, 124, 34, -34, 0, 3.2, 3],
    [968, 120, 28, -28, 0, 3.4, 3.2],
  ],
};
const head: h.Big = {
  metres,
  knots: [
    [40, 4, -14, -21, -18, 2.2, 2],
    [50, 12, -6, -28, -18, 2.4, 2],
    [95, 26, 6, -34, -15, 2.4, 2],
    [160, 35, 16, -38, -12, 2.5, 2],
    [240, 38, 24, -40, -10, 2.6, 2],
  ],
};
// The forelegs, outer and inner: where they lie, how far forward they reach.
const legs = [
  { y: 104, z: 8, tip: 0, half: 21, high: 23 },
  { y: 62, z: 3, tip: 52, half: 16, high: 18 },
];
// One arc of five drums, as places on the hull.
const arc: [number, number][] = [[474, 0.86], [530, 0.77], [598, 0.73], [666, 0.77], [722, 0.86]];
const drives = { y: [15.5, 46.5, 77.5, 108.5], r: 14 };
const dock = 500;
const tones = [m.coat, m.coat, m.mane, 0x394150];

function leg(b: HullBuilder, side: number, { y, z, tip, half, high }: (typeof legs)[number], bores: Vec3[]) {
  const from = tip + 74,
    only = side as 1 | -1;
  const limb: h.Big = {
    metres,
    y: side * y,
    z,
    knots: [
      [from, half * 0.62, high * 0.58, -high * 0.66, 0, 2.8, 2.6, 0],
      [from + 14, half * 0.86, high * 0.86, -high * 0.9, 0, 2.8, 2.6, 0],
      [from + 60, half, high, -high, 0, 2.6, 2.4, 0],
      [from + 150, half * 0.84, high * 0.84, -high * 0.86, 0, 2.6, 2.4, -side * 2],
      [from + 250, half * 1.2, high * 1.35, -high * 1.2, 0, 2.6, 2.4, -side * 8],
      [from + 350, half * 1.1, high * 1.2, -high * 1.1, 0, 2.6, 2.4, -side * 16],
    ],
  };
  m.core(b, limb, m.under, { step: 50, n: 16 });
  // The paw, the shin and the forearm, and a knuckle over the paw.
  const wrap = { v: [0.53, 1.47] as [number, number], cols: 8, rows: 5 };
  const paw = h.halves(h.plate(b, limb, { ...wrap, s: [from + 4, from + 74], rake: [0, 14], nose: 0.2, lift: [2, 5.4], bevel: 1.6 })),
    shin = h.halves(h.plate(b, limb, { ...wrap, s: [from + 82, from + 170], rake: [14, 18], lift: [1.8, 5], paint: m.mane })),
    arm = h.halves(h.plate(b, limb, { ...wrap, s: [from + 178, from + 280], rake: [18, 10], lift: [1.8, 5.6] }));
  h.plate(b, limb, { s: [from + 18, from + 66], v: [0.82, 1.18], nose: 0.8, tail: 0.3, lift: [5.4, 9], cols: 6 });
  h.tiles(b, h.cut(shin, [0.05, 0.5], [0.3, 0.98]), { size: [20, 9], paints: tones, seed: 3 });
  h.tiles(b, h.cut(arm, [0.05, 0.95], [0.34, 0.98]), { size: [23, 10], paints: tones, seed: 4 });
  for (const [i, half_] of [paw, shin, arm].entries()) h.slits(b, h.cut(half_, [0.14, 0.94], [0.06, 0.3]), { seed: 5 + i, dark: 0.45 });
  h.plate(b, limb, { s: [from + 8, from + 280], v: [-0.36, 0.36], lift: [1.6, 4], paint: m.mane, rows: 6, cols: 4 });
  m.slit(b, limb, [from + 20, from + 66], [0.45, 0.52], { lid: 4, only });
  h.works(b, h.skinOf(limb, [from + 78, from + 280], [0.39, 0.51], { only }), 13, { size: 8, high: 3, seed: 8 });
  bores.push(m.cannon(b, from + 8, side * y, z, half * 0.4, from + 8 - tip, 0x596477, { collar: m.steel }));
  m.vents(b, limb, [from + 128, from + 162], [0.74, 0.92], 4, { lift: 4, only });
}

// The head: the mask of her kind, with decks on the brow and tiles behind it.
function face(b: HullBuilder) {
  m.core(b, head, m.under, { step: 32, n: 18 });
  m.mask(b, head, [40, 236], { eye: [0.32, 0.78], open: 0.07, whiskers: 3 });
  m.hide(b, head, { s: [112, 206], v: [0.95, 1.05], nose: 1, tail: 0.4, lift: [5, 9], rows: 8, cols: 2 });
  h.slits(b, h.skinOf(head, [96, 206], [0.62, 0.7], { lift: 3 }), { seed: 10, dark: 0.2 });
  h.tiles(b, h.skinOf(head, [130, 220], [0.79, 0.94], { lift: 5.2 }), { size: [16, 8], paints: tones, seed: 11, high: [0.5, 1.1] });
  h.tiles(b, h.halves(h.skinOf(head, [90, 210], [-0.36, 0.36], { lift: 2.4 })), { size: [20, 9], paints: tones, seed: 12, high: [0.6, 1.2] });
}

// The citadel along her spine, five storeys at the bridge.
function citadel(b: HullBuilder) {
  const floors: [number, number, number, number, number][] = [
    [474, 716, 21, 36, 58],
    [488, 690, 17, 58, 64],
    [500, 640, 13.5, 64, 70],
    [512, 604, 10, 70, 75.5],
    [522, 576, 7, 75.5, 80],
  ];
  for (const [i, [s0, s1, half, z0, z1]] of floors.entries()) {
    const walls = h.storey(b, metres, h.keepPlan(s0, s1, half, { nose: 0.2 }), z0, h.keepPlan(s0 + 5, s1 - 2, half - 1.2, { nose: 0.2 }), z1, i % 2 ? m.mane : m.coat);
    h.slits(b, i ? walls : h.cut(walls, [0, 1], [0.62, 1]), { seed: 14 + i, dark: 0.28 });
  }
  h.mast(b, [548, 0, 80], 18, 0.9, { lamp: m.red });
  for (const y of [-4, 4]) h.mast(b, [560, y, 79.6], 9, 0.6, { bars: 1 });
  const roofs: [number, number, number, number][] = [[612, 632, 9, 70.4], [648, 684, 12, 64.4], [692, 712, 14, 58.4]];
  for (const [s0, s1, half, z] of roofs) {
    const roof = h.roofOf(metres, s0, s1, half, z);
    h.dome(b, roof, 0.5, 0.26, 3.6);
    h.dome(b, roof, 0.5, 0.74, 3.6);
    h.cells(b, h.cut([roof], [0.1, 0.9], [0.4, 0.6]), { size: 3.6, lamp: 0 });
  }
}

function back(b: HullBuilder) {
  const lift: [number, number] = [2.4, 5.6];
  const plates = [
    h.plate(b, hull, { s: [392, 520], v: [0.6, 1.4], rake: [30, 34], lift, paint: m.mane, cols: 12, rows: 5 }),
    h.plate(b, hull, { s: [526, 660], v: [0.58, 1.42], rake: [34, 34], lift, cols: 12, rows: 5 }),
    h.plate(b, hull, { s: [666, 800], v: [0.58, 1.42], rake: [34, 34], lift, paint: m.mane, cols: 12, rows: 5 }),
    h.plate(b, hull, { s: [806, 962], v: [0.57, 1.43], rake: [34, 0], lift, cols: 12, rows: 5 }),
  ].map((p) => h.halves(p));
  for (const [i, half] of plates.entries()) {
    // Decks over the flank, then broad tiles. The drums stand on the tiles.
    h.slits(b, h.cut(half, [0.03, 0.97], [0.02, 0.11]), { seed: 20 + i, dark: 0.4 });
    h.tiles(b, h.cut(half, i === 3 ? [0.03, 0.2] : [0.03, 0.97], [0.14, 0.74]), { size: [46, 19], paints: tones, seed: 24 + i, high: [0.8, 1.8], leave: 0.16 });
  }
  // A street of plant on each side of the citadel, between two kerbs.
  const street = h.skinOf(hull, [446, 806], [0.895, 0.948], { lift: 4.6, rows: 18, cols: 2 });
  for (const p of street) b.patch(p.points, m.void_);
  h.works(b, street, 36, { size: 12, high: 5, seed: 28 });
  h.pipes(b, street, [0.1, 0.18, 0.86], 0.9, m.steel, { clamp: 28 });
  for (const v of [[0.888, 0.896], [0.947, 0.955]] as [number, number][]) h.plate(b, hull, { s: [440, 812], v, lift: 9, bevel: 1, paint: m.mane, rows: 8, cols: 1 });
  // The cooling fields over the drives, and hatches fore of them.
  const stern = plates[3];
  h.fins(b, h.cut(stern, [0.3, 0.92], [0.16, 0.4]), { pitch: 5.4, high: 4.4, bed: 0x2a0b08, glow: 0.5 });
  h.fins(b, h.cut(stern, [0.3, 0.92], [0.44, 0.68]), { pitch: 5.4, high: 4.4, bed: 0x2a0b08, glow: 0.5 });
  h.cells(b, h.cut(stern, [0.36, 0.86], [0.74, 0.92]), { size: 5.4 });
  // Scutes along the spine behind the citadel.
  for (const [i, s] of [728, 756, 784].entries()) h.plate(b, hull, { s: [s, s + 32], v: [0.962, 1.038], nose: 0.6, tail: 0.2, lift: [6, 13 - i * 2], paint: i % 2 ? m.mane : m.coat, cols: 4 });
  // Two batteries of small turrets on each side, fore and aft of the drums.
  for (const p of h.cut(plates[3], [0.04, 0.26], [0.2, 0.7])) for (const u of [0.18, 0.5, 0.82]) h.gunHouse(b, p, 0.55, u, 7, { lift: 0.8 });
  for (const p of h.cut(plates[0], [0.1, 0.5], [0.3, 0.8])) for (const [t, u] of [[0.42, 0.14], [0.2, 0.46], [0.12, 0.8]]) h.gunHouse(b, p, t, u, 7, { lift: 0.8 });
}

function belly(b: HullBuilder) {
  const plates = [
    h.plate(b, hull, { s: [236, 430], v: [-0.4, 0.4], rake: [10, 24], lift: [2.4, 5], cols: 12, rows: 5 }),
    h.plate(b, hull, { s: [438, 660], v: [-0.4, 0.4], rake: [24, 24], lift: [2.4, 5], paint: m.mane, cols: 12, rows: 5 }),
    h.plate(b, hull, { s: [668, 962], v: [-0.42, 0.42], rake: [24, 0], lift: [2.4, 5], cols: 12, rows: 5 }),
  ].map((p) => h.halves(p));
  const broad: h.Tiles = { size: [54, 23], paints: tones, high: [0.8, 1.7], leave: 0.16 };
  // u is 0 at the edge and 1 at the keel.
  h.tiles(b, h.cut(plates[0], [0.05, 0.96], [0.14, 0.96]), { ...broad, seed: 31 });
  h.tiles(b, h.cut(plates[1], [0.03, 0.97], [0.14, 0.74]), { ...broad, seed: 32 });
  h.tiles(b, h.cut(plates[1], [0.5, 0.97], [0.76, 0.97]), { ...broad, seed: 33 });
  h.tiles(b, h.cut(plates[2], [0.03, 0.5], [0.14, 0.62]), { ...broad, seed: 34 });
  h.tiles(b, h.cut(plates[2], [0.55, 0.97], [0.5, 0.96]), { ...broad, seed: 35 });
  for (const [i, half] of plates.entries()) h.slits(b, h.cut(half, [0.03, 0.97], [0.03, 0.11]), { seed: 36 + i, dark: 0.62 });
  h.fins(b, h.cut(plates[2], [0.56, 0.94], [0.16, 0.46]), { pitch: 5.4, high: 4.4, bed: 0x2a0b08, glow: 0.5 });
  // Hangar doors on both sides of the keel, wide enough for her dropships.
  const doors = h.plate(b, hull, { s: [690, 800], v: [0.045, 0.145], lift: 6.8, cols: 4 });
  h.shutter(b, h.cut(doors, [0.06, 0.94], [0.08, 0.92]));
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  // The flank between back and belly is a gallery from the legs to the stern.
  const [flank] = h.trunk(b, hull, { step: 40, n: 28, trenches: [{ s: [396, 955], v: [0.425, 0.56], deep: 11, wall: m.mane }] });
  h.works(b, flank.floor, 48, { size: 13, high: 6, seed: 2 });
  h.frames(b, flank.floor, 22, { high: 10.5, thick: 2.4 });
  h.pipes(b, flank.floor, [0.08, 0.16, 0.9], 1, m.steel, { clamp: 28 });
  for (const wall of [flank.upper, flank.lower]) h.slits(b, wall, { seed: wall === flank.upper ? 3 : 4, rows: 1, dark: 0.15 });
  for (const s of [440, 586, 732]) m.slit(b, hull, [s, s + 116], [0.562, 0.578], { lid: 6, lift: 1 });

  face(b);
  both((side) => {
    for (const one of legs) leg(b, side, one, muzzles);
    m.muscle(b, [146, 262], side * 31, -22, 17, 17, { peak: 0.45, lift: 2 });
    m.vane(b, [188, 262, side * 18, 14], [270, 304, side * 38, 48], [7, 1.8]);
  });
  back(b);
  belly(b);
  citadel(b);

  // The collar over the root of the legs in two tiers, and the mane behind it.
  const gorget = h.halves(h.plate(b, hull, { s: [298, 376], v: [0.52, 1.48], rake: [18, 26], lift: [6, 13], bevel: 2.4, cols: 18, rows: 3 }));
  h.slits(b, h.cut(gorget, [0.12, 0.9], [0.06, 0.2]), { seed: 40, dark: 0.2 });
  h.tiles(b, h.cut(gorget, [0.1, 0.9], [0.26, 0.96]), { size: [30, 14], paints: tones, seed: 41 });
  const crest = h.halves(h.plate(b, hull, { s: [306, 352], v: [0.7, 1.3], rake: [14, 26], lift: [12, 18], bevel: 2, cols: 10, rows: 2, paint: m.mane }));
  h.slits(b, h.cut(crest, [0.2, 0.9], [0.1, 0.92]), { seed: 42, dark: 0.45, rows: 3 });
  h.plate(b, hull, { s: [286, 356], v: [-0.44, 0.44], rake: [10, 18], lift: [4.4, 9.4], bevel: 2, cols: 12, rows: 3 });
  m.mane_(b, hull, 322, [0.62, 1], 7, 92, 24, { rows: 2 });

  // Two broad scutes close the mane on the crown.
  for (const [i, s] of [352, 384].entries()) h.plate(b, hull, { s: [s, s + 42], v: [0.93, 1.07], nose: 0.3, tail: 0.5, lift: [8, 15 - i * 4], paint: i ? m.mane : m.coat, cols: 6, rows: 5 });

  // The drums, each on tiles of its own, with decks round the wall.
  for (const [i, [s, v]] of arc.entries())
    for (const w of [v, 2 - v]) {
      const [, y, z] = m.on(hull, s, w, 3.4),
        [, ny, nz] = m.outward(hull, s, w);
      m.drum(b, s, y, z, 25, [ny, nz], { guns: 0, high: 0.66, n: 13 });
      h.drumGuns(b, s, y, z, 25, [ny, nz], { reach: 1.25, high: 0.66 });
      h.drumDress(b, metres, s, y, z, 25, [ny, nz], { high: 0.66, seed: 50 + i });
    }

  // The docking place, on the flat of the belly.
  const apron = h.plate(b, hull, { s: [dock - 40, dock + 40], v: [-0.05, 0.05], nose: 0.3, tail: 0.3, lift: 6.8, paint: m.mane, cols: 4 });
  h.slits(b, h.cut(h.halves(apron), [0.06, 0.94], [0.08, 0.3]), { rows: 1, pitch: 7, dark: 0, tint: m.red });
  m.dock(b, dock, m.on(hull, dock, 0)[2] - 6.6, gauge(metres), { belly: true });

  // The stern wall: plant and decks over and under the row of drives.
  const wall = h.sheet(metres, 2, 12, [at(940), 0, 0], (t, u) => spot([968.4, (1 - 2 * u) * 112, -24 + 48 * t]));
  for (const [half, seed] of [[h.cut([wall], [0, 1], [0, 0.5]), 60], [h.cut([wall], [0, 1], [1, 0.5]), 60]] as const) {
    h.slits(b, h.cut(half, [0.8, 0.94], [0.06, 1]), { seed, pitch: 3.4 });
    h.slits(b, h.cut(half, [0.06, 0.2], [0.06, 1]), { seed: seed + 1, pitch: 3.4 });
  }
  both((side) => {
    for (const y of drives.y) m.burner(b, 1000, side * y, 0, drives.r, 30, { claws: 4, n: 11 });
    for (const y of [31, 62, 93]) slab(b, 960, 984, side * y, 5, -20, 20, m.mane, { round: 1.4, bevel: 4 });
  });
  slab(b, 960, 984, 0, 5, -20, 20, m.mane, { round: 1.4, bevel: 4 });
  for (const z of [21.5, -21.5]) slab(b, 958, 978, 0, 226, z - 2, z + 2, m.steel, { round: 1 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.7, plates: [4.6, 2], gloss: 1.5, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: drives.y.map((y) => m.halo(1000, y, 0, drives.r)),
  close: [
    { label: 'Forelegs', pose: [at(130), 0, 0, 0.75, 1.15, 200] },
    { label: 'Drum arc', pose: [at(560), 60 * U, 30 * U, 2.6, 0.95, 190] },
  ],
  guns: { name: 'Heavy cannons', bolt: 'plasma', color: 0x9cc8ff },
};
