import { Group, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';

import { parked, placeArmPart, reaching, wristOver, type ArmPart, type ArmPose } from '~/engine/classes/magpie-arm';
import { podMiddle } from '~/engine/classes/magpie-cargo';
import { shapeOf } from '../plain-shape';
import type { ShipParts } from './build';
import { SCALE, SEATS, type SeatName } from './points';

// Windfall put together from the parts of the yard, and the work on her deck.
// One pod comes aboard and one leaves in every turn: the gantry sets the first
// one down on her aft rack, her own arm stows it forward and fetches the other
// one out, and the gantry takes that away. So nothing ever appears from nowhere.

/** Seconds from one visit of the gantry to the next, and until it all begins again with the two places swapped. */
export const VISIT = 26,
  TURN = 2 * VISIT;
/** When the gantry lets go of a pod, counted from the start of its visit. It takes one at the same moment of the other visit. */
export const LETS_GO = 13.8;
/** When the gantry has the pod that it brings, and when it has put the other one away. */
const BRINGS = 0.6,
  GONE = VISIT + 25;

/** How high the wrist travels with a pod under it, in hull units: over the gun on her back. */
const TRAVEL = 26.2;
const poses = (seat: SeatName) => {
  const middle = podMiddle(SEATS[seat]),
    on = reaching(middle[0] - 10, wristOver(middle));
  return { on, over: { ...on, z: TRAVEL } };
};

type Marks = readonly (readonly [at: number, pose: ArmPose])[];
const GRABS = 19,
  STOWS = 25.2,
  FETCHES = 29.4,
  BRINGS_BACK = 35.4;
const round = (into: SeatName, out: SeatName): Marks => {
  const drop = poses('drop'),
    to = poses(into),
    from = poses(out),
    ready = { ...drop.over, yaw: 0.2 };
  return [
    [14.6, parked],
    [16.2, { ...parked, z: TRAVEL }],
    [17.6, drop.over],
    [GRABS - 0.2, drop.on],
    [GRABS + 0.2, drop.on],
    [20.6, drop.over],
    [23.8, to.over],
    [STOWS - 0.2, to.on],
    [STOWS + 0.2, to.on],
    [26.7, to.over],
    [28, from.over],
    [FETCHES - 0.2, from.on],
    [FETCHES + 0.2, from.on],
    [30.8, from.over],
    [34, drop.over],
    [BRINGS_BACK - 0.2, drop.on],
    [BRINGS_BACK + 0.2, drop.on],
    [36.3, { ...drop.over, z: 19 }],
    [37.2, ready],
    [38.6, { ...parked, z: TRAVEL }],
    [39.7, parked],
  ];
};
const ROUNDS = [round('fore', 'aft'), round('aft', 'fore')] as const;

const gently = (t: number) => t * t * (3 - 2 * t);
function poseIn(marks: Marks, t: number): ArmPose {
  const i = marks.findIndex(([at]) => at > t);
  if (i < 0) return marks.at(-1)![1];
  if (!i) return marks[0][1];
  const [from, a] = marks[i - 1],
    [to, b] = marks[i],
    u = gently((t - from) / (to - from)),
    mix = (k: keyof ArmPose) => a[k] + (b[k] - a[k]) * u;
  return { x: mix('x'), yaw: mix('yaw'), out: mix('out'), z: mix('z') };
}

/** Who has a pod: a place in her racks, her own arm, the gantry, or nobody any more. */
export type Holder = SeatName | 'hand' | 'gantry' | 'gone';
/** How the deck stands at a time: her arm, the pod that comes and the one that goes. */
export function workAt(time: number): { arm: ArmPose; pods: readonly [Holder, Holder] } {
  const turn = Math.floor(time / TURN),
    t = time - turn * TURN,
    odd = Math.abs(turn % 2);
  const [into, out] = (odd ? ['aft', 'fore'] : ['fore', 'aft']) as [SeatName, SeatName];
  const comes: Holder = t < BRINGS ? 'gone' : t < LETS_GO ? 'gantry' : t < GRABS ? 'drop' : t < STOWS ? 'hand' : into;
  const goes: Holder =
    t < FETCHES ? out : t < BRINGS_BACK ? 'hand' : t < VISIT + LETS_GO ? 'drop' : t < GONE ? 'gantry' : 'gone';
  return { arm: poseIn(ROUNDS[odd], t), pods: [comes, goes] };
}

/** When she is called away in the middle of her work, her arm runs on to the end of it, or back to where it began. */
export function calledAway(time: number, hurry: number) {
  const turn = Math.floor(time / TURN) * TURN,
    t = time - turn;
  if (t <= 14.6 || t >= 39.7) return time;
  return turn + t + ((t < 27 ? 14.6 : 39.7) - t) * hurry;
}

/** From hull units and the yard's axes to her frame here. */
const turned = ([x, y, z]: readonly [number, number, number], to = new Vector3()) =>
  to.set(-y * SCALE, z * SCALE, -x * SCALE);
/** The middle of a pod in one of those places. */
export const seatAt = (seat: SeatName) => turned(podMiddle(SEATS[seat]));
/** How far the middle of a pod hangs under the wrist that holds it. */
const UNDER_WRIST = wristOver([0, 0, 0])[2] * SCALE;

/** All of her in one group. */
export function assemble(parts: ShipParts, material: Material) {
  const root = new Group(),
    shapes: BufferGeometry[] = [];
  const piece = (shape: BufferGeometry) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const made = (part: ShipParts['hull']) => {
    const shape = shapeOf(part);
    shapes.push(shape);
    return shape;
  };
  piece(made(parts.hull));
  piece(made(parts.load));
  const arm = (Object.keys(parts.arm) as ArmPart[]).map((part) => ({ part, mesh: piece(made(parts.arm[part])) })),
    podShape = made(parts.pod),
    pods = [0, 1, 2].map(() => piece(podShape));
  const at = new Vector3(),
    turn = new Quaternion(),
    wrist = new Vector3();
  function stand(pose: ArmPose) {
    for (const { part, mesh } of arm) {
      placeArmPart(part, pose, at, turn);
      turned([at.x, at.y, at.z], mesh.position);
      mesh.quaternion.set(-turn.y, turn.z, -turn.x, turn.w);
      if (part === 'hand') wrist.copy(mesh.position);
    }
  }
  return {
    root,
    lamps: parts.lamps,
    /** As she flies: the arm folded, and aboard what she had when she was called away at that time. Otherwise her racks are full. */
    stow(time?: number) {
      stand(parked);
      const aboard: readonly Holder[] = time === undefined ? ['drop', 'aft', 'fore'] : workAt(calledAway(time, 1)).pods;
      pods.forEach((pod, i) => {
        const at = aboard[i];
        pod.visible = at === 'drop' || at === 'aft' || at === 'fore';
        if (pod.visible) pod.position.copy(seatAt(at as SeatName));
      });
    },
    /** At work, with the place where the gantry holds a pod in her own frame. */
    work(time: number, gantry: Vector3) {
      const now = workAt(time);
      stand(now.arm);
      pods[2].visible = false;
      now.pods.forEach((holder, i) => {
        const pod = pods[i];
        pod.visible = holder !== 'gone';
        if (holder === 'gantry') pod.position.copy(gantry);
        else if (holder === 'hand') pod.position.copy(wrist).y -= UNDER_WRIST;
        else if (holder !== 'gone') pod.position.copy(seatAt(holder));
      });
    },
    dispose() {
      for (const shape of shapes) shape.dispose();
    },
  };
}
export type Ship = ReturnType<typeof assemble>;
