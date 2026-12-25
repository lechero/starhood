import type { Vec3 } from '../../lib/astro/kepler';
import { body, lay, panel, yard } from '../new-species/craft-kit';
import { band, bell, dark, disc, limb, shingle, worn } from './civil-kit';

// The orbital drop pod, 7 m: a blunt black cone that falls through the air
// behind its heat shield, with her legs folded up along her sides. Five
// troopers stand inside, each behind a door. Everything is in metres.
const CHAR = 0x1d1512,
  ASH = 0x271f1b;

export function geometry() {
  const y = yard(7),
    { x, m } = y;
  const cone = body(y, [
    disc(0, 0.12),
    disc(0.05, 0.8),
    disc(0.2, 1.42),
    disc(0.5, 1.84),
    disc(0.82, 1.97),
    disc(0.95, 1.96),
    disc(1.02, 1.78),
    disc(1.16, 1.74),
    disc(3.2, 1.42),
    disc(5.3, 1.06),
    disc(5.9, 0.84),
    disc(6.1, 0.6),
  ]);
  // The shield is burnt through every shade of black, and the soot reaches
  // a third of the way up the cone.
  lay(
    y,
    cone,
    (s, turn) => {
      if (s < 0.95) return Math.sin(turn * 40 * Math.PI) * 0.5 + s < 0.55 ? CHAR : ASH;
      if (s < 1.16) return dark.void;
      if (s < 2.2 + 0.3 * Math.sin(turn * 26 * Math.PI)) return CHAR;
      return s > 5.3 ? dark.slate : dark.void;
    },
    { seams: [0.2, 0.5, 0.82, 5.3], seam: 0.018, n: 40, step: 0.4, tail: dark.void },
  );
  worn(y, 'shield tiles', 40, (roll) => cone.spot(0.22 + roll() * 0.6, roll()), [0.07, 0.2], [CHAR, ASH, dark.slate, 0x352c27]); // prettier-ignore
  // A little heat is still caught in the gap behind the shield.
  m.lathe(x(1.09), 0, 0, [[1.775, 0.03], [1.772, 0]], dark.ember, 1.1, 'x', 40); // prettier-ignore

  for (let i = 0; i < 5; i++) {
    // Five doors that fall open like petals, each with a bar to push.
    const c = 0.25 + i / 5;
    shingle(y, cone, [1.62, 4.9], [c - 0.066, c + 0.066], 0.045, i % 2 ? dark.slate : dark.void, dark.rim, { rows: 7 }); // prettier-ignore
    panel(y, cone.spot(2.5, c, 0.045), 0.1, 0.56, [-0.02, 0.05], dark.rim);
    for (const s of [1.72, 4.76]) panel(y, cone.spot(s, c, 0.04), 0.1, 0.3, [-0.02, 0.05], dark.slate);

    // Five legs between the doors, folded up. The feet wait beside her neck.
    const a = (c + 0.1) * Math.PI * 2,
      across: Vec3 = [0, -Math.sin(a), Math.cos(a)];
    const at = (s: number, r: number): Vec3 => [x(s), r * Math.cos(a), r * Math.sin(a)];
    limb(y, [[at(1.3, 1.66), 0.36, 0.26], [at(1.8, 1.74), 0.34, 0.26], [at(3.7, 1.46), 0.22, 0.18]], across, dark.slate, dark.rim); // prettier-ignore
    limb(
      y,
      [
        [at(3.3, 1.5), 0.13, 0.12],
        [at(5.5, 1.14), 0.1, 0.1],
      ],
      across,
      dark.rim,
    );
    limb(
      y,
      [
        [at(5.2, 1.28), 0.5, 0.07],
        [at(5.72, 1.19), 0.34, 0.06],
      ],
      across,
      dark.slate,
      dark.rim,
    );
    limb(
      y,
      [
        [at(2, 1.86), 0.05, 0.05],
        [at(3.5, 1.6), 0.04, 0.05],
      ],
      across,
      dark.rim,
    );
  }

  // ── The top ──
  // The lid over the parachutes, and one small engine that starts the fall.
  band(y, 5.6, 0, 0, 0.95, 0.05, 0.12, dark.rim, 28);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * Math.PI) / 5;
    m.box(x(6), 0.72 * Math.cos(a), 0.72 * Math.sin(a), 0.16, 0.1, 0.1, dark.rim);
  }
  band(y, 6.24, 0, 0, 0.5, 0.05, 0.3, dark.slate, 24);
  bell(y, 7, 0, 0, 0.46, 0.8, { ...dark.fire, n: 24 });
  return y.done();
}
