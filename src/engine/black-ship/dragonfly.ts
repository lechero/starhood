import type { Vec3 } from '../../lib/astro/kepler';
import { block, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, lid, panel, upon, upright, wing, yard, type Cut, type Rib } from '../new-species/craft-kit';
import { bell, digits, flat, lamp, limb, paint, run } from './civil-kit';
import { about, spar } from './craft-kit';

// The Dragonfly, 14 m: a racer without a gun and the only cheerful ship of
// the fleet. Two long blades reach out ahead of the pilot, who sits low
// between them under glass so clear that only its frame shows. Four fins
// stand in a flat X, and the legs fold like an insect's. In metres.
const PURPLE = 0x5b2f9e,
  DARK = 0x371c66,
  LIGHT = 0x7c4fc6,
  YELLOW = 0xf2c230,
  FIRE = { drive: paint.drive, core: paint.core, shell: DARK, lip: YELLOW, burnt: 0x4a3a52 };

const pod: Cut[] = [
  [2.7, 0.05, -0.42, -0.52, -0.47, 2, 0],
  [2.9, 0.18, -0.28, -0.64, -0.46, 2.1, 0],
  [3.6, 0.46, 0.08, -0.8, -0.4, 2.3, 0],
  [4.6, 0.66, 0.31, -0.88, -0.32, 2.6, 0],
  [6.8, 0.74, 0.39, -0.9, -0.28, 2.6, 0],
  [8.6, 0.74, 0.56, -0.84, -0.16, 2.4, 0],
  [10.8, 0.62, 0.62, -0.62, 0, 2.2, 0],
  [12.4, 0.54, 0.54, -0.5, 0.02, 2, 0],
];
// The opening of the cockpit: its two ends, half its width, its rim and its floor.
const SEAT = { s0: 4.6, s1: 6.7, half: 0.43, rim: 0.34, floor: -0.62 };

export function geometry() {
  const y = yard(14),
    { m, pen, x } = y;
  const hull = body(y, pod);
  lay(
    y,
    hull,
    (s, turn) => {
      if (s < 2.9) return YELLOW;
      if (turn > 0.54 && turn < 0.96) return DARK;
      return s > 9.2 && s < 9.5 ? YELLOW : PURPLE;
    },
    { seams: [3.9, 7.6, 9.2, 9.5, 11.2], seam: 0.02, n: 36, step: 0.35, bow: YELLOW, tail: DARK },
  );
  const { s0, s1, half, rim, floor } = SEAT,
    middle = (s0 + s1) / 2;
  m.cutRoom([x(middle), 0, 0.3], [1, 0, 0], [0, 1, 0], [0, 0, 1], s1 - s0, half * 2, 0.7);

  // ── The cockpit ──
  const [a, b] = [x(s0), x(s1)];
  m.quad([a, -half, floor], [a, half, floor], [b, half, floor], [b, -half, floor], paint.recess);
  for (const side of sides) m.quad([a, side * half, floor], [b, side * half, floor], [b, side * half, rim], [a, side * half, rim], DARK); // prettier-ignore
  for (const end of [a, b]) m.quad([end, -half, floor], [end, half, floor], [end, half, rim], [end, -half, rim], DARK);
  // The rim that the hood closes on.
  for (const side of sides) block(pen, [b - 0.06, a + 0.06], side > 0 ? [half - 0.02, half + 0.09] : [-half - 0.09, 0.02 - half], [-0.1, rim], YELLOW, { cut: 0.03 }); // prettier-ignore
  for (const end of [a, b]) block(pen, [end - 0.06, end + 0.06], [-half, half], [-0.1, rim], YELLOW, { cut: 0.03 });
  // One seat, a screen, two sticks and the lamps of the panel.
  block(pen, run(y, 5.5, 6.2), [-0.27, 0.27], [floor, -0.3], paint.work, { cut: 0.05 });
  limb(y, [[[x(6.1), 0, -0.34], 0.52, 0.14], [[x(6.42), 0, 0.3], 0.5, 0.13]], [0, 1, 0], paint.work); // prettier-ignore
  limb(y, [[[x(6.42), 0, 0.32], 0.24, 0.12], [[x(6.5), 0, 0.56], 0.22, 0.1]], [0, 1, 0], YELLOW); // prettier-ignore
  for (const v of [-0.13, 0.13]) rod(pen, [x(6.33), v, 0.3], [x(5.75), v * 0.6, -0.27], 0.022, YELLOW, { n: 5 });
  panel(y, upon(y, 4.86, 0, 0.08, [-0.8, 0, 0.6]), 0.62, 0.34, [-0.08, 0.02], paint.recess, { round: 0.05 });
  for (const v of [-0.2, 0, 0.2]) panel(y, upon(y, 4.87, v, 0.09, [-0.8, 0, 0.6]), 0.14, 0.2, [0, 0.035], v ? paint.drive : YELLOW, { glow: 1.1 }); // prettier-ignore
  for (const side of sides) rod(pen, [x(5.35), side * 0.3, floor], [x(5.2), side * 0.27, -0.12], 0.028, paint.work, { n: 6 }); // prettier-ignore

  // ── The hood ──
  // Bows and a spine, with nothing between them but two streaks of light.
  const bow = (s: number, high: number, wide: number) =>
    spread(9, 0, Math.PI).map((t): Vec3 => [x(s), wide * Math.cos(t), rim - 0.04 + (high - rim) * Math.sin(t) ** 0.8]);
  const bows = [bow(4.7, 0.66, 0.42), bow(5.3, 0.98, 0.45), bow(6.1, 1.1, 0.46), bow(6.76, 1.06, 0.46)];
  for (const points of bows) pipe(pen, points, 0.026, PURPLE, { n: 6 });
  for (const i of [2, 4, 6]) pipe(pen, bows.map((points) => points[i]), i === 4 ? 0.03 : 0.02, PURPLE, { n: 6 }); // prettier-ignore
  const streak = (p: Vec3, q: Vec3, t: number): Vec3 => p.map((v, k) => v + (q[k] - v) * t) as Vec3;
  for (const [i, t0, t1] of [
    [1, 0.18, 0.86],
    [2, 0.14, 0.6],
  ]) {
    const [p, q, r, s] = [bows[i][3], bows[i + 1][3], bows[i + 1][4], bows[i][4]];
    m.quad(streak(streak(p, s, 0.2), streak(q, r, 0.2), t0), streak(streak(p, s, 0.2), streak(q, r, 0.2), t1), streak(streak(p, s, 0.34), streak(q, r, 0.34), t1), streak(streak(p, s, 0.34), streak(q, r, 0.34), t0), 0xdff2ff, 0.5); // prettier-ignore
  }
  // Behind it a fairing that carries the line of the glass on to the tail.
  const back = body(y, [
    [6.78, 0.46, 1.08, 0.1, 0.36, 2.2, 0],
    [7.6, 0.44, 1.06, 0.1, 0.4, 2.2, 0],
    [9.4, 0.3, 0.9, 0.1, 0.44, 2, 0],
    [11.4, 0.08, 0.68, 0.1, 0.4, 2, 0],
  ]);
  lay(y, back, (_, turn) => (Math.abs(turn - 0.25) < 0.05 ? YELLOW : PURPLE), { n: 28, step: 0.45, seams: [7.6, 9.4], seam: 0.02, bow: DARK, tail: DARK }); // prettier-ignore

  for (const side of sides) {
    // ── The blades ──
    const edge = (grow: number, tint: number, z0: number, z1: number) =>
      spar(
        y,
        [
          [0, 0.98, 0.03, -0.2, -0.26],
          [1.2, 1.18, 0.15, -0.06, -0.36],
          [3.4, 1.4, 0.27, 0.08, -0.46],
          [6, 1.44, 0.4, 0.16, -0.52],
          [8.6, 1.2, 0.5, 0.18, -0.52],
          [10.2, 0.76, 0.3, 0.12, -0.4],
        ].map(([s, v, w, top, low]) => [s, side * v, w + grow, top + (low - top) * z0 + (z0 ? 0 : grow), top + (low - top) * z1 - (z1 < 1 ? 0 : grow)]), // prettier-ignore
        tint,
        { cut: 0.5 },
      );
    edge(0, PURPLE, 0, 1);
    // A yellow edge that runs round the outside from the tip to the root.
    edge(0.03, YELLOW, 0.42, 0.62);
    for (const s of [2.2, 4.4]) panel(y, upright(y, s, side * (s < 3 ? 1.28 : 1.42), s < 3 ? 0.005 : 0.112, [0.05, 0, 1]), 0.9, 0.12, [-0.05, 0.02], LIGHT); // prettier-ignore
    lamp(y, upright(y, 1.35, side * 1.2, -0.06, [0.1, 0, 1]), 0.05, side > 0 ? paint.signal : 0x4dff9a);
    // Struts that tie a blade to the pod.
    for (const s of [4.2, 6.4]) block(pen, run(y, s, s + 0.5), side > 0 ? [0.5, 1.2] : [-1.2, -0.5], [-0.42, -0.26], DARK, { cut: 0.05 }); // prettier-ignore

    // ── The fins ──
    const tone = (out: number, c: number, last: number) =>
      c < 0.06 || c > 0.95 || out > last ? YELLOW : out > 1.5 && out < 1.9 ? LIGHT : PURPLE;
    const upper: Rib[] = [
      [0, 8, 11.7, 0.32, side * 0.45, 0.34],
      [2, 9.2, 12.3, 0.24, side * 2.35, 1.06],
      [4.6, 11, 13, 0.12, side * 4.8, 2.06],
      [5.2, 11.7, 13.05, 0.05, side * 5.36, 2.31],
    ];
    const lower: Rib[] = [
      [0, 8.8, 12.2, 0.3, side * 0.45, -0.16],
      [2, 10, 12.8, 0.22, side * 2.4, -0.6],
      [4.4, 11.8, 13.5, 0.11, side * 4.74, -1.12],
      [5, 12.5, 13.6, 0.04, side * 5.32, -1.27],
    ];
    const [up, down]: Vec3[] = [
      [0, side * -0.36, 0.93],
      [0, side * 0.2, 0.98],
    ];
    wing(y, upper, up, (out, c) => tone(out, c, 4.5), { step: 0.6, seams: [1.5, 1.9], seam: 0.02 });
    wing(y, lower, down, (out, c) => tone(out, c, 4.3), { step: 0.6, seams: [1.5, 1.9], seam: 0.02 });
    // Her number, on top of both upper fins and under both lower ones.
    digits(y, '27', 0.86, about(flat(y, upright(y, 11.25, side * 3.9, 1.78, up), 0.02), side), paint.mark);
    digits(
      y,
      '27',
      0.7,
      about(flat(y, upright(y, 11.8, side * 3.6, -0.945, [0, side * -0.2, -0.98]), 0.02), -side),
      paint.mark,
    );

    // ── The legs ──
    // Thigh aft, shin ahead, and a hooked toe: folded they are nearly flat.
    const leg = (hip: Vec3, knee: Vec3, foot: Vec3) => {
      const toe: Vec3 = [foot[0] + 0.34, foot[1], foot[2] + 0.12];
      limb(y, [[hip, 0.2, 0.24], [knee, 0.14, 0.2]], [0, 1, 0], PURPLE, YELLOW); // prettier-ignore
      limb(y, [[knee, 0.12, 0.17], [foot, 0.07, 0.1], [toe, 0.03, 0.04]], [0, 1, 0], DARK, YELLOW); // prettier-ignore
      m.lathe(knee[0], knee[1], knee[2] - 0.1, [[0, 0], [0.13, 0.02], [0.13, 0.18], [0, 0.2]], YELLOW, 0, 'z', 10); // prettier-ignore
    };
    leg([x(6.2), side * 0.46, -0.7], [x(8.3), side * 1.24, -0.86], [x(5.6), side * 1.5, -0.98]);
    leg([x(9), side * 0.42, -0.62], [x(11.2), side * 1.06, -0.96], [x(8.7), side * 1.5, -1.08]);

    // The intakes beside the fairing, and a small bell on each side of the big one.
    const duct = body(y, [
      [7, 0.24, 0.42, -0.06, 0.18, 3, 0],
      [7.3, 0.28, 0.48, -0.1, 0.18, 3, 0],
      [9, 0.26, 0.46, -0.12, 0.18, 2.6, 0],
      [12.6, 0.2, 0.3, -0.1, 0.1, 2, 0],
    ], side * 0.84); // prettier-ignore
    lay(y, duct, (s) => (s < 7.3 ? YELLOW : LIGHT), { n: 18, step: 0.7, seams: [7.3, 10], seam: 0.02 });
    lid(m, Array.from({ length: 18 }, (_, i): Vec3 => duct.point(7.04, i / 18)), paint.recess); // prettier-ignore
    bell(y, 13.4, side * 0.84, 0.1, 0.2, 0.86, { ...FIRE, n: 16 });
  }

  // One large engine. The bell is wider than the body, as she is all engine behind.
  bell(y, 14, 0, 0.02, 0.62, 1.8, { ...FIRE, n: 30 });
  m.lathe(x(14), 0, 0.02, [[0.54, -0.001], [0.51, 0.05]], paint.drive, 1.6, 'x', 30); // prettier-ignore
  return y.done();
}
