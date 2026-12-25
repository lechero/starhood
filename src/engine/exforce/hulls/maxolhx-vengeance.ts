import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, hoop, HullBuilder, slab, tube, turned, U } from '../parts';
import * as h from '../kit-maxolhx-heavy';
import * as m from '../kit-maxolhx';

// The Vengeance class, the modern answer to the Extinction class. No brass and
// no ribs: one deep, narrow blade with four drums sunk in each side, red slits
// from end to end, a split bow round a particle cannon and four drives stacked
// one above the other.
const metres = 1000;
const hull: h.Big = {
  metres,
  knots: [
    [168, 16, 34, -36, 0, 1.8, 1.8],
    [240, 26, 54, -56, 0, 1.75, 1.75],
    [340, 37, 69, -71, 0, 1.75, 1.75],
    [470, 39, 74, -77, 0, 1.8, 1.8],
    [620, 36, 73, -75, 0, 1.8, 1.8],
    [780, 31, 68, -69, 0, 1.9, 1.9],
    [900, 28, 65, -65, 0, 2.2, 2.2],
    [968, 24, 62, -62, 0, 2.8, 2.8],
  ],
};
// The two halves of the split bow. The upper one reaches farther.
const upper: h.Big = {
  metres,
  knots: [
    [0, 1.2, 11, 6, 8, 1.8, 2],
    [24, 5, 17, 5, 8, 1.8, 3],
    [90, 12, 32, 7, 10, 1.75, 4],
    [180, 20, 46, 8, 12, 1.75, 5],
    [262, 26, 58, 8, 14, 1.75, 5],
  ],
};
const lower: h.Big = {
  metres,
  knots: [
    [34, 1.2, -8, -14, -10, 2, 1.8],
    [60, 5, -7, -22, -10, 3, 1.8],
    [120, 13, -8, -39, -12, 4, 1.75],
    [190, 20, -8, -50, -14, 5, 1.75],
    [262, 26, -8, -61, -16, 5, 1.75],
  ],
};
const drums = [352, 436, 520, 604];
const stack = { z: [46.5, 15.5, -15.5, -46.5], r: 15 };
const gallery: [number, number] = [262, 660],
  dock = 500;
// Long narrow tiles, close together: nothing on her is carved.
const sleek: h.Tiles = { size: [44, 9], gap: 0.6, high: [0.5, 1], paints: [m.coat, m.coat, 0x3a4251, m.mane], leave: 0.1 };

function bow(b: HullBuilder) {
  m.core(b, upper, m.under, { step: 22, n: 24 });
  m.core(b, lower, m.under, { step: 22, n: 24 });
  // The spinal cannon in the split, with a red throat behind it.
  const bore = m.cannon(b, 214, 0, 0, 7.6, 160, 0x596477, { collar: m.steel });
  for (const s of [84, 98, 112, 126, 140, 154, 168, 182]) hoop(b, s, 0, 0, 9.4 + (s - 84) * 0.02, 1.3, s % 28 ? m.mane : m.steel, { n: 5, steps: 16 });
  turned(b, 0, 0, [[196, 15], [197, 14]], 0xc21a0c, { n: 16, glow: 1.1 });
  // Plant hangs in the split, over and under the gun.
  for (const [half, v] of [[upper, [-0.2, 0.2]], [lower, [0.8, 1.2]]] as const) {
    const inside = h.halves(h.skinOf(half, [half === upper ? 60 : 84, 250], [...v], { rows: 8, cols: 4 }), 2);
    h.works(b, inside, 16, { size: 8, high: 2.6, seed: 3 });
    h.pipes(b, inside, [0.2, 0.34], 0.7, m.steel, { clamp: 9 });
  }
  // The root of the gun, where the two halves meet the blade.
  const cheek = h.skinOf(hull, [176, 256], [0.4, 0.6]);
  h.works(b, cheek, 16, { size: 9, high: 3.4, seed: 9 });
  h.pipes(b, cheek, [0.14, 0.24, 0.76, 0.86], 0.9, m.steel, { clamp: 10 });
  for (const s of [96, 128, 158, 186]) {
    slab(b, s, s + 5, 0, 8, 8, 14, m.mane, { round: 1 });
    slab(b, s, s + 5, 0, 8, -15, -8, m.mane, { round: 1 });
  }
  // Two shells on each half, with decks along the lip.
  const top = h.halves(h.plate(b, upper, { s: [3, 250], v: [0.56, 1.44], rake: [0, 26], lift: [1.2, 4.4] })),
    low = h.halves(h.plate(b, lower, { s: [37, 250], v: [-0.44, 0.44], rake: [0, 22], lift: [1.2, 4.2], paint: m.mane }));
  h.tiles(b, h.cut(top, [0.3, 0.97], [0.3, 0.92]), { ...sleek, size: [32, 7], seed: 2 });
  h.tiles(b, h.cut(low, [0.3, 0.97], [0.08, 0.74]), { ...sleek, size: [32, 7], seed: 4 });
  h.slits(b, h.cut(top, [0.34, 0.95], [0.16, 0.27]), { seed: 5, dark: 0.3 });
  h.slits(b, h.cut(low, [0.4, 0.95], [0.78, 0.9]), { seed: 6, dark: 0.3 });
  m.slit(b, upper, [58, 214], [0.505, 0.55], { slant: 0.02, lid: 4, lift: 1 });
  return bore;
}

// The sail: a tall, raked house on the edge of the blade, where her admiral is.
function sail(b: HullBuilder) {
  const base = 70;
  const floors: [number, number, number, number, number][] = [
    [612, 742, 9, 0, 9],
    [630, 734, 7, 9, 17],
    [648, 726, 5.6, 17, 24],
  ];
  for (const [i, [s0, s1, half, z0, z1]] of floors.entries()) {
    const walls = h.storey(b, metres, h.keepPlan(s0, s1, half, { nose: 0.55 }), base + z0, h.keepPlan(s0 + 10, s1 - 1, half - 1, { nose: 0.55 }), base + z1, i % 2 ? m.mane : m.coat);
    h.slits(b, i ? walls : h.cut(walls, [0, 1], [0.5, 1]), { seed: 20 + i, dark: 0.16, pitch: 3 });
  }
  h.mast(b, [690, 0, base + 24], 16, 0.8, { lamp: m.red });
  h.mast(b, [708, 0, base + 24], 9, 0.6, { bars: 1 });
  const roof = h.roofOf(metres, 712, 724, 4, base + 24.4);
  h.dome(b, roof, 0.5, 0.5, 2.6);
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [bow(b)];
  // The gallery the drums stand in: a trench along each side, full of plant.
  const [pit] = h.trunk(b, hull, { step: 24, n: 36, trenches: [{ s: gallery, v: [0.385, 0.615], deep: 13, wall: m.mane }] });
  h.works(b, pit.floor, 60, { size: 9, high: 6, seed: 2, lit: 4 });
  h.frames(b, pit.floor, 15, { high: 10, thick: 1.8, paint: m.mane });
  h.pipes(b, pit.floor, [0.05, 0.1, 0.9, 0.95], 0.8, 0x4d5868, { clamp: 12 });
  for (const wall of [pit.upper, pit.lower]) h.slits(b, wall, { seed: wall === pit.upper ? 7 : 8, dark: 0.2, rows: 3 });

  // Few shells, long and tight, with raked joints.
  const shells: [h.Plate, number][] = [
    [{ s: [256, 470], v: [0.662, 1.338], rake: [26, 60] }, 0.13],
    [{ s: [474, 700], v: [0.662, 1.338], rake: [60, 60], paint: 0x373e4b }, 0.13],
    [{ s: [704, 962], v: [0.64, 1.36], rake: [60, 0] }, 0.12],
    [{ s: [256, 540], v: [-0.338, 0.338], rake: [22, 60], paint: 0x373e4b }, 0.87],
    [{ s: [544, 962], v: [-0.355, 0.355], rake: [60, 0] }, 0.87],
  ];
  for (const [i, [shell, seat]] of shells.entries()) {
    const half = h.halves(h.plate(b, hull, { lift: [2, 5], cols: 12, ...shell })),
      crown = seat < 0.5,
      ends: [number, number] = [0.05, 0.95];
    // Decks lie along the gallery, tiles from there to the edge of the blade.
    h.slits(b, h.cut(half, ends, crown ? [0.03, seat] : [seat, 0.97]), { seed: 11 + i, dark: 0.32 });
    // The aft shells leave room for the cooling fields.
    const run: [number, number] = i === 2 ? [0.03, 0.42] : i === 4 ? [0.03, 0.6] : [0.03, 0.97];
    h.tiles(b, h.cut(half, run, crown ? [0.17, 0.95] : [0.05, 0.83]), { ...sleek, seed: 21 + i });
  }
  // A second shell over the shoulders, thick enough to shade the first drums.
  const pauldron = h.plate(b, hull, { s: [276, 480], v: [0.668, 0.84], aft: [0.67, 0.78], rake: [0, 34], nose: 0.5, tail: 0.3, lift: [5, 11.5], bevel: 2 });
  h.slits(b, h.cut(pauldron, [0.24, 0.9], [0.04, 0.3]), { seed: 31, dark: 0.2 });
  h.tiles(b, h.cut(pauldron, [0.3, 0.95], [0.36, 0.95]), { ...sleek, size: [26, 8], seed: 32 });
  // Missile hatches in the back, behind the pauldrons.
  const nests = h.plate(b, hull, { s: [530, 604], v: [0.7, 0.82], rake: [10, 10], lift: 7.4 });
  h.cells(b, h.cut(nests, [0.06, 0.94], [0.08, 0.92]), { size: 4.4 });

  // The edge of the blade, bright along the crown and the keel, but for the
  // place where the collar is.
  for (const v of [1, 0]) {
    m.hide(b, v ? upper : lower, { s: [v ? 8 : 42, 262], v: [v - 0.012, v + 0.012], lift: [2.4, 6.4], paint: m.pale, rows: 10, cols: 2 });
    for (const [s0, s1] of v ? [[262, 616], [738, 966]] : [[262, 456], [544, 966]])
      m.hide(b, hull, { s: [s0, s1], v: [v - 0.012, v + 0.012], lift: [6.4, 6], paint: m.pale, rows: Math.ceil((s1 - s0) / 28), cols: 2 });
  }
  sail(b);

  // Red slits from end to end, above and below the gallery.
  for (const s of [272, 412, 552]) {
    m.slit(b, hull, [s, s + 130], [0.624, 0.65], { lid: 5, lift: 0.6 });
    if (s > 272) m.slit(b, hull, [s - 40, s + 90], [0.35, 0.374], { lid: false, lift: 0.8 });
  }
  for (const s of [716, 838]) {
    m.slit(b, hull, [s, s + 114], [0.605, 0.623], { lid: 5, lift: 0.8 });
    m.slit(b, hull, [s, s + 114], [0.368, 0.386], { lid: false, lift: 0.8 });
  }
  // Behind the drums: a hangar for her Panthers, then armour to the stern.
  const flank = h.plate(b, hull, { s: [668, 800], v: [0.4, 0.59], rake: [18, 18], lift: [2, 4.8] });
  h.shutter(b, h.cut(flank, [0.14, 0.72], [0.2, 0.76]));
  h.slits(b, h.cut(flank, [0.76, 0.97], [0.1, 0.9]), { seed: 41 });
  const hip = h.plate(b, hull, { s: [806, 960], v: [0.4, 0.57], rake: [18, 0], lift: [2, 5], paint: m.mane });
  h.tiles(b, h.cut(hip, [0.04, 0.96], [0.06, 0.62]), { ...sleek, size: [26, 8], seed: 42 });
  h.slits(b, h.cut(hip, [0.05, 0.96], [0.68, 0.94]), { seed: 43 });
  // The cooling fields, over and under the drives.
  for (const v of [[0.68, 0.9], [0.1, 0.31]] as [number, number][]) h.fins(b, h.skinOf(hull, [832, 944], v, { lift: 4.7, rows: 5, cols: 4 }), { pitch: 4.2, high: 3.4, bed: 0x2a0b08, glow: 0.5 });

  both((side) => {
    for (const [i, s] of drums.entries()) {
      const [, y] = m.on(hull, s, 0.5),
        turn = i ? 0.3 : 0,
        foot = side * (y - 9.5);
      const bores = m.drum(b, s, foot, 0, 31, [side, 0], { guns: 1, reach: 1.35, bore: 0.15, turn, n: 22 });
      h.drumDress(b, metres, s, foot, 0, 31, [side, 0], { turn, seed: i + 3 });
      if (!i) muzzles.push(...bores);
    }
  });

  // The docking place: a saddle over the keel edge, and lamps that lead to it.
  const saddle = h.plate(b, hull, { s: [452, 548], v: [-0.15, 0.15], nose: 0.4, tail: 0.4, lift: 6, bevel: 2, paint: m.mane, cols: 8 });
  h.slits(b, h.cut(h.halves(saddle), [0.1, 0.9], [0.1, 0.36]), { rows: 1, pitch: 7, dark: 0, tint: m.red });
  const [, , keel] = m.on(hull, dock, 0);
  m.dock(b, dock, keel - 5.6, gauge(metres), { belly: true, drop: 1.8 });

  // A dark transom carries the stack, with a deck of plant on each side.
  slab(b, 940, 978, 0, 40, -63, 63, m.under, { round: 12, bevel: 6 });
  for (const z of stack.z) m.burner(b, 1000, 0, z, stack.r, 30, { claws: 6, n: 20 });
  both((side) => {
    for (const z of [31, 0, -31]) tube(b, [[950, side * 17, z], [972, side * 14, z], [986, side * 10, z]], [3, 3, 1.6], m.mane, { n: 6 });
    for (const z of [46, 16, -16, -46]) slab(b, 964, 976, side * 19.5, 3, z - 6, z + 6, m.steel, { round: 1 });
  });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.35, plates: [7, 3], gloss: 1.9, sheen: 0x7fa6ec },
  glow: 0x7db4ff,
  drives: stack.z.map((z) => m.halo(1000, 0, z, stack.r)),
  close: [
    { label: 'Split bow', pose: [at(140), 0, 0, 0.8, 1.25, 150] },
    { label: 'Sunken drums', pose: [at(470), 34 * U, 0, 2.5, 1.25, 170] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9cc8ff },
};
