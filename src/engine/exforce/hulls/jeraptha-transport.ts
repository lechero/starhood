import type { Vec3 } from '../../../lib/astro/kepler';
import type { Bay } from '../docking';
import type { ShipModel } from '../model';
import { HullBuilder, at, ball, finish, hoop, slab, spot, tube, turned, U, type P2, type P3 } from '../parts';
import {
  amber, antennas, bead, cavity, clawedLegs, conduit, domeTurret, drives, facetEyes, fitting, grille, halos, hide, husk, jade, jawMasers, joint, leadLamps, lining, mooring, outlines, petals, pits, plating,
  segments, shellLamps, shellPlate, shield, skinOf, spark, spiracles, stripe, tone, trims, trunk, trunkTop, windows, wingCases,
  type Drive, type Surface,
} from '../kit-jeraptha';
import { body, knob, lerp, works } from '../kit-eco';

// The Jeraptha troop transport. The one the books name is We Avoid Temptation
// But It Keeps Finding Us. No picture exists, so she is ours: a fat, friendly
// ladybird, round where the warships are long. The black ones with red spots
// are real beetles too. Each spot is a troop deck's gallery, a disc of windows,
// and under the two wing cases lie two hangars of Dragonflies. 1,000 is 420 m,
// so a metre is 2.4, a deck is 8 high and a window is 3 long.

const shell = 0x2c303c,
  raised = 0x3a4050,
  trim = trims.scarlet,
  blush = 0xb8281c,
  cheek = trims.pearl,
  lamp = 0xffdca6,
  deck = 0x59626e;
const metres = 420;

// Station, half beam, top, bottom.
const tub = [
  [150, 128, 26, -66],
  [220, 214, 34, -96],
  [340, 286, 40, -120],
  [560, 304, 42, -126],
  [760, 262, 36, -118],
  [900, 172, 26, -92],
  [958, 104, 14, -66],
];
const flesh = { power: 2.7, waist: 0.6 };
const engines: Drive[] = [
  [1000, 0, -24, 48],
  [974, 116, -32, 35],
];
// The block across the stern that the drives are set in.
const stern = [
  [862, 138, 20, -86],
  [892, 162, 24, -86],
  [924, 160, 18, -80],
  [942, 144, 8, -70],
];

// A lit pane on a shell, given in shares of its length and width.
function pane(b: HullBuilder, on: Surface, side: number, t: number, u: number, dt: number, du: number, lift: number, tint: number, glow = 1.7) {
  const p = (i: number, j: number) => spot(on.point(side, t + i * dt, u + j * du, lift));
  b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), tint, glow);
}
// One spot: a red dome in a black rim, eight ribs, and a ring of windows for each
// deck behind it. `half` draws the part of it on one side of the seam.
function gallery(b: HullBuilder, on: Surface, side: number, t0: number, u0: number, r: number, seed: number, half = false) {
  const long = 748,
    wide = 470,
    whole = half ? Math.PI : 2 * Math.PI,
    n = half ? 14 : 28;
  const put = (k: number, a: number, lift: number): Vec3 => spot(on.point(side, t0 + (r * k * Math.cos(a)) / long, u0 + (r * k * Math.sin(a)) / wide, lift));
  const ring = (k: number, lift: number) => Array.from({ length: n + 1 }, (_, i) => put(k, (i * whole) / n, lift));
  b.patch([ring(1.13, -1), ring(1.11, 3.6), ring(1.02, 4.8), ring(0.98, 4.6), ring(0.97, 2.2)], raised);
  b.patch([ring(0.97, 2.3), ring(0.75, 3.6), ring(0.4, 4.6), ring(0.001, 5)], blush, 0.1);
  // A lamp on the rim at each rib.
  for (let i = 0; i < (half ? 4 : 8); i++) {
    const a = ((i + 0.5) * whole) / (half ? 4 : 8);
    tube(b, [0.98, 0.6, 0.2].map((k): P3 => on.point(side, t0 + (r * k * Math.cos(a)) / long, u0 + (r * k * Math.sin(a)) / wide, 3.4 + (1 - k) * 1.8)), [1.5, 1.2, 0.6], tone(blush, 0.6), { n: 4 });
  }
  const decks = Math.round((r - 14) / 9.6);
  for (let j = 0; j < decks; j++) {
    const k = lerp(0.13, 0.9, j / (decks - 1)),
      count = Math.round((whole * r * k) / 8.8);
    for (let i = 0; i < count; i++) {
      if ((i * 5 + j * 3 + seed) % 7 < 2 && (i + j + seed) % 3) continue;
      const a = ((i + 0.5) * whole) / count + (half ? 0 : j * 0.3);
      pane(b, on, side, t0 + (r * k * Math.cos(a)) / long, u0 + (r * k * Math.sin(a)) / wide, 1.7 / long, 1.3 / wide, 2.6 + (1 - k) * 3.2 + 0.7, (i + j + seed) % 11 === 0 ? cheek : lamp);
    }
  }
}

function head(b: HullBuilder): Vec3[] {
  const skull = [
    [26, 40, 16, -32],
    [44, 74, 36, -50],
    [92, 108, 54, -62],
    [150, 118, 58, -66],
    [186, 112, 50, -64],
  ];
  const marks = segments(b, skull, { count: 2, paint: husk, lap: 0.03, power: 2.4 }),
    jowl = skinOf(skull, { power: 2.4 }, { marks, lap: 0.03 });
  const cap = shield(b, { from: 22, to: 150, half: 114, height: 84, z: -12, thick: 5, stations: 14, paint: shell, trim, power: 2.3, margin: 0.06, outline: [[0, 0.42, 0.42, 0.14], [0.12, 0.66, 0.66, 0.08], [0.4, 0.92, 0.93, 0], [1, 1, 1, 0]] });
  // The pale cheeks of a ladybird, and a visor lit from side to side: the bridge
  // is two decks high, in a dark band of its own.
  for (const side of [-1, 1]) {
    shellPlate(b, cap, 1, [0.44, 0.88], [side * 0.36, side * 0.68], cheek, { lift: 2.4, rim: joint, steps: [6, 6] });
    for (const k of [0, 1, 2]) shellPlate(b, cap, 1, [0.52 + k * 0.12, 0.535 + k * 0.12], [side * 0.4, side * 0.64], husk, { lift: 2.8, steps: [1, 5] });
    fitting(b, cap, 1, [0.7, side * 0.16], [16, 12, 3], raised, { top: shell });
  }
  shellPlate(b, cap, 1, [0.18, 0.31], [-0.72, 0.72], cavity, { lift: 1.2, rim: joint, steps: [3, 18] });
  for (const [k, t] of [0.212, 0.262].entries())
    for (let i = 0; i < 27; i++) if ((i * 3 + k) % 13) pane(b, cap, 1, t, lerp(-0.66, 0.66, i / 26), 0.016, 0.0185, 1.8, i % 9 === 4 ? spark : lamp, 1.5);
  shellPlate(b, cap, 1, [0.36, 0.95], [-0.09, 0.09], raised, { lift: 2.6, rim: trim, steps: [6, 3] });
  // The snout: a landing lidar in a ring, under the lip of the shield.
  hoop(b, 25, 0, -9, 25, 4, joint, { steps: 32, n: 7 });
  ball(b, 30, 0, -9, 19, jade, { n: 20, glow: 0.55 });
  hoop(b, 16, 0, -9, 11, 1.6, spark, { steps: 24, n: 4, glow: 1.4 });
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; knob(b, [21, 25 * Math.cos(a), -9 + 25 * Math.sin(a)], 2.6, hide, 0, 6); }
  facetEyes(b, [98, 100, -4], 29, { rim: trim, rows: 6, n: 20, tint: lamp, lit: 0.42 });
  windows(b, jowl, [0.5, 0.92], [0.4], 9, [3, 2.2], { tint: lamp, seed: 3 });
  grille(b, jowl, [0.28, 0.4], [0.1, 0.22], 5, { frame: joint, slat: hide, bend: 3 });
  const bores = jawMasers(b, [92, 52, -56], 15, 92, { paint: hide, trim, splay: 6 });
  antennas(b, [[78, 46, 58], [34, 98, 88], [34, 170, 104], [120, 236, 112]], { r: 5, paint: joint, trim, joints: 3, club: 20, steps: 6 });
  return bores;
}

function shoulders(b: HullBuilder): Vec3[] {
  const back = shield(b, {
    from: 128, to: 292, half: 236, height: 168, z: -14, thick: 7, stations: 18, paint: shell, trim, power: 2.3, margin: 0.05,
    outline: [[0, 0.52, 0.56, 0.06], [0.14, 0.72, 0.74, 0.03], [0.45, 0.92, 0.92, 0], [0.8, 1, 1, 0], [1, 0.98, 0.98, 0]],
  });
  for (const side of [-1, 1]) {
    // The pale patch is a sun deck: armour glass in long panes, with a rail.
    shellPlate(b, back, 1, [0.26, 0.86], [side * 0.5, side * 0.8], cheek, { lift: 2.6, rim: joint, steps: [8, 8] });
    for (const u of [0.575, 0.65, 0.725]) shellPlate(b, back, 1, [0.3, 0.83], [side * u - 0.004, side * u + 0.004], husk, { lift: 3.2, steps: [7, 1] });
    for (const t of [0.4, 0.55, 0.7]) shellPlate(b, back, 1, [t, t + 0.01], [side * 0.51, side * 0.79], husk, { lift: 3.2, steps: [1, 7] });
    const [ls, ly, lz] = back.point(1, 0.9, side * 0.965, 2);
    knob(b, [ls, ly, lz], 4.4, side > 0 ? 0xff4a3a : 0x4dff8c, 1.7, 8);
    bead(b, ...back.point(1, 0.4, side * 0.44, 2), 6, joint, hide);
  }
  windows(b, back, [0.24, 0.95], [0.845, 0.875, 0.905], 17, [3, 2.2], { tint: lamp, seed: 5 });
  shellPlate(b, back, 1, [0.3, 0.92], [-0.14, 0.14], raised, { lift: 3, rim: trim, steps: [7, 6] });
  for (const v of [-0.07, 0.07]) shellPlate(b, back, 1, [0.42, 0.62], [v - 0.045, v + 0.045], tone(raised, 1.2), { lift: 4, rim: shell, steps: [3, 3] });
  for (let i = 0; i < 5; i++) shellPlate(b, back, 1, [0.7 + i * 0.036, 0.718 + i * 0.036], [-0.1, 0.1], i % 2 ? joint : jade, { lift: 4, rim: shell, steps: [1, 4], glow: i % 2 ? 0 : 0.9 });
  // Two small turrets, all the gunnery a troop ship gets.
  return [-1, 1].flatMap((side) => domeTurret(b, back.point(1, 0.56, side * 0.31, -3), 24, { normal: [side * 0.28, 0.96], paint: raised, trim, reach: 1.7 }));
}

// Between the open cases: the lit troop block ahead, two hangars with their
// pads, the plant astern. Heights are over the tub. A Dragonfly on a pad is 44 m
// long and 40 m across her wings, so each pad keeps 46 by 43 m clear.
const pads: [number, number][] = [[508, 110], [508, -110], [664, 108], [664, -108]];
const floor = 62;
const bays: Bay[] = pads.map(([s, y], i) => ({
  kind: 'pad',
  id: `pad-${i + 1}`,
  name: `${y > 0 ? 'Port' : 'Starboard'} hangar, ${s < 600 ? 'forward' : 'aft'} pad`,
  at: [at(s), y * U, (floor + 0.8) * U],
  out: [0, 0, 1],
  ahead: [1, 0, 0],
  room: { fore: 23, aft: 23, half: 21.5, clear: 0, height: 16 },
  // Straight up off the deck, then up and aft through the gap between the cases.
  lane: [[at(1250), y * 0.5 * U, 420 * U], [at(s + 120), y * 0.72 * U, (floor + 150) * U], [at(s + 14), y * U, (floor + 62) * U]],
}));

function inside(b: HullBuilder) {
  const plan = (k: number, z: number): Vec3[] =>
    Array.from({ length: 48 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 48;
      return spot([590 + 236 * k * Math.cos(a), 236 * k * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8, z]);
    });
  b.skin([plan(1.12, 24), plan(1.05, 50), plan(1.03, floor - 3), plan(1, floor)], deck, deck);
  // A lit edge, and a parapet to lean on outside it.
  b.shell([plan(0.985, floor + 0.7), plan(0.965, floor + 0.7)], trim, { glow: (_, i) => (i % 3 ? 0.9 : 0) });
  const skirt = (k: number, z: number): Vec3[] => Array.from({ length: 180 }, (_, i) => { const a = (i * Math.PI) / 90; return spot([590 + 236 * k * Math.cos(a), 236 * k * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8, z]); });
  for (const [z, k] of [[30, 1.107], [39, 1.082], [48, 1.059]]) b.shell([skirt(k, z), skirt(k - 0.006, z + 2.4)], (_, i) => (i % 2 && (i * 7 + z) % 5 ? lamp : tone(deck, 0.7)), { glow: (_, i) => (i % 2 && (i * 7 + z) % 5 ? 1.5 : 0) });
  b.shell([plan(1.03, floor - 1), plan(1.035, floor + 3), plan(1.025, floor + 3), plan(1.02, floor - 1)], husk);
  // Three tiers of quarters, stepped like a cake. Each is a few decks high, with
  // a row of windows for every deck and a rail along its roof.
  for (const [k, [s0, w, z0, z1]] of [[322, 392, 30, 88], [334, 330, 88, 122], [350, 250, 122, 150]].entries()) {
    const end = 424 - k * 12,
      back = end + 0.4;
    slab(b, s0, end, 0, w, z0, z1, k % 2 ? raised : 0x4c5564, { round: 9, bevel: 4 });
    const low = Math.max(z0, floor) + 6,
      rows = Math.floor((z1 - low) / 8.4),
      n = Math.round((w - 40) / 9);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) if ((i * 5 + j * 7 + k) % 9 > 1) b.box(at(back), lerp(-w / 2 + 20, w / 2 - 20, i / (n - 1)) * U, (low + 3 + j * 8.4) * U, 0.5, 4 * U, 2.8 * U, (i + j) % 13 === 5 ? spark : lamp, 1.6);
    slab(b, end - 3, end - 2, 0, w - 30, z1 - 1, z1 + 2.6, joint, { round: 0.4 });
    // Lift shafts stand out of the front of each tier.
    for (const y of [-0.28, 0.28]) slab(b, end - 12, end + 3, y * w, 14, z0 + 4, z1 + 6, raised, { round: 4 });
  }
  // The doors from the quarters to each hangar, two decks high.
  for (const y of [-126, -70, 70, 126]) {
    slab(b, 422, 426.5, y, 34, floor, floor + 17, joint, { round: 2, bevel: 1 });
    slab(b, 424, 427.4, y, 27, floor + 1, floor + 14, lamp, { round: 1, bevel: 0.5, glow: 0.9 });
  }
  // The wall between the two hangars, with a control room in the middle of it.
  slab(b, 430, 746, 0, 20, floor - 2, floor + 30, raised, { round: 5 });
  slab(b, 440, 736, 0, 7, floor + 29, floor + 36, trim, { round: 2, glow: 0.2 });
  slab(b, 560, 612, 0, 44, floor + 28, floor + 44, husk, { round: 6 });
  slab(b, 556, 616, 0, 50, floor + 43, floor + 48, raised, { round: 4 });
  for (const e of [-1, 1]) {
    for (let i = 0; i < 9; i++) b.box(at(565 + i * 5.2), e * 22.3 * U, (floor + 37) * U, 4 * U, 0.5, 6 * U, i % 4 === 2 ? spark : lamp, 1.5);
    for (let i = 0; i < 12; i++) if (i % 5 !== 3) b.box(at(446 + i * 26), e * 10.2 * U, (floor + 21) * U, 3.4 * U, 0.5, 2.6 * U, lamp, 1.5);
    // Hose reels and lockers along the foot of the wall.
    for (let i = 0; i < 5; i++) {
      const s = 452 + i * 66;
      turned(b, e * 14, floor + 7, [[s, 5.2], [s + 1, 6.4], [s + 6, 6.4], [s + 7, 5.2]], i % 2 ? trim : joint, { n: 10 });
    }
  }
  // A gantry over each hangar, clear of the wings below, with a hoist on it.
  for (const side of [-1, 1]) {
    tube(b, [[586, side * 8, floor + 40], [586, side * 60, floor + 72], [586, side * 176, floor + 66], [586, side * 208, floor + 30], [586, side * 212, floor - 2]], [5, 5, 4.4, 4.4, 5], joint, { n: 7 });
    for (const y of [70, 110, 150]) tube(b, [[586, side * y, floor + 70 - (y - 70) * 0.04], [586, side * (y + 20), floor + 60]], 1.6, hide, { n: 4 });
    slab(b, 578, 594, side * 120, 15, floor + 57, floor + 68, trim, { round: 3 });
    tube(b, [[586, side * 120, floor + 58], [586, side * 120, floor + 46]], 0.9, joint, { n: 4 });
    knob(b, [586, side * 120, floor + 45], 2.6, trim, 0, 6);
  }
  // The pads: a dark turning plate, two rings, a cross to land on, and lamps.
  for (const [i, [s, y]] of pads.entries()) {
    const plate = (r: number, z: number) => Array.from({ length: 36 }, (_, j) => { const a = (j * Math.PI) / 18; return spot([s + r * Math.cos(a), y + r * Math.sin(a), z]); });
    b.skin([plate(60, floor - 0.4), plate(59.4, floor + 0.6)], tone(deck, 0.62), tone(deck, 0.62));
    for (const [r, w, hue, glow] of [[56, 1.1, jade, 1.2], [38, 0.9, cheek, 0.35]] as const) {
      const flat = (q: number) => Array.from({ length: 37 }, (_, j): Vec3 => { const a = (j * Math.PI) / 18; return spot([s + q * Math.cos(a), y + q * Math.sin(a), floor + 0.75]); });
      b.patch([flat(r - w), flat(r + w)], hue, glow);
    }
    for (const e of [-1, 1]) b.box(at(s), (y + e * 14) * U, (floor + 0.7) * U, 64 * U, 2.6 * U, 0.12, cheek, 0.3);
    b.box(at(s - 46), y * U, (floor + 0.7) * U, 9 * U, 9 * U, 0.12, trim, 0.4);
    // The number of the pad, in bars.
    for (let k = 0; k <= i; k++) b.box(at(s + 30), (y - i * 2.5 + k * 5) * U, (floor + 0.7) * U, 12 * U, 2.4 * U, 0.12, cheek, 0.4);
    for (let k = 0; k < 8; k++) { const a = ((k + 0.5) * Math.PI) / 4; b.box(at(s + 60 * Math.cos(a)), (y + 60 * Math.sin(a)) * U, (floor + 1) * U, 3 * U, 3 * U, 0.5, k % 2 ? spark : lamp, 1.8); }
  }
  // Stores and small tractors, in the strip between the pads and the wall.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const s = 448 + i * 33,
        h = [7, 12, 6, 16, 9][(i * 3) % 5];
      if (i === 4) continue;
      slab(b, s, s + [16, 22, 13][i % 3], side * 30, [15, 11, 18][i % 3], floor, floor + h, [0x6b4a34, 0x4a6670, blush, husk][(i + (side > 0 ? 1 : 0)) % 4], { round: 1.4, bevel: 1 });
    }
    for (const s of [586, 734]) {
      slab(b, s - 7, s + 7, side * 172, 7, floor + 1.4, floor + 5, amber, { round: 1.2 });
      slab(b, s - 6, s, side * 172, 6, floor + 5, floor + 8, 0x1f3c46, { round: 1 });
      for (const [a, e] of [[-4.5, -3.6], [4.5, -3.6], [-4.5, 3.6], [4.5, 3.6]]) slab(b, s + a - 1.5, s + a + 1.5, side * 172 + e, 1.4, floor, floor + 2.8, cavity, { round: 1.2, bevel: 0.2 });
    }
    // Floodlights on masts round the edge of the deck.
    for (const a of [0.62, 1.02, 1.5, 1.98, 2.42]) {
      const p: P2 = [590 + 233 * Math.cos(a), side * 233 * Math.abs(Math.sin(a)) ** 0.8];
      tube(b, [[p[0], p[1], floor], [p[0], p[1], floor + 24], [p[0], p[1] - side * 6, floor + 27]], [1.4, 1, 1], joint, { n: 5 });
      slab(b, p[0] - 4, p[0] + 4, p[1] - side * 7, 4, floor + 25, floor + 28, lamp, { round: 0.8, bevel: 0.4, glow: 1.9 });
    }
  }
  // The plant under the stern half of the shell.
  const mound = body([[748, 150, 92, 20, 40], [784, 176, 116, 20, 40], [860, 144, 98, 10, 34], [934, 74, 52, 0, 20]], 2.5);
  const rows = [748, 762, 784, 822, 860, 898, 934].map((s) => Array.from({ length: 25 }, (_, i) => spot(mound(s, lerp(-1.6, 1.6, i / 24)))));
  b.shell(rows, (j) => (j % 2 ? husk : hide), { open: true });
  works(b, mound, [770, 916], [-1.2, 1.2], 64, 9, [joint, husk, hide, raised], 8);
  b.patch([rows[0], rows[0].map(([x, y]): Vec3 => [x, y, 20 * U])], hide);
  // Its face to the hangars: a door, vents and a row of warning lamps.
  slab(b, 744, 749, 0, 40, floor, floor + 22, joint, { round: 2, bevel: 1 });
  for (const e of [-1, 1]) {
    for (let i = 0; i < 6; i++) slab(b, 745, 749, e * 74, 60, floor + 1 + i * 3.6, floor + 3 + i * 3.6, i % 2 ? hide : jade, { round: 0.4, bevel: 0.3, glow: i % 2 ? 0 : 1.1 });
    for (let i = 0; i < 4; i++) b.box(at(746), e * (28 + i * 26) * U, (floor + 27) * U, 1, 3 * U, 2.4 * U, trim, 1.6);
  }
  for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) tube(b, [0, 1, 2, 3, 4].map((j): P3 => { const p = mound(lerp(764, 918, j / 4), u); return [p[0], p[1], p[2] + 3]; }), 3.2, jade, { n: 6, glow: 1.3 });
}

function build(open: boolean) {
  const b = new HullBuilder();
  const bores = head(b);
  const marks = segments(b, tub, { ...flesh, count: 7, paint: husk, lap: 0.025, n: 40 });
  const flank = skinOf(tub, flesh, { marks, lap: 0.025 }),
    level = skinOf(tub, flesh, { marks, lap: 0.025, clear: true });
  bores.push(...shoulders(b));
  const cases = wingCases(b, {
    from: 252, to: 990, half: 352, height: 268, z: -16, gap: 1.2, power: 2.12, thick: 9, stations: 32, outline: outlines.scarab, paint: shell, trim, under: 0x4a525e, margin: 0.05, seam: 0.022,
    ...(open ? { open: 0.56, lift: 0.46, roll: 0.5 } : {}),
  });
  for (const side of [-1, 1]) {
    // Three spots to a side and one shared across the seam: seven in all.
    gallery(b, cases, side, 0.33, 0.46, 82, side + 2);
    gallery(b, cases, side, 0.62, 0.3, 66, side + 4);
    gallery(b, cases, side, 0.66, 0.68, 76, side + 6);
    gallery(b, cases, side, 0.13, 0.024, 58, 3, true);
    // Hatches for the fitters, point defence, and the frames that hold a boat.
    for (const [t, u] of [[0.14, 0.7], [0.48, 0.2], [0.5, 0.78], [0.84, 0.76], [0.2, 0.24]] as P2[]) fitting(b, cases, side, [t, u], [11, 9, 2.4], raised, { top: tone(shell, 0.8) });
    for (const [t, u] of [[0.16, 0.56], [0.48, 0.74], [0.5, 0.14], [0.84, 0.72], [0.8, 0.12]] as P2[]) {
      fitting(b, cases, side, [t, u], [16, 16, 2], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, u, 4), 5, joint, hide);
    }
    shellLamps(b, cases, [[0.955, 0.5]], 3.4, trims.scarlet);
  }
  // Four decks of cabins along the rim, armour above them, and rows of vents that
  // run between the spots.
  windows(b, cases, [0.07, 0.88], [0.822, 0.846, 0.87, 0.894], 72, [3.4, 2.4], { tint: lamp, other: spark, seed: 7, lift: 0.8 });
  plating(b, cases, [0.07, 0.9], [0.91, 0.945], { rows: 1, pitch: 34, paint: raised, rim: shell, lift: 1.8, seed: 12 });
  plating(b, cases, [0.055, 0.2], [0.42, 0.62], { rows: 3, pitch: 34, paint: raised, rim: shell, lift: 1.8, seed: 14 });
  plating(b, cases, [0.44, 0.56], [0.54, 0.62], { rows: 1, pitch: 34, paint: raised, rim: shell, lift: 1.8, seed: 15 });
  for (const [u, t0, t1] of [[0.12, 0.26, 0.9], [0.205, 0.26, 0.48], [0.46, 0.72, 0.8]]) pits(b, cases, [t0, t1], [u], Math.round((t1 - t0) * 60), [6, 2.6], { paint: tone(shell, 0.5), tint: spark, seed: Math.round(u * 100) });
  grille(b, cases, [0.79, 0.87], [0.24, 0.4], 9, { frame: raised, slat: hide, glow: 1.1, lift: 2.6 });
  grille(b, cases, [0.79, 0.87], [0.43, 0.59], 9, { frame: raised, slat: hide, glow: 1.1, lift: 2.6 });

  // The lifeboats hang in a row under the rim of the shell, 14 to a side, each
  // in its own davit, with a red nose.
  for (let i = 0; i < 14; i++) {
    const s = 318 + i * 35,
      t = flank.t(s);
    for (const side of [-1, 1]) {
      const [, y, z] = flank.point(side, t, 0.585, 5);
      turned(b, y, z, [[s - 11, 0.8], [s - 9.6, 3], [s - 6.6, 4.6]], trim, { n: 8 });
      turned(b, y, z, [[s - 6.6, 4.6], [s + 8, 4.6], [s + 10.4, 3.2]], i % 5 === 3 ? husk : cheek, { n: 8, cap: cavity });
      for (const e of [-5, 6]) fitting(b, flank, side, [flank.t(s + e), 0.62], [1.8, 6, 11], hide, { taper: 0.7 });
    }
  }
  spiracles(b, [330, 288, -34], [800, 252, -34], 6, 11);
  windows(b, flank, [0.16, 0.86], [0.41, 0.375], 62, [3.4, 2.4], { tint: lamp, other: spark, seed: 9 });
  windows(b, flank, [0.3, 0.72], [0.34], 38, [3.4, 2.4], { tint: lamp, other: spark, seed: 10, dark: 0.5 });
  // Doors for the troops, two decks high, one in every ring.
  for (const s of [292, 396, 512, 628, 742])
    for (const side of [-1, 1]) {
      fitting(b, flank, side, [flank.t(s), 0.49], [15, 21, 2], joint, { top: hide, taper: 0.92 });
      fitting(b, flank, side, [flank.t(s), 0.49], [8, 15, 2.6], raised, { taper: 0.92 });
    }

  // The stern: one block across, a skirt of petals and the three drives.
  trunk(b, stern, { paint: shell, power: 3, step: 9, cap: cavity, n: 36 });
  stripe(b, stern, { power: 3, n: 36 }, 908, 915, trim, 1.6);
  petals(b, [972, 0, -24], 58, 40, 11, { paint: raised, trim, under: hide });
  petals(b, [958, 116, -32], 43, 30, 9, { paint: raised, trim, under: hide });
  for (const side of [-1, 1]) for (const [y, z] of [[62, -52], [64, 2]]) slab(b, 948, 962, side * y, 11, z - 7, z + 7, joint, { round: 3 });
  drives(b, engines, { trim, depth: 1.3 });
  lining(b, engines, { depth: 1.3, n: 20 });

  // The belly. She docks on the middle of it. Ahead lies the ramp that lowers
  // troops to a beach, and aft of it the lift for their machines.
  const under = (s: number) => trunkTop(tub, flesh, s, 0, true);
  mooring(b, 500, under(500), metres, { trim, high: 2.4, deep: 6 });
  leadLamps(b, flank, [412, 430, 570, 588], 30, 2.6);
  for (const [s0, s1, w, n] of [[286, 396, 128, 2], [622, 742, 118, 3]]) {
    const z = under((s0 + s1) / 2);
    slab(b, s0, s1, 0, w, z - 6, z + 14, hide, { round: 6 });
    for (let i = 0; i < n; i++) {
      const q = (w - 14) / n;
      slab(b, s0 + 6, s1 - 6, (i - (n - 1) / 2) * q, q - 3, z - 8.6, z - 4, joint, { round: 3 });
      for (let k = 0; k < 4; k++) slab(b, s0 + 16 + k * 24, s0 + 22 + k * 24, (i - (n - 1) / 2) * q, q - 12, z - 9.8, z - 8, hide, { round: 0.7, bevel: 0.6 });
    }
    for (const s of [s0 + 4, s1 - 4]) for (const e of [-1, 1]) knob(b, [s, (e * w) / 2.2, z - 7], 3.4, lamp, 1.7, 8);
    for (const e of [-1, 1]) b.box(at((s0 + s1) / 2), (e * (w / 2 - 3.4)) * U, (z - 6.3) * U, (s1 - s0 - 26) * U, 1.6 * U, 0.2, trim, 0.4);
  }
  plating(b, level, [0.17, 0.42], [0.19, 0.31], { rows: 2, pitch: 40, paint: hide, rim: cavity, lift: 1.6, seed: 41, bare: 0.1 });
  plating(b, level, [0.44, 0.74], [0.19, 0.31], { rows: 2, pitch: 46, paint: hide, rim: cavity, lift: 1.6, seed: 43, bare: 0.1 });
  plating(b, level, [0.76, 0.95], [0.04, 0.3], { rows: 4, pitch: 40, paint: hide, rim: cavity, lift: 1.6, seed: 45, bare: 0.12 });
  conduit(b, level, [[0.16, 0.14], [0.3, 0.165], [0.55, 0.165], [0.74, 0.15]], 2.6, joint, { saddles: 9, steps: 4 });
  const belly = body(tub.map(([s, h, t, l]) => [s, h, t, l, l + (t - l) * 0.6]), 2.7);
  for (const side of [-1, 1]) works(b, belly, [260, 860], [side * 2.06, side * 2.3], 26, 9, [joint, husk, hide, raised], 31 + side);
  // Six short legs, folded flat until she lands.
  clawedLegs(b, [[300, 128, -100], [252, 170, -108], [352, 152, -118]], 12, { paint: hide, trim });
  clawedLegs(b, [[500, 158, -110], [446, 208, -112], [560, 178, -122]], 12, { paint: hide, trim });
  clawedLegs(b, [[708, 144, -104], [660, 190, -108], [768, 156, -114]], 12, { paint: hide, trim });
  if (open) {
    inside(b);
    // The lining of each case: padded panels between ribs, and a strip of work
    // lamps along two of the ribs.
    const ribs = [0.12, 0.27, 0.42, 0.57, 0.72, 0.86];
    for (const side of [-1, 1])
      for (const [k, t] of ribs.entries()) {
        const rib = (lift: number) => Array.from({ length: 11 }, (_, i) => cases.point(side, t, lerp(0.08, 0.93, i / 10), lift));
        tube(b, rib(-11), 4, joint, { n: 5 });
        if (k % 2) for (const p of rib(-17).slice(1, -1)) knob(b, p, 3.6, lamp, 1.7, 5);
        if (k === ribs.length - 1) continue;
        for (let i = 0; i < 5; i++) {
          const [a, c] = [0.1 + i * 0.165, 0.245 + i * 0.165];
          b.patch([0.14, 0.5, 0.86].map((v) => [0, 0.5, 1].map((w) => spot(cases.point(side, lerp(t, ribs[k + 1], v), lerp(a, c, w), -12)))), (i + k) % 3 ? 0x5f6977 : 0x3a424d);
        }
      }
  }
  return finish(b, bores);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.75, plates: [10, 5], gloss: 1.8, sheen: 0x6f86ff, film: 0.35 },
  glow: jade,
  drives: halos(engines, 2.6),
  close: [
    { label: 'Window spots', pose: [at(480), 74, 66, 2.45, 1.0, 190] },
    { label: 'Turrets', pose: [at(170), 0, 40, 0.95, 1.05, 190] },
  ],
  guns: { name: 'Masers', bolt: 'pulse', color: 0x7dffb0 },
  still: 'Wing cases shut',
  states: [
    {
      id: 'open',
      label: 'Wing cases open',
      geometry: () => build(true),
      bays,
      docked: Object.fromEntries(bays.map(({ id }) => [id, 'dragonfly'])),
      people: ([[586, 60], [592, 64], [448, 96], [700, -40], [586, -150], [604, -146]] as P2[]).map(([s, y]): Vec3 => [at(s), y * U, floor * U]),
      shot: { label: 'Hangars', pose: [at(600), 0, 30, -1.25, 0.95, 330] },
    },
  ],
};
