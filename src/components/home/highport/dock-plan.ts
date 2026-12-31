import { buildOf, type ArmPlan } from './arm-model';
import { markAt, type Mark } from './arm-motion';

// Who does what at the dock, and when. All the arms keep to one round, so
// that their ways never cross: the searchlight turns away while the big arm
// is down behind the dome.

/** Seconds in a round of work. */
export const ROUND = 26;
/** The moment in the round that public/highport.webp shows, and at which the scene takes over from it. */
export const POSTER = 10.4;

export interface Station extends ArmPlan {
  name: string;
  marks: Mark[];
  /** From when to when the claw holds a box. */
  carries?: [from: number, to: number][];
}

const loader = { x: 1112, y: 535, z: 0 };
const pods = { x: 267, y: 758, z: 0 };
const welder = { x: 557, y: 795, z: 26 };
const light = { x: 1455, y: 664, z: 0 };

export const STATIONS: Station[] = [
  {
    // Lifts a box from behind the dome, swings it round the front of the
    // gantry and lowers it into the open hold.
    name: 'loader',
    foot: loader,
    build: buildOf(184, 226, 'grab'),
    tool: 'grab',
    carries: [[0, 13.4]],
    marks: [
      markAt(loader, 0.6, [1404, 796, -24], 1),
      markAt(loader, 3.2, [1396, 640, -10], 1, { through: true }),
      markAt(loader, 6.6, [1250, 600, 285], 1, { through: true }),
      markAt(loader, 9.4, [960, 606, 205], 1, { through: true }),
      markAt(loader, 11.4, [893, 640, -20], 1),
      markAt(loader, 13, [893, 728, -20], 1),
      markAt(loader, 13.8, [893, 728, -20], 0),
      markAt(loader, 15.6, [868, 640, 30], 0, { through: true }),
      markAt(loader, 19, [1090, 590, 300], 0, { through: true }),
      markAt(loader, 22.4, [1396, 650, -10], 0),
      markAt(loader, 25, [1404, 796, -24], 0),
    ],
  },
  {
    // Moves pods between the two piers.
    name: 'pods',
    foot: pods,
    build: buildOf(112, 106, 'grab'),
    tool: 'grab',
    carries: [[4, 11.6]],
    marks: [
      markAt(pods, 3.2, [402, 878, -14], 0),
      markAt(pods, 4.2, [402, 878, -14], 1),
      markAt(pods, 6, [396, 790, 0], 1, { through: true }),
      markAt(pods, 8.4, [262, 776, 118], 1, { through: true }),
      markAt(pods, 10.2, [150, 800, 10], 1),
      markAt(pods, 11.4, [148, 902, -14], 1),
      markAt(pods, 12.2, [148, 902, -14], 0),
      markAt(pods, 14, [156, 780, 0], 0),
      markAt(pods, 17, [176, 700, 20], 0),
      markAt(pods, 20, [270, 770, 120], 0, { through: true }),
      markAt(pods, 23, [392, 770, 0], 0),
    ],
  },
  {
    // Welds the plates of the bow.
    name: 'welder',
    foot: welder,
    build: buildOf(84, 78, 'torch'),
    tool: 'torch',
    marks: [
      markAt(welder, 0, [612, 742, 34], 1, { tool: 42 }),
      markAt(welder, 3.4, [644, 746, 34], 1, { tool: 40 }),
      markAt(welder, 4, [644, 752, 48], 0, { tool: 30 }),
      markAt(welder, 6.2, [604, 728, 40], 0, { tool: 50 }),
      markAt(welder, 7, [604, 722, 34], 1, { tool: 52 }),
      markAt(welder, 10.6, [636, 730, 34], 1, { tool: 44 }),
      markAt(welder, 11.4, [630, 744, 60], 0, { tool: 20 }),
      markAt(welder, 14.4, [560, 740, 86], 0, { tool: 10, through: true }),
      markAt(welder, 17, [520, 716, 34], 0, { tool: 48 }),
      markAt(welder, 17.6, [522, 710, 30], 1, { tool: 52 }),
      markAt(welder, 21, [500, 706, 30], 1, { tool: 50 }),
      markAt(welder, 21.8, [500, 716, 50], 0, { tool: 40 }),
      markAt(welder, 24, [570, 730, 80], 0, { tool: 14, through: true }),
    ],
  },
  {
    // Runs a searchlight over the stern.
    name: 'light',
    foot: light,
    build: buildOf(104, 96, 'lamp'),
    tool: 'lamp',
    marks: [
      markAt(light, 0, [1500, 560, 90], 0.5, { tool: 8 }),
      markAt(light, 3.6, [1470, 600, 120], 0.6, { tool: -20, through: true }),
      markAt(light, 6.4, [1346, 690, 30], 1, { tool: -64 }),
      markAt(light, 10, [1316, 704, 24], 1, { tool: -74 }),
      markAt(light, 14.6, [1352, 680, 34], 1, { tool: -52 }),
      markAt(light, 18, [1330, 700, 26], 1, { tool: -82 }),
      markAt(light, 20.4, [1440, 610, 120], 0.6, { tool: -30, through: true }),
      markAt(light, 22.6, [1530, 560, 80], 0.5, { tool: 6 }),
    ],
  },
];

/** A shuttle's way across the picture, as [x, y, size]. */
export interface Flight {
  period: number;
  /** Seconds the flight itself takes. */
  takes: number;
  start: number;
  way: [x: number, y: number, size: number][];
}

export const FLIGHTS: Flight[] = [
  {
    period: 31,
    takes: 19,
    start: 0,
    way: [
      [1126, 650, 0.4],
      [1010, 646, 0.48],
      [840, 640, 0.6],
      [620, 632, 0.78],
      [330, 690, 1.05],
      [-130, 840, 1.6],
    ],
  },
  {
    period: 37,
    takes: 21,
    start: -7,
    way: [
      [-110, 730, 1.2],
      [130, 706, 0.9],
      [370, 646, 0.62],
      [520, 594, 0.4],
      [600, 560, 0.24],
      [616, 536, 0.1],
    ],
  },
  {
    period: 43,
    takes: 15,
    start: 14,
    way: [
      [1010, 540, 0.16],
      [840, 566, 0.34],
      [600, 636, 0.62],
      [420, 760, 1.15],
      [330, 1010, 2],
    ],
  },
];

/** A freighter that climbs off the Earth, too far away to show more than her fire. */
export const LAUNCH: Flight = {
  period: 47,
  takes: 13,
  start: 11,
  way: [
    [868, 572, 0.1],
    [862, 530, 0.5],
    [820, 482, 0.8],
    [716, 442, 0.9],
    [560, 418, 0.7],
    [370, 404, 0.2],
  ],
};

/** Where a shuttle is at `u`, from 0 to 1 along its way. */
export function along(way: Flight['way'], u: number): [x: number, y: number, size: number] {
  const n = way.length - 1,
    at = Math.min(Math.max(u, 0), 1) * n,
    i = Math.min(Math.floor(at), n - 1),
    t = at - i;
  const p = (k: number) => way[Math.min(Math.max(k, 0), n)];
  return [0, 1, 2].map((k) => {
    const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  }) as [number, number, number];
}
