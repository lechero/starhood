import type { Vec3 } from '../../lib/astro/kepler';
import { claw, drive, edge, feathers, fin, ice, lay, marks, night, plate, seats, shells, slate, spine, spot, tier, yard } from './black-kit'; // prettier-ignore
import { spec } from './corvus.data';

// Corvus, the stealth corvette: an arrowhead on a flat belly. Her wings grow
// out of the groove between the two shells and are thick at the root, where
// the missile pods stand. Metres from the bow, and one metre is half a unit.
const METRES = 800;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(7, [
  [0, 1.6, -3, 4, -2, 1.2, 1],
  [80, 17, -14, 27, -2, 12, 13],
  [200, 42, -28, 56, -2, 30, 27],
  [340, 62, -40, 84, -2, 47, 39],
  [480, 74, -46, 100, -2, 57, 47],
  [600, 76, -47, 102, -2, 59, 49],
  [700, 66, -42, 88, -2, 51, 44],
  [752, 56, -36, 74, -2, 43, 37],
]);
/** The swept wing. Its inner edge runs out to the tip, so a notch opens beside the drives. */
const wing = claw([
  [196, 30, 50, -4, 3, -10],
  [300, 48, 74, -4, 11, -16],
  [400, 60, 95, -4, 17, -21],
  [520, 70, 132, -4, 22, -25],
  [640, 82, 160, -4, 22, -24],
  [740, 114, 165, -4, 12, -15],
  [800, 161, 164, -4, -3, -5],
]);
/** The ridge along her back, between the fins. */
const ridge = tier([
  [446, 7, 4, 44, 48],
  [500, 27, 16, 44, 62],
  [670, 30, 18, 44, 66],
  [756, 15, 7, 34, 52],
]);

/** The spines of one side: root, bend and tip, and half the height at the root. */
const spines: [root: Vec3, bend: Vec3, tip: Vec3, r: number][] = [
  [[676, 92, 6], [740, 108, 16], [796, 114, 20], 6],
  [[684, 84, -20], [740, 98, -32], [788, 100, -37], 6],
  [[700, 50, 38], [752, 60, 50], [794, 61, 53], 5],
];

export function geometry() {
  const h = yard(METRES);
  lay(h, body, { step: 26, tint: (face) => (face === 6 || face === 0 ? slate : night) });
  lay(h, wing, { step: 20 });
  lay(h, ridge, { step: 40 });

  // Under the wings and the ridge there is nothing to lay a plate on.
  const covered = (s: number, y: number, z: number) => (s > 500 && y < 24 && z > 40) || (s > 330 && s < 690 && y > 76 && z > -14 && z < 14); // prettier-ignore
  feathers(h, body, [1, 5], { seed: 'corvus-flank', from: 60, to: 746, long: 50, wide: 15, lift: 1.4, skip: covered });
  feathers(h, body, [0, 6], { seed: 'corvus-deck', from: 76, to: 746, long: 52, wide: 16, lift: 1.1, skip: covered });
  feathers(h, wing, [0, 1, 2, 3], { seed: 'corvus-wing', from: 230, to: 784, long: 44, wide: 13, lift: 1.3 });
  feathers(h, ridge, [0, 1], { seed: 'corvus-ridge', from: 500, to: 750, long: 40, wide: 11, lift: 1 });
  marks(h, body, [0, 1, 5, 6], { seed: 'corvus-marks', from: 90, to: 730, count: 56, over: 1.7, mounts: spec.mounts, size: 0.7, skip: covered }); // prettier-ignore
  marks(h, wing, [0, 1, 2, 3], {
    seed: 'corvus-wing-marks',
    from: 330,
    to: 720,
    count: 24,
    over: 1.6,
    mounts: spec.mounts,
    size: 0.7,
  });

  edge(h, body, 2, [4, 700], 2.2);
  edge(h, body, 5, [4, 700], 2.4);
  edge(h, body, 6, [30, 750], 1.8);
  edge(h, body, 1, [30, 750], 1.8);
  edge(h, wing, 2, [204, 798], 3.4, 20);
  edge(h, wing, 5, [692, 798], 2.6, 14);
  edge(h, ridge, 1, [446, 756], 1.6);

  // Two fins that lean apart, each on a foot of its own.
  fin(h, [596, 736, 42, 44], [742, 790, 66, 107], 8);
  // A low cover on the ridge marks the bridge below it.
  const crown = spot(h, 566, 0, 63.6);
  plate(h, crown, [[36, 4], [18, 10], [-30, 10], [-50, 0], [-30, -10], [18, -10], [36, -4]], [-3, 4], night, { cut: 1.1 }); // prettier-ignore
  plate(h, crown, [[18, 2], [8, 5.4], [-22, 5.4], [-34, 0], [-22, -5.4], [8, -5.4], [18, -2]], [3, 7], slate, { cut: 0.9 }); // prettier-ignore

  for (const [root, bend, tip, r] of spines) spine(h, [root, bend, tip], r);

  // Three drives. The middle one is the first to go dark when she hides.
  drive(h, 774, 0, 2, 42, 38, ice);
  drive(h, 770, 45, -2, 32, 30, ice);
  plate(h, spot(h, 760, 0, 30), [[10, 46], [-12, 42], [-24, 20], [-14, 0], [-24, -20], [-12, -42], [10, -46]], [-5, 1], slate, { cut: 1.2 }); // prettier-ignore

  seats(h, spec.mounts);
  return h.b.geometry();
}
