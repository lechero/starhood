import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { claw, drive, edge, feathers, fin, lay, marks, night, plate, seats, shells, slate, spine, spot, violet, yard } from './black-kit'; // prettier-ignore
import { spec } from './beak.data';

// Beak, the stealth frigate: a slim dagger, and the small sister of Noir
// Navio. The same two shells close over a groove, and the same claws and spines
// are there, no longer than a fighter. She has one tall fin. Metres from the
// bow, and one metre is 1.33 hull units.
const METRES = 300;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(3.6, [
  [0, 0.5, -1, 1.4, 0, 0.5, 1],
  [30, 4, -5, 8, 0, 4.4, 5],
  [70, 9, -9, 15, 0, 9, 8.4],
  [120, 14, -12.5, 22, 0, 14, 11.4],
  [170, 18, -15, 28, 0, 19, 14],
  [212, 24, -16.4, 34, 0, 28.6, 16],
  [250, 25.5, -16.4, 35, 0, 30, 16.4],
  [284, 20, -14, 27, 0, 21.5, 14],
]);
const arm = claw([
  [158, 18, 27, 0, 3.4, -3.6],
  [196, 27, 37.4, 0, 5.4, -5.8],
  [232, 33, 42.5, 0, 5.6, -6.2],
  [262, 34.5, 41.8, 0.4, 4.4, -4.8],
  [284, 34, 38.6, 0.6, 2.8, -2.8],
  [297, 32.6, 34, 0.8, 1.3, 0.2],
]);

/** The spines of one side: root, bend and tip, and half the height at the root. */
const spines: [root: Vec3, bend: Vec3, tip: Vec3, r: number][] = [
  [[226, 40, 2], [262, 43, 6], [300, 40.6, 7.6], 2.5],
  [[222, 39.6, -2.4], [258, 42.4, -8], [294, 38, -11], 2.4],
  [[250, 24, 14], [274, 29, 19], [298, 27, 20], 2.4],
  [[256, 20, -13], [278, 25, -17], [296, 24, -18], 2.2],
];

export function geometry() {
  const h = yard(METRES);
  lay(h, body, { step: 14, tint: (face) => (face === 6 ? slate : night) });
  lay(h, arm, { step: 7 });

  // Plates laid in steps from bow to stern.
  feathers(h, body, [1, 5], { seed: 'beak-flank', from: 26, to: 282, long: 25, wide: 7, lift: 0.7 });
  feathers(h, body, [0, 6], { seed: 'beak-deck', from: 34, to: 280, long: 24, wide: 7.4, lift: 0.55 });
  feathers(h, arm, [1, 2, 3], { seed: 'beak-claw', from: 176, to: 292, long: 19, wide: 5, lift: 0.6 });
  marks(h, body, [0, 1, 5, 6], {
    seed: 'beak-marks',
    from: 60,
    to: 276,
    count: 26,
    over: 0.9,
    mounts: spec.mounts,
    size: 0.34,
  });

  edge(h, body, 2, [2, 282], 1);
  edge(h, body, 5, [2, 282], 1.2);
  edge(h, body, 6, [20, 282], 0.8);
  edge(h, body, 1, [20, 282], 0.8);
  edge(h, arm, 2, [166, 296], 1.4, 8);
  edge(h, arm, 5, [238, 296], 1, 8);

  for (const [root, bend, tip, r] of spines) spine(h, [root, bend, tip], r, 10);

  // The bridge is a shallow ridge behind the point. It stands on the hull as a
  // piece of its own, because in the story it is shot away.
  const bridge = spot(h, 62, 0, 7.8, [0.07, 0, 1]);
  plate(h, bridge, [[21, 0.6], [10, 3.8], [-12, 5], [-23, 0], [-12, -5], [10, -3.8], [21, -0.6]], [-3, 2.2], night, { cut: 0.6 }); // prettier-ignore
  plate(h, bridge, [[11, 0.5], [4, 2.2], [-10, 2.8], [-17, 0], [-10, -2.8], [4, -2.2], [11, -0.5]], [1.6, 3.5], slate, { cut: 0.5 }); // prettier-ignore

  // The fin, on a long foot between the two missile pods.
  plate(h, spot(h, 246, 0, 16.2), [[42, 0.6], [22, 2.6], [-30, 2.6], [-38, 0], [-30, -2.6], [22, -2.6], [42, -0.6]], [-3, 2], slate, { cut: 0.6 }); // prettier-ignore
  fin(h, [214, 282, 0, 17], [274, 297, 0, 41], 3.6);

  // Two drives close together. The reactor lies right behind them.
  drive(h, 293, 8.6, 1.4, 16, 11, violet);
  plate(h, spot(h, 287, 0, 9.4), [[4, 20], [-5, 18], [-10, 8], [-7, 0], [-10, -8], [-5, -18], [4, -20]], [-1.6, 0.6], slate, { cut: 0.5 }); // prettier-ignore
  for (const side of sides)
    plate(h, spot(h, 286, side * 20, 0, [0, side, 0]), [[5, 4], [-6, 3], [-9, 0], [-6, -3], [5, -4]], [-6, 1], slate, { cut: 0.4 }); // prettier-ignore

  seats(h, spec.mounts);
  return h.b.geometry();
}
