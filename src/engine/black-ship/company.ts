import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import type { BlackShipHull } from '../black-ship-fleet';
import type { Pose } from '../new-species/spec';
import { formations } from './formations';

// Ships of this fleet that a page can show beside another one, or inside her,
// at true scale. All places are metres from the middle of the host: ahead, to
// port and up. The viewer draws them when somebody presses the button.
export type Guest = {
  hull: BlackShipHull;
  at: Vec3;
  /** Degrees her nose is turned from the bow of the host toward port. */
  turn?: number;
  /** A whole formation: each ship's place from `at`. Without it she is alone. */
  copies?: readonly Vec3[] | (() => readonly Vec3[]);
  /** Her guns and other parts are taken off. */
  stripped?: true;
};
export type Company = {
  /** The words on the button. */
  label: string;
  guests: readonly Guest[];
  /** A close look. Without it the camera steps back to hold them all. */
  pose?: Pose;
};

/** Every ship of a row, in metres from the middle of the host. */
export const places = ({ at, copies = [[0, 0, 0]] }: Guest): Vec3[] =>
  (typeof copies === 'function' ? copies() : copies).map(([x, y, z]) => [at[0] + x, at[1] + y, at[2] + z]);

/** Two hundred pods with the one that the page is about, and room for each to turn away. */
function swarm() {
  const roll = random('The swarm at Wood Shaft'),
    reach = [170, 95, 60],
    room = [22, 12, 12];
  const all: Vec3[] = [[0, 0, 0]];
  while (all.length < 200) {
    const way = reach.map(() => 2 * roll() - 1);
    if (Math.hypot(...way) > 1) continue;
    const at = way.map((v, i) => v * reach[i]) as Vec3;
    if (all.every((other) => room.some((gap, i) => Math.abs(at[i] - other[i]) > gap))) all.push(at);
  }
  return all.slice(1);
}

/** Raptors behind the one that the page is about. */
const flight = (label: string, [, ...copies]: readonly Vec3[]): Company => ({
  label,
  guests: [{ hull: 'tbs-raptor', at: [0, 0, 0], copies }],
});

export const company: Partial<Record<BlackShipHull, readonly Company[]>> = {
  // The middle mouth on her port side, over the Raptors on its floor.
  'tbs-exalted-virtue': [
    {
      label: 'In the hangar',
      guests: [
        { hull: 'tbs-royal-favor', at: [-838, 457, -20], turn: 90 },
        { hull: 'tbs-compost-hauler', at: [-778, 474, -18], turn: 90 },
      ],
      pose: [-112.4, 66, -2, 1.15, 1.5, 46],
    },
  ],
  'tbs-beak': [
    {
      label: 'The pack of three',
      guests: [
        {
          hull: 'tbs-beak',
          at: [0, 0, 0],
          copies: [
            [-190, 135, 28],
            [-250, -140, -34],
          ],
        },
      ],
    },
  ],
  'tbs-raptor': [
    flight('Squadron of five', formations.squadron),
    flight('Wedge of 20', formations.wedge),
    flight('Wing of 80', formations.wing),
    flight('Talon of 240', formations.talon),
  ],
  // Noir Navio lies in the clamps of the long cut and a black frigate in the upper
  // small berth. The berths are 212 by 106 m, too small for the corvette of 800 m,
  // so she is moored outside, stripped, under the lip of the cut.
  'tbs-asteroid-station': [
    {
      label: 'In the dock',
      guests: [
        { hull: 'tbs-noir-navio', at: [134, 270, -18] },
        { hull: 'tbs-beak', at: [-944, 400, 140], turn: 90 },
        { hull: 'tbs-cayston-corvette', at: [-520, 780, -420], stripped: true },
      ],
      pose: [0, 60, -8, 1.62, 1.32, 430],
    },
  ],
  // Over the clamps of the long arm, her bow to open space. She touches nothing.
  'tbs-wood-shaft': [
    {
      label: 'Noir Navio in dock',
      guests: [{ hull: 'tbs-noir-navio', at: [3000, 460, 0] }],
      pose: [140, 16, 0, 1.15, 1.05, 300],
    },
  ],
  // One shuttle to one tank. She drops it from less than two meters up.
  'tbs-mantis': [{ label: 'Under a shuttle', guests: [{ hull: 'tbs-d22', at: [0, 0, 6.6] }] }],
  'tbs-d22': [{ label: 'With a tank', guests: [{ hull: 'tbs-mantis', at: [0, 0, -6.6] }] }],
  'tbs-drazzan-pod': [
    {
      label: 'The swarm',
      guests: [{ hull: 'tbs-drazzan-pod', at: [0, 0, 0], copies: swarm }],
    },
  ],
};
