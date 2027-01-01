import { Group, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { lifts, restow, stowage, type Load, type Move, type PodSize, type Stowed } from '../../lib/uncharted/pods';
import type { GoodsId } from '../../lib/uncharted/types';
import type { ArmOrders } from './windfall-look';
import { HullBuilder } from '../aurora/mesh';
import { amber, green, lamp, pit, quality, sides, slab, slate, steel, tube, white, type Ctx } from '../classes/kit';
import {
  armParts, armRail, armReach, drawArmPart, parked, placeArmPart, reaching, wristOver, type ArmPose,
} from '../classes/magpie-arm';
import { drawCargo, drawPod, podHalf, podMiddle } from '../classes/magpie-cargo';

// The pods in Windfall's racks, and the arm that lifts them in and out. Her
// game says what she carries. When that changes, the arm brings her racks up
// to date a pod at a time: small tugs run the pods between her starboard side
// and wherever they are going, and the arm takes them over from there.
// All of it is laid on one clock, so a frame asks only where everything is.

/** How high the wrist travels with a pod under it: over the gun on her back and her saddle tanks. Hull units. */
const travel = 26.2;
/** Where pods change hands: so far to starboard of her keel, abeam of the carriage, and how high the middle of the pod is. */
const side = { y: -36, z: 4 };
// A pod on the far side of the spine goes round ahead of the carriage, or astern of it once the mast would be in the way.
const turnAft = 118;
/** Seconds a tug takes to come alongside, and to leave. */
const run = 2.4;
/** The most lifts to watch in one go. Of a bigger change the rest is done before the arm starts. */
export const mostLifts = 10;

/** The poses of one lift: over the side and down to the tug there, over the place in the racks and down to it. */
export function posesFor(pod: Stowed) {
  const middle = podMiddle(pod),
    [px] = middle,
    { from, to } = armRail;
  const port = pod.side > 0,
    aft = port ? px + 120 >= turnAft : px - 26 < from,
    x = Math.min(to, Math.max(from, port ? px + (aft ? 10 : -10) : px + (aft ? 26 : -26)));
  const on = reaching(x, wristOver(middle)),
    low = reaching(x, wristOver([x, side.y, side.z]));
  // Over the side the shoulder always looks the same way, so the way round to a place is in the sign of its angle.
  if (aft && on.yaw > 0) on.yaw -= 2 * Math.PI;
  return { on, over: { ...on, z: travel }, low, out: { ...low, z: travel } };
}

/** One stretch of the arm's work: where it ends and how long it takes. */
export interface Leg {
  to: ArmPose;
  seconds: number;
}
const between = (a: ArmPose, b: ArmPose) =>
  Math.max(0.32, Math.abs(b.x - a.x) / 75, Math.abs(b.yaw - a.yaw) / 2.5, Math.abs(b.out - a.out) / 50, Math.abs(b.z - a.z) / 28);
const still = (a: ArmPose, b: ArmPose) =>
  (['x', 'yaw', 'out', 'z'] as const).every((k) => Math.abs(a[k] - b[k]) < 1e-6);
function trace(from: ArmPose, stops: ArmPose[]): Leg[] {
  const legs: Leg[] = [];
  for (const to of stops) {
    if (!still(from, to)) legs.push({ to, seconds: between(from, to) });
    from = to;
  }
  return legs;
}
const seconds = (legs: readonly Leg[]) => legs.reduce((sum, leg) => sum + leg.seconds, 0);

/** One lift on the clock: when the arm starts for it, takes hold, lets go, and is done. */
export interface Lift extends Move {
  from: ArmPose;
  legs: Leg[];
  start: number;
  grab: number;
  drop: number;
  /** When a tug has the pod alongside, or is there to take it. */
  meet: number;
}
/** The lifts one after the other, from a pose and a time on the clock. */
export function schedule(moves: readonly Move[], from: ArmPose, start: number): Lift[] {
  return moves.map((move) => {
    const { on, over, low, out } = posesFor(move.pod);
    const up = { ...from, z: travel },
      // From over the racks the arm comes back over the side first, the way it went.
      back = Math.abs(from.yaw - out.yaw) < 0.2 ? [] : [out];
    const fetch = trace(from, move.way === 'in' ? [up, out, low] : [up, ...back, over, on]),
      carry = trace(move.way === 'in' ? low : on, move.way === 'in' ? [out, over, on] : [over, out, low]);
    const grab = start + seconds(fetch) + 0.12,
      drop = grab + seconds(carry) + 0.12;
    // The arm waits a moment on the plate as it takes hold, and again before it lets go.
    const pause = (legs: Leg[]) => [...legs, { to: legs.at(-1)!.to, seconds: 0.12 }];
    const lift: Lift = { ...move, from, legs: [...pause(fetch), ...pause(carry)], start, grab, drop, meet: move.way === 'in' ? grab : drop };
    from = carry.at(-1)!.to;
    start = drop;
    return lift;
  });
}
const homeward = (from: ArmPose) =>
  trace(from, [{ ...from, z: travel }, ...(Math.abs(from.yaw + Math.PI / 2) < 0.2 ? [] : [{ ...from, yaw: -Math.PI / 2, z: travel }]), { ...parked, z: travel }, parked]);

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Where the arm is so many seconds into its legs. */
export function poseAt(from: ArmPose, legs: readonly Leg[], t: number): ArmPose {
  for (const { to, seconds } of legs) {
    if (t < seconds) {
      const u = smooth(Math.max(0, t) / seconds),
        mix = (k: keyof ArmPose) => from[k] + (to[k] - from[k]) * u;
      return { x: mix('x'), yaw: mix('yaw'), out: mix('out'), z: mix('z') };
    }
    t -= seconds;
    from = to;
  }
  return from;
}

/** Where a tug holds a pod's middle while it runs in to her side and out again, and how large it looks there: nothing, out of sight. */
function tugAt({ meet, pod }: Lift, clock: number): { at: Vec3; size: number } | undefined {
  const t = clock - meet;
  if (t < -run || t > run) return;
  const { x } = posesFor(pod).low,
    far = (Math.abs(t) / run) ** 2;
  // It comes in from ahead and leaves astern, so one never meets the next.
  return { at: [x - Math.sign(t) * 130 * far, side.y - 230 * far, side.z - Math.sign(t) * 26 * far], size: Math.min(1, (1 - far) * 4) };
}
const sameSeat = (a: Stowed, b: Stowed) => a.side === b.side && a.level === b.level && a.outer === b.outer && a.bay === b.bay;

const context = (): Ctx => ({ ...quality('display'), b: new HullBuilder(), paint: white, racks: 0 });
function drawn(draw: (c: Ctx) => void): BufferGeometry {
  const c = context();
  draw(c);
  return c.b.geometry();
}
// A pod tug: a sled with a clamp that takes a pod by its outboard wall, and a cold gas thruster at each corner.
function tug(c: Ctx) {
  const wall = -podHalf(1)[1];
  slab(c, 115.6, 124.4, wall - 3.1, 2.8, -1.7, 1.9, amber, { round: 0.6, bevel: 0.6, ends: slate });
  slab(c, 117.4, 122.6, wall - 3.1, 2.2, 1.9, 2.7, white, { round: 0.3, bevel: 0.3 });
  for (const end of sides) {
    c.b.box(end * 3.1, wall - 0.9, 0, 1, 1.9, 1, steel);
    c.b.box(end * 3.1, wall - 0.14, 0, 1.6, 0.4, 2.6, slate);
    for (const rise of sides) {
      tube(c, [end * 3.6, wall - 3.1, rise * 1.5], [end * 5.2, wall - 3.1, rise * 2.9], 0.3, steel, { seg: 4, open: true });
      c.b.box(end * 5.5, wall - 3.1, rise * 3.1, 1.3, 1.3, 1.3, slate);
      c.b.box(end * 6.2, wall - 3.1, rise * 3.1, 0.2, 0.8, 0.8, pit);
    }
  }
  c.b.box(0, wall - 4.6, 0.2, 3.2, 0.3, 0.9, lamp, 1.8);
  c.b.box(0, wall - 3.1, 2.9, 0.8, 0.8, 0.5, green, 1.8);
}

/** Her cargo deck on the hull mesh: what stands in the racks, and the arm at its work. */
export function cargoDeck(material: Material) {
  const root = new Group();
  root.name = 'Cargo deck';
  const shapes = new Map<string, BufferGeometry>();
  const shape = (key: string, draw: (c: Ctx) => void) => {
    let made = shapes.get(key);
    if (!made) shapes.set(key, (made = drawn(draw)));
    return made;
  };
  const piece = (name: string, geometry: BufferGeometry) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  };
  const podShape = (size: PodSize, goods: GoodsId) =>
    shape(`pod/${size}/${goods}`, (c) => drawPod(c, [0, 0, 0], size, goods));

  // The arm: each part about its own joint.
  const arm = armParts.map((part) => ({ part, mesh: piece('Cargo arm, ' + part, shape('arm/' + part, (c) => drawArmPart(c, part))) }));
  const place = new Vector3(),
    turn = new Quaternion();
  let pose = parked;
  function stand(next: ArmPose) {
    pose = next;
    for (const { part, mesh } of arm) {
      placeArmPart(part, pose, place, turn);
      mesh.position.copy(place);
      mesh.quaternion.copy(turn);
    }
  }
  stand(parked);

  // The pods nobody is moving, as one mesh, and one of their own for each pod on the move.
  let resting: Mesh | undefined;
  interface Running extends Lift {
    podMesh: Mesh;
    tugMesh: Mesh;
    /** This lift draws its pod from `since` until `until`. Before and after that something else does. */
    since: number;
    until: number;
  }
  let load: readonly Load[] = [],
    tier = 0,
    clock = 0,
    pace = 1,
    // The orders the pace was set by.
    told: ArmOrders | undefined,
    // Every pod where it stands once all the work on the clock is done, and the ones nobody is moving now.
    stowed: Stowed[] = [],
    racked: Stowed[] = [],
    running: Running[] = [],
    home: { from: ArmPose; legs: Leg[]; start: number } | undefined;

  function rest() {
    resting?.removeFromParent();
    resting?.geometry.dispose();
    resting = racked.length ? piece('Cargo', drawn((c) => drawCargo(c, racked))) : undefined;
  }
  const clear = (lift: Running) => {
    lift.podMesh.removeFromParent();
    lift.tugMesh.removeFromParent();
  };
  /** Everything in its place at once, and the arm folded. */
  function finish() {
    running.forEach(clear);
    running = [];
    home = undefined;
    clock = 0;
    stand(parked);
    racked = stowed;
    rest();
  }

  /** Set the arm to work on what has changed. */
  function work() {
    // The lift in hand is done as it was begun. What was planned after it is planned again.
    const hand = running.find((lift) => lift.start <= clock && lift.drop > clock);
    for (const lift of running) {
      if (lift === hand) continue;
      if (lift.start > clock) {
        clear(lift);
        if (lift.way === 'out') racked = [...racked, lift.pod];
      } else if (lift.way === 'in' && lift.until === Infinity) {
        // It is set down, and stands with the rest from now on. Its tug still has a way to go.
        lift.until = clock;
        racked = [...racked, lift.pod];
      }
    }
    running = running.filter((lift) => lift.start <= clock);
    const now = hand?.way === 'in' ? [...racked, hand.pod] : racked,
      next = restow(now, load, tier);
    let moves = lifts(now, next);
    if (moves.length > mostLifts) {
      // Too much to watch: most of it is done at once.
      const ahead = moves.slice(0, moves.length - mostLifts);
      moves = moves.slice(ahead.length);
      stowed = ahead.reduce<Stowed[]>((pods, { way, pod }) => (way === 'in' ? [...pods, pod] : pods.filter((one) => !sameSeat(one, pod))), now);
      finish();
    }
    stowed = next;
    const held = running.find((lift) => lift === hand),
      from = held ? held.legs.at(-1)!.to : pose,
      start = held ? held.drop : clock;
    let plan = schedule(moves, from, start);
    // The first tug needs its time to come in from out of sight.
    if (!held && plan.length) plan = schedule(moves, from, start + Math.max(0, clock + run - plan[0].meet));
    for (const lift of plan) {
      const own = lift.way === 'out' && held?.way === 'in' && sameSeat(held.pod, lift.pod);
      if (own) held.until = held.drop;
      if (lift.way === 'out') racked = racked.filter((pod) => !sameSeat(pod, lift.pod));
      running.push({
        ...lift,
        podMesh: piece('Pod on the move', podShape(lift.pod.size, lift.pod.goods)),
        tugMesh: piece('Pod tug', shape('tug', tug)),
        since: own ? held.drop : -Infinity,
        until: Infinity,
      });
    }
    const last = plan.at(-1) ?? held,
      end = last ? last.legs.at(-1)!.to : pose;
    home = { from: end, legs: homeward(end), start: last ? last.drop : clock };
    pace = Math.min(2.6, Math.max(1, (home.start - clock) / 16));
    told = undefined;
    rest();
    draw();
  }

  /** Put every moving thing where the clock has it. */
  function draw() {
    const lift = running.find((one) => clock < one.drop);
    if (lift) stand(poseAt(lift.from, lift.legs, clock - lift.start));
    else if (home) stand(poseAt(home.from, home.legs, clock - home.start));
    for (const { podMesh, tugMesh, ...one } of running) {
      const { way, pod, grab, drop } = one,
        near = tugAt(one, clock);
      tugMesh.visible = !!near;
      if (near) {
        tugMesh.position.set(...near.at);
        tugMesh.scale.setScalar(near.size);
      }
      podMesh.scale.setScalar(1);
      podMesh.visible = clock >= one.since && clock < one.until;
      if (clock >= grab && clock < drop) {
        const { position } = arm.find(({ part }) => part === 'hand')!.mesh;
        podMesh.position.set(position.x, position.y, position.z - armReach.hand - podHalf(1)[2]);
      } else if (way === 'in' ? clock >= drop : clock < grab) podMesh.position.set(...podMiddle(pod));
      else if (near) {
        podMesh.position.set(...near.at);
        podMesh.scale.setScalar(near.size);
      } else podMesh.visible = false;
    }
  }

  return {
    root,
    /** What she carries, and the tier of her racks. `watched`: the arm moves what has changed. Otherwise it is simply there. */
    show(next: readonly Load[], hold: number, watched: boolean) {
      const same = hold === tier && next.length === load.length && next.every(({ goods, pods }, i) => goods === load[i].goods && pods === load[i].pods);
      if (same) return;
      load = next.map(({ goods, pods }) => ({ goods, pods }));
      tier = hold;
      if (watched) {
        // Nothing to lift, as when a yard has only added racks.
        if (running.length || home || lifts(stowed, restow(stowed, load, tier)).length) work();
        return;
      }
      stowed = stowage(load, tier).flat();
      finish();
    },
    /** True while the arm or a tug is at work. `hurry`: there is no watching it, so it is done at once. */
    tick(dt: number, hurry: boolean, orders: ArmOrders = {}) {
      if (!running.length && !home) return false;
      if (hurry) {
        finish();
        return false;
      }
      if (orders.waits) return false;
      if (orders.within && orders !== told) {
        // From here to the last pod in the time there is. It never dawdles for it.
        if (home) pace = Math.min(4, Math.max(1, (home.start - clock) / orders.within));
        told = orders;
      }
      clock += dt * pace;
      const done = home ? home.start + seconds(home.legs) : 0;
      // Folded, and the last tug out of sight.
      if (clock >= done && running.every((lift) => clock > lift.meet + run)) {
        finish();
        return false;
      }
      draw();
      return true;
    },
    finish,
    /** How the arm stands now. */
    pose: () => pose,
    /** Every pod where it will stand when the work is done. */
    stowed: () => stowed as readonly Stowed[],
    dispose() {
      running = [];
      resting?.geometry.dispose();
      for (const made of shapes.values()) made.dispose();
      shapes.clear();
    },
  };
}
