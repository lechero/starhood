import { Vector3 } from 'three';
import type { PointShipId } from '../../lib/world/point-ships';
import { lagrangePoint } from '../../lib/flight/lagrange';
import { designFor, hasModule, type Design, type Port } from '../../lib/flight/ship-stations';
import { roll } from '../../lib/uncharted/types';
import type { P } from '../station-kit';
import { route, type Route, type Stop } from './navy-routes';

// Who flies round a way station at a balance point, and where. It follows from
// what the station is there for: tankers go to the tanks, and a tug with an old
// hull behind it goes to the works. The Still Watch flies round all of them.
//
// Metres and seconds, in the frame of the station: whoever is moored lies at the
// middle with her bow along +x, the station goes off along +y, and z is up.

export interface Flyer {
  /** A ship of the balance points, or an old hull with nobody in it. */
  ship: PointShipId | 'tow';
  /** Seconds behind the first, and how far to port of her track and above it. */
  behind: number;
  port: number;
  up: number;
}
export interface Round {
  name: string;
  way: Route;
  /** Where in her round she is when the clock says nothing. */
  from: number;
  flyers: Flyer[];
}

/** How far a station reaches to either side, and how far out, in metres. Measured from the models. */
export const extent: Partial<Record<Design, [wide: number, top: number]>> = {
  bunker: [780, 2700],
  roadstead: [1220, 3350],
  torus: [1240, 3900],
  terminal: [1310, 2050],
  deepwatch: [570, 3060],
  relay: [1030, 1560],
  research: [560, 1560],
  collider: [1060, 3350],
  shiplot: [1220, 3110],
  raft: [910, 2400],
  rescue: [910, 1560],
  freeyard: [1330, 3850],
  hullworks: [1530, 3030],
  foundry: [1330, 3350],
  helios: [1020, 3650],
  habitat: [1190, 1600],
  mothballs: [1130, 3850],
  sunfarm: [810, 3360],
};
// Where a visitor looks from, until somebody turns her head: past her own bow from above, out over the
// drop on her starboard side. The lanes near by are laid out in that view, so that there is something in it.
const EYE = new Vector3(-200, -328, 355),
  AHEAD = EYE.clone().negate().normalize(),
  ASIDE = new Vector3().crossVectors(AHEAD, new Vector3(0, 0, 1)).normalize(),
  ABOVE = new Vector3().crossVectors(ASIDE, AHEAD);
/** So far ahead of the eye, so high above the middle of the view, and so far to its right. */
const seen = (ahead: number, above: number, aside: number): P =>
  EYE.clone().addScaledVector(AHEAD, ahead).addScaledVector(ABOVE, above).addScaledVector(ASIDE, aside).toArray();
const one = (ship: Flyer['ship'], behind = 0, port = 0, up = 0): Flyer => ({ ship, behind, port, up });
const SOUTH = -Math.PI / 2,
  WEST = Math.PI;

/** The whole timetable of one station. */
export function pointRounds(port: Port): Round[] {
  if (port.slot === null || !lagrangePoint(port.id)) return [];
  const design = designFor(port),
    [wide, top] = extent[design] ?? [1530, 3900],
    X = wide + 380;
  const rounds: Round[] = [];
  const add = (name: string, plan: Parameters<typeof route>[0], flyers: Flyer[]) => {
    const way = route(plan);
    rounds.push({ name, way, flyers, from: way.seconds * roll('round', port.id, port.slot!, name) });
  };
  const watched = hasModule(port, 'watchhouse'),
    wild = port.id.startsWith('sun-jupiter');

  const beat = (name: string, speed: number, bank: number, legs: [P, P, P, P], flyers: Flyer[]) => {
    const wide = Math.min(
      new Vector3(...legs[1]).distanceTo(new Vector3(...legs[2])),
      new Vector3(...legs[3]).distanceTo(new Vector3(...legs[0])),
    );
    add(name, { speed, bank, stops: legs.map((at) => ({ at, turn: 0.49 * wide })) }, flyers);
  };
  // The fighters come by right under her, and go back far below.
  const wing = [
    one('whistle'),
    one('whistle', 0.24, 27, -4),
    one('whistle', 0.24, -27, 4),
    one('whistle', 0.48, 54, -9),
  ];
  beat(
    'fighters',
    150,
    1.02,
    [seen(560, -140, -1100), seen(560, -140, 1300), seen(1900, -420, 1300), seen(1900, -420, -1100)],
    wing.slice(0, watched ? 4 : 2),
  );
  // The heavy ones overtake her to starboard and go off into the distance.
  if (watched || wild)
    beat(
      'heavy fighters',
      125,
      0.85,
      [seen(-900, 60, 400), seen(2600, 60, 400), seen(2600, 200, 1900), seen(-900, 200, 1900)],
      [one('truncheon'), one('truncheon', 0.5, -46, 6)],
    );
  // A cutter on her beat, beyond the lower arm, and half a round behind her somebody useful.
  const cutter: [P, P, P, P] = [
    seen(1150, -190, -900),
    seen(1150, -190, 1200),
    seen(3000, -300, 1200),
    seen(3000, -300, -900),
  ];
  beat('beat', 34, 0.16, cutter, [
    one('constable'),
    one(design === 'rescue' || design === 'raft' ? 'matron' : 'turnkey', 140),
  ]);
  if (wild || port.slot === 0)
    beat(
      'corvette',
      26,
      0.07,
      [
        [200, 500, -1500],
        [1300, 500, -1500],
        [1300, 900, -1750],
        [200, 900, -1750],
      ],
      [one('bailiff')],
    );

  // The boats of the place take the lanes that the harbor boats of a port have, close by.
  beat(
    'boats',
    17,
    0.12,
    [
      [500, -760, 300],
      [500, 240, 300],
      [500, 240, -420],
      [500, -760, -420],
    ],
    [one(design === 'rescue' || design === 'raft' ? 'turnkey' : 'matron'), one('errand', 62), one('badger', 124)],
  );
  beat(
    'tugs',
    17,
    0.05,
    [
      [-630, -234, -636],
      [630, -234, -636],
      [630, 420, -636],
      [-630, 420, -636],
    ],
    [one('badger'), one('badger', 105)],
  );

  // The mail is never here for long.
  const far = { speed: 300, turn: 2600, burn: 1.3 };
  add(
    'mail',
    {
      speed: 110,
      bank: 0.7,
      stops: [
        { at: [700, -11_000, -265], ...far },
        { at: [700, -900, -265], speed: 62, burn: 0.4 },
        { at: [700, 180, -265], wait: 26, burn: 0.1 },
        { at: [700, 480, -265], turn: 200, speed: 50, burn: 1.4 },
        { at: [1100, 600, 1900], turn: 900, speed: 110, burn: 1.5 },
        { at: [9500, 3200, 5900], ...far },
        { at: [9500, -11_000, 2900], ...far },
      ],
    },
    [one('errand')],
  );

  /** From far off to a place where she stands, out again backwards, and away. */
  const call = (name: string, ship: PointShipId, stand: number, stops: Stop[], with_: Flyer[] = []) =>
    add(
      name,
      { speed: 40, bank: 0.05, stops: stops.map((stop) => (stop.burn === 0 ? { ...stop, wait: stand } : stop)) },
      [one(ship), ...with_],
    );
  const away = (y: number, z: number): Stop[] => [
    { at: [-9800, y, z], turn: 1900, speed: 190 },
    { at: [-9800, y + 5600, z + 900], turn: 1900, speed: 190 },
  ];
  if (['bunker', 'terminal', 'raft', 'foundry'].includes(design)) {
    // To the drogue, past the bow of whoever lies at the boom.
    const x = design === 'bunker' ? 381 : 760,
      z = -381;
    const fill = design === 'bunker' ? 470 : 400;
    call('tanker', 'dromedary', 110, [
      { at: [x, -14_000, z], turn: 1900, speed: 190 },
      { at: [x, -2600, z], speed: 42, burn: 0.3 },
      { at: [x, fill, z], nose: Math.PI / 2, burn: 0 },
      { at: [x, -420, z], nose: Math.PI / 2, speed: 16, burn: 0.15 },
      { at: [x, -1150, z - 30], nose: Math.PI / 2, speed: 20, burn: 0.15 },
      { at: [x, -1900, z - 60], nose: SOUTH, speed: 24, burn: 0.3 },
      { at: [x, -9000, z - 60], turn: 1900, speed: 190 },
      { at: [x + 4200, -9000, z - 60], turn: 1900, speed: 190 },
      { at: [x + 4200, -14_000, z], turn: 1900, speed: 190 },
    ]);
  }
  /** To the far end of the station, where there is room for anything. */
  const end = (name: string, ship: PointShipId, gap: number, stand: number, with_: Flyer[] = []) =>
    call(
      name,
      ship,
      stand,
      [
        { at: [9800, 2100, -3900], turn: 1700, speed: 190, burn: 1 },
        { at: [X + 700, top + 1500, -900], turn: 700, speed: 46, burn: 0.4 },
        { at: [0, top + 1900, 130], turn: 500, speed: 40, burn: 0.3 },
        { at: [0, top + gap, 130], nose: SOUTH, burn: 0 },
        { at: [0, top + gap + 620, 260], nose: SOUTH, speed: 15, burn: 0.15 },
        { at: [-520, top + gap + 900, 300], nose: WEST, speed: 20, burn: 0.3 },
        ...away(top + gap + 900, 300),
      ],
      with_,
    );
  if (['roadstead', 'terminal', 'sunfarm', 'habitat', 'shiplot', 'collider'].includes(design))
    end('freighter', 'clydesdale', 330, 70);
  if (['freeyard', 'foundry', 'hullworks', 'helios', 'deepwatch', 'research', 'relay'].includes(design))
    end('lifter', 'stork', 290, 90);
  if (['torus', 'raft', 'rescue'].includes(design)) end('ferry', 'charabanc', 260, 80);
  if (['torus', 'habitat', 'roadstead', 'collider', 'helios'].includes(design))
    // The ferry on the line comes past the window, slowly, so that everyone on board has had a look.
    add(
      'line',
      {
        speed: 55,
        bank: 0.2,
        stops: [
          { at: [-10_500, 470, -900], turn: 2200, speed: 200 },
          { at: [-1400, 470, -900], speed: 48, burn: 0.3 },
          { at: [1500, 470, -900], turn: 900, speed: 48, burn: 0.9 },
          { at: [10_500, 1500, -1900], turn: 2200, speed: 200 },
          { at: [0, -12_500, 1800], turn: 2200, speed: 200 },
        ],
      },
      [one('charabanc')],
    );
  if (['hullworks', 'mothballs', 'shiplot'].includes(design))
    // One tug pulls, one pushes, and nobody steers what is between them.
    beat(
      'tow',
      22,
      0.02,
      [
        [-X - 200, 470, -900],
        [X + 200, 470, -900],
        [X + 200, 900, -2300],
        [-X - 200, 900, -2300],
      ],
      [one('badger'), one('tow', 7.4), one('badger', 12.6)],
    );
  return rounds;
}
