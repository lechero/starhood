import { figureCanvas, postCanvas, type KitFile } from './port-kit';

// Whether a cut-out painting stands where the street puts it down. A post is
// set with its ground line on the lot, and a figure with its boots beside the
// door, so a painting that is off on its own canvas hangs in the air or stands
// in the wall. `scripts/uncharted-kit.ts` asks before it writes a picture.

/** From this much alpha a pixel is part of the thing, and not its shadow. */
const solid = 128;

/** The box around the solid part of a picture, in its own pixels: left, top, right, bottom. */
export function solidBox(alpha: ArrayLike<number>, width: number): [number, number, number, number] | undefined {
  let left = width, top = -1, right = 0, bottom = 0;
  for (let i = 0; i < alpha.length; i++) {
    if (alpha[i] < solid) continue;
    const x = i % width;
    const y = (i - x) / width;
    if (top < 0) top = y;
    if (x < left) left = x;
    if (x >= right) right = x + 1;
    bottom = y + 1;
  }
  return top < 0 ? undefined : [left, top, right, bottom];
}

/**
 * What is wrong with how a painting stands, in the pixels of its template, or
 * nothing. The master may be larger than the template by any scale. Props,
 * freight and details lie where they are put, and are not asked.
 */
export function misplaced(one: KitFile, alpha: ArrayLike<number>, width: number): string | undefined {
  const box = solidBox(alpha, width);
  if (!box) return;
  const scale = alpha.length / width / one.height;
  const bottom = Math.round(box[3] / scale);
  // A post and a filler share the canvas of a post.
  if (one.width === postCanvas.side && one.height === postCanvas.side) {
    if (bottom < postCanvas.ground - 12) return `floats above the ground line: solid down to ${bottom}, and the line is at ${postCanvas.ground}`;
  }
  if (one.kind === 'keeper') {
    const boots = figureCanvas.height - figureCanvas.clear;
    if (bottom < boots - 10 || bottom > boots + 4) return `boots at ${bottom}, and they stand at ${boots}`;
    const middle = (box[0] + box[2]) / 2;
    if (Math.abs(middle - width / 2) > width * 0.12)
      return `figure off centre: its middle is ${Math.round(middle / scale)} of ${Math.round(width / scale)}`;
  }
}
