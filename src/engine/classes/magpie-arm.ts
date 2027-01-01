import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import { amber, at, lamp, navy, point, shade, sides, silver, slab, slate, spin, steel, tube, white, type Ctx } from './kit';
import { magpieRacks, podHalf } from './magpie-cargo';

// The cargo arm of a Magpie: a carriage on a rail along her starboard racks,
// and on it a shoulder that turns, two links and a hand that closes on the
// plate in a pod's lid. It reaches every place in her racks on both sides,
// and out over the side to where pods come and go. In her hull units.

const { firstBay, pitch, bays, post, top } = magpieRacks;
/** The two rails the carriage runs on, and how far fore and aft its middle can go. Hull units. */
export const armRail = {
  outer: -post,
  inner: -4.7,
  z: top + 0.5,
  from: at(firstBay + 5),
  to: at(firstBay + bays * pitch - 5),
};
/** The shoulder's place over the carriage, the length of each link, and how far the hand hangs under the wrist. */
export const armReach = { y: -9.2, z: 15.4, upper: 20, fore: 20, hand: 3.5 };

/**
 * How the arm stands: where its carriage is along the keel, which way the
 * shoulder looks (0 is forward, and port is positive), how far out the wrist
 * is and how high. Hull units and radians.
 */
export interface ArmPose {
  x: number;
  yaw: number;
  out: number;
  z: number;
}
/** Folded for the flight: the hand rests on its stand on the rail, and the links stand braced over the after racks. */
export const parked: ArmPose = { x: armRail.from, yaw: 0, out: at(firstBay + 4 * pitch) - armRail.from, z: armRail.z + 0.9 + armReach.hand };

/** Where the joints of a pose are, and how each link is pitched up from level. */
export function joints({ x, yaw, out, z }: ArmPose) {
  const { upper, fore } = armReach,
    rise = z - armReach.z,
    span = Math.min(upper + fore - 1e-6, Math.hypot(out, rise)),
    lean = Math.atan2(rise, out),
    bend = Math.acos((upper * upper + span * span - fore * fore) / (2 * upper * span)),
    lift = lean + bend;
  const on = (r: number, h: number): Vec3 => [x + r * Math.cos(yaw), armReach.y + r * Math.sin(yaw), armReach.z + h];
  const shoulder = on(0, 0),
    elbow = on(upper * Math.cos(lift), upper * Math.sin(lift)),
    wrist = on(span * Math.cos(lean), span * Math.sin(lean));
  return {
    shoulder,
    elbow,
    wrist,
    lift,
    drop: Math.atan2(wrist[2] - elbow[2], span * Math.cos(lean) - upper * Math.cos(lift)),
  };
}
/** The pose that puts the wrist at a point, with the carriage at a station. */
export function reaching(x: number, [tx, ty, tz]: Vec3): ArmPose {
  return { x, yaw: Math.atan2(ty - armReach.y, tx - x), out: Math.hypot(tx - x, ty - armReach.y), z: tz };
}
/** Where the wrist is when the hand holds a pod by the lid. */
export const wristOver = ([x, y, z]: Vec3): Vec3 => [x, y, z + podHalf(1)[2] + armReach.hand];

const arm = shade(amber, -0.06);
// Each part is drawn about its own joint: the carriage and the hand square to
// the ship, and each link lying forward from the joint it turns on.
const parts = {
  carriage(c: Ctx) {
    const low = armRail.z - armReach.z;
    slab(c, 115.2, 124.8, 0, 6.2, low + 1, low + 2.9, slate, { round: 0.6, bevel: 0.5 });
    for (const rail of [armRail.outer, armRail.inner]) {
      const y = rail - armReach.y;
      c.b.box(0, y + (rail === armRail.inner ? -0.5 : 0), low + 0.75, 9.8, 0.9, 1.1, steel);
      if (c.fine) for (const end of sides) c.b.box(end * 4.4, y + (rail === armRail.inner ? -0.5 : 0), low + 0.8, 1.2, 1.1, 1.3, amber);
    }
    // The power pack at the after end, and the lamps that light where it works.
    slab(c, 115.6, 118.2, 0, 4.6, low + 2.9, low + 4.3, white, { round: 0.4, bevel: 0.3 });
    if (c.fine) for (const side of sides) c.b.box(4.9, side * 2.2, low + 2.1, 0.3, 1.1, 0.7, lamp, 1.8);
  },
  shoulder(c: Ctx) {
    const low = armRail.z - armReach.z + 2.8;
    spin(c, 120, 0, 0, [[2.7, low], [2.7, low + 0.6], [2.2, low + 1], [2.2, -1.5], [0, -1.5]], steel, { seg: c.fine ? 16 : 10 });
    for (const side of sides) slab(c, 118.6, 121.4, side * 1.75, 0.8, -1.9, 1.5, slate, { round: 0.3, bevel: 0.2 });
    tube(c, [0, -2.4, 0], [0, 2.4, 0], 1.15, silver, { seg: c.fine ? 12 : 8, ends: navy });
  },
  upper(c: Ctx) {
    const long = armReach.upper;
    link(c, long, 1.35, 1.1);
    // The elbow, and the ram that works it.
    tube(c, [long, -1.7, 0], [long, 1.7, 0], 1.5, slate, { seg: c.fine ? 12 : 8, ends: amber });
    if (!c.fine) return;
    tube(c, [3, 0, 1.75], [11, 0, 1.75], 0.5, steel, { seg: 6 });
    tube(c, [11, 0, 1.75], [long - 1.4, 0, 1.4], 0.26, silver, { seg: 5, open: true });
  },
  fore(c: Ctx) {
    const long = armReach.fore;
    link(c, long, 1.05, 0.8);
    tube(c, [long, -1.2, 0], [long, 1.2, 0], 1.05, slate, { seg: c.fine ? 12 : 8, ends: amber });
    if (c.fine) tube(c, [2, 0.6, 1.1], [long - 1, 0.5, 0.9], 0.18, navy, { seg: 4, open: true });
  },
  hand(c: Ctx) {
    const low = -armReach.hand;
    tube(c, [0, 0, 0.2], [0, 0, low + 1.5], 0.75, silver, { seg: c.fine ? 10 : 6 });
    slab(c, 117.4, 122.6, 0, 4.8, low + 0.6, low + 1.5, slate, { round: 0.4, bevel: 0.3 });
    // Four fingers, which close outside the plate in the lid.
    if (!c.fine) return;
    for (const end of sides) for (const side of sides) c.b.box(end * 1.75, side * 1.85, low + 0.35, 0.6, 0.7, 0.8, amber);
    for (const end of sides) c.b.box(end * 2.68, 0, low + 1.05, 0.2, 2.2, 0.5, lamp, 1.8);
  },
};
function link(c: Ctx, long: number, r: number, r2: number) {
  const seg = c.fine ? 8 : 6,
    mid = (r + r2) / 2;
  tube(c, [0, 0, 0], [long, 0, 0], r, arm, { r2, seg });
  // A white band with a dark edge to it at the middle, and a collar at each joint.
  if (!c.fine) return;
  tube(c, [long * 0.42, 0, 0], [long * 0.58, 0, 0], mid + 0.1, white, { seg });
  for (const t of [0.1, 0.9]) tube(c, [long * t - 0.5, 0, 0], [long * t + 0.5, 0, 0], r + (r2 - r) * t + 0.22, slate, { seg });
}
export type ArmPart = keyof typeof parts;
export const armParts = Object.keys(parts) as ArmPart[];
/** One part of the arm alone, about its own joint. */
export function drawArmPart(c: Ctx, part: ArmPart) {
  parts[part](c);
}

const up = new Vector3(0, 0, 1),
  across = new Vector3(0, 1, 0),
  turned = new Quaternion();
/** Puts a part where a pose has it: `at` is its joint, and `turn` the way it looks. */
export function placeArmPart(part: ArmPart, pose: ArmPose, place: Vector3, turn: Quaternion) {
  const { shoulder, elbow, wrist, lift, drop } = joints(pose);
  place.set(...(part === 'hand' ? wrist : part === 'fore' ? elbow : shoulder));
  turn.identity();
  if (part === 'carriage' || part === 'hand') return;
  turn.setFromAxisAngle(up, pose.yaw);
  if (part !== 'shoulder') turn.multiply(turned.setFromAxisAngle(across, -(part === 'upper' ? lift : drop)));
}

/** The rail the carriage runs on, and the stand its hand rests on in flight. */
export function drawRail(c: Ctx) {
  const from = firstBay - 0.5,
    to = firstBay + bays * pitch + 0.5;
  for (const y of [armRail.outer, armRail.inner]) slab(c, from, to, y, 0.8, top, armRail.z + 0.1, y === armRail.outer ? silver : steel, { round: 0.2, bevel: 0 });
  for (let i = 0; i <= bays; i++) {
    // The inner rail stands on brackets off the spine's top chord.
    const s = firstBay + i * pitch;
    tube(c, point(s, 0, 7.6), point(s, armRail.inner, top + 0.1), 0.42, silver, { seg: 5, open: true });
  }
  if (!c.fine) return;
  // A stop at each end, and the stand, which spans both rails.
  for (const s of [from + 0.5, to - 0.5]) for (const y of [armRail.outer, armRail.inner]) c.b.box(at(s), y, armRail.z + 0.7, 0.8, 1, 1.3, amber);
  const [x] = joints(parked).wrist;
  c.b.box(x, (armRail.outer + armRail.inner) / 2, armRail.z + 0.1, 1.2, armRail.inner - armRail.outer, 0.5, steel);
  c.b.box(x, armReach.y, armRail.z + 0.5, 1.3, 2.9, 0.5, slate);
}
/** The arm folded for the flight, as part of a hull that never moves it. */
export function drawParkedArm(c: Ctx) {
  const place = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3(1, 1, 1);
  for (const part of armParts) {
    const own = new HullBuilder();
    drawArmPart({ ...c, b: own }, part);
    placeArmPart(part, parked, place, turn);
    c.b.graft(own, new Matrix4().compose(place, turn, size));
  }
}
