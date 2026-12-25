import type { ShipModel } from '../model';
import { at, ball, both, finish, HullBuilder, pillar, slab, spot, tube, turned, U, type P2, type P3 } from '../parts';
import { amber, bead, cavity, conduit, fitting, grille, halos, hide, jade, joint, shellPlate, tone, windows, type Surface } from '../kit-jeraptha';
import { anteUp, anteUpDrives } from './jeraptha-destroyer';

// UNS Boston, DD-07: an Ante-Up class destroyer in human hands. The hull is the
// Jeraptha one, dulled by age. Square armour plates cover the wing cases, the
// whips are cut to stubs, a plain radar mast stands behind the turret and the
// bow is United Nations blue. The design is ours. Positions are thousandths of
// the length.
const blue = 0x3f8fdb,
  white = 0xe6ebf0,
  worn = 0x3a4150,
  steel = 0x98a2ad,
  patchwork = 0x7b8591,
  primer = 0x8d7a5e;

// Each letter as strokes in a box one wide and one high: four corners, with the
// gaps between them that a stencil needs.
type Stroke = [P2, P2, P2, P2];
const bar = (x0: number, x1: number, y0: number, y1: number): Stroke => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const letters: Record<string, Stroke[]> = {
  D: [bar(0, 0.24, 0, 1), [[0.32, 0], [0.74, 0], [0.94, 0.2], [0.32, 0.2]], [[0.32, 0.8], [0.94, 0.8], [0.74, 1], [0.32, 1]], bar(0.76, 1, 0.27, 0.73)],
  '-': [bar(0.14, 0.86, 0.41, 0.59)],
  '0': [bar(0, 0.24, 0.16, 0.84), bar(0.76, 1, 0.16, 0.84), [[0.06, 0.1], [0.2, 0], [0.8, 0], [0.94, 0.1]], [[0.06, 0.9], [0.94, 0.9], [0.8, 1], [0.2, 1]], bar(0.3, 0.7, 0.1, 0.19), bar(0.3, 0.7, 0.81, 0.9)],
  '7': [bar(0, 1, 0.8, 1), [[0.3, 0], [0.56, 0], [1, 0.73], [0.73, 0.73]]],
};
// Paint a number on both wing cases, read from outboard. The box runs from t0
// to t1 along the case and from u0 at the feet of the letters to u1.
function stencil(b: HullBuilder, on: Surface, text: string, [t0, t1]: P2, [u0, u1]: P2, lift: number, paint: number) {
  const pitch = (t1 - t0) / text.length,
    wide = pitch * 0.74;
  both((side) =>
    [...text].forEach((letter, i) => {
      for (const stroke of letters[letter]) {
        const put = ([x, y]: P2, out: number) => {
          const along = i * pitch + x * wide;
          return spot(on.point(side, side > 0 ? t0 + along : t1 - along - pitch * 0.26, u0 + (u1 - u0) * y, out));
        };
        // Rows from the foot of the stroke to its head, close enough together
        // to follow the curve of the plate.
        const [a, c, d, e] = stroke,
          n = Math.max(1, Math.round((d[1] - a[1]) * 6));
        const rows = Array.from({ length: n + 1 }, (_, j) =>
          [a, c].map(([x, y], k): P2 => {
            const q = [e, d][k];
            return [x + ((q[0] - x) * j) / n, y + ((q[1] - y) * j) / n];
          }),
        );
        const top = rows.map((r) => r.map((p) => put(p, lift))),
          foot = rows.map((r) => r.map((p) => put(p, lift - 1.6)));
        b.patch(top, paint);
        for (const i of [0, 1]) b.patch([top.map((r) => r[i]), foot.map((r) => r[i])], paint);
        for (const j of [0, n]) b.patch([top[j], foot[j]], paint);
      }
    }),
  );
}

function geometry() {
  const b = new HullBuilder();
  const { muzzles, cases, back, flank } = anteUp(b, { shell: worn, trim: joint, bow: blue, bare: true });

  // Armour in square plates, bought by the metre and laid over the old curves.
  // The first is the long pale one that carries the number.
  both((side) => {
    shellPlate(b, cases, side, [0.23, 0.68], [0.3, 0.72], steel, { lift: 3, steps: [16, 7], rim: hide });
    for (const [t, u, paint] of [
      [[0.04, 0.21], [0.24, 0.5], patchwork],
      [[0.04, 0.12], [0.54, 0.88], steel],
      [[0.14, 0.21], [0.54, 0.88], patchwork],
      [[0.7, 0.8], [0.24, 0.54], patchwork],
      [[0.7, 0.85], [0.58, 0.9], steel],
      [[0.82, 0.93], [0.24, 0.54], primer],
      [[0.23, 0.36], [0.76, 0.92], primer],
      [[0.38, 0.54], [0.76, 0.92], patchwork],
      [[0.56, 0.68], [0.76, 0.92], steel],
      [[0.23, 0.44], [0.1, 0.26], patchwork],
      [[0.47, 0.68], [0.1, 0.26], steel],
    ] as [P2, P2, number][])
      shellPlate(b, cases, side, t, u, paint, { lift: 2.8, steps: [5, 4], rim: hide });
    // Clamps along the seams between them.
    for (const t of [0.22, 0.69])
      for (const u of [0.34, 0.5, 0.66]) fitting(b, cases, side, [t, u], [10, 5, 5.4], joint, { taper: 0.8 });
    for (const t of [0.32, 0.45, 0.58]) fitting(b, cases, side, [t, 0.74], [5, 8, 5], joint, { taper: 0.8 });
  });
  // Weld lines and lifting eyes: every plate was hung by a crane.
  both((side) => {
    for (const [t, u] of [[0.06, 0.28], [0.19, 0.28], [0.06, 0.58], [0.19, 0.85], [0.72, 0.28], [0.72, 0.62], [0.83, 0.62], [0.84, 0.28], [0.91, 0.5], [0.25, 0.79], [0.4, 0.79], [0.58, 0.89]] as P2[])
      fitting(b, cases, side, [t, u], [3.4, 3.4, 5], joint, { taper: 0.6 });
    // Human kit let into the plates: vents, two hatches and a flak bead.
    for (const [t, u, l, w] of [[0.75, 0.46, 15, 10], [0.09, 0.42, 14, 14], [0.17, 0.66, 14, 14]]) {
      fitting(b, cases, side, [t, u], [l, w, 5], hide, { top: tone(patchwork, 0.8), taper: 0.9 });
      fitting(b, cases, side, [t, u], [l * 0.6, w * 0.6, 6], steel, { taper: 0.9 });
    }
    for (const t of [0.13, 0.73]) bead(b, ...cases.point(side, t, 0.76, 6), 4.4, steel, hide);
  });
  grille(b, cases, [0.86, 0.915], [0.6, 0.86], 5, { frame: steel, slat: hide, glow: 1.1, lift: 2.2 });
  // A cable run that nobody had room for inside, clipped along the inner edge.
  conduit(b, cases, [[0.05, 0.215], [0.3, 0.212], [0.66, 0.212], [0.9, 0.222]], 1.7, 0x23272f, { saddles: 9, clip: steel });
  windows(b, flank, [0.34, 0.86], [0.55], 24, [4.2, 2.8], { tint: 0xfff0d0, other: 0xbfe0ff, seed: 21, dark: 0.4 });
  stencil(b, cases, 'DD-07', [0.26, 0.66], [0.66, 0.35], 4.2, 0x18202c);

  // White band behind the blue, on the shoulder shield.
  both((side) => {
    shellPlate(b, back, side, [0.8, 0.92], [0.02, 0.9], white, { lift: 1, steps: [3, 12] });
    shellPlate(b, back, side, [0.3, 0.62], [0.52, 0.86], steel, { lift: 2.4, steps: [5, 5], rim: hide });
  });

  // A fresh patch of blue where a shot came through, and a square of primer
  // on the other shoulder that is still waiting for its coat.
  both((side) => {
    shellPlate(b, back, side, [0.66, 0.76], [0.55, 0.78], tone(blue, 1.18), { lift: 1.8, steps: [3, 4], rim: tone(blue, 0.6) });
    for (const [t, u] of [[0.32, 0.55], [0.32, 0.83], [0.6, 0.55], [0.6, 0.83]] as P2[]) fitting(b, back, side, [t, u], [3.4, 3.4, 4.4], joint, { taper: 0.6 });
  });

  // The whips, cut to stubs and capped.
  both((side) => {
    ball(b, 76, side * 21, 21, 6.5, hide, { n: 10 });
    tube(b, [[76, side * 21, 21], [56, side * 36, 36], [50, side * 48, 42]] as P3[], [3.8, 3.4, 3], joint, { n: 7 });
    turned(b, side * 49, 42.5, [[46, 4], [47, 4.6], [54, 4.6], [55, 4]], steel, { n: 10 });
  });

  // The radar mast: a lattice, two platforms, a flat array and a whip aerial.
  mast(b);
  // Navigation lights: red to port and green to starboard, white on the mast.
  for (const [side, tint] of [
    [1, 0xff3a2c],
    [-1, 0x35ff6e],
  ]) {
    const p = cases.point(side, 0.5, 0.97, 1.5);
    slab(b, p[0] - 7, p[0] + 7, p[1], 5, p[2] - 3, p[2] + 3, hide, { round: 1 });
    ball(b, p[0], p[1] + side * 3, p[2], 2.4, tint, { n: 8, glow: 1.8 });
  }
  // Stores lashed under the belly, where there was no room inside: standard
  // freight boxes, 10 m long, with two straps round each.
  both((side) => {
    for (const [s, paint] of [
      [622, steel],
      [660, blue],
      [698, patchwork],
    ]) {
      const crate = (s0: number, long: number, wide: number, z0: number, tint: number) => b.box(at(s0 + long / 2), side * 62 * U, ((z0 - 50) / 2) * U, long * U, wide * U, (-50 - z0) * U, tint);
      crate(s, 34, 20, -72, paint);
      for (const e of [7, 25]) crate(s + e, 2.4, 22, -73, hide);
      for (let i = 0; i < 4; i++) crate(s + 11.5 + i * 3.4, 1.5, 20.8, -71, tone(paint, 0.82));
    }
  });
  return finish(b, muzzles);
}

function mast(b: HullBuilder) {
  pillar(b, [{ z: 38, s0: 298, s1: 332, y: 0, w: 34 }, { z: 53, s0: 302, s1: 330, y: 0, w: 28 }], steel, { cap: patchwork, round: 3 });
  both((side) => {
    tube(b, [[306, side * 10, 52], [313, side * 3, 104]] as P3[], 1.7, steel, { n: 6 });
    tube(b, [[326, side * 10, 52], [317, side * 3, 104]] as P3[], 1.7, steel, { n: 6 });
    // Braces between the legs.
    for (const [z, w, f] of [
      [64, 8.4, 8],
      [78, 6.6, 5.6],
      [91, 4.8, 3.6],
    ]) {
      tube(b, [[315 - f, side * w, z], [315 + f, side * w, z]], 1, joint, { n: 4 });
      tube(b, [[315 - f, -w, z], [315 - f, w, z]], 1, joint, { n: 4 });
      tube(b, [[315 - f, side * w, z], [315 + f * 0.7, side * (w - 1.6), z + 12]], 0.9, joint, { n: 4 });
    }
  });
  slab(b, 303, 327, 0, 30, 82, 84.4, patchwork, { round: 0.8 });
  both((side) => ball(b, 315, side * 12, 87, 4.6, white, { n: 12 }));
  slab(b, 306, 324, 0, 14, 102, 105, patchwork, { round: 0.8 });
  // The array, a plain slab leaned back on its post.
  tube(b, [[315, 0, 104], [315, 0, 114]], 2.2, joint, { n: 8 });
  slab(b, 311, 317, 0, 62, 111, 123, white, { round: 1.4, bevel: 1.4, cap: steel });
  slab(b, 310, 311.4, 0, 56, 113, 121, cavity, { round: 1 });
  tube(b, [[322, 5, 104], [325, 5, 150]], [1, 0.6], joint, { n: 5 });
  ball(b, 325, 5, 151, 2, amber, { n: 8, glow: 1.8 });
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1, plates: [9, 4], gloss: 0.9, sheen: 0x6fb2ff, film: 0.35 },
  glow: jade,
  drives: halos(anteUpDrives, 2.8),
  close: [
    { label: 'Hull number', pose: [10, 30, 10, 2.5, 0.95, 190] },
    { label: 'Radar mast', pose: [95, 0, 22, 0.8, 1.15, 150] },
  ],
  guns: { name: 'Masers and twin railguns', bolt: 'pulse', color: 0x7dffb0 },
};
