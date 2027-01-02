// The names on the picture, in the pixels of the screen. Two names that lie on
// each other say nothing, so the less important one waits.

export type Spot = {
  /** Where she is, from 0 to 1 across and down. */
  x: number;
  y: number;
  /** Her size, as a share of the height. */
  size: number;
  name: string;
  /** She is the one it is about, and has corners round her. */
  target?: boolean;
  /** She flies about the ship in the middle, and keeps her name in front of it. */
  about?: boolean;
};
/** A letter of the label, in pixels, and the letters of a range with its point and its unit. */
const letter = 6.65,
  range = 11,
  line = 15;

/** The corners round her, in pixels. */
export const boxOf = (size: number, height: number) => Math.min(0.5 * height, Math.max(14, 1.25 * size * height));
/** A part of the picture, in pixels. */
export type Box = { left: number; right: number; top: number; bottom: number };
export type Words = { from: number; top: number; wide: number };
const over = (w: Words, b: Box) =>
  w.from < b.right && b.left < w.from + w.wide && w.top < b.bottom && b.top < w.top + line;
/**
 * Where the words go: to the right of her, to the left when that is over the edge, and under her when neither has room.
 * Never so far off that they seem to be another's, and clear of what is in `keep` where there is a choice.
 */
export function wordsOf(
  { x, y, size, name, target }: Spot,
  width: number,
  height: number,
  keep: readonly Box[] = [],
): Words {
  const wide = (name.length + range) * letter,
    half = boxOf(size, height) / 2,
    off = (target ? half : Math.min(half, 0.055 * height)) + 5,
    top = y * height - line / 2,
    right = { from: x * width + off, top, wide },
    left = { from: x * width - off - wide, top, wide };
  const good = (w: Words) => !keep.some((b) => over(w, b));
  if (right.from + wide < width - 4 && good(right)) return right;
  if (left.from > 4 && good(left)) return left;
  return { from: Math.max(4, Math.min(width - 4 - wide, x * width - wide / 2)), top: y * height + off, wide };
}
/**
 * The first so many that find room, with the place of their words. They come with the most important first. A name on
 * `hull`, the craft in the middle, would be read as hers, and so would one between the corners of the target. Whoever
 * is behind them has none.
 */
export function placed<T extends Spot>(
  all: readonly T[],
  width: number,
  height: number,
  most: number,
  hull?: Box,
): (T & { words: Words })[] {
  const taken: (T & { words: Words })[] = [],
    keep = hull ? [hull] : [];
  for (const spot of all) {
    if (taken.length >= most) break;
    const words = wordsOf(spot, width, height, keep);
    if (!spot.target && !spot.about && keep.some((b) => over(words, b))) continue;
    if (
      taken.some(
        ({ words: t }) =>
          words.from < t.from + t.wide && t.from < words.from + words.wide && Math.abs(words.top - t.top) < line,
      )
    )
      continue;
    taken.push({ ...spot, words });
    if (spot.target) {
      const half = boxOf(spot.size, height) / 2,
        [x, y] = [spot.x * width, spot.y * height];
      keep.push({ left: x - half, right: x + half, top: y - half, bottom: y + half });
    }
  }
  return taken;
}
