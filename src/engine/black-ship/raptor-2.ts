import type { Vec3 } from '../../lib/astro/kepler';
import { block } from '../fitting/shapes';
import { nozzle, sides } from '../hull-kit';
import { panel, thousandths, upright, wing, yard, type Rib } from '../new-species/craft-kit';
import { run, wide } from './civil-kit';
import { keeled, ridged } from './craft-kit';
import { crest, hull, lamp, lay, navy, paint, plate, plating, sail, type Coat } from './navy-kit';

// The Raptor Mark II, 20 m. She is what the yards learned from the first one:
// a needle for a nose, one clean delta from the hood to the tips, and a deep
// cut at the back where three square engines sit side by side. She lies much
// flatter, so nothing stands up but two low fins. Everything is in metres.
const dark: Coat = { ...navy, plates: [0x1e2329, 0x2b313a, 0x2b313a, 0x333b46, 0x262c34, paint.blue] };
const [UNDER, OVER, , EDGE] = dark.plates;

// Station, half width of the keel, keel, half beam, height of the widest line,
// half width of the back, and the back.
const body = [
  [0, 0.03, -0.17, 0.06, -0.11, 0.03, -0.05],
  [1.2, 0.1, -0.34, 0.24, -0.15, 0.1, 0.06],
  [4, 0.3, -0.6, 0.66, -0.12, 0.28, 0.4],
  [7, 0.56, -0.78, 1.1, -0.08, 0.54, 0.66],
  [10, 0.95, -0.9, 1.72, -0.02, 1, 0.8],
  [13.6, 1.3, -0.9, 2.15, 0.02, 1.35, 0.86],
  [16.6, 1.25, -0.72, 2, 0.05, 1.3, 0.8],
  [17.9, 1.1, -0.5, 1.8, 0.08, 1.2, 0.7],
];
// Station, half width at the foot, half width on top, and top.
const hood = [
  [3.6, 0.22, 0.08, 0.44],
  [5, 0.54, 0.26, 0.9],
  [7, 0.72, 0.42, 1.2],
  [9, 0.74, 0.46, 1.24],
  [10.4, 0.66, 0.4, 1.1],
];
const ridge = [
  [9.4, 0.9, 0.6, 1.02],
  [11.4, 1.24, 0.9, 1.3],
  [15.6, 1.4, 1.08, 1.3],
  [17.2, 1.4, 1.1, 1.14],
];
// The delta: metres out, leading and trailing station, thickness and height.
// The back edge runs aft to a point and ahead again, and the tips hang down.
const delta: [number, number, number, number, number][] = [
  [0.9, 5.4, 16.8, 0.62, -0.02],
  [2.4, 8.2, 17.4, 0.5, -0.02],
  [4.5, 12, 20, 0.34, -0.06],
  [6.9, 15.4, 18.72, 0.18, -0.16],
  [8.28, 17.35, 18, 0.05, -0.66],
];

export function geometry() {
  const y = yard(20),
    { m, x } = y;
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);
  const scales = { gap: 0.045, lift: [0.012, 0.045] as [number, number], corner: 0.18 };

  const skin = hull(y, body, keeled, true);
  lay(skin, (_, face) => (face < 2 ? paint.recess : UNDER), { bow: OVER, tail: paint.recess });
  plating(skin, dark, { ...scales, seed: 'mark two back', courses: [[2.03, 2.97]], from: 0.8, long: [3.4, 6, 8.4, 11.2, 14.4] }); // prettier-ignore
  plating(skin, dark, { ...scales, seed: 'mark two flank', courses: [[1.03, 1.97]], from: 0.8, long: [3.4, 6, 9.2, 12, 14.8] }); // prettier-ignore
  plating(skin, { ...dark, plates: [UNDER, OVER, paint.blue] }, { ...scales, seed: 'mark two keel', courses: [[-0.98, 0.98]], from: 0.8, long: [3.4, 7.4, 10.4, 13.6] }); // prettier-ignore
  plating(skin, dark, { ...scales, seed: 'mark two nose', courses: [[3.03, 4.97]], from: 0.8, to: 3.8, long: [2.2] });

  // The hood opens upward. The light of the screens leaks out of its joint.
  const cover = hull(y, hood, ridged(), true);
  lay(cover, paint.recess);
  for (const [a0, a1, tint] of [
    [3.66, 5.3, paint.blue],
    [5.24, 7.6, OVER],
    [7.54, 10.3, EDGE],
  ]) {
    plate(cover, { a: [a0, a1], t: [3.03, 4.97], lift: [0.015, 0.05], tint, corner: 0.12 });
    plate(cover, { a: [a0, a1], t: [2.04, 2.97], lift: [0.015, 0.05], tint: UNDER, corner: 0.12 });
  }
  plate(cover, { a: [4.9, 9.7], t: [1.7, 1.82], lift: [0.03, 0.03], tint: paint.engine, glow: 1.3 });
  for (const side of sides)
    for (const s of [5.5, 7.1, 8.7]) lamp(y, cover.spot(s, 2.55, 0.04, side), 0.11, paint.engine);

  // The back over the engines, with a flat bed for the mine.
  const spine = hull(y, ridge, ridged(), true);
  lay(spine, UNDER);
  plating(spine, dark, { ...scales, seed: 'mark two spine', courses: [[2.04, 2.96]], long: [11.4, 13.4, 15.6] });
  for (const [a0, a1, tint] of [
    [9.6, 11.3, OVER],
    [15.5, 17.1, paint.blue],
  ])
    plate(spine, { a: [a0, a1], t: [3.04, 4.96], lift: [0.015, 0.05], tint, corner: 0.14 });
  panel(y, at(13.4, 0, 1.3), 3.7, 1.5, [-0.05, 0.02], OVER, { round: 0.12 });
  for (const side of sides) panel(y, at(13.4, side * 0.79, 1.3), 3.5, 0.05, [-0.05, 0.06], dark.trim);

  // One wing, from the hood to the tips.
  const sheet = sail(y, delta);
  lay(sheet, (_, face) => (face > 2 ? paint.recess : UNDER));
  const lap = { ...scales, from: 1.9, to: 7, long: [3.2, 4.5, 5.7] };
  plating(sheet, dark, { ...lap, seed: 'mark two wing', courses: [[1.02, 1.34], [1.36, 1.66], [1.68, 1.98]] }); // prettier-ignore
  plating(sheet, { ...dark, plates: [UNDER, UNDER, paint.blue] }, { ...lap, seed: 'mark two under wing', courses: [[5.03, 5.5], [5.52, 5.97]] }); // prettier-ignore
  for (const [a0, a1] of [
    [1.9, 3.4],
    [3.36, 5],
    [4.96, 6.86],
  ]) {
    plate(sheet, { a: [a0, a1], t: [0.1, 0.97], lift: [0.012, 0.035], tint: paint.blue, corner: 0.08 });
    plate(sheet, { a: [a0, a1], t: [6.03, 6.9], lift: [0.012, 0.035], tint: UNDER, corner: 0.08 });
    plate(sheet, { a: [a0, a1], t: [2.06, 2.9], lift: [0.012, 0.03], tint: a0 > 3 && a0 < 4 ? EDGE : OVER, corner: 0.12 }); // prettier-ignore
    plate(sheet, { a: [a0, a1], t: [4.1, 4.94], lift: [0.012, 0.03], tint: UNDER, corner: 0.12 });
  }
  // The tips that hang down.
  for (const t of [0, 1, 2, 4, 5, 6])
    plate(sheet, { a: [7.02, 8.2], t: [t + 0.05, t + 0.95], lift: [0.012, 0.018], tint: t > 3 ? UNDER : EDGE });

  for (const side of sides) {
    for (const [i, [a, t]] of [
      [2.8, 1.35],
      [4, 1.35],
      [5.2, 1.35],
      [6.4, 1.35],
    ].entries())
      lamp(y, sheet.spot(a, t, 0.035, side), 0.12, paint.engine, dark, i);
    panel(y, at(17.7, side * 8.2, -0.63), 0.42, 0.09, [-0.05, 0.06], paint.engine, { glow: 1.5 });
    // Blue light along the cut, where the flaps meet the hull.
    plate(sheet, { a: [2.6, 4.3], t: [2.93, 2.99], lift: [0.03, 0.03], tint: paint.engine, glow: 1.2 });
    crest(y, sheet.spot(3.9, 1.72, 0.05, side), 0.9, dark);

    // The gun lies in the root of the wing, and only its mouth looks out.
    const cheek = (s: number, k: number): Vec3[] =>
      [[0.96, -0.62], [1.74, -0.62], [1.84, -0.34], [1.7, 0.02], [0.96, 0.06]].map(([v, z]) => [x(s), side * (1.36 + (v - 1.36) * k), -0.28 + (z + 0.28) * k]); // prettier-ignore
    m.loft([cheek(6.3, 0.86), cheek(6.6, 1), cheek(9, 1), cheek(10.6, 0.5)], OVER, paint.recess);
    m.loft([cheek(6.9, 1.06), cheek(8.3, 1.06)], paint.blue, paint.blue);

    // Two low fins that lean outward.
    const fin: Rib[] = [
      [0, 14.4, 18, 0.24, side * 1.74, 0.5],
      [1.1, 16.1, 18.8, 0.16, side * 2.2, 1.5],
      [1.75, 17.3, 19.2, 0.07, side * 2.48, 2.1],
      [1.83, 17.6, 19.1, 0.03, side * 2.51, 2.17],
    ];
    wing(y, fin, [0, side * 0.91, -0.42], (out, c) => (c < 0.05 ? EDGE : out > 1.2 ? paint.blue : OVER), {
      step: 0.7,
      seams: [1.2],
    });

    // Doors of the four thin legs, and their hinges. In flight they are shut.
    for (const [s, v, long] of [
      [8.6, 0.42, 1.7],
      [14.2, 0.82, 2],
    ]) {
      const door = at(s, side * v, s > 10 ? -0.9 : -0.85, [0, 0, -1]);
      panel(y, door, long, 0.5, [-0.05, 0.045], EDGE, { round: 0.08 });
      panel(y, door, long - 0.2, 0.06, [0, 0.06], paint.recess);
    }
    // Reverse thrusters behind the nose.
    const jet = skin.spot(3.3, 2.5, 0.045, side);
    panel(y, jet, 0.6, 0.2, [-0.05, 0.03], paint.recess, { round: 0.05 });
    panel(y, jet, 0.42, 0.08, [0, 0.045], paint.engine, { glow: 1.1 });
  }

  // Three square engines in one frame. The outer two carry her, and the
  // middle one is cold: it only burns in a chase.
  block(y.pen, run(y, 16.6, 17.97), [-1.92, 1.92], [-0.42, 1.12], OVER, { cut: 0.1 });
  block(y.pen, run(y, 16.9, 18.42), [-1.98, 1.98], [0.94, 1.18], paint.blue, { cut: 0.05 });
  for (const side of sides) block(y.pen, run(y, 17, 18.5), wide(side, 1.84, 2.02), [-0.3, 0.9], EDGE, { cut: 0.05 });
  const t = (v: number) => thousandths(y, v);
  for (const v of [-1.22, 0, 1.22])
    nozzle(y.b, t(18.85), t(v), t(0.32), t(1.14), t(1.14), t(1.2), {
      frame: v ? EDGE : UNDER,
      throat: paint.recess,
      glow: v ? paint.engine : paint.blue,
      core: v ? paint.core : 0x2f5f96,
      vane: UNDER,
    });
  return y.done();
}
