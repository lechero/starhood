import { figures, paint, sides, star, type Ctx, type Place } from '../kit';
import { gray } from './yellowjacket-ii-body';
import { onBack, onFin, onFlank, onPodSide, onWing } from './yellowjacket-ii-form';
import { block, decal, nightStrip, scribe, word, type Spot } from './yellowjacket-ii-tools';

// Her paint: the number, the star, the ship that she belongs to, and the mark of her
// squadron. It is a wasp, and the squadron is called the Uninvited.

const ink = 0x3d444b,
  black = 0x16191d;

/** A little further out, where the skin bends away under the paint. */
const off =
  (place: Place): Place =>
  (a, u, l) =>
    place(a, u, l + 0.12);

function wasp(c: Ctx, place: Place, size: number, side: number) {
  // Forward is to the left on her port side and to the right on the other.
  const p = (f: number, u: number): Spot => [-side * f * size, u * size];
  const round = (r: number, n: number, hex: number, coat: number) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => (k * 2 * Math.PI) / n);
      decal(
        c,
        place,
        [
          [0, 0],
          [r * size * Math.cos(a), r * size * Math.sin(a)],
          [r * size * Math.cos(b), r * size * Math.sin(b)],
          [0, 0],
        ],
        hex,
        { n: coat, cell: 9 },
      );
    }
  };
  round(1, c.fine ? 24 : 10, paint.yellow, 1);
  round(0.88, c.fine ? 24 : 10, black, 2);
  if (!c.fine)
    return decal(c, place, [p(-0.6, -0.4), p(-0.1, -0.2), p(0.5, 0.2), p(-0.1, 0.1)], paint.yellow, { n: 3 });
  const fill = (spots: [number, number][], hex: number, coat = 3) => {
    // Cut into slices from the front to the back of the shape.
    const half = spots.length / 2;
    for (let i = 0; i + 1 < half; i++)
      decal(
        c,
        place,
        [p(...spots[i]), p(...spots[i + 1]), p(...spots[spots.length - 2 - i]), p(...spots[spots.length - 1 - i])],
        hex,
        { n: coat, cell: 9 },
      );
  };
  // Two wings swept back, a head, a waist, and a tail that means it.
  fill(
    [
      [0.02, 0.1],
      [-0.2, 0.46],
      [-0.52, 0.72],
      [-0.6, 0.66],
      [-0.36, 0.34],
      [-0.08, 0.06],
    ],
    paint.white,
  );
  fill(
    [
      [0.14, 0.14],
      [0.06, 0.5],
      [-0.14, 0.8],
      [-0.24, 0.78],
      [-0.14, 0.46],
      [0.02, 0.1],
    ],
    paint.white,
  );
  fill(
    [
      [0.66, 0.2],
      [0.6, 0.34],
      [0.44, 0.36],
      [0.36, 0.22],
      [0.36, 0.06],
      [0.44, 0],
      [0.58, 0.02],
      [0.66, 0.12],
    ],
    paint.yellow,
  );
  fill(
    [
      [0.34, 0.24],
      [0.18, 0.3],
      [0, 0.18],
      [-0.04, 0.06],
      [-0.04, 0],
      [0, -0.04],
      [0.18, -0.02],
      [0.34, 0.06],
    ],
    0xd99a1c,
  );
  fill(
    [
      [-0.06, 0.06],
      [-0.2, 0.1],
      [-0.42, 0],
      [-0.58, -0.2],
      [-0.66, -0.5],
      [-0.66, -0.5],
      [-0.44, -0.44],
      [-0.24, -0.3],
      [-0.1, -0.14],
      [-0.04, -0.02],
    ],
    paint.yellow,
  );
  for (const [f, u, w] of [
    [-0.2, -0.08, 0.34],
    [-0.36, -0.18, 0.34],
    [-0.5, -0.31, 0.24],
  ])
    scribe(c, place, [p(f + 0.1 * w, u - w * 0.62), p(f - 0.16 * w, u + w * 0.5)], 0.075 * size, black, {
      n: 4,
      cell: 9,
    });
  scribe(c, place, [p(0.62, 0.3), p(0.78, 0.44)], 0.05 * size, paint.yellow, { n: 3 });
  block(c, (a, u, l) => place(a - side * 0.55 * size, u + 0.2 * size, l), 0.12 * size, 0.12 * size, black, { n: 4 });
}

export function marks(c: Ctx, number: string) {
  // Her number on both sides of the nose and on two of her wings, and the star on the other two.
  for (const k of sides) figures(c, number, 7, onFlank(197.4, 5.3, k));
  // Nothing crosses the fold, where paint would hang over a gap.
  figures(c, number, 10, onWing(82, -65.4));
  figures(c, number, 4.4, onWing(87, 60.3, false));
  star(c, 8, onWing(82, 66.5));
  star(c, 4.9, onWing(87, -60.4, false));
  for (const k of sides) {
    // The ship that she flies from: Lexington.
    word(c, 'LX', 9.6, onFin(39, 14.4, k), paint.white);
    wasp(c, onFin(37, 26.4, k), 5.1, k);
    word(c, 'NAVY', 6.6, onPodSide(126.5, -6.4, k), ink);
    if (!c.fine) continue;
    nightStrip(c, onFin(35.5, 6.6, k), 14, 1.3);
    nightStrip(c, off(onFlank(184, 1.2, k)), 9, 1.1);
    word(c, number, 3.4, onFin(24, 30.2, k, false), paint.white);
    word(c, 'LX', 5, onFin(38, 18, k, false), paint.white);
    word(c, 'EAS LEXINGTON', 1.7, onFlank(163, -3, k), ink);
    // Who to help first, and where: an arrow to the handle that opens the canopy.
    const rescue = off(onFlank(177, 3.6, k));
    word(c, 'RESCUE', 1.5, rescue, black);
    decal(
      c,
      rescue,
      [
        [-6, -1],
        [5, -1],
        [5, 1],
        [-6, 1],
      ],
      paint.yellow,
      { n: 1 },
    );
    decal(
      c,
      rescue,
      [
        [-6, -1.9],
        [-6, 1.9],
        [-8.6, 0],
        [-8.6, 0],
      ],
      paint.yellow,
      { n: 1 },
    );
    block(c, off(onFlank(177 + k * 10.6, 3.6, k)), 1.8, 1.8, gray.bright, { n: 1 });
    // Where not to put a boot.
    word(c, 'NO STEP', 1.4, onWing(67.6, k * 43), gray.bright);
    word(c, 'NO STEP', 1.5, onBack(128, k * 24), gray.bright);
  }
}
