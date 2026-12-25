import { Vector3 } from 'three';
import type { Bay } from '../exforce/docking';
import type { Pose } from '../exforce/model';

/** Places to watch a guest from, the best first: off the side of the bay, far enough to see all of the way in. */
export function seatsAt({ at, out, ahead, lane }: Bay, long: number) {
  const home = new Vector3(...at),
    up = new Vector3(...out),
    bow = new Vector3(...ahead);
  // Look into a hangar from beside the way in, and at an open deck from over its edge.
  const way = lane && new Vector3(...lane[0]).sub(home).normalize(),
    side = way ?? up.clone().cross(bow);
  if (!way && side.z < 0) side.negate();
  const steps = way
    ? [[1, 0.62, 0.42], [1, -0.62, 0.42], [1, 0.4, 0.24], [1, -0.4, 0.24], [1, 0.3, 0.1], [1, -0.3, 0.1], [1, 0, 0.6], [1, 0.62, 1], [1, -0.62, 1]] // prettier-ignore
    : [[1, 0.75, 0.35], [1, 0.75, 1], [1, -0.75, 0.35], [1, -0.75, 1], [-1, 0.75, 0.6], [-1, -0.75, 0.6], [0.5, 0.5, 1.6]]; // prettier-ignore
  const focus = home.clone().addScaledVector(way ?? up, (way ? 0.4 : 0.3) * long),
    reach = (way ? 5.2 : 3.1) * long;
  return steps.map(([a, b, c]) => {
    const eye = side.clone().multiplyScalar(a).addScaledVector(bow, b).addScaledVector(up, c).normalize();
    const [x, y, z] = focus.toArray(),
      pose: Pose = [x, y, z, Math.atan2(eye.y, eye.x) + Math.PI / 2, Math.acos(eye.z), reach];
    return { pose, focus, from: focus.clone().addScaledVector(eye, reach) };
  });
}
