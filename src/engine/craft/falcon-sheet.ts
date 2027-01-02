import type { Vec3 } from '../../lib/astro/kepler';

// What was read off the author's pictures of the Falcon, and the camera that
// explains it. The size reference shows two Falcons on their wheels beside a
// person, so it gives meters. docs/craft/falcon.md tells how it was solved.
// The pictures are linked and never copied: only these readings are kept.

/** A place in the picture, in pixels from its upper left corner. */
export type Pixel = [u: number, v: number];

/**
 * https://frontierssaga.com/wp-content/uploads/2015/09/Ships-Size-Reference.jpg
 * It is 1600 by 913 pixels. X runs right, Y into the picture and Z up, in
 * meters, and the ground is at 0.
 */
export const sizeReference = {
  focus: 1199.3079,
  middle: [800, 456.5] as Pixel,
  pitch: -0.02928,
  roll: -0.00647,
  eye: 21.19466,
  // The one thing of known size: a grown person, taken as 1.8 m tall.
  person: {
    at: [-21.1, 92.2] as [x: number, y: number],
    metres: 1.8,
    feet: [526, 693.6] as Pixel,
    head: [526, 670.5] as Pixel,
  },
  /** The two Falcons: where the middle of each stands, and where her nose points. */
  right: { yaw: 3.72925, x: 19.88695, y: 73.54232 },
  left: { yaw: 4.7955, x: -49.50688, y: 106.17897 },
};
type Stand = (typeof sizeReference)['right'];
/** From the builder's origin to the wheels, and to the point each craft was turned about. */
const wheels = 3,
  pivot = 6.5;

/** Where a place in the scene falls in the picture. */
export function pictured([x, y, z]: Vec3): Pixel {
  const { focus, middle, pitch, roll, eye } = sizeReference;
  const c = Math.cos(pitch),
    s = Math.sin(pitch),
    up = z - eye,
    far = y * c + up * s;
  const a = (focus * x) / far,
    b = (focus * (up * c - y * s)) / far;
  return [middle[0] + a * Math.cos(roll) - b * Math.sin(roll), middle[1] - a * Math.sin(roll) - b * Math.cos(roll)];
}
/** A place on the model, in its own units, where it stands in the scene. */
export function standing({ yaw, x, y }: Stand, [px, py, pz]: Vec3): Vec3 {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    f = px + pivot;
  return [x + f * c - py * s, y + f * s + py * c, pz + wheels];
}

/**
 * The marks on her, port side: the place the two views agree on, in meters
 * about the builder's origin, and the readings. "star" is the same mark on
 * her starboard side. "loose" marks an edge that is an outline of something
 * round, so each view sees another point of it.
 */
export type Mark = {
  name: string;
  at: Vec3;
  right?: Pixel;
  left?: Pixel;
  star?: { right?: Pixel; left?: Pixel };
  loose?: true;
};
export const falconMarks: Mark[] = [
  { name: 'nose', at: [11.5, 0, 0.1], right: [890.8, 759.7], left: [147.7, 663.3] },
  {
    name: 'wing root',
    at: [7.85, 2.04, 0.13],
    right: [966.7, 759.7],
    left: [199.4, 652.1],
    star: { left: [144.2, 650.8] },
  },
  {
    name: 'wingtip, leading edge',
    at: [-3.45, 10.69, 0.13],
    right: [1238.2, 765.2],
    left: [355.6, 626.7],
    star: { right: [966.7, 687.6], left: [99.5, 628.4] },
  },
  {
    name: 'wingtip, trailing edge',
    at: [-7.59, 10.72, 0.22],
    right: [1286.5, 752.7],
    left: [368.5, 617.3],
    star: { right: [1009, 680.6], left: [122.3, 619] },
  },
  {
    name: 'stabilizer foot, leading edge',
    at: [-5.45, 11.1, -2.4],
    right: [1267.4, 808.6],
    left: [366.6, 650.1],
    star: { left: [106.2, 653.3] },
  },
  {
    name: 'stabilizer foot, trailing edge',
    at: [-7.45, 11.04, -2.37],
    right: [1288.9, 800],
    left: [373, 646.6],
    star: { left: [117.9, 649.6] },
  },
  { name: 'corner of the trailing edge', at: [-8.07, 8.04, 0.24], right: [1249.2, 741], left: [340, 614.8] },
  { name: 'corner of the stern', at: [-11.27, 2.63, 0.6], right: [1206, 707.4], left: [291, 607.3] },
  { name: 'canopy, fore end', at: [10.44, 0, 0.57], right: [905.3, 749.7], left: [156.7, 652.1] },
  { name: 'canopy, after end', at: [3.62, 0, 1.91], right: [998.9, 708.8], left: [195.7, 619.2] },
  { name: 'top of the spine', at: [-9.56, 0, 2.58], right: [1151.6, 671.5], left: [261.6, 588.2], loose: true },
  {
    name: 'forward wheels',
    at: [1.57, 2.13, -3],
    right: [1051.3, 798.6],
    left: [233, 675.7],
    star: { left: [179.5, 676.9] },
  },
  { name: 'after wheels', at: [-5.73, 3.67, -3], right: [1160, 785.3], left: [280.3, 657] },
  { name: 'ball turret', at: [8.46, 0, -1.34], right: [934.9, 778.9], left: [164.6, 672], loose: true },
  {
    name: 'slot in the wing',
    at: [-3.42, 7.05, 0.6],
    right: [1180.8, 741.6],
    left: [313.8, 620.2],
    star: { left: [144, 622.7] },
  },
];

/** What follows from the marks, in meters. The length runs from the nose to the lower engine. */
export const falconMeasured = {
  length: 23,
  /** From 21.5 to 24 m, as the person is 1.7 to 1.9 m tall and each reading is good to half a pixel. */
  doubt: 1.5,
  wing: 21.4,
  feet: 22.2,
  height: 5.6,
};
