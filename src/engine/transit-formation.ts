import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import { coursePose, courseTurn, turnProfile } from '../lib/flight/steering';
import type { Station } from '../lib/story/formations';

// A station is a place on the flight path. A ship can turn there without
// swinging the rest of the screen through a circle several kilometres wide.
const stagger = { van: 0.18, port: 0.09, starboard: -0.07, rear: -0.15 };
const ease = (u: number) => turnProfile(Math.min(1, Math.max(0, u))).fraction;
const up = new Vector3(0, 0, 1);

export function formationFlight(c: Course, t: number) {
  if (c.passage || t < c.departure || t > c.arrival) return;
  const turn = courseTurn(c);
  const launch = ease((t - c.departure) / Math.max(1, c.cutoff - c.departure));
  const capture = ease((t - c.brake) / Math.max(1, c.arrival - c.brake));
  const frame = new Quaternion();
  if (t < c.cutoff) coursePose(c, c.departure, frame).slerp(turn.base, launch);
  else if (t < c.flip) coursePose(c, t, frame);
  else {
    frame.copy(turn.start);
    if (capture && c.ports) frame.slerp(coursePose(c, c.arrival, new Quaternion()), capture);
  }
  const coast = (t - c.cutoff) / Math.max(1, c.flip - c.cutoff);
  return (station: Station, post: Vec3) => {
    const lead = stagger[station];
    // Open lanes on departure. Each watch trims its fore/aft and vertical
    // separation once on the coast, then settles before the counterburn.
    // These are visual station-keeping offsets, in metres, on the solved leg.
    const spread = launch * (1 - capture);
    const trim = ease((coast - 0.08 + lead * 0.4) / 0.38) - ease((coast - 0.54 + lead * 0.4) / 0.38);
    const offset = new Vector3(...post).multiplyScalar(1 + spread * (0.09 + lead * 0.24));
    offset.x += trim * lead * 1800;
    offset.z += trim * lead * 1100;
    offset.applyQuaternion(frame);

    // Every helm has the same ignition deadline. Stagger the start of
    // the unpowered slew only, keeping the solved attitude on both burns.
    const span = c.brake - c.flip;
    const start = c.flip - lead * Math.min(span, c.flip - c.cutoff);
    const pose = new Quaternion();
    if (t < Math.min(c.flip, start) || t >= c.brake) coursePose(c, t, pose);
    else {
      coursePose(c, Math.min(start, c.flip), pose);
      const sweep = ease((t - start) / (c.brake - start));
      // Retain the autopilot's chosen turn axis even for a near half-turn.
      pose.slerp(turn.start, sweep).premultiply(new Quaternion().setFromAxisAngle(turn.axis, turn.radians * sweep));
    }
    if (trim) pose.multiply(new Quaternion().setFromAxisAngle(up, lead * trim * 0.42));
    return { offset: offset.toArray(), pose };
  };
}
