import type { PeopleId } from '~/data/black-ship/text';
import { arms, closed, limb, oval, pair, person, trunk, type Figure, type Point } from '../../figures';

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

export const figures: Record<PeopleId, Figure> = {
  'tbs-human': person,
  'tbs-drazzan': { half: 40, path: drazzanPieces.body + drazzanPieces.petals.join('') + drazzanPieces.head },
  'tbs-ykanti': { half: 40, path: ykantiPieces.body + ykantiPieces.feathers(1) },
};
