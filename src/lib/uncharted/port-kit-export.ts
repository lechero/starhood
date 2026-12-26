import { figureCanvas, postCanvas, type KitFile } from './port-kit';

// From a painter's master to the files the page loads: what a master is called,
// what it is sized to, and when a finished picture is refused. The script
// `scripts/uncharted-kit.ts --from=<folder>` does the work with these rules,
// and they stand here, apart from any file or tool, so tests can hold them.

/** A painting's name with its folder, as `--only` takes it and as a master is filed: `posts/core-bar`. */
export const nameOf = (one: KitFile) => one.file.replace(/^\/uncharted\//, '').replace(/\.webp$/, '');

/** The master a painting is made from: a PNG at the picture's size or larger, under the folder of masters. */
export const masterOf = (one: KitFile) => nameOf(one) + '.png';

/** Whether `--only` asks for this painting: by its folder (`posts`), its name (`core-bar`) or both (`posts/core-bar`). */
export function asked(one: KitFile, only: readonly string[]): boolean {
  if (!only.length) return true;
  const [folder, name] = nameOf(one).split('/');
  return only.some((word) => word === folder || word === name || word === folder + '/' + name);
}

/** The pixels of a PNG, from its first chunk. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | undefined {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((byte, at) => bytes[at] !== byte)) return undefined;
  const four = (at: number) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  return { width: four(16), height: four(20) };
}

export interface Sizes {
  full: [number, number];
  small: [number, number];
}

/** What a master is sized to, or the reason it cannot be used. */
export function sizesOf(one: KitFile, master: { width: number; height: number }): Sizes | string {
  if (master.height < one.height) return `is ${master.height} px high, and the picture is ${one.height}: a master is never made larger`;
  if (one.width) {
    const drawn = master.width / master.height;
    const wanted = one.width / one.height;
    if (Math.abs(drawn / wanted - 1) > 0.005) return `is ${master.width} × ${master.height}, which is not the shape of ${one.width} × ${one.height}`;
    return { full: [one.width, one.height], small: [one.width / 2, one.height / 2] };
  }
  // A figure is as wide as it needs. An even width, so the small picture is half of it exactly.
  const wide = 2 * Math.round((master.width * one.height) / master.height / 2);
  if (wide > figureCanvas.wide) return `is ${wide} px wide at ${one.height} high, and a figure may be ${figureCanvas.wide}`;
  return { full: [wide, one.height], small: [wide / 2, one.height / 2] };
}

/** A picture as rows of red, green, blue and clearness, one byte each. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Reads the PAM that `dwebp -pam` writes: a few lines of words, then the pixels. */
export function readPam(bytes: Uint8Array): Pixels | undefined {
  const end = 'ENDHDR\n';
  const head = String.fromCharCode(...bytes.subarray(0, 120));
  const at = head.indexOf(end);
  if (!head.startsWith('P7\n') || at < 0) return undefined;
  const number = (word: string) => Number(new RegExp(word + ' (\\d+)').exec(head)?.[1]);
  const width = number('WIDTH');
  const height = number('HEIGHT');
  const data = bytes.subarray(at + end.length);
  if (number('DEPTH') !== 4 || data.length !== width * height * 4) return undefined;
  return { width, height, data };
}

/** From this much on a pixel is part of the thing. Under it, it is shadow or edge. */
const solid = 128;
/** Up to this much a pixel counts as clear: what a lossy file leaves in an empty corner. */
const faint = 12;
/** The outer line of a thing is 4 px, and where a post stands on the ground line that line may lie across it. */
const line = 4;

/** The box around every pixel at least `from` solid: left, top, right, bottom, the last two one past. */
export function boxOf(pixels: Pixels, from: number): [number, number, number, number] | undefined {
  let left = pixels.width;
  let top = pixels.height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < pixels.height; y++)
    for (let x = 0; x < pixels.width; x++)
      if (pixels.data[(y * pixels.width + x) * 4 + 3] >= from) {
        if (x < left) left = x;
        if (x >= right) right = x + 1;
        if (y < top) top = y;
        if (y >= bottom) bottom = y + 1;
      }
  return right ? [left, top, right, bottom] : undefined;
}

/**
 * Why a finished picture is refused, in words that say what to repaint. Empty
 * when it is fine. `pixels` is the full picture as it was written, so what is
 * checked is what the page will show.
 */
export function faults(one: KitFile, pixels: Pixels): string[] {
  if (!one.clear) return [];
  const found: string[] = [];
  const corners: [string, number, number][] = [
    ['top left', 0, 0],
    ['top right', pixels.width - 1, 0],
    ['bottom left', 0, pixels.height - 1],
    ['bottom right', pixels.width - 1, pixels.height - 1],
  ];
  const filled = corners.filter(([, x, y]) => pixels.data[(y * pixels.width + x) * 4 + 3] > faint).map(([name]) => name);
  if (filled.length) found.push(`is not clear around its subject: the ${filled.join(' and the ')} corner is filled`);
  const thing = boxOf(pixels, solid);
  if (!thing) return [...found, 'has nothing solid in it'];
  const [left, top, right, bottom] = thing;

  // A post and a filler stand on the canvas of a post.
  if (one.height === postCanvas.side && one.width === postCanvas.side) {
    const [l, t, r, b] = postCanvas.solid;
    if (left < l || top < t || right > r || bottom > b + line)
      found.push(`leaves the box of the template: it is solid from ${left} to ${right} across and ${top} to ${bottom} down, and may be from ${l} to ${r} and ${t} to ${b}`);
    if (bottom < postCanvas.ground - 12) found.push(`does not stand on the ground line: its lowest solid row is ${bottom}, and the line is ${postCanvas.ground}`);
    const shadow = boxOf(pixels, faint + 1);
    if (shadow && shadow[3] > postCanvas.shadow) found.push(`reaches ${shadow[3]} down, and its shadow may reach ${postCanvas.shadow}`);
  }

  // A figure stands with its boots a little above the bottom edge, in the middle.
  if (one.kind === 'keeper') {
    const boots = figureCanvas.height - figureCanvas.clear;
    if (bottom < boots - 10 || bottom > boots + 4) found.push(`has its boots at ${bottom}, and they stand at ${boots}`);
    const middle = (left + right) / 2;
    if (Math.abs(middle - pixels.width / 2) > pixels.width * 0.12) found.push(`does not stand in the middle: its middle is ${Math.round(middle)} of ${pixels.width}`);
  }
  return found;
}

/** The qualities a picture is tried at, best first. The first that fits the weight is kept. */
export const qualities = [86, 80, 74, 68, 62] as const;
