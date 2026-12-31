// How the robot arms of the Highport dock move. An arm turns on its base and
// bends at two joints in one upright plane; the wrist holds the tool. A round
// of work is a list of marks for the tip of the tool, and the joints follow
// from where the tip is.

/** Where the tip is as seen from the base: the way it faces, how far out, how high up. */
export interface Reach {
  /** 0 points right across the picture, a quarter turn towards the viewer, a half turn left. */
  yaw: number;
  out: number;
  up: number;
}

export interface Mark extends Reach {
  /** Seconds into the round. */
  at: number;
  /** The arm does not stop here on its way to the next mark. */
  through?: boolean;
  /** 0 is an open claw and 1 a closed one, or a tool that is on. */
  grip: number;
  /** The way the tool points, in the plane of the arm: -90° is straight down. */
  tool: number;
}

export interface Joints {
  yaw: number;
  shoulder: number;
  elbow: number;
  wrist: number;
  /** The joints could not bring the tip to its mark. */
  short: boolean;
}

export interface Build {
  /** The shoulder above the foot of the arm. */
  height: number;
  upper: number;
  fore: number;
  /** From the wrist to the tip of the tool. */
  hand: number;
}

const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The joint angles that put the tip on its mark, with the elbow held high. */
export function solve(build: Build, reach: Reach, tool: number): Joints {
  const point = tool * RAD;
  const x = reach.out - Math.cos(point) * build.hand,
    y = reach.up - Math.sin(point) * build.hand - build.height;
  const { upper, fore } = build;
  const far = Math.hypot(x, y),
    span = clamp(far, Math.abs(upper - fore) + 0.5, upper + fore - 0.5);
  const lift = Math.acos(clamp((upper ** 2 + span ** 2 - fore ** 2) / (2 * upper * span), -1, 1));
  const bend = Math.acos(clamp((upper ** 2 + fore ** 2 - span ** 2) / (2 * upper * fore), -1, 1));
  const shoulder = Math.atan2(y, x) + lift,
    elbow = bend - Math.PI;
  return { yaw: reach.yaw, shoulder, elbow, wrist: point - shoulder - elbow, short: Math.abs(far - span) > 0.6 };
}

/** Where the tip ends up with these joints. The reverse of `solve`. */
export function tipOf(build: Build, joints: Joints): Reach {
  const a = joints.shoulder,
    b = a + joints.elbow,
    c = b + joints.wrist;
  return {
    yaw: joints.yaw,
    out: Math.cos(a) * build.upper + Math.cos(b) * build.fore + Math.cos(c) * build.hand,
    up: build.height + Math.sin(a) * build.upper + Math.sin(b) * build.fore + Math.sin(c) * build.hand,
  };
}

const fields = ['yaw', 'out', 'up', 'grip', 'tool'] as const;
export type Pose = Record<(typeof fields)[number], number>;

/** The pose at a time in a round that starts again after `period` seconds. */
export function poseAt(marks: Mark[], period: number, time: number): Pose {
  const t = ((time % period) + period) % period;
  const n = marks.length;
  let i = n - 1;
  while (i > 0 && marks[i].at > t) i--;
  if (marks[i].at > t) i = n - 1;
  const at = (k: number) => {
    const turn = Math.floor(k / n);
    return { mark: marks[k - turn * n], at: marks[k - turn * n].at + turn * period };
  };
  const from = at(i),
    to = at(i + 1),
    before = at(i - 1),
    after = at(i + 2);
  const clock = t < from.at ? t + period : t;
  const span = to.at - from.at,
    u = clamp((clock - from.at) / span, 0, 1);
  const pose = {} as Pose;
  for (const key of fields) {
    const a = from.mark[key],
      b = to.mark[key];
    // An arm comes to rest at a mark, and swings on past one it only goes through.
    const leave = from.mark.through ? ((b - before.mark[key]) / (to.at - before.at)) * span : 0;
    const enter = to.mark.through ? ((after.mark[key] - a) / (after.at - from.at)) * span : 0;
    const u2 = u * u,
      u3 = u2 * u;
    pose[key] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * leave + (3 * u2 - 2 * u3) * b + (u3 - u2) * enter;
  }
  pose.grip = clamp(pose.grip, 0, 1);
  return pose;
}

/** A mark at a place in the picture, for an arm that stands at `foot`. */
export function markAt(
  foot: { x: number; y: number; z: number },
  at: number,
  [x, y, z]: readonly [number, number, number],
  grip: number,
  options: { tool?: number; through?: boolean } = {},
): Mark {
  const dx = x - foot.x,
    dz = z - foot.z;
  let yaw = Math.atan2(dz, dx);
  // The turn goes round the front, so the half behind counts on from the left.
  if (yaw < -Math.PI / 2) yaw += Math.PI * 2;
  return {
    at,
    yaw,
    out: Math.hypot(dx, dz),
    up: foot.y - y,
    grip,
    tool: options.tool ?? -90,
    through: options.through,
  };
}
