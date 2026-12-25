import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { barrel, both, hoop, HullBuilder, type P3 } from '../parts';
import {
  across,
  back,
  belly,
  bolt,
  cowl,
  cut,
  dark,
  dock,
  dome,
  drive,
  eye,
  fleck,
  type Form,
  fluke,
  frame,
  fur,
  gills,
  girdle,
  glaze,
  hatch,
  hearth,
  hide,
  intake,
  iron,
  jets,
  lamps,
  launch,
  pewter,
  pipe,
  seat,
  shade,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar battlecruiser, 540 m. The shape is ours, and the longest curve in
// their fleet: one slim hull that swells at the shoulders and runs back to four
// blades in an X. Her railguns lie in grooves along the body.
const metres = 540,
  metre = 1000 / metres;

const hull: Form = {
  knots: [
    [0, 30, 20, -26, 0, -4, 2, 2.2],
    [140, 44, 33, -36, 0, -3, 2, 2.2],
    [330, 66, 47, -47, 0, -2, 2, 2.2],
    [420, 69, 48, -48, 0, -2, 2, 2.2],
    [560, 58, 42, -42, 0, 0, 2, 2.1],
    [720, 42, 36, -36, 0, 0, 2, 2],
    [850, 50, 46, -46, 0, 0, 2, 2],
    [908, 52, 49, -49, 0, 0, 2, 2],
  ],
  nose: 210,
  blunt: 1.9,
};
// The glazed deck: three storeys, 184 m from tip to tip.
const deck: Form = {
  knots: [
    [226, 20, 60, 30, 0, 40],
    [340, 29, 79, 38, 0, 53],
    [460, 27, 76, 38, 0, 52],
    [566, 14, 61, 34, 0, 43],
  ],
  nose: 110,
  tail: 190,
};
// The tail closes in one round dome, and the drives stand out of it.
const tail: Form = { knots: [[880, 50, 47, -47, 0, 0, 2, 2], [956, 50, 47, -47, 0, 0, 2, 2]], tail: 66, blunt: 2.3 };
// Breech of the port railgun, sunk in the shoulder.
const breech = (k: number): Form => ({
  knots: [
    [352, 9, 21, 3, k * 61, 12],
    [414, 13, 27, -4, k * 61, 12],
    [520, 7, 18, 4, k * 55, 11],
  ],
  nose: 46,
  tail: 120,
});

function geometry() {
  const b = new HullBuilder();
  const guns: Vec3[] = [];
  const seam = 0.9;
  trunk(b, hull, under, { n: 36, step: 40 });

  // ---- Long shells in three layers. The groove at 20 degrees holds the
  // railguns. Each shell runs as far as it can, so that the curve is not broken.
  const long = { lift: 4.4, soft: 4.4, step: 32, line: seam };
  cowl(b, hull, 5, 156, 30, 150, hide, { ...long, one: true, n: 14, round: 30, step: 18, split: [0.28, 0.72], paints: [hide, back, hide], joints: [0.4, 0.75] });
  cowl(b, hull, 8, 190, -168, -12, belly, { ...long, one: true, n: 14, round: 30, step: 22, joints: [0.35, 0.68], strakes: [0.25, 0.75] });
  cowl(b, hull, 164, 652, 31, 82, hide, { ...long, n: 7, round: 28, split: [0.42], paints: [hide, back], joints: [0.14, 0.28, 0.42, 0.7, 0.85] });
  cowl(b, hull, 660, 832, 14, 81, back, { ...long, n: 7, round: 22, joints: [0.4], strakes: [0.5] });
  cowl(b, hull, 198, 690, -80, -10, belly, { ...long, n: 8, round: 28, joints: [0.14, 0.28, 0.42, 0.56, 0.7, 0.85], strakes: [0.5] });
  cowl(b, hull, 698, 832, -80, -10, hide, { ...long, n: 7, round: 22, joints: [0.5], strakes: [0.5] });
  // Shoulders: a second and a third layer where the hull is widest.
  cowl(b, hull, 256, 566, 34.5, 62, hide, { lift: 8.2, soft: 5, n: 5, round: 52, step: 36, joints: [0.3, 0.6], line: seam });
  cowl(b, hull, 286, 486, 38, 57, shade(hide, 1.08), { lift: 11.4, soft: 4.4, n: 4, round: 40, step: 36, plain: true });
  cowl(b, hull, 270, 520, -48, -15, belly, { lift: 7.8, soft: 5, n: 5, round: 46, step: 36, joints: [0.5], line: seam });
  fleck(b, hull, 44, 146, (s) => 37 + (s - 44) * 0.07, 6, belly, { lift: 4.7 });
  trace(b, hull, [[574, 35], [640, 35]], 2.4, fur, { lift: 4.6 });
  trace(b, hull, [[296, 41], [470, 41]], 1.8, belly, { lift: 11.6 });

  // ---- The grooves: a railgun a side, laid from the shoulder to the bow and
  // sunk to half its depth amidships. The hull draws in ahead of it, so only
  // the last stretch runs clear of the skin.
  works(b, hull, 44, 330, 9, 26, { lanes: 1, pitch: 36, tall: 3, seed: 51, lamps: 0.08 });
  works(b, hull, 262, 520, -8.4, 0, { lanes: 1, pitch: 30, tall: 2.6, seed: 57, lamps: 0.12 });
  works(b, hull, 288, 604, 24, 29.6, { lanes: 1, pitch: 30, tall: 3.2, seed: 58, lamps: 0.08 });
  both((k) => {
    guns.push(barrel(b, 430, k * 60, 12, 6.4, 252, pewter, { n: 16, bore: dark, lit: warm }));
    guns.push(barrel(b, 400, k * 58, -4, 4.2, 186, iron, { n: 10, lit: warm }));
    // Rings hold the barrel, close together at the breech, and a rail runs along
    // each side of it.
    for (const [i, s] of [190, 214, 240, 268, 292, 314, 334, 352].entries()) hoop(b, s, k * 60, 12, i % 3 ? 6.6 : 7.6, i % 3 ? 1.2 : 2, i ? (i % 3 ? iron : back) : fur, { steps: 12, n: 4 });
    const form = breech(k);
    trunk(b, form, hide, { n: 20, step: 30 });
    for (const [s, w, tint] of [[392, 1.8, fur], [428, 0.9, shade(hide, 0.45)], [464, 0.9, shade(hide, 0.45)]])
      trace(b, form, Array.from({ length: 9 }, (_, i): [number, number] => [s, -90 + i * 45]), w, tint, { lift: 0.25, one: true });
    // Two pylons carry the free length.
    for (const [s, y] of [[214, 50], [268, 53]]) {
      const pylon: Form = { knots: [[s - 14, 7, 22, -10, k * y, 6, 3, 3], [s + 14, 7, 22, -10, k * y, 6, 3, 3]], nose: 9, tail: 9 };
      trunk(b, pylon, back, { n: 16, step: 14 });
    }
  });
  // Coolers for the guns, behind each breech.
  gills(b, hull, 528, 13, 6, 4, 25, { lift: 1.4, lip: 2.6, paint: back });

  // ---- Machinery along the back, the side and the keel.
  works(b, hull, 566, 890, 83.5, 90, { lanes: 1, pitch: 34, tall: 5, seed: 52, lamps: 0.1 });
  works(b, hull, 612, 830, -7, 10, { lanes: 1, pitch: 34, tall: 4, seed: 53 });
  works(b, hull, 206, 440, -90, -82, { lanes: 1, pitch: 40, tall: 4, seed: 54 });
  works(b, hull, 640, 890, -90, -82, { lanes: 1, pitch: 40, tall: 4, seed: 55 });
  pipe(b, hull, 606, 850, 11, 1.5, fur, { lift: 4, steps: 12 });
  // Every row of windows is a deck: under the hood, along the belly shells, and
  // on the shoulders.
  for (const [i, a] of [-7.4, -3.6].entries()) windows(b, hull, 56 + i * 20, 250, a, metre, { lift: 0.4, seed: 60 + i, group: 8 });
  for (const [i, a] of [34, 37.6].entries()) windows(b, hull, 184 + i * 6, 250, a, metre, { lift: 4.5, seed: 62 + i, group: 5 });
  for (const [i, a] of [-14.6, -18.4].entries()) windows(b, hull, 536 + i * 6, 676, a, metre, { lift: 4.5, seed: 64 + i, group: 7 });
  for (const [i, a] of [-20, -24].entries()) windows(b, hull, 306 + i * 6, 494, a, metre, { lift: 7.9, seed: 66 + i, group: 6 });
  for (const [i, a] of [19, 23].entries()) windows(b, hull, 676 + i * 6, 740, a, metre, { lift: 4.5, seed: 68 + i, group: 6 });
  for (const s of [590, 624]) hatch(b, hull, s, s + 18, 46, 58, 0.8, shade(hide, 0.45), { lift: 4.6, round: 4 });
  for (const s of [212, 560]) hatch(b, hull, s, s + 44, -70, -50, 0.9, shade(belly, 0.45), { lift: 4.6, round: 6 });

  // The glazed deck runs for a third of the ship.
  glaze(b, deck, { panes: 21, lanes: 6, lo: 0, sill: 3.4, seed: 21, metre, floor: 54.5, high: 3.7, bay: 4, set: 2 });
  for (const k of [1, -1]) intake(b, 548, k * 33, 42, 24, 15, 104, { paint: back, tail: 0.14, drop: -11, rake: 6, n: 22 });

  // Round turrets, spaced along the shoulders and the belly.
  for (const [s, a] of [
    [212, 50],
    [240, -40],
  ])
    for (const p of [seat(hull, s, a, 4), across(seat(hull, s, a, 4))]) guns.push(...turret(b, p, 9.5, { n: 18 }));
  for (const p of [seat(hull, 620, -40, 4), across(seat(hull, 620, -40, 4))]) turret(b, p, 9.5, { aim: -1, n: 18 });
  for (const [s, r] of [
    [16, 3],
    [25, 2.4],
    [33, 1.9],
  ])
    eye(b, frame(hull, s, 9), r);
  jets(b, seat(hull, 118, -34, 4), 5, { paint: belly });
  jets(b, seat(hull, 790, -30, 4), 5, { paint: hide });

  // ---- The stern: a smooth swelling, a round tail, and five drives in it.
  girdle(b, hull, 838, 904, 4.6, hide, { soft: 9, n: 44, line: 2.6 });
  trunk(b, tail, shade(back, 0.82), { n: 36, step: 30 });
  for (let i = 0; i < 4; i++) trace(b, tail, [[906, 45 + i * 90], [942, 45 + i * 90]], 1, dark, { lift: 0.3, one: true });
  drive(b, 970, 0, 0, 25, { shroud: 62, depth: 30, paint: back, n: 32 });
  for (const [y, z] of [
    [36, 0],
    [-36, 0],
    [0, 36],
    [0, -36],
  ])
    drive(b, 944, y, z, 13.5, { shroud: 46, depth: 18, paint: hide, n: 20, from: 1.08 });

  // Four long blades in an X. The lower two lie flatter, so that a clamp can
  // reach the keel.
  const blade = (rise: number) =>
    fluke(
      b,
      (
        [
          [688, 26, 24],
          [790, 60, 24 + 28 * Math.abs(rise)],
          [892, 107, 24 + 66 * Math.abs(rise)],
          [972, 146, 24 + 98 * Math.abs(rise)],
        ] as P3[]
      ).map(([s, y, z]): P3 => [s, y, z * Math.sign(rise)]),
      (
        [
          [872, 32, 30],
          [884, 60, 30 + 23 * Math.abs(rise)],
          [936, 104, 30 + 59 * Math.abs(rise)],
          [1000, 144, 30 + 91 * Math.abs(rise)],
        ] as P3[]
      ).map(([s, y, z]): P3 => [s, y, z * Math.sign(rise)]),
      [22, 15, 9, 4],
      rise > 0 ? hide : back,
      { edge: belly, tail: rise > 0 ? back : shade(back, 0.75), steps: 6, tip: 0.2, root: 0.3, joints: [0.42, 0.62], lamp: 0.85 },
    );
  blade(1);
  blade(-0.6);

  // ---- The collar, on a long keel under the widest part.
  dock(b, seat(hull, 498, -90), gauge(metres), { form: hull, keel: 19, long: 120, aft: 150, wide: 34, paint: hide });
  const low = cut(hull, 660).low;
  lamps(b, [664, 676, 688].flatMap((s) => [4, -4].map((y): P3 => [s, y, low - 3.8])), 1.8, { up: -1 });
  dome(b, seat(hull, 120, 90, 4), 7, pewter, { ring: dark, tall: 0.9 });
  dome(b, seat(hull, 96, -90, 4), 6, hearth, { ring: hide, tall: 0.5, glow: 1 });
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.5, plates: [7, 3], gloss: 1.8, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [0, 0, 26, -187],
    [14.4, 0, 14, -178],
    [0, 14.4, 14, -178],
    [0, -14.4, 14, -178],
  ],
  close: [
    { label: 'Railgun groove', pose: [78, -20, 6, 0.6, 1.2, 150] },
    { label: 'X tail', pose: [-160, 0, 4, -2.3, 1.15, 230] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: bolt },
};
