// The artwork of /void-mogul.svg and /void-mogul-type.svg, in pieces: the
// masthead puts itself together from it, and the film cuts it into a rock.

export const IVORY = '#F5E9CE',
  GOLD = '#FFBE5C',
  SILVER = '#E9EAEC';

/** The two metals of the letters, from the top of one to its foot: the light of a sky, a horizon, and the ground under it. */
export const SILVER_PLATE = [
    [0, '#FFFFFF'],
    [0.47, '#D9DCE2'],
    [0.53, '#A7ADB8'],
    [1, '#F3F4F6'],
  ] as const,
  GOLD_PLATE = [
    [0, '#FFF1CC'],
    [0.47, '#FFC767'],
    [0.53, '#DB8F2D'],
    [1, '#FFDD9A'],
  ] as const;

/** The star, on a sheet of 244 by 172 whose top left corner is at -42, -9. */
export const STAR = {
  top: { ink: IVORY, d: 'M80 0 102 63 93 75 80 43 67 75 58 63Z' },
  left: { ink: GOLD, d: 'M4 72 39 61 33 82Z' },
  right: { ink: GOLD, d: 'M156 72 121 61 127 82Z' },
  low: { ink: GOLD, d: 'M50 97 52 92 80 130 108 92 110 97 80 150Z' },
  mid: { ink: IVORY, d: 'M27 124 46 56 80 101 114 56 133 124 119 115 110 82 80 121 50 82 41 115Z' },
} as const;
/** Its two orbits, round one middle and tilted by the same angle in degrees. */
export const ORBITS = {
  middle: [80, 77],
  tilt: -22,
  outer: { ink: GOLD, rx: 121, ry: 55 },
  inner: { ink: IVORY, rx: 108, ry: 47 },
} as const;

/** The letters, on a sheet of 534 by 60. Each begins at a place along its word. */
export const VOID = {
  ink: SILVER,
  plate: SILVER_PLATE,
  from: 0,
  scale: [0.8642, 0.875],
  letters: [
    [0, 'M0 0H18L37 44L56 0H73L40 66H33Z'],
    [80, 'M14 0H54L68 14V50L54 64H14L0 50V14ZM23 11L16 18V46L23 53H45L52 46V18L45 11Z'],
    [155, 'M0 0H16V64H0Z'],
    [178, 'M0 0H45L65 19V45L45 64H0ZM16 11V53H37L49 41V23L37 11Z'],
  ],
} as const;
export const MOGUL = {
  ink: GOLD,
  plate: GOLD_PLATE,
  from: 229,
  scale: [0.8288, 0.875],
  letters: [
    [0, 'M0 64V0H15L41 40L67 0H82V64H66V25L42 61H40L16 25V64Z'],
    [89, 'M14 0H54L68 14V50L54 64H14L0 50V14ZM23 11L16 18V46L23 53H45L52 46V18L45 11Z'],
    [164, 'M14 0H64L55 11H23L16 18V46L23 53H50V38H33L40 27H66V64H14L0 50V14Z'],
    [237, 'M0 0H16V45L24 53H42L50 45V0H66V50L52 64H14L0 50Z'],
    [310, 'M0 0H16V53H58L50 64H0Z'],
  ],
} as const;
