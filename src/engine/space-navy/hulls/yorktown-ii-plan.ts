import { Matrix4 } from 'three';
import { HullBuilder } from '../../aurora/mesh';
import type { Ctx, Flat } from '../kit';

// The measures of EAS Lexington that more than one of her files needs. She is two
// carriers back to back: everything above her middle is there again below it, rolled
// half a turn about her keel line. So all of it is written for the upper deck.

/** The flight deck, the face under it, the gallery that hangs there, and the floor of the hangar: heights over her middle. */
export const TOP = 14.5,
  UNDER = 10.2,
  GALLERY = 8.7,
  FLOOR = 7.6;

/** The lifts at the starboard edge, each in front of an opening of the hangar. The middle one is down. */
export const lifts = [122.5, 143, 163.5],
  lift = { half: 7.3, in: -20, out: -29.5, down: 1 };
/** The outline of a flight deck, from starboard round the bow to port. Her port edge runs beside the landing lane, and the lift that is down leaves a gap. */
export const plan: Flat[] = [
  [239, -9.5],
  [239, 10.5],
  [232, 13.5],
  [187, 16.5],
  [164, 37.5],
  [156, 39.5],
  [58, 24],
  [20, 19],
  [8, 16],
  [8, -18],
  [20, -22],
  [54, -23.5],
  [66, lift.out],
  [lifts[1] - lift.half, lift.out],
  [lifts[1] - lift.half, lift.in],
  [lifts[1] + lift.half, lift.in],
  [lifts[1] + lift.half, lift.out],
  [173, lift.out],
  [184, -19],
  [206, -15.5],
  [232, -12.5],
];
/** The same without the gap, for what hangs under it. */
export const whole = plan.filter((_, i) => i < 13 || i > 16);
/** The landing lane: from the stern to the corner of the angle, and half its width. */
export const lane = { from: [9, -3.4] as Flat, to: [159, 24.6] as Flat, half: 9.2 };

/** Four openings on each side of the hangar: where each starts and ends. */
export const gates: [number, number][] = [
  [93.5, 110.5],
  [114, 131],
  [134.5, 151.5],
  [155, 172],
];
/** The hangar between her decks: its side walls, and where it starts and ends. */
export const hangar = { y: 19.5, s0: 88, s1: 176, tall: 14 };
/** The way from the hangar to the gate in her stern, between the drives. */
export const tunnel = { y: 11, s0: 9 };
/** Each block of drives: its middle, width and height, and where it ends forward. */
export const drive = { y: 24.8, w: 23.4, h: 27.4, s1: 46 };

const turned = new Matrix4().makeRotationX(Math.PI);
/** The same again, rolled half a turn: the lower deck, or the other side of her. */
export function rolled(c: Ctx, build: (c: Ctx) => void) {
  const b = new HullBuilder();
  build({ ...c, b });
  c.b.graft(b, turned);
}
export function both(c: Ctx, build: (c: Ctx) => void) {
  const b = new HullBuilder();
  build({ ...c, b });
  c.b.graft(b, new Matrix4());
  c.b.graft(b, turned);
}
