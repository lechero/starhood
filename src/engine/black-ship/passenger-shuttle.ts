import { drum, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { moved, panel, upon, upright, wing, yard, type Rib } from '../new-species/craft-kit';
import {
  band,
  digits,
  engine,
  flat,
  hull,
  lamp,
  leg,
  paint,
  plated,
  stripes,
  windscreen,
  worn,
  type Box,
  type Place,
} from './civil-kit';

// The shuttle that takes people from Volantis up to the dock, 24 m: an old
// bus with stub wings and thick legs. Her windows were plated over long ago,
// and the air has burnt her belly black. Everything is in metres.
/** The colors of the city, after thirty years in the sun. */
const TEAL = 0x55827d,
  WASHED = 0x7d9c93,
  CREAM = 0xcabd9c,
  ORANGE = 0xb5653a;

const shape: Box = { deck: 0.78, keel: 0.84, belt: 0.2, chine: 0.2, round: 0.4 };
const bus = [
  [0.16, 1.98, 0.55, -1.2],
  [0.35, 2.25, 0.82, -1.5],
  [0.8, 2.4, 1.3, -1.66],
  [1.35, 2.5, 1.9, -1.75],
  [2, 2.55, 2.3, -1.8],
  [2.6, 2.55, 2.4, -1.8],
  [21.4, 2.55, 2.4, -1.8],
  [22.2, 2.5, 2.34, -1.74],
];
const GATE = 22.2;

export function geometry() {
  const y = yard(24),
    { x, m, pen } = y;
  hull(y, bus, shape, CREAM, paint.steel);
  plated(y, bus, shape, [1.9, 21.8], 'wall', TEAL, 0.03);
  plated(y, bus, shape, [0.9, 21.8], 'belly', paint.soot, 0.03);

  // Two flat panes, as an old bus has them, and one wiper for each.
  const screen = windscreen(y, [0.42, 0.9], [1.5, 2.02], 3.5, 2);
  for (const side of sides) {
    const pane = moved(y, screen, side * 0.86, 0, 0.09);
    panel(y, moved(y, pane, side * -0.2, -0.36), 0.95, 0.05, [0, 0.03], paint.steel);
  }
  // The board that said where she goes. Nobody lights it any more.
  panel(y, upright(y, 3.5, 0, 2.4, [0, 0, 1]), 0.7, 2.7, [-0.1, 0.5], paint.steel, { round: 0.1, bevel: 0.05 });
  panel(y, upon(y, 3.14, 0, 2.66, [1, 0, 0]), 2.4, 0.3, [-0.05, 0.02], 0x4a4636, { glow: 0.15 });

  const wall = (s: number, side: number, z: number, lift = 0.03): Place =>
    upon(y, s, side * (2.55 + lift), z, [0, side, 0]);
  for (const side of sides) {
    // Plates over the windows, not all from the same sheet.
    spread(8, 6, 17.8).forEach((s, i) => {
      const tint = side > 0 && i === 3 ? ORANGE : side < 0 && i === 5 ? paint.work : i % 4 === 1 ? CREAM : WASHED;
      panel(y, wall(s, side, 0.56), 1.24, 0.92, [-0.05, 0.05], tint, { round: 0.18, bevel: 0.03 });
      for (const a of [-0.52, 0.52]) for (const b of [-0.36, 0.36]) panel(y, moved(y, wall(s, side, 0.56), a, b), 0.07, 0.07, [0, 0.07], paint.steel); // prettier-ignore
    });
    // The stripe of the city and her number.
    panel(y, wall(11.7, side, -0.2), 19, 0.16, [-0.05, 0.02], ORANGE);
    digits(y, '412', 0.72, flat(y, wall(4, side, 0.2), 0.02), CREAM);
    // Bumper, lamps and a step. One lamp is from another ship.
    lamp(y, upon(y, 0.2, side * 1.4, -0.36, [1, side * 0.12, 0]), side > 0 ? 0.24 : 0.19, paint.lamp, side > 0 ? 1.9 : 1.2); // prettier-ignore
    lamp(y, wall(2.6, side, 0.5), 0.1, side > 0 ? paint.signal : 0x4dff9a, 1.6);
    // Thick legs. She has come down on them forty thousand times.
    leg(y, [x(4.6), side * 1.7, -1.5], [x(4.2), side * 2.05, -3.34], 0.31, WASHED);
    leg(y, [x(18.4), side * 1.7, -1.5], [x(18.9), side * 2.2, -3.34], 0.31, WASHED);

    // Stub wings, scorched along the front edge.
    const sail: Rib[] = [
      [0, 9.2, 16.4, 0.72, side * 2.3, -0.8],
      [1.2, 10.4, 16.5, 0.6, side * 3.5, -0.86],
      [2.5, 11.9, 16.6, 0.4, side * 4.8, -0.94],
      [2.64, 12.4, 16.4, 0.16, side * 4.96, -0.95],
    ];
    wing(y, sail, [0, 0, 1], (out, c, top) => {
      if (c < 0.12) return paint.burnt;
      if (!top) return paint.soot;
      return out > 1.9 && out < 2.3 ? ORANGE : c > 0.76 ? WASHED : TEAL;
    }, { step: 0.8, seams: [1.9, 2.3] }); // prettier-ignore

    // One big old engine on each shoulder. They hum all the time.
    engine(y, [13.6, 24], side * 3.62, 1.5, 1.24, WASHED, { nose: paint.steel, band: CREAM });
    band(y, 16.2, side * 3.62, 1.5, 1.24, 0.03, 0.5, ORANGE, 26);
    m.box(x(17.4), side * 2.6, 1.3, 5.2, 0.9, 0.9, paint.steel);
    // Rails to climb up by, beside the gate.
    for (const s of [20.6, 21.1]) rod(pen, [x(s), side * 2.66, -1.1], [x(s), side * 2.66, 0.2], 0.04, paint.work, { n: 4 }); // prettier-ignore
    for (const z of spread(4, -1, 0.1)) m.box(x(20.85), side * 2.64, z, 0.5, 0.06, 0.06, paint.work);
  }
  // The bumper, and a grille over it.
  panel(y, upon(y, 0.16, 0, -0.98, [1, 0, 0]), 3.4, 0.28, [-0.4, 0.16], paint.work, { round: 0.08 });
  for (const z of [-0.5, -0.3, -0.1, 0.1])
    panel(y, upon(y, 0.16, 0, z, [1, 0, 0]), 1.7, 0.08, [-0.1, 0.05], paint.work);

  // ── The gate ──
  // It is as wide as the cabin and comes down like a ramp. In flight it is
  // shut, and red light leaks through the worn seal along its top.
  const gate = upon(y, GATE, 0, 0.22, [-1, 0, 0]);
  panel(y, gate, 4, 3.3, [-0.3, 0.06], paint.recess, { round: 0.3 });
  panel(y, moved(y, gate, 0, -0.06), 3.74, 3, [0, 0.2], WASHED, { round: 0.24, bevel: 0.05 });
  panel(y, moved(y, gate, 0, 1.52), 3.5, 0.08, [0, 0.09], paint.signal, { glow: 1.5 });
  for (const side of sides) panel(y, moved(y, gate, side * 1.93, 0.3), 0.06, 2, [0, 0.09], paint.signal, { glow: 1.1 });
  for (const b of [-0.95, -0.35, 0.25, 0.85]) panel(y, moved(y, gate, 0, b), 3.2, 0.14, [0.1, 0.27], CREAM, { bevel: 0.02 }); // prettier-ignore
  stripes(y, 3.3, 0.2, flat(y, moved(y, gate, -1.68, -1.46, 0.2), 0.02));
  for (const side of sides) {
    rod(pen, [x(GATE + 0.1), side * 2.1, 1.7], [x(GATE + 0.32), side * 1.7, -0.7], 0.09, paint.work, { n: 8 });
    panel(y, upon(y, GATE, side * 1.3, -1.52, [-1, 0, 0]), 0.6, 0.36, [-0.1, 0.34], paint.steel, { round: 0.08 });
  }
  // The two lamps over the gate: red in flight, white when she is docked.
  lamp(y, upon(y, GATE, -0.4, 2.08, [-1, 0, 0]), 0.13, paint.signal, 1.9);
  lamp(y, upon(y, GATE, 0.4, 2.08, [-1, 0, 0]), 0.13, 0x8b8f90, 0.1);

  // ── The roof ──
  for (const s of [6.4, 13.4, 16.4]) {
    const cap = [[2.3, 0.22], [2.62, 0.22], [2.64, 0.42], [2.76, 0.36], [2.82, 0.1]]; // prettier-ignore
    drum(pen, cap, [paint.steel, paint.work, paint.work, paint.work], { x: x(s), y: s === 13.4 ? 0.9 : -0.7, n: 14 });
  }
  panel(y, upright(y, 9.6, 0, 2.4, [0, 0, 1]), 1.7, 1.7, [-0.1, 0.06], WASHED, { round: 0.2, bevel: 0.02 });
  // One fat fin, with the stripe of the city on it.
  const fin: Rib[] = [
    [0, 17.6, 22, 0.42, 0, 2.3],
    [0.75, 18.9, 22.2, 0.34, 0, 3.05],
    [1.16, 19.8, 22.3, 0.2, 0, 3.46],
    [1.2, 20.1, 22.2, 0.06, 0, 3.5],
  ];
  wing(y, fin, [0, 1, 0], (out, c) => (c < 0.05 ? paint.burnt : out > 0.6 && out < 0.8 ? ORANGE : TEAL), {
    step: 0.6,
    seams: [0.6, 0.8],
  });

  // ── Wear ──
  // Burnt tiles on her belly, some of them newer, and scratches on her sides.
  worn(
    y,
    'belly tiles',
    54,
    (roll) => upright(y, 1.6 + roll() * 19.6, (roll() - 0.5) * 3.7, -1.83, [0, 0, -1]),
    [0.5, 1.2],
    [0x4c3c33, 0x3a302a, 0x5e4a3c, 0x6b625a, 0x1d1a18],
  );
  worn(
    y,
    'landings',
    64,
    (roll) => wall(2.4 + roll() * 17.6, roll() > 0.5 ? 1 : -1, -0.5 + roll() * 0.22),
    [0.06, 0.34],
    [WASHED, paint.rust, paint.burnt, 0x456a66],
  );
  return y.done();
}
