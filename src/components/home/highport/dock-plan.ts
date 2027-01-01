import { buildOf, type ArmPlan } from './arm-model';
import { markAt, type Mark } from './arm-motion';
import { RISE, type Head } from './mount-model';
import { inScene } from './plate';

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
  /** What it stands on. Without one it rides on the runway. */
  head?: Head;
  /** From when to when the claw holds a box. */
  carries?: [from: number, to: number][];
}

/** The rails of the gantry. They begin over its west tower, at this place in the picture, and come towards the reader. */
export const RUNWAY = { x: 1118, y: 551, z: -190, yaw: 0.6, run: 116 } as const;
/** The depth at which the bridge keeps its place in the picture when the view leans. */
export const RUNWAY_MID = RUNWAY.z + Math.sin(RUNWAY.yaw) * 66;
/** The foot of the big arm with its carriage so far along the rails, from 0 to 1. */
export function onRails(roll: number) {
  const [x, y, z] = inScene(RUNWAY.x, RUNWAY.y, RUNWAY.z),
    along = roll * RUNWAY.run;
  return { x: x + Math.cos(RUNWAY.yaw) * along, y: y - RISE, z: z + Math.sin(RUNWAY.yaw) * along };
}
const ease = (from: number, to: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** Where the carriage is. It rolls to the dome for a pod, and back over the ship with it. */
export function rollAt(time: number) {
  const t = ((time % ROUND) + ROUND) % ROUND;
  return 1 - ease(3.2, 10.8, t) + ease(15, 22, t);
}

const loader = onRails(1);
const pods = { x: 267, y: 751, z: 0 };
const welder = { x: 560, y: 783, z: 26 };
const light = { x: 1453, y: 653, z: 0 };

/** The open hatch in the back of the ship, and when the claw lets go over it. */
export const HATCH = [850, 732, -70] as const;
const [hx, hy, hz] = HATCH;
export const LETS_GO = 13.8;
/** A mark of the big arm, from where its carriage is at that moment. */
const rolling = (at: number, to: [number, number, number], grip: number, through = false) =>
  markAt(onRails(rollAt(at)), at, to, grip, { through });

export const STATIONS: Station[] = [
  {
    // Lifts a box from behind the dome, rolls out over the ship with it and
    // lowers it through the hatch into her hold.
    name: 'loader',
    foot: loader,
    build: buildOf(190, 232, 'grab'),
    tool: 'grab',
    // The ship runs away from the reader, and her deck falls to the right in the picture.
    lies: { yaw: -0.3, fall: 0.2 },
    carries: [[0, LETS_GO - 0.4]],
    marks: [
      rolling(0.6, [1404, 796, -24], 1),
      rolling(3.2, [1396, 640, -10], 1, true),
      rolling(6.6, [1250, 600, 120], 1, true),
      rolling(9.4, [940, 590, 40], 1, true),
      rolling(11.4, [hx, hy - 88, hz], 1),
      rolling(LETS_GO - 0.8, [hx, hy, hz], 1),
      rolling(LETS_GO, [hx, hy, hz], 0),
      rolling(15.6, [hx - 6, hy - 96, hz + 30], 0, true),
      rolling(19, [1090, 570, 130], 0, true),
      rolling(22.4, [1396, 650, -10], 0),
      rolling(25, [1404, 796, -24], 0),
    ],
  },
  {
    // Moves pods between the two piers.
    name: 'pods',
    foot: pods,
    head: { wide: 50, tall: 17, rise: 8, yaw: 0.42 },
    build: buildOf(112, 106, 'grab'),
    tool: 'grab',
    lies: { yaw: -0.2, fall: 0 },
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
    head: { wide: 54, tall: 13, rise: 7, yaw: 0.42 },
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
    head: { wide: 40, tall: 18, rise: 8, yaw: 0.42 },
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

/** Three of them pass in front of the sun, one behind the other. */
for (const [late, off, size] of [
  [0, 0, 1],
  [0.75, 9, 0.72],
  [1.35, -8, 0.62],
])
  FLIGHTS.push({
    period: 41,
    takes: 15,
    start: 11.5 + late,
    way: [
      [-70, 648 + off, 0.62 * size],
      [24, 607 + off, 0.5 * size],
      [118, 577 + off, 0.4 * size],
      [226, 557 + off * 0.7, 0.28 * size],
      [330, 547 + off * 0.4, 0.15 * size],
      [404, 544, 0.05 * size],
    ],
  });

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
