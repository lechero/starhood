import type { Stowed } from '~/lib/uncharted/pods';

/** Hull units of the yard to one unit of her shapes here. She is 24 units long, nose along -z, port along -x. */
export const SCALE = 0.1;
/** Where her two drive bells end, and places on her that a label can point at. */
export const BELLS = [
  [-1.5, 0.1, 11.9],
  [1.5, 0.1, 11.9],
] as const;
export const POINTS = {
  pods: [-2.2, 0.7, -0.6],
  drives: [-1.6, 1.2, 9.6],
  cradles: [0, -1, 7.6],
  bridge: [-1.3, 0.9, -7.4],
} as const;

const double = (level: 0 | 1, bay: number) =>
  ({ side: 1, level, outer: false, bay, size: 2, goods: 'ceramics' }) as const satisfies Stowed;
/** The places in her racks that are worked at the dock: where the gantry sets a pod down, and the two that her own arm serves from there. */
export const SEATS = { drop: double(1, 0), aft: double(0, 6), fore: double(0, 8) } as const;
export type SeatName = keyof typeof SEATS;
/** What can hang in her cradles: the Wren as she is or with a drill pack, and the Lark. */
export type Boat = 'wren' | 'drill' | 'lark';
/** From her middle to her side, in units of her hull. */
export const HALF_BEAM = 13.1;
