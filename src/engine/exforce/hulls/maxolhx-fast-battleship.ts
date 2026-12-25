import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, hoop, HullBuilder, tube, turned, U, type P2 } from '../parts';
import * as h from '../kit-maxolhx-heavy';
import * as m from '../kit-maxolhx';

// The fast battleship, a cheetah. A small head, a deep chest, a body drawn thin
// by speed, six guns in one ring about the middle, and six huge engines carried
// high, like haunches before a sprint. Two long fins at the stern carry the heat
// away and glow dull red.
const metres = 1100;
// The line of the drives stands this far above that of the guns, so that the
// chest is the lowest part of her and a clamp can reach it.
const rise = 13;
const hull: h.Big = {
  metres,
  knots: [
    [0, 3, -5, -11, -8, 2.2, 2],
    [8, 9, 0, -16, -8, 2.3, 2],
    [42, 18, 9, -21, -6, 2.3, 2],
    [90, 23, 14, -23, -5, 2.4, 2],
    [140, 19, 14, -21, -3, 2.4, 2],
    [195, 25, 23, -32, -2, 2.4, 2],
    [255, 35, 33, -47, -3, 2.4, 1.9],
    [318, 37, 35, -53, -3, 2.4, 1.9],
    [386, 34, 31, -52, -2, 2.4, 1.9],
    [414, 31, 29, -45, -2, 2.4, 2],
    [470, 27, 25, -28, 0, 2.3, 2],
    [570, 20, 23, -17, 3, 2.2, 2],
    [650, 21, 31, -12, 9, 2.2, 2],
    [740, 32, rise + 32, rise - 32, rise, 2.1, 2.1],
    [860, 34, rise + 34, rise - 34, rise, 2, 2],
    [930, 24, rise + 24, rise - 24, rise, 2, 2],
  ],
};
const guns = { s: 428, r: 48 };
const drives = { at: 58, r: 25, s0: 672 };
const spokes = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3);
// As near to the middle as the chest reaches, or her stern would hang out of the
// bay of a star carrier.
const dock = 385;
const tones = [m.coat, m.coat, m.mane, 0x394150];

// Body, neck and chest, with a trench of open plant along the thin waist.
function body(b: HullBuilder) {
  const [flank] = h.trunk(b, hull, { step: 24, n: 28, trenches: [{ s: [462, 652], v: [0.42, 0.58], deep: 6, wall: m.mane }] });
  h.works(b, flank.floor, 34, { size: 8, high: 3.6, seed: 2 });
  h.pipes(b, flank.floor, [0.12, 0.88], 0.9, m.steel, { clamp: 12 });
  for (const wall of [flank.upper, flank.lower]) h.slits(b, wall, { seed: 3, rows: 1, dark: 0.2 });
  h.frames(b, flank.floor, 8, { high: 5.4, thick: 2.4 });
  m.mask(b, hull, [0, 146], { eye: [0.32, 0.82], open: 0.07, whiskers: 3 });
  // Decks on the brow and tiles on the nape.
  const nape = h.skinOf(hull, [58, 140], [0.62, 0.74], { lift: 2.8 });
  h.slits(b, h.cut(nape, [0, 0.96], [0, 0.75]), { seed: 5, dark: 0.3 });
  h.tiles(b, h.halves(h.skinOf(hull, [66, 140], [0.8, 1.2], { lift: 4.4 })), { size: [16, 8], paints: tones, seed: 6, high: [0.5, 1.1], leave: 0.25 });
  h.tiles(b, h.halves(h.skinOf(hull, [50, 122], [-0.34, 0.34], { lift: 2 })), { size: [18, 8], paints: tones, seed: 7, high: [0.6, 1.2], leave: 0.2 });

  const neck = h.halves(h.plate(b, hull, { s: [152, 262], v: [0.62, 1.38], rake: [14, 24], lift: [1.8, 5] })),
    back = h.halves(h.plate(b, hull, { s: [268, 396], v: [0.62, 1.38], rake: [24, 10], lift: [1.8, 5.4], paint: m.mane }));
  h.tiles(b, h.cut(neck, [0.05, 0.95], [0.2, 0.98]), { size: [20, 9], paints: tones, seed: 8 });
  h.tiles(b, h.cut(back, [0.05, 0.95], [0.2, 0.98]), { size: [22, 10], paints: tones, seed: 9 });
  for (const half of [neck, back]) h.slits(b, h.cut(half, [0.05, 0.95], [0.03, 0.17]), { seed: 10 });
  // The belly has to be flat where the clamp takes her.
  const belly = h.halves(h.plate(b, hull, { s: [156, 412], v: [-0.38, 0.38], rake: [14, 0], lift: [1.8, 4.4] })),
    share = (s: number) => (s - 156) / 256;
  h.tiles(b, h.cut(belly, [0.03, share(dock - 26)], [0.08, 0.96]), { size: [22, 10], paints: tones, seed: 11 });
  h.tiles(b, h.cut(belly, [share(dock - 24), 0.97], [0.08, 0.5]), { size: [22, 10], paints: tones, seed: 13 });

  // The waist: short scutes that overlap like the plates of a spine.
  const run = [466, 498, 530, 562, 594, 626];
  for (const [i, s] of run.entries()) {
    const over = h.halves(h.plate(b, hull, { s: [s, s + 36], v: [0.61, 1.39], rake: [12, 12], lift: [1.4, 6], paint: i % 2 ? m.mane : m.coat })),
      low = h.halves(h.plate(b, hull, { s: [s, s + 36], v: [-0.39, 0.39], rake: [12, 12], lift: [1.4, 5], paint: i % 2 ? m.coat : m.mane }));
    h.slits(b, h.cut(over, [0.2, 0.9], [0.06, 0.34]), { seed: 14 + i, dark: 0.25 });
    if (i % 2) h.cells(b, h.cut(low, [0.24, 0.86], [0.4, 0.62]), { size: 3.6, lamp: 0 });
  }
  m.hackles(b, hull, [262, 470], 6, { high: 9, wide: 0.06 });
  for (const s of [478, 540, 602]) m.slit(b, hull, [s, s + 40], [0.592, 0.61], { lid: false, lift: 1.2 });
  // The haunch: a hood where the waist runs in among the engines.
  const hood = h.halves(h.plate(b, hull, { s: [662, 742], v: [0.55, 1.45], rake: [0, 16], lift: [2, 6] }));
  h.tiles(b, h.cut(hood, [0.1, 0.9], [0.1, 0.96]), { size: [16, 8], paints: tones, seed: 15 });
  h.plate(b, hull, { s: [662, 742], v: [-0.42, 0.42], rake: [0, 16], lift: [2, 5], paint: m.mane });

  both((side) => {
    const only = side as 1 | -1;
    m.muscle(b, [80, 162], side * 18, -11, 11, 11, { peak: 0.45, lift: 1.6 });
    m.vane(b, [112, 168, side * 11, 11], [176, 206, side * 24, 28], [5, 1.4]);
    const high = { ...m.muscle(b, [172, 400], side * 17, 14, 14, 22, { peak: 0.45, lift: 2.6, second: m.mane }), metres },
      low = { ...m.muscle(b, [168, 410], side * 28, -8, 20, 28, { peak: 0.45, lift: 2.8 }), metres };
    h.tiles(b, h.skinOf(high, [214, 296], [0.5, 1.04], { only, lift: 2.2 }), { size: [17, 7], paints: tones, seed: 17, leave: 0.25 });
    // The great shoulder: tiles, two decks along its middle and a row of hatches.
    h.tiles(b, h.skinOf(low, [214, 300], [0.6, 1], { only, lift: 2.4 }), { size: [20, 8], paints: tones, seed: 18, leave: 0.2 });
    h.tiles(b, h.skinOf(low, [214, 300], [0.14, 0.42], { only, lift: 2.4 }), { size: [20, 8], paints: tones, seed: 19, leave: 0.2 });
    h.slits(b, h.skinOf(low, [212, 300], [0.45, 0.56], { only, lift: 2.4 }), { seed: 20, dark: 0.2 });
    h.cells(b, h.skinOf(low, [318, 366], [0.52, 0.72], { only, lift: 2.2 }), { size: 4.4 });
    h.slits(b, h.skinOf(low, [316, 378], [0.34, 0.46], { only, lift: 2.2 }), { seed: 21 });
  });
}

// A low sail behind the neck.
function sail(b: HullBuilder) {
  const base = m.on(hull, 226, 1)[2];
  for (const [i, [s0, s1, half, z0, z1]] of ([[216, 282, 8, 0, 13], [226, 276, 6, 13, 18.5], [236, 268, 4.4, 18.5, 23]] as const).entries()) {
    const walls = h.storey(b, metres, h.keepPlan(s0, s1, half, { nose: 0.5 }), base + z0, h.keepPlan(s0 + 5, s1 - 1, half - 0.8, { nose: 0.5 }), base + z1, i % 2 ? m.mane : m.coat);
    h.slits(b, i ? walls : h.cut(walls, [0, 1], [0.5, 1]), { seed: 24 + i, dark: 0.15, pitch: 3 });
  }
  h.mast(b, [254, 0, base + 23], 13, 0.7, { lamp: m.red });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  body(b);
  sail(b);

  // The gun ring: a heavy hoop on six short arms, a drum on each.
  hoop(b, guns.s, 0, 0, guns.r - 5, 7, m.coat, { n: 8, steps: 36, flat: 1 });
  for (const s of [-9, 9]) hoop(b, guns.s + s, 0, 0, guns.r - 3, 1.8, m.steel, { n: 5, steps: 36 });
  for (const [i, a] of spokes.entries()) {
    const c = Math.cos(a),
      d = Math.sin(a);
    tube(b, [[guns.s + 26, c * 18, d * 18], [guns.s, c * (guns.r - 4), d * (guns.r - 4)]], [7, 5], m.mane, { n: 6 });
    tube(b, [[guns.s - 14, c * 24, d * 24], [guns.s - 4, c * (guns.r - 6), d * (guns.r - 6)]], [2.2, 2.2], m.steel, { n: 5 });
    muzzles.push(...m.drum(b, guns.s, c * (guns.r + 1), d * (guns.r + 1), 20, [c, d], { guns: 1, reach: 3, bore: 0.2, n: 16 }));
    h.drumDress(b, metres, guns.s, c * (guns.r + 1), d * (guns.r + 1), 20, [c, d], { seed: 30 + Math.min(i, 6 - i), foot: true });
  }

  // Six engines round the tail, tied to it by pylons and to each other by hoops.
  for (const [i, a] of spokes.entries()) {
    const c = Math.cos(a),
      d = Math.sin(a),
      p = (k: number): P2 => [c * k, rise + d * k];
    m.longEngine(b, drives.s0, 1000, ...p(drives.at), drives.r, { n: 14 });
    h.engineDress(b, metres, drives.s0, 1000, ...p(drives.at), drives.r, a, { seed: 50 + (i < 4 ? i : 6 - i) * 7 });
    m.pylon(b, [712, 812, ...p(24)], [730, 806, ...p(40)], 10);
    m.pylon(b, [872, 922, ...p(20)], [880, 926, ...p(38)], 6);
    for (const w of [-5, 5]) tube(b, [[822, c * 32 - d * w, rise + d * 32 + c * w], [836, c * 38 - d * w, rise + d * 38 + c * w]], 1.4, m.steel, { n: 5 });
  }
  for (const s of [768, 898]) hoop(b, s, 0, rise, drives.at, 5, m.mane, { n: 6, steps: 36 });
  for (const s of [774, 904]) hoop(b, s, 0, rise, drives.at, 1.6, m.steel, { n: 4, steps: 30 });
  // The jump drive, in the middle of the ring.
  turned(b, 0, rise, [[922, 20], [944, 18], [960, 10], [968, 3]], m.ion, { n: 16, glow: 0.9 });
  for (const s of [930, 946]) hoop(b, s, 0, rise, 20 - (s - 930) * 0.2, 2.4, m.steel, { n: 6, steps: 24 });

  // The heat fins rise out of the gap between two engines on each side.
  both((side) => {
    const root: m.Chord = [690, 908, side * 45, 40],
      tip: m.Chord = [850, 968, side * 172, 78],
      thick: [number, number] = [8, 2.6];
    m.vane(b, root, tip, thick, m.mane);
    m.vane(b, [700, 890, side * 27, 34], [690, 908, side * 48, 41], [11, 9], m.coat);
    const flat = Math.hypot(tip[2] - root[2], tip[3] - root[3]),
      way: P2 = [(-side * (tip[3] - root[3])) / flat, Math.abs(tip[2] - root[2]) / flat];
    // Skin of the fin on one face: pipes full of heat, and tiles at the root.
    for (const up of [1, -1]) {
      const face = h.sheet(metres, 5, 8, [at(840), side * 100 * U, (57 - up * 30) * U], (t, u) => {
        const k = 0.14 + 0.72 * t,
          w = 0.08 + 0.88 * u,
          chord = root.map((r, i) => r + (tip[i] - r) * w),
          lift = up * (0.3 + (thick[0] + (thick[1] - thick[0]) * w) * 0.5 * (1 - Math.abs(k - 0.4) * 1.1));
        return [at(chord[0] + (chord[1] - chord[0]) * k), (chord[2] + way[0] * lift) * U, (chord[3] + way[1] * lift) * U];
      });
      h.pipes(b, [face], Array.from({ length: 15 }, (_, i) => 0.05 + i * 0.064), 1.1, 0xa8280f, { glow: 0.5, lift: -0.9 });
    }
    // A pod with a lamp at the tip.
    turned(b, tip[2], tip[3], [[836, 0.4], [846, 2.6], [860, 3.6], [956, 3.4], [972, 1.6]], m.steel, { n: 8 });
    b.box(at(853), tip[2] * U + side * 3.8 * U, tip[3] * U, 2.4, 0.3, 0.7, m.red, 1.8);
  });

  const [, , keel] = m.on(hull, dock, 0);
  m.dock(b, dock, keel - 4, gauge(metres), { belly: true, drop: 1.8 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.6, plates: [5, 2.2], gloss: 1.7, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: [
    m.halo(1000, drives.at, rise, drives.r),
    ...[1, -1].map((k) => m.halo(1000, drives.at / 2, rise + k * drives.at * Math.sin(Math.PI / 3), drives.r)),
  ],
  close: [
    { label: 'Gun ring', pose: [at(420), 0, 0, 2.45, 1.15, 160] },
    { label: 'Heat fins', pose: [at(830), 60 * U, rise * U, -2.4, 1.0, 210] },
  ],
  guns: { name: 'Heavy railguns', bolt: 'rail', color: 0xa8d0ff },
};
