import { Vector3 } from 'three';
import type { CraftPose, WeaponBay } from '../types';
import type { Skyline } from './actions';
import { bayFrame, roomOf } from './frame';

// Where the camera stands for a bay, in units of 400 to the length of the
// craft. It works out both stands from the bay itself, so a new craft needs no
// camera of her own. The first looks into the open room. The second stands
// behind the bay and well clear of the skin, with the module near and the
// target far ahead, so that one picture holds a whole shot.

type Stand = { at: [number, number, number]; from: [number, number, number]; far: number };
/** In lengths of the bay: the place looked at, the way to the eye, and how far off it is. */
const into: Stand = { at: [0.03, 0, 0], from: [-0.42, 0.36, 0.83], far: 1.62 },
  down: Stand = { at: [0.97, 0.16, 0.16], from: [-0.962, 0.187, 0.2], far: 3.45 };

/** The places to stand, the best one first: the other side of the bay, closer to its middle line, and farther from the skin. */
const places = (stand: Stand): (Stand & { side: 1 | -1 })[] =>
  [0, 0.25].flatMap((up) =>
    [1, 0.3].flatMap((aside) =>
      ([1, -1] as const).map((side) => ({
        at: [stand.at[0], stand.at[1] * aside, stand.at[2] + up * 1.2] as Stand['at'],
        from: [stand.from[0], stand.from[1] * aside, stand.from[2] + up] as Stand['from'],
        far: stand.far * (1 + up / 2),
        side,
      })),
    ),
  );
/** What one wants to see from there, in lengths of the bay. */
const room = [
    [-0.35, 0, 0.06],
    [0.35, 0, 0.06],
  ],
  shot = [
    [0, 0, 0.3],
    [0.4, 0, 0.3],
    [4, 0, 0.6],
    [8.3, 0, 0.9],
  ];
/** On a tall screen the eye stands this much farther off. */
const TALL = 2.2;

/** How many of the lines of sight her own hull cuts. */
function hidden(
  { at, from, far, side }: ReturnType<typeof places>[number],
  long: number,
  fires: boolean,
  hull: Skyline,
) {
  const size = Math.hypot(...from);
  let cut = 0;
  for (const off of [1, TALL])
    for (const mark of fires ? shot : room)
      for (let k = 0; k < 40; k++) {
        const t = k / 40,
          [x, y, z] = [0, 1, 2].map(
            (i) => long * (mark[i] + ((at[i] + (from[i] * far * off) / size) * (i === 1 ? side : 1) - mark[i]) * t),
          );
        // The mark itself may lie close to the skin.
        if (t > 0.03 && z < hull(x, y)) {
          cut += off === 1 ? 2 : 1;
          break;
        }
      }
  return cut;
}

/** With the `hull` of a craft the camera looks for a place that no wing stands in front of. */
export function bayPose(bay: WeaponBay, scale: number, fires: boolean, hull?: Skyline): CraftPose {
  const frame = bayFrame(bay, scale),
    { grain, l: long } = roomOf(bay);
  // To the side that the sun and the reader are on: starboard of a belly, and the upper side of a flank.
  const abeam = new Vector3().setFromMatrixColumn(frame, 1).normalize(),
    bright = Math.abs(abeam.z) > 0.5 ? Math.sign(abeam.z) : -Math.sign(abeam.y) || 1;
  const all = places(fires ? down : into).map((p) => ({ ...p, side: (p.side * bright) as 1 | -1 }));
  let best = all[0];
  if (hull) {
    let least = Infinity;
    for (const place of all) {
      const cut = hidden(place, long, fires, hull);
      if (cut < least) [best, least] = [place, cut];
    }
  }
  const { at, from, far, side } = best;
  const middle = new Vector3(at[0] * long, at[1] * side * long, at[2] * long).applyMatrix4(frame),
    eye = new Vector3(from[0], from[1] * side, from[2]).transformDirection(frame);
  return [middle.x, middle.y, middle.z, Math.atan2(eye.x, -eye.y), Math.acos(eye.z), far * long * grain * scale];
}
