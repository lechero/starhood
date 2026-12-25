import type { PeopleId } from '~/data/black-ship/text';
import type { SpeciesId } from '~/data/new-species/text';

// Flat figures of the peoples, drawn by us from what the story says and from
// nothing else. Where it is silent we keep the shape plain. The feet are at y 0
// and the crown is at y -100, so one unit is a hundredth of the height.

export type Figure = {
  path: string;
  /** Half the width it needs, in the same units. */
  half: number;
  /** The story says so little that this is a guess, so it is drawn as an outline. */
  guess?: true;
};
type Point = [x: number, y: number];
type Joint = [x: number, y: number, r: number];

const n = (v: number) => +v.toFixed(2);
/** Every piece winds the same way, so that pieces that overlap melt into one shape. */
function closed(points: Point[], smooth = false): string {
  const area = points.reduce((sum, [x, y], i) => {
    const [a, b] = points[(i + 1) % points.length];
    return sum + x * b - a * y;
  }, 0);
  const p = area < 0 ? [...points].reverse() : points,
    at = (i: number) => p[(i + p.length) % p.length];
  if (!smooth) return 'M' + p.map((q) => q.map(n).join(' ')).join('L') + 'Z';
  // A curve through every point.
  return (
    `M${p[0].map(n).join(' ')}` +
    p
      .map((from, i) => {
        const [before, to, after] = [at(i - 1), at(i + 1), at(i + 2)];
        const a = from.map((v, k) => n(v + (to[k] - before[k]) / 6)),
          b = to.map((v, k) => n(v - (after[k] - from[k]) / 6));
        return `C${a.join(' ')} ${b.join(' ')} ${to.map(n).join(' ')}`;
      })
      .join('') +
    'Z'
  );
}
const oval = (x: number, y: number, rx: number, ry = rx, turn = 0): string => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180) * rx, Math.sin((turn * Math.PI) / 180) * rx];
  const arc = `A${rx} ${ry} ${turn} 0 1`;
  return `M${n(x - c)} ${n(y - s)}${arc} ${n(x + c)} ${n(y + s)}${arc} ${n(x - c)} ${n(y - s)}Z`;
};
/** A limb: round joints of different widths with a straight piece between each two. */
const limb = (...joints: Joint[]): string =>
  joints
    .map(([x, y, r], i) => {
      const next = joints[i + 1];
      if (!next) return oval(x, y, r);
      const [a, b, s] = next,
        long = Math.hypot(a - x, b - y),
        [u, v] = [(b - y) / long, (x - a) / long];
      return (
        oval(x, y, r) +
        closed([
          [x + u * r, y + v * r],
          [a + u * s, b + v * s],
          [a - u * s, b - v * s],
          [x - u * r, y - v * r],
        ])
      );
    })
    .join('');
/** Both sides of a body seen from the front. */
const pair = (draw: (side: 1 | -1) => string) => draw(1) + draw(-1);
/** A trunk from its half widths, top to bottom. */
const trunk = (...rows: [y: number, half: number][]) =>
  closed([...rows.map(([y, h]): Point => [h, y]), ...[...rows].reverse().map(([y, h]): Point => [-h, y])], true);

const legs = (wide = 1, hip = 4.8) =>
  pair(
    (s) =>
      limb([s * hip, -50, 5.2 * wide], [s * (hip + 0.7), -27, 3.6 * wide], [s * (hip + 0.9), -5, 2.2 * wide]) +
      oval(s * (hip + 2.2), -1.7, 3.8, 1.7),
  );
const arms = (shoulder: number, y = -78, wide = 1, reach = 1) =>
  pair((s) =>
    limb(
      [s * shoulder, y, 3.1 * wide],
      [s * (shoulder + 3.4), y + 16 * reach, 2.4 * wide],
      [s * (shoulder + 5), y + 30 * reach, 1.8 * wide],
      [s * (shoulder + 5.3), y + 34.5 * reach, 2.2 * wide],
    ),
  );
const chest = trunk([-83, 5], [-80.5, 11], [-70, 10.6], [-58, 8], [-49, 9.4], [-45, 6]);
const neck = limb([0, -88, 2.8], [0, -80, 3.4]);

/** A bird seen from the side, on two legs. The Oan look nearly the same, but for a ridge down the back. */
const bird =
  // Body and neck, with a smooth back.
  closed(
    [
      [3, -90],
      [-4, -80],
      [-9, -68],
      [-12, -54],
      [-10, -42],
      [-3, -36],
      [5, -40],
      [10, -52],
      [11, -64],
      [8, -75],
      [9, -84],
    ],
    true,
  ) +
  oval(6.5, -92, 8, 7.9) +
  // The beak, a little open.
  closed([
    [11, -97.5],
    [18, -95],
    [27, -89.5],
    [18, -90.2],
    [12, -90],
  ]) +
  closed([
    [11, -91],
    [18, -89],
    [23.5, -87.2],
    [17, -85.6],
    [10, -86],
  ]) +
  // One arm, held in front, with three fingers.
  limb([4, -68, 3.4], [6, -53, 2.6], [17, -49, 1.8]) +
  limb([17, -49, 1.7], [22.5, -51.5, 0.9]) +
  limb([17, -49, 1.7], [23, -48.5, 0.9]) +
  limb([17, -49, 1.7], [21.5, -45.8, 0.9]) +
  // Legs that bend back at the ankle.
  [0, 9]
    .map(
      (x) =>
        limb([x - 5, -42, 5.6], [x - 1, -27, 3], [x - 6, -13, 1.7], [x - 3, -1.4, 1.4]) +
        limb([x - 3, -1.4, 1.4], [x + 6, -1.1, 1.1]) +
        limb([x - 3, -1.4, 1.4], [x - 8, -1.1, 1.1]),
    )
    .join('');

const person: Figure = {
  half: 21,
  path: oval(0, -91.6, 5.3, 7.2) + oval(0, -94, 6.2, 6) + neck + chest + arms(11) + legs(),
};

// The pieces of the Drazzan and of the Ykanti stand alone, because their pages
// color petals and feathers and look under the skin.
export const drazzanPieces = {
  petals: [...Array(9)].map((_, i) => {
    const turn = -90 + i * 40,
      a = (turn * Math.PI) / 180;
    return oval(9.6 * Math.cos(a), -85.6 + 9.6 * Math.sin(a), 4.8, 3.1, turn);
  }),
  body:
    oval(0, -85.6, 7.4, 7.2) +
    limb([0, -79, 2.6], [0, -72, 4.4], [0, -58, 6.4], [0, -45, 7]) +
    pair(
      (s) =>
        // Two legs that bend up before they come down, and two that do not.
        limb([s * 4, -45, 4], [s * 17, -57, 2.7], [s * 21, -30, 2], [s * 28, -1.6, 1.4]) +
        limb([s * 3, -44, 3.6], [s * 10, -33, 2.7], [s * 7.5, -16, 1.9], [s * 13, -1.6, 1.4]) +
        // Four vines a side in place of arms, each with a claw.
        [0, 1, 2, 3]
          .map((i) =>
            limb(
              [s * 3.6, -75 + i * 1.5, 1.7],
              [s * (15 + 2 * i), -90 + i * 9, 1.4],
              [s * (27 + 2.5 * i), -81 + i * 11, 1.1],
              [s * (30 - 2 * i), -66 + i * 11, 0.8],
              [s * (34 - 3 * i), -62 + i * 11, 0.4],
            ),
          )
          .join('') +
        // Two small arms a side at the belly.
        limb([s * 5, -56, 1.3], [s * 12, -51, 1], [s * 15, -56, 0.5]) +
        limb([s * 5.4, -51, 1.3], [s * 11, -45.5, 1], [s * 15, -49, 0.5]),
    ),
  eyes: [...Array(12)].map((_, i): Point => {
    const ring = i < 4 ? 2.2 : 4.9,
      a = ((i < 4 ? i * 90 + 45 : (i - 4) * 45) * Math.PI) / 180;
    return [ring * Math.cos(a), -85.6 + ring * Math.sin(a)];
  }),
  /** The one that thinks: round like a mushroom, behind the chest. */
  head: oval(0, -64, 5.4, 3.9) + trunk([-62.5, 1.8], [-58, 1.6], [-54, 2.2]),
};
export const ykantiPieces = {
  body:
    oval(0, -92, 6.6, 7.9) +
    closed([
      [-2.4, -92],
      [0, -82.6],
      [2.4, -92],
    ]) +
    limb([0, -86, 3.4], [0, -78, 5]) +
    trunk([-82, 5], [-77, 10.6], [-66, 11.4], [-55, 8], [-46, 5.6], [-38, 7.4], [-33, 6]) +
    arms(10.4, -75, 0.78, 0.92) +
    // The tail comes round to the side.
    limb([2, -38, 3], [20, -28, 2.5], [44, -22, 1.8], [72, -27, 0.8]) +
    pair(
      (s) =>
        limb([s * 5, -35, 4.6], [s * 8.2, -21, 2.5], [s * 5.6, -10, 1.5], [s * 6.4, -1.8, 1.5]) +
        [-5, -3, -1, 1, 3, 5].map((x) => limb([s * 6.4, -1.8, 1], [s * 6.4 + x, -0.7, 0.6])).join(''),
    ),
  /** Head, neck, forearms, thighs, the small wings and the tail. Longer on a woman. */
  feathers: (long: number) =>
    [-26, -13, 0, 13, 26]
      .map((turn) => {
        const a = ((turn - 90) * Math.PI) / 180,
          r = 4.4 * long;
        return oval((5 + r) * Math.cos(a), -94.6 + (1 + r) * Math.sin(a), r, 1.7, turn - 90);
      })
      .join('') +
    pair(
      (s) =>
        oval(s * 6.4, -82, 1.5, 3.4 * long, s * -14) +
        oval(s * 15.6, -53, 1.6, 4.6 * long, s * -8) +
        oval(s * 9.4, -28, 1.8, 4.4 * long, s * 12) +
        // Wings too small to fly with.
        oval(s * 14, -76, 2.2, 5.6 * long, s * 38) +
        oval(s * 16.2, -72, 1.8, 4.6 * long, s * 58),
    ) +
    [0, 1, 2, 3].map((i) => oval(38 + i * 11, -21.4 - i * 1.4, 7 * long, 1.9 + 0.3 * long, 8 - i * 6)).join(''),
  /** Three pairs, from the front to the side. */
  eyes: ([-5.7, -3.9, -1.9, 1.9, 3.9, 5.7] as const).map((x, i): Point => [x, [-93, -94.6, -93.4][i < 3 ? i : 5 - i]]),
};

export const figures: Partial<Record<SpeciesId | PeopleId, Figure>> = {
  human: person,
  'tbs-human': person,
  'tbs-drazzan': { half: 40, path: drazzanPieces.body + drazzanPieces.petals.join('') + drazzanPieces.head },
  'tbs-ykanti': { half: 40, path: ykantiPieces.body + ykantiPieces.feathers(1) },
  // Four legs of a bear, and an upright chest in front.
  gont: {
    half: 56,
    path:
      closed(
        [
          [14, -62],
          [2, -57],
          [-18, -59],
          [-36, -57],
          [-49, -47],
          [-50, -32],
          [-40, -25],
          [-20, -23],
          [2, -24],
          [16, -29],
          [22, -44],
        ],
        true,
      ) +
      closed(
        [
          [22, -86],
          [10, -83],
          [4, -70],
          [2, -54],
          [6, -38],
          [20, -36],
          [27, -50],
          [28, -68],
          [27, -80],
        ],
        true,
      ) +
      // A broad head with a short muzzle, and hair.
      oval(20, -90.5, 9.2, 8.6) +
      closed(
        [
          [24, -94],
          [33, -90],
          [35, -86.5],
          [31, -83.5],
          [22, -83],
        ],
        true,
      ) +
      closed(
        [
          [24, -99.4],
          [15, -99.6],
          [8.5, -94],
          [7, -84],
          [11, -80],
          [14, -90],
        ],
        true,
      ) +
      limb([15, -76, 5], [19, -59, 4], [33, -54, 2.9]) +
      limb([33, -54, 3], [38.5, -56, 1.2]) +
      limb([33, -54, 3], [39, -53, 1.2]) +
      limb([33, -54, 3], [37.5, -50, 1.2]) +
      [
        [-43, -36, -39],
        [-31, -30, -29],
        [3, -28, 3],
        [16, -34, 15],
      ]
        .map(
          ([x, y, foot]) =>
            limb([x, y, 8.4], [x - 1, -17, 5.6], [foot, -4.2, 4.2]) +
            closed(
              [
                [foot - 4.5, 0],
                [foot - 4.5, -5],
                [foot + 4, -5.4],
                [foot + 8.6, -2.6],
                [foot + 9, 0],
              ],
              true,
            ),
        )
        .join(''),
  },
  alumari: {
    half: 24,
    guess: true,
    path:
      closed(
        [
          [0, -100],
          [7.4, -96],
          [6.4, -90],
          [2.4, -84],
          [-2.4, -84],
          [-6.4, -90],
          [-7.4, -96],
        ],
        true,
      ) +
      trunk([-85, 1.8], [-82, 7], [-74, 9], [-65, 6], [-61, 2.4]) +
      trunk([-62, 2.4], [-56, 7.4], [-46, 8.6], [-37, 5.4], [-31, 1.6]) +
      pair(
        (s) =>
          limb([s * 8, -77, 2.2], [s * 17, -66, 1.7], [s * 15, -50, 1.2], [s * 16, -44, 1.6]) +
          limb([s * 5, -48, 2.8], [s * 13.5, -28, 1.9], [s * 10, -3, 1.2]) +
          oval(s * 11.5, -1.2, 3.6, 1.2),
      ),
  },
  knuknu: { half: 30, path: bird },
  // Smooth and narrow, with a neck nearly as wide as the head.
  urakari: {
    half: 20,
    path:
      closed(
        [
          [0, -100],
          [5, -97],
          [6, -91],
          [4.6, -85.5],
          [0, -83.6],
          [-4.6, -85.5],
          [-6, -91],
          [-5, -97],
        ],
        true,
      ) +
      limb([0, -87, 4.2], [0, -79, 4.8]) +
      trunk([-82, 5], [-79, 10], [-69, 9], [-57, 7], [-48, 8.6], [-44, 5.6]) +
      arms(9.6, -76.5, 0.94, 1.04) +
      legs(0.96),
  },
  iselin: {
    half: 29,
    path:
      closed(
        [
          [0, -100],
          [5, -98],
          [6, -92],
          [5, -86],
          [2.6, -83.6],
          [-2.6, -83.6],
          [-5, -86],
          [-6, -92],
          [-5, -98],
        ],
        true,
      ) +
      limb([0, -87, 3.8], [0, -80, 5]) +
      trunk([-84, 5], [-81.5, 13.4], [-72, 13.4], [-60, 10.6], [-50, 10], [-45, 6]) +
      // The upper pair is held out, so that both pairs can be seen.
      pair(
        (s) =>
          limb([s * 13, -78.5, 3.9], [s * 21.5, -66, 2.9], [s * 25, -52, 2.1], [s * 25.4, -47.6, 2.5]) +
          limb([s * 11, -66, 3.4], [s * 15, -53, 2.6], [s * 15.6, -40, 2], [s * 15.6, -36, 2.4]),
      ) +
      legs(1.1, 5.2),
  },
  // A plain body, because nothing is said of it, carried by six machine limbs.
  junor: {
    half: 34,
    path:
      closed(
        [
          [0, -100],
          [9.5, -95],
          [13, -82],
          [11.5, -68],
          [6, -58],
          [-6, -58],
          [-11.5, -68],
          [-13, -82],
          [-9.5, -95],
        ],
        true,
      ) +
      closed([
        [15, -64],
        [15, -55],
        [10, -50],
        [-10, -50],
        [-15, -55],
        [-15, -64],
      ]) +
      pair(
        (s) =>
          [
            [24, -44, 29],
            [12.5, -33, 11],
          ]
            .map(
              ([knee, y, foot]) =>
                limb([s * 11, -56, 2], [s * knee, y, 1.5], [s * foot, -3, 1.1]) +
                oval(s * knee, y, 2.9) +
                oval(s * 11, -56, 3.2) +
                closed([
                  [s * foot - 3.4, 0],
                  [s * foot - 2, -3.4],
                  [s * foot + 2, -3.4],
                  [s * foot + 3.4, 0],
                ]),
            )
            .join('') +
          limb([s * 13, -72, 1.8], [s * 22, -64, 1.4], [s * 23, -78, 1.1]) +
          oval(s * 22, -64, 2.5) +
          limb([s * 23, -78, 1.1], [s * 20.8, -82.6, 0.8]) +
          limb([s * 23, -78, 1.1], [s * 25.6, -82.4, 0.8]),
      ),
  },
  // A human outline with bone at the brow and the chin.
  duii: {
    half: 21,
    path:
      oval(0, -92.4, 5.3, 7.6) +
      closed(
        [
          [0, -97],
          [5.7, -95.6],
          [6.2, -93.6],
          [5, -91.8],
          [-5, -91.8],
          [-6.2, -93.6],
          [-5.7, -95.6],
        ],
        true,
      ) +
      closed([
        [4.4, -88.4],
        [3, -83],
        [-3, -83],
        [-4.4, -88.4],
      ]) +
      neck +
      chest +
      arms(11.2) +
      legs(),
  },
  // The trunk ends where others have a neck. Two limbs do all the work.
  'malto-varaka': {
    half: 34,
    path:
      trunk([-100, 9], [-98, 17], [-86, 21], [-70, 19.5], [-56, 14], [-48, 6]) +
      pair(
        (s) =>
          limb([s * 17, -86, 7.4], [s * 26, -46, 5.4], [s * 20, -8, 3.6]) +
          limb([s * 20, -6, 3.2], [s * 30, -1.8, 1.8]) +
          limb([s * 20, -6, 3.2], [s * 21.5, -1.8, 1.8]) +
          limb([s * 20, -6, 3.2], [s * 12.5, -1.8, 1.8]),
      ),
  },
  // Four eyes need a broad head. Two sacs lie on the chest.
  mdkpnz: {
    half: 22,
    path:
      closed(
        [
          [0, -100],
          [7, -98.6],
          [9.4, -93.6],
          [7.6, -87.4],
          [3, -83.4],
          [-3, -83.4],
          [-7.6, -87.4],
          [-9.4, -93.6],
          [-7, -98.6],
        ],
        true,
      ) +
      neck +
      trunk([-83, 5], [-80, 10.6], [-70, 9.6], [-58, 8], [-49, 9.4], [-45, 6]) +
      pair((s) => oval(s * 7, -69, 6.4, 7.6)) +
      arms(11.6, -78, 0.92, 1.08) +
      legs(),
  },
  // From the side: ten limbs, five of them near and five behind.
  kinran: {
    half: 52,
    path:
      // Abdomen, thorax and head, with the front raised.
      closed(
        [
          [-50, -40],
          [-40, -51],
          [-24, -53],
          [-10, -48],
          [-8, -40],
          [-18, -33],
          [-34, -31],
          [-46, -34],
        ],
        true,
      ) +
      closed(
        [
          [-14, -48],
          [-4, -58],
          [6, -70],
          [13, -82],
          [21, -82],
          [23, -72],
          [16, -56],
          [6, -44],
          [-6, -38],
        ],
        true,
      ) +
      oval(20, -89, 9.4, 7.6, -28) +
      // A compound eye stands out from the head.
      oval(21.5, -94, 6.2, 6) +
      limb([26, -85, 2], [33, -82, 1.3], [32, -77, 0.7]) +
      limb([24, -82, 2], [30, -78, 1.2], [28, -74, 0.7]) +
      (
        [
          // Three pairs stand on the floor.
          [-10, -42, -30, -62, -42, -2],
          [-6, -42, -22, -58, -27, -2],
          [-2, -46, -12, -28, -13, -2],
          [2, -46, 1, -26, -1, -2],
          [6, -50, 16, -34, 13, -2],
          [9, -52, 25, -40, 27, -2],
          // Two pairs reach.
          [14, -62, 30, -52, 40, -62],
          [16, -64, 34, -58, 46, -50],
          [18, -72, 34, -70, 43, -80],
          [18, -74, 31, -66, 44, -70],
        ] as const
      )
        .map(
          ([x, y, a, b, c, d]) =>
            limb([x, y, 2.6], [a, b, 1.7], [c, d, 1]) +
            (d > -5 ? limb([c, d, 1], [c + 4, -0.9, 0.9]) : limb([c, d, 1], [c + 4, d - 2.5, 0.7])),
        )
        .join(''),
  },
  oan: {
    half: 30,
    path:
      bird +
      (
        [
          [-1.5, -84.6],
          [-6.2, -76],
          [-9.4, -67],
          [-11.6, -57.5],
          [-11.6, -48],
        ] as const
      )
        .map(([x, y]) => oval(x, y, 2.3, 3.8, 16))
        .join(''),
  },
};
