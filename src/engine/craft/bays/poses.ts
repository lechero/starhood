import { Vector3 } from 'three';
import type { CraftPose, WeaponBay } from '../types';
import { bayFrame, madeFor, roomOf } from './frame';

// Where the camera stands for a bay, in units of 400 to the length of the
// craft. It works out both stands from the bay itself, so a new craft needs no
// camera of her own. The first looks into the open room. The second stands
// behind the bay and well clear of the skin, with the module near and the
// target far ahead, so that one picture holds a whole shot.

type Stand = { at: [number, number, number]; from: [number, number, number]; far: number };
/** In lengths of the bay: the place looked at, the way to the eye, and how far off it is. */
const into: Stand = { at: [0.03, 0, 0], from: [-0.42, 0.36, 0.83], far: 1.62 },
  down: Stand = { at: [0.97, 0.16, 0.16], from: [-0.962, 0.187, 0.2], far: 3.45 };

export function bayPose(bay: WeaponBay, scale: number, fires: boolean): CraftPose {
  const { at, from, far } = fires ? down : into,
    frame = bayFrame(bay, scale),
    grain = roomOf(bay).grain * scale,
    long = madeFor[bay.size][0] * Math.max(1, roomOf(bay).l / madeFor[bay.size][0]);
  // To the side that the sun and the reader are on: starboard of a belly, and the upper side of a flank.
  const abeam = new Vector3().setFromMatrixColumn(frame, 1).normalize(),
    side = Math.abs(abeam.z) > 0.5 ? Math.sign(abeam.z) : -Math.sign(abeam.y) || 1;
  const middle = new Vector3(at[0] * long, at[1] * side * long, at[2] * long).applyMatrix4(frame),
    eye = new Vector3(from[0], from[1] * side, from[2]).transformDirection(frame);
  return [middle.x, middle.y, middle.z, Math.atan2(eye.x, -eye.y), Math.acos(eye.z), far * long * grain];
}
