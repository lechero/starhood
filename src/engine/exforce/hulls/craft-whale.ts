import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, both, HullBuilder, spot, U, type P3 } from '../parts';
import {
  abeam,
  across,
  back,
  beamAt,
  belly,
  bolt,
  core,
  cowl,
  dark,
  drive,
  dome,
  type Form,
  fluke,
  fur,
  glaze,
  hall,
  hatch,
  hearth,
  hide,
  intake,
  iron,
  launch,
  leg,
  maw,
  pewter,
  pipe,
  rib,
  seat,
  shade,
  skinAt,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Whale, 100 m: two full decks for 600 passengers, a high wing with four
// drives, and eight jets in the belly to hover on. The nose lifts on a hinge
// over the bridge so that vehicles drive straight out. The shape is ours.

const metre = 10;
const body: Form = {
  knots: [
    [0, 100, 44, -74, 0, -20, 2.4, 2.8],
    [170, 124, 80, -84, 0, -14, 2.4, 3],
    [400, 128, 90, -86, 0, -12, 2.4, 3],
    [680, 120, 90, -80, 0, -8, 2.4, 3],
    [840, 88, 86, -30, 0, 26, 2.3, 2.6],
    [962, 46, 76, 30, 0, 52, 2, 2.2],
  ],
  nose: 140,
  tail: 70,
  blunt: 2.6,
};
// The bridge, in a bubble behind the hinge.
const bridge: Form = {
  knots: [
    [196, 34, 108, 70, 0, 84],
    [250, 40, 122, 74, 0, 88],
    [326, 30, 108, 74, 0, 88],
  ],
  nose: 60,
  tail: 80,
};
const hinge = { s: 172, z: 78 };
const mouth = { half: 98, top: 58, low: -66 };
const ground = -146;
const paint = (s: number, a: number) => {
  const up = a > 90 ? 180 - a : a;
  return up < -12 ? belly : up > 50 && s > 40 ? back : hide;
};

// A jet in the belly: a lip round a hot throat, on a patch of burnt paint.
function jet(b: HullBuilder, s: number, y: number, r: number) {
  const loop = (k: number, lift: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 6,
        // The burn trails aft, as the air does.
        x = s + r * k * Math.cos(a) * (k > 1.3 && Math.cos(a) > 0 ? 1.6 : 1),
        w = y + r * k * Math.sin(a),
        [, , z] = skinAt(body, x, abeam(body, w)(x));
      return [at(x), w * U, z - lift * U];
    });
  const tints = [0x77828a, 0x4c4a4a, pewter, dark, warm, core];
  b.shell([loop(1.95, 0.5), loop(1.6, 0.8), loop(1.2, 1.2), loop(1.12, 7), loop(0.9, 2), loop(0.5, 1.6), loop(0.01, 1.6)], (j) => tints[j], {
    glow: (j) => (j === 5 ? 1.5 : j === 4 ? 0.7 : 0),
  });
}

// The flight deck under the glass: a floor, a lit bulkhead behind and a desk
// with two seats in front.
function flightDeck(b: HullBuilder) {
  const floor = 89,
    aft = 282;
  const wide = (s: number, z: number) => Math.max(0.5, beamAt(bridge, s, z) - 1.5);
  b.patch([204, 222, 242, 262, aft].map((s) => [-1, 0, 1].map((k) => spot([s, k * wide(s, floor + 2), floor]))), 0x5b666f, 0.3);
  b.patch([0, 7, 13, 18].map((h) => [-1, 0, 1].map((k) => spot([aft, k * wide(aft, floor + h + 2), floor + h]))), 0xa58d70, 0.6);
  const wall = (y: number, z0: number, z1: number, w: number, paint: number, glow: number) =>
    b.quad(spot([aft - 1, y - w, z0]), spot([aft - 1, y + w, z0]), spot([aft - 1, y + w, z1]), spot([aft - 1, y - w, z1]), paint, glow);
  wall(0, floor, floor + 17, 6, 0x33404a, 0.2);
  both((k) => {
    wall(k * 14, floor + 7, floor + 13, 5, 0xa7cbd8, 0.9);
    for (const s of [246, 268]) {
      b.box(at(s), k * 15 * U, (floor + 4) * U, 8 * U, 8 * U, 3 * U, 0x8a6a4a, 0.3);
      b.box(at(s + 5), k * 15 * U, (floor + 11) * U, 2 * U, 8 * U, 13 * U, 0x8a6a4a, 0.3);
    }
    b.box(at(227), k * 11 * U, (floor + 4) * U, 7 * U, 18 * U, 8 * U, iron);
    b.quad(spot([229, k * 11 - 8, floor + 8.4]), spot([229, k * 11 + 8, floor + 8.4]), spot([224, k * 11 + 8, floor + 11]), spot([224, k * 11 - 8, floor + 11]), 0x9fd2e0, 1.2);
  });
}

// A hover tank, as long as a lorry, that waits in the hold.
function hover(b: HullBuilder, s: number, y: number) {
  const tank: Form = { knots: [[s, 24, -36, -58, y, -47, 2.4, 3], [s + 84, 27, -34, -58, y, -47, 2.4, 3]], nose: 26, tail: 16 };
  trunk(b, tank, back, { n: 16, step: 60, cap: iron });
  turret(b, { s: s + 48, y, z: -37, normal: [0, 1] }, 15, { n: 10, barrels: 1, reach: 2.6 });
}

function build(open: boolean) {
  const b = new HullBuilder();
  trunk(b, body, paint, { n: 30, step: 100, from: hinge.s, open: true, cap: back });

  // The nose, drawn on its own so that it can swing up.
  const nose = new HullBuilder();
  trunk(nose, body, paint, { n: 30, step: 62, to: hinge.s, cap: iron });
  const shell = { lift: 4, soft: 5, step: 130, line: 1 };
  cowl(nose, body, 50, 160, 54, 126, back, { ...shell, one: true, n: 6, round: 17, joints: [0.5], strakes: [0.25, 0.75] });
  cowl(nose, body, 36, 160, -62, -20, belly, { ...shell, n: 2, round: 17 });
  const glass = { long: 0.62, tall: 0.9, pitch: 2.4, group: 0, frame: true };
  for (const a of [8, 27]) windows(nose, body, 84, 160, a, metre, { ...glass, lift: 0.8, seed: 40 + a });
  // A brow of light over the face, and a landing lamp on each cheek.
  rib(nose, body, () => 24, -10, 90, 1.3, hearth, { lift: 0.3, steps: 12, n: 5, glow: 1.3 });
  for (const p of [seat(body, 20, -20), across(seat(body, 20, -20))]) dome(nose, p, 6, hearth, { n: 10, tall: 0.5, glow: 1.4 });
  if (open) {
    // Lamps and the lock pins on the inside of the nose.
    both((k) => {
      for (const z of [-46, -6, 34]) nose.box(at(173.4), k * 84 * U, z * U, 1.4, 2.4, 2.4, hearth, 1.6);
      nose.box(at(175), k * 60 * U, -72 * U, 3, 2, 2, fur);
    });
  }
  const swing = new Matrix4()
    .makeTranslation(at(hinge.s), 0, hinge.z * U)
    .multiply(new Matrix4().makeRotationY(open ? -1.62 : 0))
    .multiply(new Matrix4().makeTranslation(-at(hinge.s), 0, -hinge.z * U));
  b.graft(nose, swing);

  // Shells, with a trench of machinery down the spine and one along each side.
  cowl(b, body, 184, 342, 55, 78, back, { ...shell, n: 2, round: 17, joints: [0.5] });
  cowl(b, body, 370, 800, 48, 82, back, { ...shell, n: 2, round: 17, joints: [0.3, 0.62], strakes: [0.5] });
  cowl(b, body, 184, 472, 1, 42, hide, { ...shell, n: 2, round: 17 });
  cowl(b, body, 482, 800, 1, 42, hide, { ...shell, n: 2, round: 17 });
  cowl(b, body, 716, 900, -80, -24, belly, { ...shell, n: 2, round: 17, joints: [0.45], strakes: [0.5] });
  works(b, body, 184, 800, -9, -1, { lanes: 1, pitch: 100, tall: 5, seed: 21, lamps: 0.12 });
  works(b, body, 362, 900, 85, 90, { lanes: 1, pitch: 100, tall: 8, seed: 22, lamps: 0.1 });
  pipe(b, body, 206, 780, 37, 1.3, fur, { lift: 5, steps: 5, n: 4 });
  // Two decks of windows. Behind the nose each deck has one for every row of seats.
  for (const a of [10, 27])
    for (const [from, to] of [
      [206, 452],
      [500, 790],
    ])
      windows(b, body, from, to, a, metre, { ...glass, lift: 4.2, seed: from + a });
  // Doors for the legs, and the joints of the belly.
  for (const s of [232, 456, 702]) hatch(b, body, s, s + 28, -46, -30, 0.9, shade(belly, 0.5), { lift: 0.3, round: 6 });
  trace(b, body, [[186, 270], [704, 270]], 0.9, shade(belly, 0.5), { lift: 0.3, one: true, step: 90 });
  for (const s of [341, 471, 601]) trace(b, body, [[s, 221], [s, 319]], 0.9, shade(belly, 0.5), { lift: 0.3, one: true });
  flightDeck(b);
  glaze(b, bridge, { panes: 5, lanes: 6, lo: 4, sill: 3, seed: 8, metre, bare: true, crown: 2, rod: 1 });

  // The high wing. The drives hang below it and ahead of it.
  fluke(
    b,
    [
      [384, 84, 80],
      [440, 216, 92],
      [520, 338, 92],
    ],
    [
      [610, 74, 78],
      [600, 212, 90],
      [604, 332, 92],
    ],
    [40, 26, 12],
    hide,
    { edge: belly, tail: back, steps: 2, tip: 0.2, root: 0.2, swell: 0.4, joints: [0.3, 0.62] },
  );
  both((k) => {
    for (const [y, s, z] of [
      [180, 372, 64],
      [270, 420, 68],
    ]) {
      intake(b, s, k * y, z, 62, 58, 150, { paint: hide, tail: 0.98, n: 14, plain: true, vanes: 4 });
      drive(b, s + 214, k * y, z, 23, { shroud: 90, depth: 26, paint: back, n: 14, plain: true });
    }
    b.box(at(564), k * 335 * U, 92 * U, 8, 1.6, 1.4, hearth, 1.8);
    for (const s of [276, 406, 536, 666]) jet(b, s, k * 58, 19);
  });
  // The split tail.
  fluke(
    b,
    [
      [796, 52, 78],
      [880, 92, 138],
      [956, 126, 184],
    ],
    [
      [940, 46, 70],
      [954, 88, 134],
      [1000, 122, 180],
    ],
    [24, 16, 8],
    hide,
    { edge: belly, tail: back, steps: 3, tip: 0.3, plain: true },
  );

  const guns: Vec3[] = [];
  const mount = seat(body, 357, 62, 4);
  for (const p of [mount, across(mount)]) guns.push(...turret(b, p, 8, { n: 10, barrels: 1 }));

  if (open) {
    maw(b, body, hinge.s, { ...mouth, n: 28, roll: 5, paint: pewter });
    const high = mouth.top - mouth.low;
    hall(b, (d, u, v): P3 => [hinge.s + d, u, (mouth.top + mouth.low) / 2 + v], 2 * mouth.half + 4, high + 3, 520, metre, { round: 22, bays: 5, rows: 1, bright: 0.42, crane: 0.62, seed: 5 });
    // The ramp unfolds from the floor of the hold.
    const down = (t: number, y: number, h: number) => spot([hinge.s - 6 - 190 * t, y, mouth.low + (ground - mouth.low) * t + h]);
    const plate = (y0: number, y1: number, t0: number, t1: number, h: number, tint: number, glow = 0) =>
      b.quad(down(t0, y0, h), down(t0, y1, h), down(t1, y1, h), down(t1, y0, h), tint, glow);
    plate(-86, 86, 0, 1, 5, pewter);
    plate(-86, 86, 0, 1, -2, iron);
    for (const y of [-86, 86]) b.quad(down(0, y, 5), down(1, y, 5), down(1, y, -2), down(0, y, -2), iron);
    b.quad(down(1, -86, 5), down(1, 86, 5), down(1, 86, -2), down(1, -86, -2), iron);
    for (let i = 0; i < 7; i++) plate(-70, 70, 0.07 + i * 0.13, 0.1 + i * 0.13, 5.6, under);
    for (const y of [-80, 80]) plate(y - 2, y + 2, 0.02, 0.98, 5.8, fur, 0.5);
    for (const s of [246, 470, 716])
      for (const y of [-107, 107]) leg(b, [s, y, -42], ground, 9);
    // A hover tank waits in the hold, with stores tied down behind it.
    hover(b, 206, 0);
    for (const [s, y, w, h, tint] of [
      [350, -62, 40, 30, fur],
      [396, -62, 40, 36, back],
      [372, 62, 44, 36, 0x8b979f],
      [420, 62, 44, 28, fur],
      [520, -40, 60, 34, 0x8b979f],
    ])
      b.box(at(s), y * U, (mouth.low + 1 + h / 2) * U, 40 * U, w * U, h * U, tint, 0.25);
  } else trace(b, body, [[hinge.s, -90], [hinge.s, 270]], 2.2, dark, { lift: 0.5, one: true });
  return launch(b, guns, !open);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.6, plates: [16, 8], gloss: 1.5, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [72, 25.6, 22, -35],
    [108, 27.2, 22, -54],
  ],
  close: [
    { label: 'Bridge', pose: [120, 0, 14, 0.85, 1.05, 220] },
    { label: 'Lift jets', pose: [12, 0, -30, 0.5, 2.25, 250] },
  ],
  guns: { name: 'Point defence', bolt: 'pulse', color: bolt },
  states: [
    { id: 'flight', label: 'In flight' },
    {
      id: 'nose',
      label: 'Nose open',
      geometry: () => build(true),
      dark: true,
      people: [
        [at(150), 26, (mouth.low - 80 * (16 / 190) + 5.6) * U],
        [at(74), -22, (mouth.low - 80 * (92 / 190) + 5.6) * U],
        [at(-34), 24, ground * U],
        [at(-46), 14, ground * U],
      ],
      shot: { label: 'Open nose', pose: [130, 0, -14, 1.15, 1.35, 250] },
    },
  ],
};
