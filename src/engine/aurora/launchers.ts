import { surface } from './profile';

// Coordinates in the Explorer keel frame. Two forward tubes a side fire
// +X from the shoulders of the aft ramp, and one aft tube a side fires -X
// from the quarter above the outer drive. The four dorsal cells point up.
const sides = [-1, 1];
// A forward tube lies level, so its mouth stands clear of the ramp where
// the plating has fallen away below it.
const forward = [16.5, 21.5].map((y) => ({ x: -17, y, z: surface(-20.5, y) }));
export const tubes = sides.flatMap((side) => [
  ...forward.map(({ x, y, z }) => ({ x, y: side * y, z, side, aft: false })),
  { x: -110.6, y: side * 22.5, z: 6.2, side, aft: true },
]);
// The missile doors of the dorsal sheet: one launcher of four cells.
export const cellRadius = 1.15;
export const cells = sides.flatMap((side) =>
  sides.map((row) => {
    const x = 67.4 + row * 1.84;
    return { x, y: side * 1.2, z: surface(x, 1.2) + 0.34, side };
  }),
);
// Bow accelerators, a Starhood refit the drawings do not show: one a side
// under a flush cap on the dorsal bow plating.
export const plasmaPorts = sides.map((side) => ({ x: 106.5, y: side * 6, z: surface(106.5, 6) + 0.45, side }));

export const tubeLip = 1.4;
export const tubeRadius = 0.99;
