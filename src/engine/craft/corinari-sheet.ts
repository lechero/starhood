import type { Vec3 } from '../../lib/astro/kepler';
import type { Sheet } from './hulls/eagle-kit';

// What was read off the author's drawing of the Corinari fighter, and the two
// cameras that explain it. He shows her twice, from above and from below, and
// never square from a side. docs/craft/corinari.md tells how it was solved.
// The drawing is linked and never copied: only these readings are kept.
// https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg

/** A place in the drawing, in pixels from its upper left corner. It is 1920 by 1280. */
export type Pixel = [u: number, v: number];

/**
 * Places on her are in thousandths of the half-span at the front corner of a
 * wingtip: s aft from the nose, y to port and z up. The drawing has no scale.
 * The flat of her belly is level.
 */
export type Camera = {
  /** The rows look right, up and towards the eye. */
  turn: [Vec3, Vec3, Vec3];
  shift: [number, number];
  /** Pixels to a half-span, and how much nearer things grow. */
  scale: number;
  near: number;
  middle: Pixel;
};
export const views = {
  /** From ahead, to starboard and 22° above her. */
  above: {
    turn: [
      [0.50583, 0.86156, -0.04307],
      [-0.30573, 0.22574, 0.92497],
      [0.80664, -0.45471, 0.37759],
    ],
    shift: [0.65847, -0.25516],
    scale: 718.495,
    near: 0.5717,
    middle: [560, 720],
  },
  /** From ahead, to port and 13° below her. */
  below: {
    turn: [
      [-0.27958, 0.83956, 0.46581],
      [0.38571, -0.34608, 0.85525],
      [0.87924, 0.41878, -0.22707],
    ],
    shift: [-0.4039, 0.40904],
    scale: 775.427,
    near: 0.67894,
    middle: [1370, 480],
  },
} satisfies Record<string, Camera>;

/** Where a place on her falls in the drawing. */
export function drawn({ turn, shift, scale, near, middle }: Camera, [s, y, z]: Vec3): Pixel {
  const [right, up, toward] = turn.map((row) => (-row[0] * s + row[1] * y + row[2] * z) / 1000);
  const size = scale / (1 - near * toward);
  return [middle[0] + size * (right + shift[0]), middle[1] - size * (up + shift[1])];
}

/** The frame of the builder: one unit is 125 thousandths, and the origin lies over the weapons bays. */
export const corinariFrame: Sheet = { unit: 0.008, nose: 4.64, rise: 43 };

/**
 * The marks on her, port side: the place that explains the readings best, and
 * the readings. "star" is the same mark on her starboard side. "loose" is one
 * the two views do not agree on, or one that the model moves on purpose.
 */
export type Mark = {
  name: string;
  at: Vec3;
  above?: Pixel;
  below?: Pixel;
  star?: { above?: Pixel; below?: Pixel };
  loose?: boolean;
};
export const corinariMarks: Mark[] = [
  { name: 'nose', at: [0, 0, 0], above: [1036, 902], below: [1062, 168] },
  { name: 'keel, first corner', at: [95, 0, -22], below: [1082, 221] },
  { name: 'keel, second corner', at: [146, 0, -39], below: [1092, 253] },
  { name: 'canopy, fore end', at: [144, 0, 77], above: [957, 815], below: [1131, 181] },
  { name: 'canopy, first bow', at: [255, 0, 149], above: [906, 746] },
  { name: 'canopy, second bow', at: [299, 0, 159], above: [886, 731] },
  { name: 'canopy, third bow', at: [334, 0, 164], above: [870, 721] },
  {
    name: 'wing root, leading edge',
    at: [447, 273, 77],
    above: [923, 704],
    star: { above: [689, 808] },
  },
  {
    name: 'wingtip, front corner',
    at: [983, 1000, -128],
    above: [1000, 659],
    below: [1759, 737],
    star: { above: [147, 893], below: [946, 390] },
  },
  {
    name: 'wingtip, rear corner',
    at: [1270, 1111, -171],
    above: [951, 636],
    below: [1817, 852],
    star: { above: [83, 833], below: [970, 409] },
    loose: true,
  },
  { name: 'wing root, trailing edge', at: [1268, 352, 109], star: { above: [418, 648] } },
  {
    name: 'fin, foot of the leading edge',
    at: [939, 664, -27],
    above: [886, 632],
    star: { above: [331, 826] },
  },
  {
    name: 'fin, top of the leading edge',
    at: [1030, 789, 184],
    above: [909, 549],
    below: [1727, 542],
  },
  {
    name: 'fin, top of the trailing edge',
    at: [1252, 856, 201],
    above: [872, 534],
    below: [1745, 577],
    star: { above: [152, 641] },
  },
  {
    name: 'intake, inner corner on the wing',
    at: [633, 381, 46],
    above: [882, 683],
    below: [1455, 423],
    star: { above: [586, 783] },
  },
  {
    name: 'intake, outer corner on the wing',
    at: [701, 607, -8],
    above: [948, 673],
    below: [1568, 524],
    star: { above: [404, 832] },
  },
  {
    name: 'belly, fore corner of the flat',
    at: [420, 197, -4],
    below: [1297, 350],
    star: { below: [1088, 312] },
    loose: true,
  },
  {
    name: 'belly, after corner of the flat',
    at: [1024, 234, -15],
    below: [1413, 505],
    star: { below: [1216, 456] },
  },
  { name: 'belly, top of its side', at: [1024, 253, 62], below: [1432, 490] },
  {
    name: 'crest, fore corner',
    at: [502, 61, 168],
    above: [829, 687],
    star: { above: [768, 689] },
  },
  { name: 'crest, foot', at: [490, 128, 157], star: { above: [742, 712] } },
];
