import { strokes } from '../classes/kit';

// A name as small lit bars, for the sign over a town and the boards of our
// ships. Three cells wide and five high, like the numbers on a hull, so it
// needs no font and no picture.

const font: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '111100101101111',
  H: '101101111101101', I: '111010010010111', J: '001001001101111', K: '101101110101101', L: '100100100100111', M: '101111101101101', N: '110101101101101',
  O: '111101101101111', P: '111101111100100', Q: '111101101111001', R: '111101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111',
  V: '101101101101010', W: '101101101111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111',
  7: '111001001010010', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '.': '000000000000010', "'": '010010000000000', '&': '010101010101011', '/': '001001010100100',
};
/** One bar: its middle and its size, in cells, about the middle of the name. Right is plus and up is plus. */
export type Bar = [x: number, y: number, w: number, h: number];
/** What of a name can be written: capitals without their accents. What the board has no letter for is left out. */
export const plainName = (name: string) =>
  [...name.normalize('NFD').toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, '-')].filter((c) => c === ' ' || font[c]).join('').replace(/ +/g, ' ').trim();
/** The bars of a name, and how many cells wide it is. */
export function nameBars(name: string, most = 24): { bars: Bar[]; wide: number } {
  const text = [...plainName(name)].slice(0, most).join('').trim();
  let x = 0;
  const bars: Bar[] = [];
  for (const letter of text) {
    if (letter === ' ') {
      x += 2.5;
      continue;
    }
    for (const [col, row, w, h] of strokes(font[letter])) bars.push([x + col + w / 2, 2.5 - row - h / 2, w, h]);
    x += 4;
  }
  const wide = Math.max(0, x - 1);
  return { bars: bars.map(([bx, by, w, h]) => [bx - wide / 2, by, w, h]), wide };
}
