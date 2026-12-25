import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { HullBuilder, type P3, spot } from '../parts';
import {
  across,
  back,
  belly,
  bolt,
  cowl,
  dark,
  dock,
  dome,
  drive,
  type Form,
  fluke,
  fur,
  gills,
  girdle,
  glaze,
  hatch,
  hearth,
  hide,
  iron,
  jets,
  launch,
  pane,
  pewter,
  pipe,
  rib,
  seat,
  shade,
  snout,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar battleship, 620 m. The shape is ours: a heavy egg with a belt of
// thick round plates at its widest part. The belt carries eight turrets, so she
// fires in every direction. Shutters close over the glass dome of the bow.
const metres = 620,
  metre = 1000 / metres;

const egg: Form = {
  knots: [
    [0, 92, 80, -76, 0, 0, 2.05, 2.05],
    [150, 124, 108, -102, 0, 0, 2.05, 2.05],
    [430, 156, 134, -128, 0, 0, 2.05, 2.05],
    [600, 146, 126, -120, 0, 0, 2.05, 2.05],
    [760, 114, 102, -97, 0, 0, 2.05, 2.05],
    [896, 74, 70, -68, 0, 0, 2.05, 2.05],
  ],
  nose: 200,
};
// The belt stands off the egg between two stations.
const belt: Form = {
  knots: [
    [366, 146, 126, -120, 0, 0, 2.05, 2.05],
    [384, 170, 149, -143, 0, 0, 2.05, 2.05],
    [544, 170, 149, -143, 0, 0, 2.05, 2.05],
    [562, 146, 126, -120, 0, 0, 2.05, 2.05],
  ],
};
// The outside of the belt plates, on which the collar has its keel.
const plate: Form = { knots: [380, 548].map((s) => [s, 181, 160, -154, 0, 0, 2.05, 2.05]) };
// The room behind the glass of the bow. It is the same curve as the egg.
const bow: Form = { knots: [egg.knots[0], [136, 120, 104.4, -98.8, 0, 0, 2.05, 2.05]], nose: 200 };
const deck: Form = {
  knots: [
    [206, 26, 142, 100, 0, 118],
    [280, 34, 157, 106, 0, 128],
    [354, 29, 153, 108, 0, 132],
  ],
  nose: 60,
  tail: 44,
};
// The stern closes in one round dome, and the drives stand out of it.
const tail: Form = { knots: [[880, 73, 69, -67, 0, 0, 2.05, 2.05], [958, 73, 69, -67, 0, 0, 2.05, 2.05]], tail: 72, blunt: 2.3 };
const eighths = [67.5, 22.5, -22.5, -67.5];

function build(open: boolean) {
  const b = new HullBuilder();
  const guns: Vec3[] = [];
  const seam = 0.9;
  trunk(b, egg, under, { n: 36, step: 60, from: 132, cap: iron });

  // ---- The bow dome under its twelve shutters. Open, it is a hall of glass 150 m
  // wide, with a deck of rooms at every level. Shut, a line of light shows
  // between the shutters.
  if (open) glaze(b, bow, { panes: 8, lanes: 18, lo: -90, hi: 270, sill: 0, seed: 9, metre, floor: -92, high: 6.6, set: 5, bay: 4.4, crown: 4, rod: 0.95, gap: 2.4, from: 10 });
  else {
    trunk(b, bow, pane, { n: 24, step: 40, cap: dark });
    for (const s of [30, 66, 106]) rib(b, egg, () => s, -89.9, 89.9, 1.3, hearth, { lift: 0.4, steps: 14, glow: 1.3, n: 5 });
  }
  const petals = 12;
  for (let i = 0; i < petals / 2; i++) {
    // Half of them are drawn, and the other half are their mirror images.
    const a = -90 + (i * 360) / petals + 1.4,
      c = a + 360 / petals - 2.8,
      paint = i < 2 ? belly : i > 3 ? back : hide;
    if (open) {
      cowl(b, egg, 98, 137, a, c, paint, { lift: 5.6, soft: 2.4, n: 4, round: 9, step: 16, line: seam, strakes: [0.5] });
      cowl(b, egg, 112, 139, a + 1.4, c - 1.4, shade(paint, 0.88), { lift: 8.4, soft: 2.2, n: 3, round: 7, step: 16, plain: true });
    } else {
      cowl(b, egg, 7, 137, a, c, paint, { lift: 5, soft: 4, n: 4, round: 5, step: 17, joints: [0.42, 0.72], strakes: [0.5], line: seam });
      hatch(b, egg, 108, 124, (a + c) / 2 - 6, (a + c) / 2 + 6, 0.9, shade(paint, 0.45), { lift: 5.2, round: 4 });
    }
  }
  snout(b, egg, 9, 1.5, { grow: 1.16, n: 24, rim: pewter });
  girdle(b, egg, 142, 160, 6, back, { n: 48, soft: 5, line: 2.4 });

  // ---- Shells ahead of the belt and behind it, eight round the hull each.
  const heavy = { lift: 7, soft: 7, step: 60, line: seam };
  const tint = [back, hide, belly, belly];
  eighths.forEach((a, i) => {
    const lo = a - 20.5,
      hi = a + 20.5,
      flank = i === 1 || i === 2;
    cowl(b, egg, 168, 356, lo, i ? hi : 73, tint[i], { ...heavy, n: 5, round: 26, joints: flank ? [] : [0.33, 0.66], strakes: flank ? [] : [0.8] });
    cowl(b, egg, 574, 726, lo, hi, tint[i], { ...heavy, n: 5, round: 26, joints: flank ? [] : [0.5], strakes: flank ? [] : [0.8] });
    cowl(b, egg, 736, 880, lo, hi, i === 1 ? back : i === 2 ? hide : tint[i], { ...heavy, lift: 6, n: 5, round: 24, joints: [0.5], strakes: i === 1 ? [] : [0.5] });
    if (!flank) {
      // Loading hatches on the back and in the belly.
      for (const s of [246, 304, 664]) hatch(b, egg, s, s + 30, a - 9, a + 4, 0.9, shade(tint[i], 0.5), { lift: 7.2, round: 6 });
      return;
    }
    // A second layer on the shells nearest the belt, and cabins in four rows.
    for (const [s0, s1] of [
      [214, 342],
      [588, 708],
    ])
      cowl(b, egg, s0, s1, a - 11, a + 12, i === 1 ? hide : belly, { lift: 11.5, soft: 5, n: 4, round: 28, step: 60, joints: [0.5], line: seam });
    const out = Math.sign(a);
    for (const [j, x] of [6.4, 8.4].entries()) {
      windows(b, egg, 186 + j * 4, 344 - j * 6, out * x, metre, { lift: 7.1, seed: 11 + i * 7 + j, group: 7 + j });
      windows(b, egg, 592 + j * 4, 712 - j * 4, out * x, metre, { lift: 7.1, seed: 16 + i * 7 + j, group: 6 + j });
    }
    for (const [j, x] of [17, 19.4, 21.8].entries()) windows(b, egg, 240 + j * 5, 322 - j * 5, out * x, metre, { lift: 11.6, seed: 31 + i * 7 + j, group: 8 });
  });
  // Works in the seams between the shells.
  for (const [a, seed] of [
    [45, 61],
    [0, 62],
    [-45, 63],
  ]) {
    works(b, egg, 170, 360, a - 2.6, a + 2.6, { lanes: 1, pitch: 32, tall: 5, seed, lamps: 0.12 });
    works(b, egg, 572, 886, a - 2.8, a + 2.8, { lanes: 1, pitch: 34, tall: 5, seed: seed + 9, lamps: 0.12 });
  }
  works(b, egg, 572, 886, 86.8, 90, { lanes: 1, pitch: 34, tall: 6, seed: 71, lamps: 0.12 });
  works(b, egg, 170, 362, -90, -86.8, { lanes: 1, pitch: 36, tall: 5, seed: 72 });
  works(b, egg, 572, 886, -90, -86.8, { lanes: 1, pitch: 36, tall: 5, seed: 73 });
  pipe(b, egg, 580, 876, 2.4, 1.5, fur, { lift: 5, steps: 8 });
  pipe(b, egg, 580, 876, 47, 1.5, pewter, { lift: 5, steps: 8 });

  // ---- The belt. A lit groove runs round it on both sides of the plates.
  trunk(b, belt, iron, { n: 48, step: 200, cap: dark });
  for (const s of [370, 558]) {
    girdle(b, belt, s - 3.4, s + 3.4, 3, back, { n: 36, soft: 2 });
    for (let i = 0; i < 18; i++) windows(b, belt, s - 1, s + 1, -85 + i * 10, metre, { lift: 3, group: 0, seed: s + i, long: 3 });
  }
  for (const a of eighths) {
    const paint = a > 60 ? back : a > 0 ? hide : belly;
    cowl(b, belt, 386, 542, a - 20.8, a + 20.8, paint, { lift: 11, soft: 9, n: 6, round: 34, step: 60, joints: [0.14, 0.86], line: seam });
    // A stripe along both edges, and lamps for the crews that serve the gun.
    for (const x of [-17.6, 17.6]) trace(b, belt, [[414, a + x], [514, a + x]], 1.6, fur, { lift: 11.2 });
    for (const s of [408, 502]) hatch(b, belt, s, s + 18, a + 9, a + 15.6, 0.8, shade(paint, 0.45), { lift: 11.2, round: 4 });
  }
  for (const a of [45, 0, -45]) works(b, belt, 388, 540, a - 2, a + 2, { lanes: 1, pitch: 26, tall: 7, seed: 80 + a, lamps: 0.2 });
  // The upper six and the side guns fire past the bow. Two more cover the keel.
  for (const a of eighths) {
    const place = seat(belt, 462, a, 10.4);
    for (const p of [place, across(place)]) {
      const bores = turret(b, p, 27, { reach: 2.7, tall: 0.62, n: 22, paint: a > 0 ? hide : belly });
      if (a > -60) guns.push(...bores);
    }
  }

  // ---- The bridge on her back, low and armoured, just ahead of the belt.
  works(b, egg, 180, 360, 75.6, 81, { lanes: 1, pitch: 34, tall: 6, seed: 77 });
  glaze(b, deck, { panes: 10, lanes: 6, lo: 0, sill: 5, seed: 15, metre, floor: 133.4, high: 3.6, bay: 3.2 });
  // Point defence: small domes along both shoulders and under the chin.
  for (const [s, a] of [
    [186, 58],
    [344, 56],
    [592, 58],
    [704, 58],
    [186, -58],
    [592, -58],
  ])
    for (const p of [seat(egg, s, a, 7), across(seat(egg, s, a, 7))]) dome(b, p, 6, pewter, { ring: under, tall: 0.8, n: 12 });
  gills(b, egg, 756, 17, 6, 12, 32, { lift: 6.2, lip: 3.4, paint: back });
  for (const [s, a] of [
    [180, -4.5],
    [866, -16],
  ])
    jets(b, seat(egg, s, a, s > 500 ? 6 : 1), 5, { paint: s > 500 ? hide : back });

  // ---- The round stern: six drives in a ring round a hub, and four short blades.
  girdle(b, egg, 884, 906, 5.4, hide, { n: 48, soft: 7, line: 2.4 });
  trunk(b, tail, shade(back, 0.8), { n: 36, step: 30 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3;
    drive(b, 966, 47 * Math.cos(a), 1 + 45 * Math.sin(a), 19.5, { shroud: 76, depth: 25, paint: i % 3 === 1 ? back : hide, n: 20, from: 1.06 });
    trace(b, tail, [[908, i * 60 + 90], [950, i * 60 + 90]], 1, dark, { lift: 0.3, one: true });
  }
  // The hub that the six drives stand round, with a lamp at its tip.
  b.shell(
    [
      [936, 27],
      [952, 26],
      [964, 20],
      [970, 11],
      [972, 5],
      [972.5, 0.05],
    ].map(([x, r]) => Array.from({ length: 24 }, (_, i) => spot([x, r * Math.cos((i * Math.PI) / 12), 1 + r * Math.sin((i * Math.PI) / 12)]))),
    (j) => (j < 1 ? fur : j < 4 ? iron : hearth),
    { glow: (j) => (j < 4 ? 0 : 1.4) },
  );
  const blade = (up: number) => {
    const at = (list: P3[]) => list.map(([s, y, z]): P3 => [s, y, z * up]);
    fluke(
      b,
      at([
        [716, 80, 70],
        [820, 116, 102],
        [930, 154, 136],
      ]),
      at([
        [886, 52, 46],
        [926, 106, 94],
        [1000, 150, 133],
      ]),
      [34, 24, 11],
      up > 0 ? hide : back,
      { edge: belly, tail: up > 0 ? back : shade(back, 0.75), steps: 6, tip: 0.34, root: 0.36, joints: [0.42, 0.6], lamp: 0.82 },
    );
  };
  blade(1);
  blade(-1);
  // The collar hangs between the two keel turrets and stands clear of them.
  dock(b, seat(plate, 462, -90), gauge(metres), { form: plate, keel: 11, long: 76, wide: 27, paint: belly });
  dome(b, seat(egg, 176, 90, 2), 7, pewter, { ring: dark, tall: 0.9 });
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.55, plates: [6.4, 2.9], gloss: 1.6, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [16.3, 9.4, 20, -187],
    [0, 18.4, 20, -187],
    [16.3, -8.6, 20, -187],
    [0, -17.6, 20, -187],
  ],
  close: [
    { label: 'Turret belt', pose: [18, -40, 30, 0.75, 0.95, 190] },
    { label: 'Six drives', pose: [-170, 0, 0, -2.2, 1.15, 230] },
  ],
  guns: { name: 'Belt turrets', bolt: 'pulse', color: bolt },
  states: [
    { id: 'shut', label: 'Shutters closed' },
    {
      id: 'open',
      label: 'Shutters open',
      geometry: () => build(true),
      shot: { label: 'Bow dome', pose: [160, 0, 0, 1.0, 1.15, 200] },
    },
  ],
};
