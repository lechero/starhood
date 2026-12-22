// Coordinates in the Explorer keel frame. The two forward tubes on each
// side face +X, the aft tube faces -X. The four dorsal cells point up.
const sides = [-1, 1];
export const tubes = sides.flatMap((side) => [
  { x: -32, y: side * 31, z: 2.8, side },
  { x: -32, y: side * 31, z: -2.8, side },
  { x: -116.5, y: side * 24.7, z: 0, side },
]);
export const cells = sides.flatMap((side) => sides.map((row) => ({ x: 57 + row * 3.1, y: side * 3, z: 13.24, side })));

export const tubeLip = 1.4;
export const tubeRadius = 0.99;
export const cellRadius = 1.71;
