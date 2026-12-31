import { PORT_ACCEL } from './terminal';

// A station's local docking hardware is independent of its orbital slot.
export const merchantArms = ['arm-a', 'arm-b', 'arm-c', 'arm-d'] as const;
export type Arm = (typeof merchantArms)[number];
export const berths = [...merchantArms, 'slip-1', 'slip-2', 'cradle'] as const;
export type Berth = (typeof berths)[number];
export type DockAssignments = Record<string, Berth>;
export const berthNames: Record<Berth, string> = {
  'arm-a': 'Arm A',
  'arm-b': 'Arm B',
  'arm-c': 'Arm C',
  'arm-d': 'Arm D',
  'slip-1': 'Slip 1',
  'slip-2': 'Slip 2',
  cradle: 'Cradle',
};
export const enclosed = (berth: Berth): berth is Exclude<Berth, Arm> => !berth.startsWith('arm-');

// The last 1.9 km leave room for both the stern and the outer gantry.
const yardClearance = 1900;
export const approachMetres = (berth: Berth) => (enclosed(berth) ? yardClearance : 850);
export const approachSeconds = (berth: Berth) => Math.sqrt((2 * approachMetres(berth)) / (1000 * PORT_ACCEL));
