import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { both, HullBuilder } from '../parts';
import {
  across,
  back,
  belly,
  bolt,
  cowl,
  dock,
  drive,
  eye,
  fleck,
  type Form,
  fluke,
  frame,
  fur,
  gills,
  glaze,
  hatch,
  hide,
  intake,
  jets,
  launch,
  pewter,
  pipe,
  seat,
  shade,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar frigate, 170 m. The shape is ours: a drop with an orca's head and
// flippers, and a tail that forks into two flat blades round a single drive.
const metres = 170,
  metre = 1000 / metres;

// Station, half beam, top, bottom, y, height of the widest line, squareness.
const hull: Form = {
  knots: [
    [0, 72, 28, -33, 0, -7, 2.05, 2.25],
    [110, 87, 42, -37, 0, -6, 2.1, 2.3],
    [290, 104, 48, -40, 0, -4, 2.1, 2.3],
    [470, 95, 44, -38, 0, -2, 2.1, 2.2],
    [640, 65, 36, -30, 0, 0, 2.1, 2.1],
    [780, 42, 30, -27, 0, 1, 2, 2],
    [860, 35, 28, -26, 0, 1, 2, 2],
  ],
  nose: 160,
};
// The glass stands two decks high over the shoulders.
const bubble: Form = {
  knots: [
    [104, 36, 66, 30, 0, 47],
    [190, 44, 86, 30, 0, 51],
    [290, 41, 83, 30, 0, 52],
    [400, 20, 62, 30, 0, 50],
  ],
  nose: 90,
  tail: 200,
};

function geometry() {
  const b = new HullBuilder();
  trunk(b, hull, under, { n: 40, step: 22 });

  // The head: one hood above and one jaw below, with a dark smile between them.
  const seam = 1.4;
  cowl(b, hull, 4, 206, 9, 171, hide, { one: true, lift: 5, n: 22, step: 12, round: 34, split: [0.29, 0.71], paints: [hide, back, hide], joints: [0.4], line: seam });
  cowl(b, hull, 7, 196, -171, -9, belly, { one: true, lift: 5, n: 18, step: 14, round: 34, joints: [0.45], strakes: [0.22, 0.78], line: seam });
  // Shoulders, flanks and tail, split along the spine and along the side.
  cowl(b, hull, 214, 452, 10, 83, hide, { lift: 5.5, n: 10, step: 14, round: 24, split: [0.6], paints: [hide, back], joints: [0.36, 0.7], strakes: [0.3], line: seam });
  cowl(b, hull, 460, 660, 10, 82, hide, { lift: 5, n: 10, step: 14, round: 24, split: [0.6], paints: [hide, back], joints: [0.34, 0.68], strakes: [0.3], line: seam });
  cowl(b, hull, 668, 836, 11, 81, back, { lift: 4.4, n: 6, step: 16, round: 20, joints: [0.5], line: seam });
  cowl(b, hull, 204, 470, -82, -10, belly, { lift: 5, n: 8, step: 18, round: 24, joints: [0.3], strakes: [0.5], line: seam });
  cowl(b, hull, 478, 690, -82, -10, belly, { lift: 4.6, n: 8, step: 18, round: 24, joints: [0.7], strakes: [0.5], line: seam });
  cowl(b, hull, 698, 836, -81, -11, hide, { lift: 4.2, n: 5, step: 18, round: 20, joints: [0.5], line: seam });
  // The pale patch behind each eye, and the saddle on the back. Both are paint.
  fleck(b, hull, 78, 196, (s) => 23 + (s - 78) * 0.07, 7.5, belly, { lift: 5.35 });
  fleck(b, hull, 476, 650, (s) => 60 - (s - 476) * 0.12, 8, belly, { lift: 5.35, lean: 0.55 });
  // Air for the drive, taken in at the shoulders.
  both((side) => intake(b, 344, side * 63, 47, 38, 23, 210, { paint: back, tail: 0.1, drop: -17, rake: 9, n: 28 }));

  // Machinery along the spine, along the side and under the belly.
  works(b, hull, 386, 830, 84, 90, { lanes: 1, pitch: 22, tall: 5, seed: 4, lamps: 0.09 });
  works(b, hull, 70, 236, -8, 8, { lanes: 2, pitch: 20, tall: 3.4, seed: 9 });
  works(b, hull, 270, 830, -8, 8, { lanes: 2, pitch: 21, tall: 3.4, seed: 10 });
  works(b, hull, 208, 356, -89, -83, { lanes: 1, pitch: 22, tall: 4, seed: 7 });
  works(b, hull, 640, 824, -89, -83, { lanes: 1, pitch: 22, tall: 4, seed: 6 });
  pipe(b, hull, 290, 820, 3, 1.6, pewter, { lift: 3, steps: 14 });
  pipe(b, hull, 270, 800, -4, 1.2, fur, { lift: 3, steps: 14 });
  // The mess deck looks out through the smile, and the cabins from the flank.
  windows(b, hull, 44, 206, 1, metre, { lift: 3.8, pitch: 3, seed: 3 });
  windows(b, hull, 232, 330, 21, metre, { lift: 5.6, frame: true, seed: 5, group: 4 });
  windows(b, hull, 486, 650, 21, metre, { lift: 5.1, frame: true, seed: 6, group: 4 });
  // Doors: one for the crew on each shoulder, and cargo doors under the jaw.
  hatch(b, hull, 336, 356, 13, 31, 1.6, shade(hide, 0.4), { lift: 5.8, round: 6 });
  for (const s of [92, 134]) hatch(b, hull, s, s + 34, -62, -36, 1.4, shade(belly, 0.4), { lift: 5.4, round: 7 });

  glaze(b, bubble, { panes: 11, lanes: 6, lo: 1, sill: 3.6, metre, floor: 54, high: 3.1, seed: 6 });
  gills(b, hull, 384, 16, 4, 15, 36, { lift: 5.6, lip: 2.8, rake: 9 });
  // The eyes: lenses in the smile, a dome on the brow, and jets to turn her.
  for (const [s, r] of [
    [7, 4.4],
    [19, 3.4],
    [31, 2.6],
  ])
    eye(b, frame(hull, s, 0), r);
  jets(b, seat(hull, 166, -22, 5), 6, { paint: belly });
  jets(b, seat(hull, 640, 32, 4.6), 5.4, { paint: hide });

  // The drive, and the fork round it.
  drive(b, 916, 0, 1, 30, { shroud: 136, depth: 34, paint: back, from: 0.94, n: 36 });
  fluke(
    b,
    [
      [590, 44, 0],
      [720, 84, 5],
      [850, 140, 14],
      [975, 196, 26],
    ],
    [
      [846, 26, 0],
      [862, 58, 5],
      [918, 118, 14],
      [1000, 186, 26],
    ],
    [30, 22, 14, 6],
    hide,
    { edge: belly, tail: back, steps: 7, root: 0.34, joints: [0.5, 0.72], lamp: 0.88 },
  );
  // Flippers.
  fluke(
    b,
    [
      [296, 88, -16],
      [340, 128, -30],
      [420, 170, -44],
    ],
    [
      [420, 84, -16],
      [420, 124, -30],
      [462, 164, -44],
    ],
    [20, 14, 6],
    back,
    { edge: belly, steps: 7, tip: 0.3, root: 0.42, joints: [0.55] },
  );

  const guns: Vec3[] = [];
  const side = seat(hull, 252, 11, 4);
  for (const place of [side, across(side)]) guns.push(...turret(b, place, 15));
  dock(b, seat(hull, 500, -90), gauge(metres), { form: hull, keel: 8, long: 168, aft: 176, wide: 82 });
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [12, 5.5], gloss: 1.7, sheen: 0x9cc8ec },
  glow: warm,
  drives: [[0, 0.4, 30, -163]],
  close: [
    { label: 'Canopy', pose: [112, 0, 16, 0.75, 1.05, 170] },
    { label: 'Tail', pose: [-130, 10, 2, -2.3, 1.05, 220] },
  ],
  guns: { name: 'Twin masers', bolt: 'pulse', color: bolt },
};
