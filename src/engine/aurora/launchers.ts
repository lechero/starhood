import type { Vec3 } from '../../lib/astro/kepler';
import { slot } from './airframes';
import { fixtures, placed, stationX, units } from './canon';
import { breadth, plating } from './frames';
import { surface } from './profile';

// Brown draws the torpedo tubes as flush doors: two stacked on each shoulder
// of the aft ramp, and one low on each quarter. A bore runs level along the
// keel and breaks the plating at a slant, so each door is a long oval.
const sides = [-1, 1];
// Starhood's 11.5 m round sets the bore. The drawn doors are about 7 m wide.
export const tubeRadius = 0.99;
// Room behind the door for a whole round and its rammer.
export const boreDepth = 5.7;
type Bore = { y: number; z: number; aft: boolean };
// The station where a line along a bore meets the plating. A forward bore
// leaves the rising ramp, an aft one the narrowing quarter.
export function boreStation(aft: boolean, y: number, z: number) {
  let [inside, outside] = aft ? [-90, -112] : [-34, -4];
  for (let i = 0; i < 40; i++) {
    const x = (inside + outside) / 2;
    if (aft ? breadth(x, z) > Math.abs(y) : plating(x, y) > z) inside = x;
    else outside = x;
  }
  return (inside + outside) / 2;
}
const { forwardTorpedoDoors: ramp, aftTorpedoDoor: quarter } = fixtures;
// The model's ramp shoulder is lower than the drawn one at the drawn
// stations. Keep the drawn height and offset, which is what the fore view
// shows, and let the bore meet our plating where it will.
const forward = ramp.heights.map((height) => {
  const y = units(ramp.offCentre), z = units(height);
  return { x: boreStation(false, y, z), y, z };
});
const stern = (() => {
  const x = stationX(quarter.fromBow), z = units(quarter.height);
  return { x, y: breadth(x, z), z };
})();
// Lower door, upper door, then the aft door of each side. A tube is named
// by the point where its axis meets the plating: the centre of its door.
export const tubes = sides.flatMap((side) => [
  ...forward.map(({ x, y, z }) => ({ x, y: side * y, z, side, aft: false })),
  { x: stern.x, y: side * stern.y, z: stern.z, side, aft: true },
]);
export type Tube = (typeof tubes)[number];
// A ring about the bore axis, carried along the bore to the plating: the
// lip of the door at the bore radius.
export function tubeMouth({ y, z, aft }: Bore, radius = tubeRadius, steps = 24) {
  return Array.from({ length: steps + 1 }, (_, i): Vec3 => {
    const a = (i * 2 * Math.PI) / steps,
      v = y + radius * Math.cos(a),
      w = z + radius * Math.sin(a);
    return [boreStation(aft, v, w), v, w];
  });
}
// Outward normal of the plating at the door.
export function tubeNormal({ x, y, z, side, aft }: Tube): Vec3 {
  const e = 0.5;
  const n: Vec3 = aft
    ? [-(breadth(x + e, z) - breadth(x - e, z)) / (2 * e), side, (-side * (breadth(x, z + e) - breadth(x, z - e))) / (2 * e)]
    : [-(plating(x + e, y) - plating(x - e, y)) / (2 * e), -(plating(x, y + e) - plating(x, y - e)) / (2 * e), 1];
  const length = Math.hypot(...n);
  return [n[0] / length, n[1] / length, n[2] / length];
}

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
