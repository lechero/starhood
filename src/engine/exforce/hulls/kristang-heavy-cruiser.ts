import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { at, ball, both, finish, type HullBuilder, strand, tube, U, type P2 } from '../parts';
import {
  all,
  bare,
  beast,
  blades,
  brand,
  cabins,
  clad,
  clan,
  claw,
  cover,
  cut,
  dock,
  eye,
  fire,
  furnace,
  gate,
  ground,
  guts,
  hide,
  hold,
  housing,
  hull,
  iron,
  keep,
  leaf,
  lid,
  moss,
  olive,
  on,
  over,
  pipe,
  pit,
  railgun,
  rust,
  scale,
  scute,
  shifted,
  skull,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  vent,
  wallAt,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang heavy cruiser, a battering ram with shoulders. Six railguns look
// out of a long armored snout in two rows. The hull then widens into two blocks
// that hold the ship-killer missiles, and each block ends in a hangar that
// launches aft, over the flat deck of the drives. Her belly is the one flat
// place on her, so the docking collar sits there.
const metres = 430;

const snout = beast([
  [112, 58, 58, 52, 82, 26, 82, -40, 58, -62, -64],
  [170, 68, 62, 61, 92, 30, 92, -48, 64, -74, -76],
  [330, 80, 62, 72, 98, 34, 98, -56, 68, -84, -86],
  [470, 96, 62, 87, 104, 40, 104, -62, 72, -92, -94],
  [640, 100, 58, 91, 98, 42, 98, -62, 70, -92, -94],
  [790, 82, 54, 74, 88, 36, 88, -56, 62, -84, -86],
]);
const block = (side: number) =>
  beast(
    [
      [418, 24, 26, 20, 44, 0, 44, -26, 30, -42, -44],
      [470, 58, 46, 52, 74, 22, 74, -42, 52, -66, -68],
      [560, 74, 52, 67, 88, 30, 88, -46, 60, -74, -76],
      [700, 74, 52, 67, 88, 30, 88, -46, 60, -74, -76],
      [806, 66, 50, 60, 82, 27, 82, -30, 58, -34, -36],
    ],
    side * 152,
    4,
  );
// The low wide deck over the drives.
const deck = beast([
  [716, -24, 150, -24, 196, -36, 196, -70, 160, -92, -94],
  [800, -20, 160, -20, 208, -34, 208, -76, 168, -98, -100],
  [900, -20, 158, -20, 204, -34, 204, -76, 166, -98, -100],
  [932, -24, 150, -24, 194, -37, 194, -73, 160, -92, -94],
]);
const hangar = { front: 690, back: 806, half: 46, floor: -16, roof: 50 };

// A hangar in the back of a shoulder, open towards the stern.
function berth(b: HullBuilder, side: number) {
  const { front, back, half, floor, roof } = hangar,
    y = side * 152;
  hold(b, [front, back], y, half, [floor, roof], { seed: 3, mark: 0.5 });
  const box = (s: number, w: number, z: number, l: number, wide: number, h: number, paint: number, glow = 0) =>
    b.box(at(s), (y + w) * U, z * U, l * U, wide * U, h * U, paint, glow);
  // The frame of the mouth, with claws for a shutter.
  for (const e of [-1, 1]) {
    housing(b, [[back - 8, 10, roof - floor + 16, y + e * (half + 5), (floor + roof) / 2], [back + 6, 10, roof - floor + 16, y + e * (half + 5), (floor + roof) / 2]], scale, { cut: 3 });
    box(back + 6.6, e * (half + 5), roof - 10, 1, 3, 14, eye, 1.4);
  }
  housing(b, [[back - 8, half * 2 + 20, 11, y, roof + 5], [back + 8, half * 2 + 20, 11, y, roof + 5]], moss, { cut: 3 });
  for (const w of [-30, -10, 10, 30]) claw(b, [[back - 2, y + w, roof + 4], [back + 8, y + w, roof - 4], [back + 5, y + w, roof - 14]], [[7, 7], [6, 7], [2, 2]], worn, { up: [0, 1, 0] });
  // Guide lamps and rails run out over the deck to the stern.
  for (const e of [-1, 1]) {
    for (let i = 0; i < 7; i++) box(back + 12 + i * 16, e * 34, -18.4, 7, 3, 1.6, i % 3 ? eye : fire, 1.4);
    box((back + 924) / 2, e * 16, -18.4, 924 - back, 2.4, 2, worn);
  }
}

// The four doors for the ship-killers, in the sloped outer roof of a shoulder.
// Two stand open over three rounds each. Sizes are in metres.
function killers(b: HullBuilder, side: number) {
  const f = ground(b, block(side), 528, 772, side * 1.07, side * 1.93),
    [, long, , wide] = all(f),
    pitch = long / 4;
  leaf(b, f, [-1, long + 1, 0.2, wide - 0.2], 1.1, iron, { side: soot });
  for (let i = 0; i < 4; i++) {
    const [u0, u1, v0, v1] = [i * pitch + 1.6, (i + 1) * pitch - 1.6, 2.4, wide - 1.6];
    leaf(b, f, [u0 - 0.9, u1 + 0.9, v0 - 0.9, v1 + 0.9], 2.4, scale, { foot: 1.1, side: soot });
    // Hinges along the upper edge, and a mark at the lower one.
    for (const t of [0.14, 0.5, 0.86]) leaf(b, f, [u0 + (u1 - u0) * t - 1, u0 + (u1 - u0) * t + 1, v0 - 1.3, v0 + 0.5], 3.5, steel, { side: iron });
    for (let k = 0; k < 7; k++) leaf(b, f, [u0 + ((u1 - u0) * (k + 0.1)) / 7, u0 + ((u1 - u0) * (k + 0.55)) / 7, v1 + 0.2, v1 + 0.75], 2.5, k % 2 ? worn : rust, { flat: true });
    if (i === 0 || i === 3) {
      const door = i ? olive : moss;
      for (const [a, c] of [[v0, (v0 + v1) / 2 - 0.15], [(v0 + v1) / 2 + 0.15, v1]]) {
        leaf(b, f, [u0, u1, a, c], 3.1, soot, { foot: 2.4 });
        clad(b, shifted(f, 3.1), door, { grain: 0.52, busy: 0, seed: 20 + i }, [u0, u1, a, c]);
      }
      leaf(b, f, [u0 + 1.2, u0 + 2.4, (v0 + v1) / 2 - 1.4, (v0 + v1) / 2 + 1.4], 4, fire, { glow: 1.3 });
      continue;
    }
    leaf(b, f, [u0, u1, v0, v1], 2.5, pit, { flat: true });
    // The rounds lie side by side with their noses to the bow.
    for (let k = 0; k < 3; k++) {
      const v = v0 + ((v1 - v0) * (k + 0.5)) / 3,
        q = ((v1 - v0) / 6) * 0.84,
        body = [u1 - 0.6, u1 - 2, u0 + 6, u0 + 3.4, u0 + 1.4, u0 + 0.5].map((u) => over(f, u, v, 2.6 + q * 0.55));
      strand(b, body, [0.7, 1, 1, 0.82, 0.4, 0.08].map((r) => (r * q) / f.metres), (i + k) % 3 ? worn : rust, { n: 9 });
      for (const u of [u0 + 8, u1 - 4]) strand(b, [over(f, u, v, 2.6 + q * 0.55), over(f, u + 1.1, v, 2.6 + q * 0.55)], (q * 1.07) / f.metres, k === 1 ? clan : iron, { n: 9 });
    }
    // The door stands up on its hinges, with ribs on its inner side.
    const edge = (h: number, d: number) => [over(f, u0, v0 - d, h), over(f, u1, v0 - d, h), over(f, u1, v0 - d - 0.9, h), over(f, u0, v0 - d - 0.9, h)];
    b.loft([edge(2.6, 0), edge(10, 1.6), edge(15.4, 3.6)], moss, worn);
    for (const t of [0.2, 0.5, 0.8]) {
      const u = u0 + (u1 - u0) * t,
        rib = (h: number, d: number, w: number) => [over(f, u - 0.5, v0 - d + w, h), over(f, u + 0.5, v0 - d + w, h), over(f, u + 0.5, v0 - d, h), over(f, u - 0.5, v0 - d, h)];
      b.loft([rib(2.8, 0, 1.2), rib(10, 1.6, 0.8), rib(14.8, 3.4, 0.5)], iron);
    }
  }
}

function geometry() {
  const b = yard(metres);
  const muzzles: Vec3[] = [];
  hull(b, snout, hide, { step: 50 });
  lid(b, snout, 112, soot);
  hull(b, deck, hide, { step: 50 });
  lid(b, deck, 932, soot);
  lid(b, snout, 790, iron);
  // The wall between the hangars: the great store door, the windows of the deck
  // watch over it, and coolers on both sides.
  const aft = wallAt(b, 790.6, [-72, 72, -19, 36]),
    high = wallAt(b, 790.6, [-54, 54, 38, 72]);
  clad(b, aft, scale, { busy: 1.4, grain: 0.7, seed: 6 });
  clad(b, high, scale, { busy: 0.4, grain: 0.6, seed: 8 });
  gate(b, aft, [22, 40, 5, all(aft)[3] - 1.4], moss);
  for (const u of [3, 45]) blades(b, aft, [u, u + 14, 4, 18], 8, 1.6);
  cabins(b, high, [5, all(high)[1] - 5, 0, all(high)[3]], 3, { seed: 5 });
  // ---- Two rows of three railguns in a barred mouth.
  for (const z of [26, -28]) {
    for (const y of [-50, 0, 50]) {
      muzzles.push(railgun(b, 190, y, z, 34, 190, { paint: scale, clamps: 3 }));
      housing(b, [[124, 44, 46, y, z], [100, 40, 42, y, z]], iron, { cap: soot });
    }
    housing(b, [[116, 150, 7, 0, z], [92, 144, 6, 0, z]], steel, { cut: 2 });
  }
  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // The lips: heavy plates that open towards the bow above, beside and below.
    scute(b, snout, 206, 84, q(0.05, 1.94), moss, { rise: [4, 16], spike: -18, tip: 0.1, thick: 9, band: 5, lead: 0 });
    scute(b, snout, 206, 96, q(2.04, 2.96), scale, { rise: [4, 15], spike: -16, tip: 0.5, thick: 9, band: 5, lead: 0 });
    scute(b, snout, 206, 84, q(3.05, 4.95), scale, { rise: [4, 16], spike: -18, tip: 0.9, thick: 9, band: 5, lead: 0 });
    thorn(b, on(snout, 180, side * 1.96, 12), on(snout, 118, side * 1.96, 14), [38, side * 118, 58], 13, iron);
    thorn(b, on(snout, 180, side * 3.04, 12), on(snout, 118, side * 3.04, 14), [38, side * 112, -80], 13, iron);

    // ---- The snout: long rows of plate, heavier towards the shoulders.
    for (const [s0, s1, paint] of [
      [200, 296, scale],
      [272, 372, hide],
      [346, 452, scale],
      [424, 540, hide],
      [512, 636, scale],
      [608, 726, hide],
    ]) {
      scute(b, snout, s0, s1, q(1.03, 1.95), paint, { rise: [4, 16], spike: 18, tip: 0.7, sharp: 1.3, kick: 7, thick: 5 });
      if (s0 < 420) scute(b, snout, s0, s1, q(2.05, 2.95), paint === hide ? moss : scale, { rise: [4, 14], spike: 20, sharp: 1.3, thick: 5 });
      if (s0 < 420) scute(b, snout, s0, s1, q(3.08, 4.9), scale, { rise: [3, 9], spike: 12, thick: 4 });
    }
    slits(b, snout, 300, 366, side * 2.34, 2);
    pipe(b, snout, 210, 430, side * 2.0, 5, steel);

    // ---- The shoulders.
    const h = block(side);
    hull(b, h, hide, { to: hangar.front, step: 50 });
    hull(b, h, hide, { band: [0, 3], from: hangar.front, step: 60 });
    hull(b, h, hide, { band: [3, 5], from: hangar.front, step: 60 });
    lid(b, h, 418, hide);
    berth(b, side);
    // The prow of the shoulder: three plates to a ram, with a maser under it.
    scute(b, h, 420, 520, [-1.96, 1.96], moss, { rise: [4, 15], spike: 22, sharp: 1.3, thick: 5 });
    scute(b, h, 420, 520, q(2.04, 2.96), scale, { rise: [4, 13], spike: 20, thick: 5 });
    claw(b, [[540, side * 152, -8], [430, side * 152, -10], [366, side * 152, -20], [312, side * 150, -36]], [[120, 96], [96, 76], [58, 48], [6, 8]], scale);
    claw(b, [[470, side * 152, 24], [400, side * 152, 12], [344, side * 152, -8]], [[44, 30], [36, 26], [6, 6]], moss);
    claw(b, [[500, side * 226, 14], [420, side * 214, 6], [346, side * 186, 0]], [[22, 64], [24, 56], [4, 8]], side > 0 ? moss : bare);

    killers(b, side);
    // The outer wall: a hanging row of plates.
    for (const [s0, s1, paint] of [
      [520, 606, scale],
      [592, 690, side > 0 ? scale : rust],
      [676, 792, scale],
    ]) {
      scute(b, h, s0, s1, q(2.05, 2.96), paint, { rise: [4, 14], spike: 18, sharp: 1.3, thick: 5 });
      scute(b, h, s0, s1, q(3.06, 4.4), scale, { rise: [3, 9], spike: 10, thick: 4 });
      thorn(b, on(h, s1 - 48, side * 2.98, 10), on(h, s1 + 2, side * 2.98, 13), [s1 + 46, side * 284, -92], 12, iron, { bend: 6 });
    }
    slits(b, h, 530, 600, side * 2.36, 2);
    slits(b, h, 612, 688, side * 2.36, 2, { lit: 0.6 });
    for (const [s0, s1, paint] of [
      [540, 640, scale],
      [614, 714, moss],
      [690, 796, scale],
    ])
      scute(b, h, s0, s1, [side * 0.94, side * -1.5], paint, { rise: [4, 14], spike: 16, thick: 5 });
    muzzles.push(...skull(b, 500, side * 152, 66, 26, { reach: 2.6, paint: scale, trim: moss }));

    // The gap between block and keel, with the hoists and feed lines in it.
    guts(b, snout, 500, 700, side * 2.1, side * 2.9, 31 + side, { grain: 9 });
    for (const s of [470, 560, 650]) tube(b, [[s, side * 70, 20], [s, side * 112, 24]], 11, iron, { n: 6 });

    // ---- The drives: four in one flat row under the hangar deck.
    for (const y of [52, 152]) furnace(b, 1000, side * y, -58, cut(88, 66, 0.2), 74, { bars: 3 });
    scute(b, deck, 806, 928, q(2.04, 2.94), moss, { rise: [4, 11], spike: 18, thick: 4 });
    scute(b, deck, 726, 814, q(2.04, 2.94), scale, { rise: [4, 11], spike: 14, thick: 4 });
    for (const [s0, s1] of [[730, 820], [828, 924]]) {
      scute(b, deck, s0, s1, q(3.06, 4.0), scale, { rise: [3, 8], spike: 10, thick: 4 });
      scute(b, deck, s0, s1, q(4.1, 4.95), scale, { rise: [3, 7], spike: 8, thick: 4 });
    }
    thorn(b, [842, side * 204, -44], [924, side * 200, -46], [1000, side * 268, -30], 14, iron, { bend: 10 });
    vent(b, deck, 822, 920, side * 0.36, side * 0.56, 7);
    spitter(b, 974, side * 102, -58, 11, 44);
    // The bare belly and the flight deck wear small plates.
    cover(b, snout, 440, 716, side * 3.1, side * 4.98, hide, { seed: 3 });
    cover(b, snout, 640, 716, side * 2.06, side * 2.94, hide, { seed: 4 });
    // The bellies of the shoulder blocks, in larger plates.
    for (const e of [-1, 1]) cover(b, h, 440, 690, e * 3.1, e * 4.94, hide, { seed: 6 + e, grain: 1.5, busy: 0.4 });
    cover(b, deck, 812, 928, side * 0.03, side * 0.98, iron, { seed: 5, busy: 0.4 });
    cover(b, deck, 812, 928, side * 1.06, side * 1.94, hide, { seed: 7, busy: 0.4 });
    brand(b, h, 470, side * 1.5, 9);
    brand(b, deck, 868, side * 2.5, 8);
    stinger(b, h, 640, side * -0.4);
    stinger(b, h, 742, side * -0.4);
    stinger(b, snout, 420, side * 1.5);
    stinger(b, snout, 660, side * 4.4);
    stinger(b, snout, 250, side * 0.9);
    stinger(b, h, 616, side * 4.4);
  });

  // ---- The ridge of the back, with the command block at its aft end.
  for (const [s0, s1, paint] of [
    [204, 306, moss],
    [282, 390, moss],
    [362, 476, olive],
    [444, 560, moss],
    [530, 650, scale],
  ]) {
    scute(b, snout, s0, s1, [-0.98, 0.98], paint, { rise: [6, 20], spike: 28, sharp: 1.4, kick: 8, thick: 5 });
    // The last leaves the view from the bridge open.
    const [lean, tall] = s1 === 650 ? [24, 34] : [54, 62];
    thorn(b, on(snout, s1 - 54, 0, 14), on(snout, s1 + 6, 0, 24), [s1 + lean, 0, on(snout, s1, 0)[2] + tall], 12, iron, { bend: 8 });
  }
  dock(b, 516, -100, gauge(metres), -1);
  // The command block: a leaning keep, and a bridge that hangs over its front.
  const lower = keep(b, [[72, 664, 791, 54], [102, 668, 789, 49], [122, 682, 782, 41]], scale, { cut: 15 }),
    upper = keep(b, [[120, 694, 774, 32], [146, 700, 768, 27]], moss, { cut: 10 }),
    bridge = keep(b, [[142, 688, 752, 24], [150, 676, 762, 34], [160, 680, 760, 32], [168, 698, 748, 21]], scale, { cut: 11, busy: 0 });
  for (const f of lower.slice(0, 2)) cabins(b, f, all(f, 6), 4, { seed: 1 });
  for (const f of upper.slice(0, 2)) cabins(b, f, all(f, 2), 2, { seed: 2, tint: 0xffd9a0 });
  cabins(b, lower[3], all(lower[3], 5), 4, { seed: 4 });
  for (const [i, f] of bridge.entries()) {
    const [, u, , v] = all(f);
    if (i < 3) leaf(b, f, [u * 0.05, u * (i < 2 ? 0.5 : 0.95), v * 0.44, v * 0.62], 0.7, eye, { glow: 1.5, side: soot });
  }
  both((side) => {
    for (const s of [690, 726, 762]) claw(b, [[s, side * 38, 126], [s, side * 48, 114], [s + 2, side * 58, 92], [s + 3, side * 64, 72]], [[7, 7], [7, 9], [8, 10], [5, 5]], iron, { up: [1, 0, 0] });
    thorn(b, [730, side * 28, 162], [766, side * 28, 160], [806, side * 56, 208], 8, iron, { bend: 6 });
    ball(b, 738, side * 13, 171, 7, steel, { n: 12 });
    tube(b, [[722, side * 9, 166], [728, side * 10, 206], [750, side * 11, 236]], [1.5, 0.4], steel, { n: 5 });
  });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1, plates: [6.4, 3], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [52 * U, -58 * U, 28, -194],
    [152 * U, -58 * U, 28, -194],
  ],
  close: [
    { label: 'Railguns', pose: [150, 0, 0, 0.9, 1.18, 170] },
    { label: 'Hangars', pose: [-130, 30, 6, -2.0, 1.12, 210] },
  ],
  guns: { name: 'Six railguns', bolt: 'rail', color: 0xff8a50 },
  bays: [1, -1].map((side) => ({
    kind: 'pad' as const,
    id: side > 0 ? 'port-hangar' : 'starboard-hangar',
    name: side > 0 ? 'Port hangar' : 'Starboard hangar',
    // The floor is one small plate thick.
    at: [at(748), side * 152 * U, (hangar.floor + 1.2) * U] as Vec3,
    out: [0, 0, 1] as Vec3,
    // They stand with their noses to the mouth, ready to go.
    ahead: [-1, 0, 0] as Vec3,
    room: { fore: 23, aft: 22, half: 15, clear: 0, height: 19 },
    lane: [
      [-420, side * 190 * U, 30],
      [-240, side * 152 * U, 0],
      [at(850), side * 152 * U, (hangar.floor + 6) * U],
    ] as Vec3[],
  })),
  states: [
    {
      id: 'dropships',
      label: 'Dropships away',
      docked: { 'port-hangar': 'dragon', 'starboard-hangar': 'jawkuar' },
      cargo: [
        { ship: 'jawkuar', at: [at(900), -152 * U, 8], yaw: Math.PI },
        { ship: 'dragon', at: [at(1080), 176 * U, 26], yaw: Math.PI * 0.94 },
        { ship: 'jawkuar', at: [at(1130), -60 * U, 40], yaw: Math.PI * 1.05 },
      ],
      people: [[at(802), 118 * U, (hangar.floor + 1.2) * U]],
      shot: { label: 'Dropships', pose: [-150, 0, 10, -2.0, 1.12, 280] },
    },
  ],
};
