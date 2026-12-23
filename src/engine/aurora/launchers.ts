import { slot } from './airframes';
import { fixtures, placed, units } from './canon';
import { surface } from './profile';

// Brown's four forward tubes and two aft tubes sit on the lateral
// shoulders. Allow for the inboard edge of the bore on the falling ramp.
const sides = [-1, 1];
export const tubeLip = 1.4;
export const tubeRadius = 0.99;
const forward = [16.5, 21.5].map((y) => {
  const x = placed(fixtures.forwardTorpedoDoors).x;
  return { x, y, z: surface(x, y - 1) + 1.7 };
});
export const tubes = sides.flatMap((side) => [
  ...forward.map(({ x, y, z }) => ({ x, y: side * y, z, side, aft: false })),
  { x: -110.6, y: side * 22.5, z: 6.2, side, aft: true },
]);

// Keep the drawn quad between the recovery lifts. Starhood adds two more
// quads ahead of the citadel, inside the missile deck and clear of the lanes.
export const cellRadius = 1.15;
export const cellOffset = { x: 1.84, y: 1.2 };
export const missileBanks = [
  placed(fixtures.missileDoors),
  ...sides.map((side) => ({ x: 85, y: side * 3.2 })),
];
export const cells = missileBanks.flatMap((bank, index) =>
  sides.flatMap((hinge) =>
    sides.map((row) => {
      const x = bank.x + row * cellOffset.x;
      const y = bank.y + hinge * cellOffset.y;
      // A level sill stands above the high inboard corner of each cell.
      const z = surface(x - cellRadius, Math.abs(y) - cellRadius) + 0.24;
      return { x, y, z, side: Math.sign(y), hinge, bank: index };
    }),
  ),
);

// Starhood refit. Both the static and working turrets pivot on the same
// turntable. The firing origin is at the forward end of the accelerator.
export const plasmaFoot = 2.23;
export const plasmaReach = 4.65;
export const plasmaPorts = sides.map((side) => {
  const pivot = 103;
  // Keep the whole turntable four metres inboard of the inner launch
  // lane. Live fighters start banking as they pass the gun after release.
  const y = side * (slot.inner - plasmaFoot - units(4));
  return { x: pivot + plasmaReach, pivot, y, z: surface(pivot, y) + 2.4, side };
});
