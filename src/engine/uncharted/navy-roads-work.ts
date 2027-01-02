import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { spaceNavy, spaceNavyIds, type SpaceNavyId } from '../../lib/world/space-navy';
import { spaceHulls, spaceNavyGeometry } from '../space-navy/hulls';
import type { P } from '../station-kit';
import { lap, type Patrol } from './navy-patrol';
import { route, type Plan, type Route } from './navy-routes';
import { moves, navyCart, type Mover } from './navy-work';
import { booms, holds, KEEL, placed, SKID, TRACK } from './navy-roads';

// What moves about the Roads: a destroyer of the second flight on guard, four Block II
// fighters, two Mudskippers between the Kearsarge and the quay, and a car on every boom.
// A ship that is not ready yet is not there, and the cars run all the same.

/** In the frame of the band, as in `navy-patrol.ts`. */
export const roadPatrols: { ship: SpaceNavyId; patrol: Patrol }[] = [
  {
    // North of the Ring, over the harbor as it is seen from the berths. She keeps clear of the mast of the great tower.
    ship: 'decatur-ii',
    patrol: {
      middle: [3400, -900, 1300],
      leg: 2000,
      radius: 450,
      aside: [-0.6, 0.8],
      speed: 52,
      bank: 0.12,
      ships: [[-6_500, 0, 0]],
    },
  },
  {
    // Under the Roads and nearer to the Earth, well clear of the way home of the Yorktown's own fighters.
    ship: 'yellowjacket-ii',
    patrol: {
      middle: [4800, 850, -2200],
      leg: 2700,
      radius: 800,
      aside: [0.95, -0.31],
      speed: 225,
      bank: 1.1,
      ships: [
        [-4_000, 0, 0],
        [-3_962, 34, -5],
        [-3_914, -52, 9],
        [-3_876, -86, 4],
      ],
    },
  },
];
/** The number of the destroyer on guard. */
export const GUARD = '92';

const north = Math.PI / 2;
const her = holds.find(({ ship }) => ship === 'tarawa-ii')!,
  part = spaceNavy['tarawa-ii'].metres / 240;
/** The landing spot on the Kearsarge: metres forward of her middle, and to port. */
export const DECK_SPOT = [29 * part, 8 * part] as const;
/** How high her deck is there. It is measured on her hull, so it is right whatever she looks like. */
export function deckUnder(hull: BufferGeometry, [x, y]: readonly [number, number]) {
  const ray = new Raycaster(new Vector3(x, y, 1000), new Vector3(0, 0, -1)),
    mesh = new Mesh(hull, new MeshBasicMaterial({ side: DoubleSide }));
  return ray.intersectObject(mesh)[0]?.point.z ?? 0;
}
/**
 * The old Tarawa lies right over her, so a lander slides out to the west under the old
 * ships, climbs between the channel and the Tarawa, and crosses over everything.
 */
export function crossing(deck: number): Plan {
  const spot = placed(her, [...DECK_SPOT, deck]),
    aside: [number, number] = [-400, spot[1]],
    low = spot[2] + 36,
    towards = Math.atan2(SKID[1] - aside[1], SKID[0] - aside[0]);
  const over = (share: number, z: number): P => [
    aside[0] + (SKID[0] - aside[0]) * share,
    aside[1] + (SKID[1] - aside[1]) * share,
    z,
  ];
  return {
    speed: 52,
    stops: [
      { at: spot, nose: north, wait: 20 },
      { at: [spot[0], spot[1], low], nose: north, turn: 16, speed: 9 },
      { at: over(0, low), nose: north, turn: 50, speed: 16 },
      { at: over(0, 440), nose: towards, turn: 60, speed: 20 },
      { at: over(0.5, 440), nose: towards },
      { at: over(1, 440), nose: towards, turn: 50, speed: 14 },
      { at: SKID, nose: towards, wait: 22 },
      { at: over(1, 520), nose: towards + Math.PI, turn: 50, speed: 14 },
      { at: over(0.5, 520), nose: towards + Math.PI },
      { at: over(0, 520), nose: towards + Math.PI, turn: 60, speed: 20 },
      { at: over(0, low + 14), nose: north, turn: 50, speed: 16 },
      { at: [spot[0], spot[1], low + 14], nose: north, turn: 16, speed: 9 },
    ],
  };
}
let sky: Route | undefined;
/** The way of the landers. It is made with their shape, ahead of the first picture, because her deck has to be measured. */
export function ferry() {
  if (sky) return sky;
  const hull = spaceNavyGeometry('tarawa-ii', 'flight');
  sky = route(crossing(deckUnder(hull, DECK_SPOT)));
  hull.dispose();
  return sky;
}

/** A car goes out along its boom, stops where the arms are, and comes back with her other end first. */
const shuttle = (boom: number): Plan => {
  const { x, z, end } = booms[boom],
    at = (y: number): P => [x, y, z + TRACK];
  const calls = [...new Set(holds.filter((h) => h.boom === boom).map((h) => h.at[1]))]
    .filter((y) => y > end + 120)
    .sort((a, b) => b - a);
  const out = [...calls.map((y) => ({ at: at(y), wait: 8 })), { at: at(end + 84), wait: 14 }];
  return {
    speed: 15,
    stops: [{ at: at(KEEL - 110), wait: 12 }, ...out, ...out.slice(0, -1).reverse()].map((stop) => ({
      ...stop,
      nose: -north,
    })),
  };
};
export const shuttles = booms.map((_, i) => route(shuttle(i)));

/** Two landers, as far from each other as they can be. */
export const LANDERS = 2;

/** What moves about the Roads when these ships are ready: a shape, and everyone who has it. */
export function roadSquads(ships: readonly SpaceNavyId[] = spaceNavyIds) {
  const squads: { name: string; build: () => BufferGeometry; movers: Mover[] }[] = [];
  for (const { ship, patrol } of roadPatrols) {
    if (!ships.includes(ship)) continue;
    const { far } = spaceHulls[ship];
    squads.push({
      name: `Navy/${ship} on patrol`,
      build: () => far?.() ?? spaceNavyGeometry(ship, 'flight', GUARD),
      movers: patrol.ships.map((one) => (seconds, { spot, turn, burn }, n) => {
        lap(patrol, one, seconds, spot, turn, n);
        burn.setX(n, 1);
      }),
    });
  }
  if (ships.includes('mudskipper') && ships.includes('tarawa-ii'))
    squads.push({
      name: 'Navy/mudskipper',
      build: () => {
        ferry();
        return spaceHulls.mudskipper.far!();
      },
      movers: Array.from({ length: LANDERS }, (_, i): Mover => {
        let go: Mover | undefined;
        return (seconds, places, n) => {
          go ??= moves(ferry(), 40 + (i * ferry().seconds) / LANDERS);
          go(seconds, places, n);
        };
      }),
    });
  squads.push({ name: 'Navy/car', build: navyCart, movers: shuttles.map((way, i) => moves(way, 30 + 47 * i)) });
  return squads;
}
