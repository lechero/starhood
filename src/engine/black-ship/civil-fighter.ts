import type { Vec3 } from '../../lib/astro/kepler';
import { block, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import {
  body,
  lay,
  lid,
  moved,
  panel,
  upon,
  upright,
  wing,
  yard,
  type Cut,
  type Rib,
  type Yard,
} from '../new-species/craft-kit';
import { bell, digits, flat, lamp, paint, run, wide, worn, type Place } from './civil-kit';

// The fighter of the local guard, 17 m. She is cheap on purpose: a blunt
// red body, two open launch tubes on her back, short wings that lean down,
// and five small orange engines in a row. Everything is in metres.
const RED = paint.guard,
  LIGHT = 0x8a3530,
  DARK = 0x451515,
  GOLD = 0xc79a3c,
  FIRE = { drive: 0xff8a2e, core: 0xffe6b8 };

const spine: Cut[] = [
  [0.115, 0.8, 0.12, -0.6, -0.22, 3, 0],
  [0.34, 0.98, 0.24, -0.74, -0.22, 3, 0],
  [1.6, 1.2, 0.42, -0.88, -0.18, 2.8, 0],
  [4, 1.42, 0.5, -0.94, -0.14, 3, 0],
  [7, 1.72, 0.46, -0.94, -0.12, 3.6, 0],
  [12.5, 1.92, 0.44, -0.86, -0.1, 4.2, 0],
  [15.4, 1.86, 0.4, -0.7, -0.1, 4.6, 0],
];
const dome: Cut[] = [
  [2.5, 0.06, 0.5, 0.2, 0.36, 2, 0],
  [3, 0.38, 0.82, 0.2, 0.4, 2, 0],
  [4, 0.54, 1.08, 0.2, 0.46, 2.1, 0],
  [5.2, 0.56, 1.12, 0.2, 0.48, 2.2, 0],
  [6.4, 0.52, 0.98, 0.2, 0.46, 2.3, 0],
  [7.1, 0.42, 0.78, 0.2, 0.4, 2.3, 0],
];
/** The deck that the missiles stand on, and the axis, the radius and the ends of a tube. */
const FLOOR = 0.48,
  AXIS = 1.44,
  BORE = 0.45,
  WIDE = 0.52;

/** One launch tube: a closed collar at each end, and between them two curved
 * cheeks with a gap on top, so that the ground crew can drop a missile in. */
function tube({ m, x }: Yard, v: number) {
  const turn = (s: number, profile: number[][], tint: number) =>
    m.lathe(x(s), v, AXIS, profile.map(([r, back]) => [r, -back]), tint, 0, 'x', 20); // prettier-ignore
  for (const [s, long, tint] of [
    [7.3, 1.2, RED],
    [12.6, 1, paint.steel],
  ]) {
    turn(s, [[WIDE, 0], [WIDE, long]], tint); // prettier-ignore
    turn(s, [[BORE, 0], [BORE, long]], paint.recess); // prettier-ignore
    for (const back of [0, long]) turn(s, [[BORE, back], [WIDE, back]], paint.work); // prettier-ignore
  }
  turn(13.58, [[BORE, 0], [0, 0]], paint.burnt); // prettier-ignore
  for (const side of sides) {
    const arc = (r: number) =>
      spread(8, -1.25, 0.72).map((a) => [8.5, 12.6].map((s): Vec3 => [x(s), v + side * r * Math.cos(a), AXIS + r * Math.sin(a)])); // prettier-ignore
    const [inner, outer] = [arc(BORE), arc(WIDE)];
    m.patch(outer, RED);
    m.patch(inner, paint.steel);
    for (const end of [0, 7]) m.patch([inner[end], outer[end]], paint.work);
  }
}

export function geometry() {
  const y = yard(17),
    { x, m, pen } = y;
  const hull = body(y, spine);
  lay(
    y,
    hull,
    (s, turn) => {
      const under = turn > 0.53 && turn < 0.97;
      if (s < 0.34 || s > 14.6) return paint.steel;
      if (under) return DARK;
      return s < 1.6 ? LIGHT : RED;
    },
    { seams: [1.6, 4.4, 7.3, 11, 14.6], seam: 0.03, n: 40, step: 0.8, bow: paint.steel, tail: paint.steel },
  );

  // ── The cockpit ──
  const canopy = body(y, dome),
    bows = [3.3, 5.3];
  lay(y, canopy, (s) => (bows.some((v) => Math.abs(v - s) < 0.07) ? paint.steel : s > 5.3 ? RED : paint.glass), {
    n: 28,
    step: 0.4,
    seams: bows.flatMap((v) => [v - 0.07, v + 0.07]),
    seam: 0.01,
    tail: RED,
  });

  // ── The tubes ──
  block(pen, run(y, 7.45, 13.5), [-1.02, 1.02], [0.2, FLOOR], paint.steel, { cut: 0 });
  block(pen, run(y, 7.45, 13.5), [-0.04, 0.04], [FLOOR, 1.1], paint.steel, { cut: 0 });
  for (const side of sides) {
    tube(y, side * 0.53);
    block(pen, run(y, 7.5, 13.4), wide(side, 0.94, 1.1), [0.2, 1.12], DARK, { cut: 0.06 });
    for (const s of spread(4, 8, 13)) m.box(x(s), side * 1.1, 0.78, 0.16, 0.1, 0.72, paint.steel);
  }

  // Behind the tubes: the cooler of the engines, under slats.
  block(pen, run(y, 13.5, 15.3), [-0.95, 0.95], [0.25, 0.62], DARK, { cut: 0.12 });
  for (const s of spread(6, 13.85, 14.95)) m.box(x(s), 0, 0.63, 0.1, 1.5, 0.06, paint.recess);

  for (const side of sides) {
    // ── The wings ──
    const sail: Rib[] = [
      [0, 6.9, 13.7, 0.56, side * 1.55, -0.1],
      [1.2, 8.7, 13.9, 0.42, side * 2.75, -0.42],
      [2.8, 10.6, 14.2, 0.26, side * 4.35, -0.86],
      [3.3, 11.4, 14.2, 0.16, side * 4.84, -1],
    ];
    wing(
      y,
      sail,
      [0, side * 0.26, 0.96],
      (out, c, top) => {
        if (c < 0.05) return LIGHT;
        if (c > 0.76 && out > 0.9) return top ? LIGHT : paint.steel;
        return top ? RED : DARK;
      },
      { step: 0.8, seams: [0.9, 2.6] },
    );
    // A plate on the tip, that she stands on when she sits on the ground.
    block(pen, run(y, 11, 14.5), wide(side, 4.82, 4.96), [-1.5, -0.62], paint.steel, { cut: 0.05 });
    panel(y, upon(y, 12.6, side * 4.96, -1, [0, side, 0]), 2.6, 0.44, [-0.05, 0.02], LIGHT);
    lamp(y, upon(y, 11.4, side * 4.95, -1, [0, side, 0]), 0.09, side > 0 ? paint.signal : 0x4dff9a, 1.7);
    // The sign of the guard: three gold lozenges in a row, on each wing and under the cockpit.
    const onWing = (s: number, v: number): Place => upright(y, s, side * v, -0.1 - (v - 1.55) * 0.272 + 0.19, [0, side * 0.265, 0.964]); // prettier-ignore
    const lozenges = (p: Place, r: number) => {
      for (const i of [-1, 0, 1]) {
        const at = flat(y, moved(y, p, i * r * 1.5, 0), 0.02);
        m.quad(at(-r * 0.6, 0), at(0, -r), at(r * 0.6, 0), at(0, r), GOLD);
      }
    };
    lozenges(onWing(11.5, 3.3), 0.26);
    lozenges(upon(y, 3.4, side * 1.4, -0.14, [0, side, 0]), 0.17);

    // ── The gun ──
    // It lies in a fairing on the wing root and looks out of a square mouth.
    const fairing = body(
      y,
      [
        [5.1, 0.34, 0.06, -0.62, -0.28, 4, 0],
        [5.5, 0.4, 0.14, -0.7, -0.28, 4, 0],
        [8, 0.4, 0.14, -0.66, -0.26, 4, 0],
        [10.4, 0.16, -0.04, -0.4, -0.22, 3, 0],
      ],
      side * 1.92,
    );
    lay(y, fairing, (s, turn) => (s < 5.5 ? paint.work : turn > 0.5 ? DARK : RED), { n: 20, step: 0.8, seams: [5.5] });
    lid(
      m,
      Array.from({ length: 20 }, (_, i): Vec3 => fairing.point(5.16, i / 20)),
      paint.recess,
    );
    lid(
      m,
      Array.from({ length: 20 }, (_, i): Vec3 => fairing.point(10.38, i / 20)),
      RED,
    );

    // ── The tail ──
    const fin: Rib[] = [
      [0, 13.1, 15.9, 0.26, side * 1.5, 0.2],
      [1, 14, 16.2, 0.18, side * 1.7, 1.18],
      [1.62, 14.7, 16.4, 0.1, side * 1.82, 1.8],
      [1.7, 15, 16.35, 0.04, side * 1.84, 1.88],
    ];
    const out: Vec3 = [0, side * 0.98, -0.2];
    wing(y, fin, out, (o, c) => (c < 0.05 ? paint.steel : o > 1.3 ? LIGHT : RED), { step: 0.8, seams: [1.3], hinge: 0.72 }); // prettier-ignore
    digits(y, '07', 0.42, flat(y, upon(y, 15.05, side * 1.74, 0.72, out), 0.03), GOLD);
    // Two lamps in the blunt nose, set wide like the eyes of a frog.
    lamp(y, upon(y, 0.115, side * 0.44, -0.2, [1, 0, 0]), 0.19, paint.lamp, 1.9);
    // Steps to climb up by, and a cable that runs outside, since that is cheaper.
    for (const s of [3.9, 4.7]) m.box(x(s), side * 1.4, -0.42, 0.34, 0.1, 0.07, paint.recess);
    rod(pen, [x(8.4), side * 1.3, 0.42], [x(13.2), side * 1.42, 0.4], 0.05, paint.recess, { n: 5 });
  }
  panel(y, upon(y, 0.115, 0, -0.48, [1, 0, 0]), 1, 0.08, [-0.1, 0.03], paint.recess);

  // ── The engines ──
  block(pen, run(y, 15.2, 16.3), [-1.8, 1.8], [-0.6, 0.36], paint.steel, { cut: 0.14 });
  for (const v of [-1.4, -0.7, 0, 0.7, 1.4]) bell(y, 17, v, -0.12, 0.33, 0.95, { ...FIRE, n: 18 });

  // Paint that went, and paint of another tin over it.
  worn(
    y,
    'guard',
    60,
    (roll) => {
      const low = roll() > 0.72,
        side = roll() > 0.5;
      const turn = low ? 0.66 + roll() * 0.18 : 0.12 + roll() * 0.06;
      return hull.spot(1.8 + roll() * 12, side || low ? turn : 0.5 - turn);
    },
    [0.06, 0.36],
    [LIGHT, LIGHT, DARK, paint.steel, 0x7a4038],
  );
  worn(
    y,
    'guard wings',
    36,
    (roll) => {
      const v = 2.2 + roll() * 2.2,
        side = roll() > 0.5 ? 1 : -1,
        s = 6.9 + (v - 1.55) * 1.35 + 0.8 + roll() * (5.2 - (v - 1.55) * 1.2);
      return upright(y, s, side * v, -0.1 - (v - 1.55) * 0.272 + 0.15 - (v - 2.2) * 0.02, [0, side * 0.265, 0.964]);
    },
    [0.08, 0.44],
    [LIGHT, DARK, paint.work],
  );
  return y.done();
}
