import type { Vec3 } from '../../lib/astro/kepler';
import { rod } from '../fitting/shapes';
import { body, lay, wing, yard, type Rib } from '../new-species/craft-kit';
import { band, bell, dark, disc, limb, shingle } from './civil-kit';

// The sensor probe, 4 m: a dark needle that rides on the rail of a missile.
// Once she is away, four fins and a crown of feelers fold out, and she
// listens. Everything is in metres.
export function geometry() {
  const y = yard(4),
    { x } = y;
  const needle = body(y, [
    disc(0, 0.004),
    disc(0.3, 0.05),
    disc(0.9, 0.115),
    disc(1.5, 0.16),
    disc(2.4, 0.19),
    disc(3.2, 0.18),
    disc(3.62, 0.13),
  ]);
  lay(y, needle, (s) => (s < 0.9 ? dark.slate : s > 1.42 && s < 1.62 ? dark.slate : dark.void), {
    seams: [0.9, 1.42, 1.62, 2.1, 3.2],
    seam: 0.012,
    n: 24,
    step: 0.3,
    tail: dark.void,
  });
  for (const s of [0.9, 1.52]) band(y, s, 0, 0, s < 1 ? 0.115 : 0.162, 0.008, 0.03, dark.rim, 24);

  for (let i = 0; i < 4; i++) {
    const at = (a: number, s: number, r: number): Vec3 => [x(s), r * Math.cos(a), r * Math.sin(a)];
    const over = (a: number): Vec3 => [0, -Math.sin(a), Math.cos(a)];

    // ── A fin, open ──
    const f = (i * Math.PI) / 2,
      [c, d] = [Math.cos(f), Math.sin(f)];
    const rib = (out: number, r: number, lead: number, trail: number, thick: number): Rib => [out, lead, trail, thick, r * c, r * d]; // prettier-ignore
    wing(
      y,
      [rib(0, 0.17, 2.16, 2.86, 0.036), rib(0.3, 0.46, 2.6, 3.2, 0.026), rib(0.58, 0.75, 3.14, 3.5, 0.01)],
      over(f),
      (out, chord) => (chord < 0.05 || chord > 0.9 ? dark.rim : out > 0.36 ? dark.slate : dark.void),
      { step: 0.12, seams: [0.14, 0.36], seam: 0.01, hinge: 0.62 },
    );
    // The hinge it turned on, and the thin strut that pushed it out.
    limb(y, [[at(f, 2.1, 0.19), 0.09, 0.05], [at(f, 2.5, 0.215), 0.1, 0.07], [at(f, 2.94, 0.18), 0.07, 0.05]], over(f), dark.slate, dark.rim); // prettier-ignore
    rod(y.pen, at(f + 0.1, 3.3, 0.16), at(f + 0.04, 2.98, 0.5), 0.009, dark.rim, { n: 5 });

    // ── A feeler between the fins ──
    const g = f + Math.PI / 4;
    limb(y, [[at(g, 1.5, 0.15), 0.05, 0.04], [at(g, 1.62, 0.3), 0.034, 0.03], [at(g, 2.02, 0.56), 0.016, 0.014]], over(g), dark.slate, dark.rim); // prettier-ignore
    limb(y, [[at(g, 1.96, 0.5), 0.12, 0.012], [at(g, 2.06, 0.6), 0.16, 0.012], [at(g, 2.12, 0.66), 0.1, 0.01]], over(g), dark.rim); // prettier-ignore
    // The lid it came out of, left standing open, and a plate with a point behind it.
    shingle(y, needle, [1.74, 3.1], (u) => [0.125 + i / 4 - 0.075 * (1 - u ** 3), 0.125 + i / 4 + 0.075 * (1 - u ** 3)], 0.012, dark.slate, dark.rim, { rows: 7 }); // prettier-ignore
    shingle(y, needle, [0.96, 1.36], [0.03 + i / 4, 0.22 + i / 4], 0.007, dark.void, dark.rim, { rows: 2 });
    // Cold jets that turn her.
    rod(y.pen, at(g, 3.42, 0.14), at(g, 3.44, 0.2), 0.018, dark.rim, { n: 6 });
  }

  band(y, 3.62, 0, 0, 0.125, 0.014, 0.05, dark.rim, 24);
  bell(y, 4, 0, 0, 0.12, 0.38, { ...dark.fire, n: 20 });
  return y.done();
}
