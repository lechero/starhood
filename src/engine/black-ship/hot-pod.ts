import type { Vec3 } from '../../lib/astro/kepler';
import { body, lay, wing, yard, type Rib } from '../new-species/craft-kit';
import { band, bell, dark, disc, limb, shingle } from './civil-kit';

// The hot drop pod, 12 m: a thick black dart that bites into the side of a
// ship. The ring of teeth in front turns and burns, four claws take hold, and
// ten troopers walk out through the hole. Everything is in metres.
const TEETH = 14,
  TIP = 0x3a4150;

export function geometry() {
  const y = yard(12),
    { x, m } = y;
  const dart = body(y, [
    disc(0.95, 1.5),
    disc(1.25, 1.62),
    disc(3, 1.86),
    disc(5.6, 2.06),
    disc(8.6, 2.06),
    disc(10.2, 1.84),
    disc(11, 1.66),
  ]);
  lay(y, dart, (s) => (s < 1.25 || s > 10.2 ? dark.slate : dark.void), { seams: [1.25, 5.9, 10.2], seam: 0.05, n: 28, step: 1 }); // prettier-ignore

  // ── The mouth ──
  const turn = (s: number, profile: number[][], tint: number, glow = 0) =>
    m.lathe(x(s), 0, 0, profile.map(([r, back]) => [r, -back]), tint, glow, 'x', 28); // prettier-ignore
  turn(0.62, [[1.16, 0], [1.5, 0]], dark.slate); // prettier-ignore
  turn(0.62, [[1.5, 0], [1.5, 0.34]], dark.rim); // prettier-ignore
  // The hot line of the cutter runs round behind the teeth, and again inside.
  turn(0.6, [[1.2, 0], [1.27, 0]], dark.ember, 1.5); // prettier-ignore
  turn(0.62, [[1.16, 0], [1.1, 0.9]], dark.void); // prettier-ignore
  turn(1.18, [[1.1, 0], [1.02, 0.05]], dark.ember, 0.9); // prettier-ignore
  // The door of the squad: an iris of six blades at the end of a short throat.
  turn(1.52, [[1.1, 0], [0, 0.12]], dark.slate); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const at = (r: number, a: number, back: number): Vec3 => [x(back), r * Math.cos(a), r * Math.sin(a)],
      a = (i * Math.PI) / 3;
    m.quad(at(1.08, a, 1.46), at(1.08, a + 0.09, 1.46), at(0.1, a + 1.2, 1.5), at(0.1, a + 1, 1.5), dark.rim);
  }
  for (let i = 0; i < TEETH; i++) {
    // Each tooth is a wedge that leans out, with a short one behind it.
    const a = (i * Math.PI * 2) / TEETH,
      out: Vec3 = [0, Math.cos(a), Math.sin(a)],
      across: Vec3 = [0, -Math.sin(a), Math.cos(a)];
    const at = (s: number, r: number): Vec3 => [x(s), out[1] * r, out[2] * r];
    const long = i % 2 ? 0.16 : 0;
    limb(y, [[at(0.72, 1.39), 0.46, 0.22], [at(0.4, 1.42), 0.36, 0.2], [at(long, 1.46), 0.05, 0.03]], across, i % 2 ? dark.rim : TIP); // prettier-ignore
  }

  // ── The skin ──
  // Two rows of plates, sharp toward the stern, in two darknesses.
  for (let i = 0; i < 8; i++) {
    const c = i / 8 + 1 / 16;
    const taper = (half: number) => (u: number) => {
      const w = half * (u < 0.55 ? 1 : 1 - ((u - 0.55) / 0.45) * 0.96);
      return [c - w, c + w] as [number, number];
    };
    shingle(y, dart, [1.7, 5.3], taper(0.05), 0.07, i % 4 === 1 ? dark.void : dark.slate, dark.rim, { rows: 9 });
    shingle(y, dart, [6.2, 9.9], taper(0.054), 0.07, i % 4 === 2 ? dark.slate : dark.void, dark.rim, { rows: 9 });
  }
  for (const s of [5.62, 5.9]) band(y, s, 0, 0, 2.07, 0.03, 0.06, dark.rim, 28);

  for (let i = 0; i < 4; i++) {
    // ── A claw on each shoulder, folded forward along the skin ──
    const a = ((i + 0.5) * Math.PI) / 2,
      across: Vec3 = [0, -Math.sin(a), Math.cos(a)];
    const at = (s: number, r: number): Vec3 => [x(s), r * Math.cos(a), r * Math.sin(a)];
    limb(y, [[at(8, 1.95), 0.3, 0.2], [at(6.6, 2.2), 0.62, 0.42], [at(4.6, 2.42), 0.56, 0.4], [at(2.7, 2.34), 0.4, 0.3], [at(1.5, 2.02), 0.24, 0.2], [at(0.85, 1.72), 0.04, 0.05]], across, dark.slate, dark.void); // prettier-ignore
    limb(
      y,
      [
        [at(6.9, 2.36), 0.1, 0.06],
        [at(4.6, 2.64), 0.12, 0.06],
        [at(2.8, 2.51), 0.05, 0.04],
      ],
      across,
      dark.rim,
    );
    limb(
      y,
      [
        [at(7.6, 1.95), 0.86, 0.3],
        [at(6.4, 2.1), 0.94, 0.34],
        [at(5.8, 2.04), 0.7, 0.2],
      ],
      across,
      dark.void,
    );

    // ── A fin between the claws ──
    const f = (i * Math.PI) / 2,
      [c, d] = [Math.cos(f), Math.sin(f)];
    const rib = (out: number, r: number, lead: number, trail: number, thick: number): Rib => [out, lead, trail, thick, r * c, r * d]; // prettier-ignore
    wing(
      y,
      [rib(0, 1.9, 7, 11.3, 0.3), rib(0.35, 2.25, 8.4, 11.6, 0.2), rib(0.6, 2.5, 9.6, 11.9, 0.06)],
      [0, -d, c],
      (_, chord) => (chord < 0.05 || chord > 0.9 ? dark.rim : dark.void),
      { step: 0.3 },
    );
  }

  // ── The engine ──
  // Short and brutal, sunk behind a sleeve that hides it from the side.
  turn(10.9, [[1.69, 0], [1.66, 0.5], [1.56, 1.1]], dark.slate); // prettier-ignore
  turn(12, [[1.56, 0], [1.46, 0]], dark.rim); // prettier-ignore
  turn(12, [[1.46, 0], [1.36, -0.9]], dark.void); // prettier-ignore
  bell(y, 11.7, 0, 0, 1.3, 1.3, { ...dark.fire, n: 26 });
  turn(11.1, [[1.36, 0], [0.96, 0]], dark.void); // prettier-ignore
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    m.box(x(11.4), 1.64 * Math.cos(a), 1.64 * Math.sin(a), 0.7, 0.12, 0.12, dark.rim);
  }
  return y.done();
}
