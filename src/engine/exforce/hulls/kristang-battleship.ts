import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { at, ball, both, finish, hoop, type HullBuilder, placed, tube, turned, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  blades,
  brand,
  cabins,
  clad,
  claw,
  cover,
  curveOf,
  cut,
  dock,
  eye,
  furnace,
  guts,
  hide,
  housing,
  hull,
  iron,
  keep,
  leaf,
  lid,
  moss,
  olive,
  on,
  pipe,
  rust,
  scale,
  scar,
  scute,
  skull,
  slit,
  slits,
  soot,
  steel,
  stinger,
  thorn,
  tile,
  vent,
  wallAt,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang battleship, a fortress in two blocks. The forward block is all
// armor and guns: three heavy turrets climb its back and two hang side by side
// under it. A short waist joins it to the block of the drives, and under the
// waist hangs the trunk with her docking collar. She is old and shows it, and
// what she took from beaten enemies is bolted to her bow plate.
const metres = 620;

const fore = beast([
  [84, 78, 66, 72, 122, 42, 122, -46, 88, -80, -82],
  [150, 98, 80, 90, 148, 54, 148, -58, 106, -98, -100],
  [300, 112, 88, 104, 162, 60, 162, -62, 114, -108, -110],
  [420, 108, 84, 100, 156, 56, 156, -58, 110, -102, -104],
  [484, 80, 64, 72, 112, 40, 112, -42, 80, -74, -76],
]);
const waist = beast([
  [460, 56, 42, 52, 68, 28, 68, -30, 46, -54, -56],
  [620, 56, 42, 52, 68, 28, 68, -30, 46, -54, -56],
]);
const aft = beast([
  [584, 80, 64, 72, 116, 42, 116, -44, 84, -76, -78],
  [648, 122, 92, 112, 172, 62, 172, -66, 122, -114, -116],
  [800, 132, 96, 122, 184, 68, 184, -72, 130, -124, -126],
  [936, 124, 90, 114, 174, 62, 174, -66, 122, -116, -118],
]);

// The barbette of a turret, from the deck up, or down with a negative lift.
function barbette(b: HullBuilder, s: number, z0: number, z1: number, r: number, y = 0) {
  const ring = (z: number, f: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI) / 6;
      return [at(s - r * f * Math.cos(a)), (y + r * f * Math.sin(a)) * U, z * U];
    });
  b.loft([ring(z0, 1.24), ring(z0 + (z1 - z0) * 0.3, 1.16), ring(z1 - (z1 - z0) * 0.12, 1.08), ring(z1, 1)], iron, steel);
}

// The bow plate, and the trophies on it.
function prow(b: HullBuilder) {
  housing(b, [[18, 196, 128, 0, 0], [28, 232, 160, 0, 0], [66, 252, 176, 0, -2], [96, 236, 164, 0, -2]], scale, { cut: 44, cap: moss });
  // A frame of heavy strips over the edge of the plate.
  both((side) => {
    housing(b, [[70, 16, 104, side * 124, -2], [24, 14, 88, side * 112, 0], [16, 8, 80, side * 104, 0]], iron, { cut: 4 });
    claw(b, [[120, side * 126, -62], [70, side * 116, -80], [26, side * 92, -84], [0, side * 70, -74]], [[34, 40], [32, 36], [22, 24], [3, 4]], iron, { bands: 4, trim: hide });
    claw(b, [[130, side * 128, 58], [80, side * 118, 72], [40, side * 100, 74], [14, side * 82, 66]], [[30, 34], [26, 28], [16, 18], [3, 4]], iron, { bands: 4, trim: hide });
  });
  const face = 17;
  clad(b, wallAt(b, 18, [-78, 78, -58, 58], 1), moss, { busy: 0, grain: 0.8, seed: 4 });
  // A curved plate of Ruhar blue, held by four bolts.
  placed(
    b,
    (p) => {
      housing(p, [[506, 62, 36], [499, 60, 34], [494, 46, 22]], 0x8ea3b5, { cut: 9 });
      housing(p, [[494.4, 42, 4, 0, -4], [492.6, 42, 4, 0, -4]], 0xd8c7a4, { cut: 1 });
      for (const y of [-25, 25]) for (const z of [-12, 12]) ball(p, 496, y, z, 3, steel, { n: 6 });
    },
    [face, -50, 30],
    { roll: 0.24 },
  );
  // Half a wing case from a Jeraptha ship, still polished.
  placed(
    b,
    (p) => {
      turned(p, 0, 0, [[506, 27], [499, 26], [492, 20], [487, 10], [485.4, 0.4]], 0x17242c, { n: 14, squash: 0.62 });
      tube(p, [[503, -26, 0], [488, -12, 0], [485, 0, 0], [488, 12, 0], [503, 26, 0]], 1.3, 0x3f9d6a, { n: 5 });
    },
    [face, 48, 34],
    { roll: -0.5 },
  );
  // A drum ring from a Thuranin hull, with a bite out of it.
  hoop(b, face - 4, 0, -14, 25, 5, 0xaab2b0, { from: -0.5, to: 4.6, steps: 18 });
  hoop(b, face - 6, 0, -14, 18, 2, 0x7d8784, { from: -0.5, to: 4.6, steps: 14, n: 5 });
  // Snapped fins and a row of cut-down gun barrels.
  thorn(b, [face, 34, -34], [face, 58, -44], [face - 6, 84, -8], 6, 0x5d4a5e);
  thorn(b, [face, 48, -40], [face, 70, -44], [face - 6, 92, -20], 6, 0x5d4a5e);
  for (let i = 0; i < 4; i++) tube(b, [[face - 4, -84 + i * 12, -46], [face - 4, -80 + i * 12, -16 - (i % 2) * 7]], 3.4, i % 2 ? steel : 0x9a8462, { n: 7 });
  housing(b, [[face + 1, 50, 5, -64, -36], [face - 8, 50, 5, -64, -36]], iron, { cut: 1 });
  // The chain that holds the ring.
  for (const e of [-1, 1]) {
    const chain = curveOf([[face - 6, e * 22, -6], [face - 7, e * 46, 4], [face - 6, e * 76, 4], [face - 2, e * 98, 20]], 4);
    chain.forEach(([s, y, z], i) => {
      const [, ny, nz] = chain[Math.min(i + 1, chain.length - 1)];
      if (i + 1 < chain.length) tube(b, [[s, y, z], [s, ny, nz]], i % 2 ? 2.6 : 1.5, worn, { n: 5 });
    });
  }
}

function geometry() {
  const b = yard(metres, { grain: 14, busy: 0.65 });
  const muzzles: Vec3[] = [];
  hull(b, fore, hide, { step: 60 });
  lid(b, fore, 84, soot);
  lid(b, fore, 484, iron);
  hull(b, waist, hide, { step: 160 });
  hull(b, aft, hide, { step: 60 });
  lid(b, aft, 584, iron);
  lid(b, aft, 936, soot);
  prow(b);

  cover(b, fore, 96, 262, 0.02, 0.62, hide, { seed: 1 });
  cover(b, fore, 96, 262, -0.02, -0.62, hide, { seed: 2 });

  // ---- The guns: three turrets on the steps of an armored keep, two below.
  for (const [s0, s1, low, top, wide, paint] of [
    [258, 492, 84, 134, 128, scale],
    [376, 488, 128, 168, 106, moss],
  ]) {
    housing(b, [[s1, wide * 0.8, top - low - 12, 0, (low + top) / 2 - 6], [s1 - 16, wide, top - low, 0, (low + top) / 2], [s0 + 22, wide, top - low, 0, (low + top) / 2], [s0, wide * 0.66, (top - low) * 0.55, 0, low + (top - low) * 0.3]], paint, { cut: 16 });
    // Ribs hold the walls of each step, with lit loopholes between them.
    both((side) => {
      for (let s = s0 + 40; s < s1 - 16; s += 34) {
        claw(b, [[s, side * (wide / 2 - 8), top + 1], [s, side * (wide / 2 + 3), top - 14], [s + 5, side * (wide / 2 + 12), low + 4]], [[9, 8], [9, 9], [9, 6]], iron, { up: [1, 0, 0] });
        if (s + 24 < s1 - 16) b.box(at(s + 17), side * (wide / 2 + 0.5) * U, (top - 22) * U, 12 * U, 1.4 * U, 3 * U, slit, 1.6);
      }
    });
  }
  for (const [s, deck, z, r] of [
    [196, 98, 120, 42],
    [318, 130, 154, 44],
    [430, 164, 188, 44],
  ]) {
    barbette(b, s, deck, z - 4, r);
    muzzles.push(...skull(b, s, 0, z, r, { barrels: 3, reach: 2.5, paint: scale, trim: moss }));
  }
  // The two below hang side by side, so that nothing stands far below the
  // trunk of the collar. A keel plate and the shot hoists lie between them.
  housing(b, [[470, 150, 26, 0, -104], [448, 184, 34, 0, -106], [262, 184, 34, 0, -106], [226, 150, 20, 0, -102]], scale, { cut: 13 });
  housing(b, [[452, 30, 22, 0, -124], [430, 40, 28, 0, -126], [250, 40, 28, 0, -126], [226, 24, 18, 0, -122]], iron, { cut: 8 });
  both((side) => {
    barbette(b, 330, -118, -124, 38, side * 58);
    muzzles.push(...skull(b, 330, side * 58, -126, 36, { flip: true, reach: 2.8, paint: scale, trim: moss }));
    for (let i = 0; i < 4; i++) claw(b, [[270 + i * 52, side * 20, -118], [272 + i * 52, side * 30, -132], [280 + i * 52, side * 22, -142]], [[9, 9], [8, 9], [3, 4]], iron, { up: [1, 0, 0] });
  });

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // ---- The forward block: a deck edge, a shoulder and two belts of armor.
    for (const [s0, s1, paint] of [
      [92, 190, moss],
      [168, 274, scale],
      [250, 360, hide],
      [334, 440, scale],
    ]) {
      scute(b, fore, s0, s1, q(0.62, 1.95), paint, { rise: [4, 15], spike: 18, tip: 0.7, sharp: 1.3, kick: 6, thick: 6, band: 5 });
      const [, y, z] = on(fore, s1, side * 2);
      thorn(b, on(fore, s1 - 46, side * 1.97, 11), on(fore, s1 + 4, side * 1.97, 15), [s1 + 46, y + side * 40, z + 26], 13, iron, { bend: 7 });
    }
    for (const [s0, s1, paint] of [
      [98, 186, scale],
      [192, 280, side > 0 ? rust : scale],
      [286, 374, scale],
      [380, 456, side > 0 ? scale : bare],
    ]) {
      scute(b, fore, s0, s1, q(2.04, 2.96), paint, { rise: [6, 12], spike: 10, thick: 6, band: 4 });
      scute(b, fore, s0 + 12, s1 - 10, q(2.22, 2.62), paint === bare ? bare : hide, { rise: [14, 18], spike: 8, thick: 5, band: 3 });
      scute(b, fore, s0, s1, q(3.05, 4.3), scale, { rise: [4, 11], spike: 12, thick: 5, band: 4 });
    }
    // Casemates low on the flank, each with two masers.
    for (const s of [214, 316]) {
      housing(b, [[s + 60, 22, 24, side * 172, -36], [s + 40, 34, 34, side * 178, -36], [s, 34, 34, side * 178, -36], [s - 14, 24, 24, side * 176, -36]], moss, { cap: soot, grain: 0.6, seed: s });
      for (const z of [-43, -29]) tube(b, [[s, side * 178, z], [s - 52, side * 178, z]], [4.6, 3.6], steel, { n: 7, cap: eye });
    }
    slits(b, fore, 290, 376, side * 2.82, 2);
    slits(b, fore, 102, 180, side * 2.82, 2);

    // ---- The waist: four girders, bare machinery and the side collars.
    for (const [y, z] of [[66, 46], [66, -48]]) {
      housing(b, [[470, 26, 26, side * y, z], [604, 26, 26, side * y, z]], scale, { cut: 6 });
      for (const s of [500, 572]) housing(b, [[s - 7, 32, 32, side * y, z], [s + 7, 32, 32, side * y, z]], iron, { cut: 7 });
    }
    // A tank for the drives lies along each side, with a pressure door in it.
    turned(b, side * 70, 0, [[496, 14], [502, 22], [512, 25], [560, 25], [570, 22], [576, 14]], iron, { n: 14 });
    for (const s of [518, 554]) turned(b, side * 70, 0, [[s - 3, 27], [s + 3, 27]], steel, { n: 14, cap: soot });
    airlock(b, 536, side * 94, 0, [side, 0], 3.4);
    guts(b, waist, 474, 604, side * 0.12, side * 0.95, 71 + side);
    guts(b, waist, 488, 590, side * 1.1, side * 1.9, 51 + side, { grain: 13 });
    guts(b, waist, 488, 590, side * 3.1, side * 3.9, 61 + side, { grain: 13 });
    pipe(b, waist, 476, 604, side * 2.2, 5, rust);
    pipe(b, waist, 476, 604, side * 2.8, 5, steel);

    // ---- The block of the drives: thicker plates, three layers deep.
    for (const [s0, s1, paint] of [
      [592, 700, scale],
      [674, 792, hide],
      [764, 872, scale],
      [846, 950, moss],
    ]) {
      scute(b, aft, s0, s1, q(0.3, 1.94), paint, { rise: [5, 19], spike: 22, tip: 0.66, sharp: 1.3, kick: 7, thick: 7, band: 5 });
      scute(b, aft, s0 + 4, s1, q(2.05, 2.95), paint === moss ? scale : paint === hide ? moss : scale, { rise: [5, 18], spike: 22, sharp: 1.3, kick: 6, thick: 7, band: 5 });
      scute(b, aft, s0 + 4, s1, q(3.05, 4.92), scale, { rise: [4, 14], spike: 16, thick: 6, band: 4 });
      const [, y, z] = on(aft, s1, side * 2);
      thorn(b, on(aft, s1 - 50, side * 1.97, 14), on(aft, s1 + 4, side * 1.97, 19), [Math.min(s1 + 50, 1000), y + side * 44, z + 34], 14, iron, { bend: 8 });
      thorn(b, on(aft, s1 - 50, side * 3.03, 10), on(aft, s1 + 4, side * 3.03, 15), [Math.min(s1 + 44, 998), y + side * 34, -112], 14, iron, { bend: -6 });
    }
    scute(b, aft, 712, 826, q(2.3, 2.7), side > 0 ? bare : olive, { rise: [20, 24], spike: 12, thick: 5 });
    slits(b, aft, 606, 672, side * 2.5, 5);
    slits(b, aft, 870, 936, side * 2.5, 3);
    vent(b, aft, 732, 800, side * 3.3, side * 3.8, 6);

    // Six drives in two rows of three, with a visor of armor over each row.
    for (const z of [54, -56]) furnace(b, 1000, side * 112, z, cut(98, 92, 0.24), 76, { bars: 3 });
    // The scars. Nobody on board would paint over one.
    const cuts: [number, number, number, number, number][] = side > 0
      ? [[232, 2.3, 262, 2.9, 5], [402, 1.2, 440, 1.8, 6], [690, 2.2, 748, 2.92, 7], [820, 0.9, 850, 1.7, 6]]
      : [[120, 1.1, 158, 1.8, 6], [330, 2.1, 352, 2.8, 5], [640, 1.0, 676, 1.8, 6], [858, 2.2, 884, 2.9, 6]];
    cuts.forEach(([s0, a, s1, c, w], i) => scar(b, s0 < 480 ? fore : aft, s0, side * a, s1, side * c, w, 3 + i + (side > 0 ? 9 : 0)));
    // Clan marks, and small guns along the deck edges.
    brand(b, fore, 146, side * 1.45, 11);
    brand(b, aft, 905, side * 2.5, 13);
    for (const [s, q] of [[236, 0.8], [292, 0.8], [348, 0.8], [470, 1.4]]) stinger(b, fore, s, side * q, 3.2);
    for (const [s, q] of [[664, 1.8], [900, 0.9]]) stinger(b, aft, s, side * q, 3.2);
    stinger(b, aft, 610, side * 1.2);
    stinger(b, aft, 760, side * 1.2);
    stinger(b, aft, 700, side * 4.4);
  });
  for (const z of [54, -56]) furnace(b, 1000, 0, z, cut(98, 92, 0.24), 76, { bars: 3 });
  for (const z of [54, -56]) housing(b, [[930, 330, 20, 0, z + (z > 0 ? 58 : -58)], [976, 316, 14, 0, z + (z > 0 ? 58 : -58)]], z > 0 ? moss : scale, { cut: 5 });
  housing(b, [[930, 330, 10, 0, -1], [968, 322, 8, 0, -1]], iron, { cut: 3 });

  // The docking trunk. It brings the collar down to the level of the two blocks,
  // so that a clamp can reach it.
  const trunk = keep(b, [[-44, 500, 572, 34], [-74, 494, 580, 40], [-112, 486, 588, 46], [-122, 484, 590, 42]], scale, { cut: 14 });
  for (const f of trunk.slice(0, 2)) cabins(b, f, all(f, 6), 3, { seed: 3 });
  both((side) => {
    for (const s of [500, 536, 572]) claw(b, [[s, side * 40, -54], [s, side * 56, -80], [s, side * 52, -112], [s, side * 40, -126]], [[12, 12], [12, 14], [10, 12], [4, 5]], iron, { up: [1, 0, 0] });
    tube(b, [[470, side * 30, -84], [488, side * 30, -96]], 6, rust, { n: 6 });
    tube(b, [[588, side * 30, -92], [606, side * 30, -84]], 6, steel, { n: 6 });
  });
  dock(b, 537, -127, gauge(metres), -1, { paint: moss });
  airlock(b, 536, 0, 58, [0, 1], 3.4);

  // ---- The citadel on the after block: three steps of leaning walls, lit from
  // inside, and a bridge on top that looks out over the guns.
  const lower = keep(b, [[108, 630, 874, 72], [138, 648, 860, 65], [163, 668, 846, 58]], scale, { cut: 20 }),
    upper = keep(b, [[161, 682, 834, 48], [187, 696, 826, 42]], moss, { cut: 13 }),
    bridge = keep(b, [[183, 690, 798, 37], [190, 676, 806, 46], [202, 682, 804, 43], [209, 700, 794, 32]], scale, { cut: 15, busy: 0.2 });
  for (const f of lower.slice(0, 2)) cabins(b, f, [14, all(f)[1] - 14, 10, all(f)[3] - 4], 5, { seed: 1 });
  for (const f of upper.slice(0, 2)) cabins(b, f, all(f, 4), 3, { seed: 2, tint: 0xffd9a0 });
  for (const [i, f] of bridge.entries()) {
    const [, u, , v] = all(f);
    if (i < 3) leaf(b, f, [u * 0.04, u * (i < 2 ? 0.55 : 0.96), v * 0.42, v * 0.56], 0.9, eye, { glow: 1.5, side: soot });
  }
  blades(b, lower[3], [6, all(lower[3])[1] - 6, 6, all(lower[3])[3] - 6], 9, 2.6);
  both((side) => {
    for (let i = 0; i < 5; i++) {
      const s = 672 + i * 40;
      claw(b, [[s, side * 56, 166], [s, side * 66, 150], [s + 3, side * 78, 118], [s + 4, side * 84, 104]], [[9, 9], [9, 11], [10, 12], [6, 6]], iron, { up: [1, 0, 0] });
    }
    housing(b, [[846, 26, 20, side * 40, 170], [838, 30, 24, side * 40, 172], [806, 30, 24, side * 40, 172], [798, 22, 14, side * 40, 170]], iron, { cut: 6 });
    thorn(b, [752, side * 38, 204], [806, side * 36, 202], [872, side * 78, 256], 11, iron, { bend: 8 });
    ball(b, 780, side * 18, 214, 9, steel, { n: 12 });
    tube(b, [[760, side * 8, 206], [764, side * 9, 246], [776, side * 10, 276]], [1.6, 0.4], steel, { n: 5 });
    tile(b, aft, 868, 922, side * 0.06, side * 0.24, 6, iron, { bevel: 3 });
  });
  skull(b, 892, 0, 150, 30, { aim: -1, reach: 1.9, paint: scale, trim: moss });
  thorn(b, [884, 0, -122], [944, 0, -120], [998, 0, -152], 14, iron, { bend: 8 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1.1, plates: [5, 2.4], gloss: 0.6, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [0, 54 * U, 34, -194],
    [0, -56 * U, 34, -194],
    [112 * U, 54 * U, 34, -194],
    [112 * U, -56 * U, 34, -194],
  ],
  close: [
    { label: 'Trophies', pose: [188, 0, -2, 1.15, 1.35, 150] },
    { label: 'Main guns', pose: [76, 0, 58, 0.7, 1.0, 230] },
  ],
  guns: { name: 'Five heavy turrets', bolt: 'plasma', color: 0xff7a40 },
};
