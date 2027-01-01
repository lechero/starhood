import { Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { lifts, podSizes, restow, seats, stowage, type Load, type Stowed } from '../../lib/uncharted/pods';
import { armRail, armReach, joints, parked, wristOver } from '../classes/magpie-arm';
import { podHalf, podMiddle } from '../classes/magpie-cargo';
import { cargoDeck, mostLifts, poseAt, posesFor, schedule } from './cargo-handling';

// Every pod of every length in every place it can stand, with every rack a yard adds.
const everywhere: Stowed[] = podSizes.flatMap((size) => {
  const all = seats(3),
    open = (seat: (typeof all)[number], bay: number) =>
      all.some((one) => one.side === seat.side && one.level === seat.level && one.outer === seat.outer && one.bay === bay);
  return all
    .filter((seat) => Array.from({ length: size }, (_, i) => seat.bay + i).every((bay) => open(seat, bay)))
    .map((seat): Stowed => ({ ...seat, size, goods: 'food' }));
});
const station = (x: number) => x + 120;

describe('the arm over her racks', () => {
  it('reaches every place on both sides with every length of pod, and the tug beside her', () => {
    expect(everywhere.length).toBeGreaterThan(120);
    for (const pod of everywhere) {
      const { on, over, low, out } = posesFor(pod),
        name = `${pod.size} at ${pod.side}/${pod.level}/${pod.outer}/${pod.bay}`;
      for (const pose of [on, over, low, out]) {
        expect(pose.x, name).toBeGreaterThanOrEqual(armRail.from);
        expect(pose.x, name).toBeLessThanOrEqual(armRail.to);
        const { shoulder, elbow, wrist } = joints(pose);
        expect(Math.hypot(...wrist.map((v, i) => v - shoulder[i])), name).toBeLessThan(armReach.upper + armReach.fore - 1);
        expect(Math.hypot(...elbow.map((v, i) => v - shoulder[i])), name).toBeCloseTo(armReach.upper, 6);
        expect(Math.hypot(...wrist.map((v, i) => v - elbow[i])), name).toBeCloseTo(armReach.fore, 6);
      }
      // The hand comes down on the middle of the lid.
      joints(on).wrist.forEach((v, i) => expect(v, name).toBeCloseTo(wristOver(podMiddle(pod))[i], 6));
    }
  });

  it('never stands on the place it lifts from, and carries a pod clear of all that rises from her deck', () => {
    // Stations from and to, how far out to each side, and how high: mast, cabin, gun, saddle tanks, racks.
    const rises: [from: number, to: number, out: number, high: number][] = [
      [169, 174, 6, 31],
      [174, 240, 17, 16],
      [112, 124, 6, 16.5],
      [73, 166, 5.6, 14.7],
      [72, 164.5, 21, 9.6],
    ];
    for (const pod of everywhere) {
      const name = `${pod.size} at ${pod.side}/${pod.level}/${pod.outer}/${pod.bay}`,
        [long, wide, high] = podHalf(pod.size),
        [px, py] = podMiddle(pod);
      const { on, over, out } = posesFor(pod);
      // Straight up between the rails: the carriage is not over it.
      if (Math.abs(py + 8.6) < 0.1) expect(Math.abs(px - on.x), name).toBeGreaterThan(long + 4.9);
      for (let i = 0; i <= 40; i++) {
        const [x, y, z] = joints(poseAt(over, [{ to: out, seconds: 1 }], i / 40)).wrist,
          under = z - armReach.hand - 2 * high;
        for (const [from, to, beam, top] of rises) {
          const clear = station(x) + long < from || station(x) - long > to || Math.abs(y) - wide > beam || under > top;
          expect(clear, `${name} meets what stands at ${from}, ${i}/40 of the way`).toBe(true);
        }
      }
    }
  });

  it('works without a jump from one lift to the next', () => {
    const from = stowage([{ goods: 'machinery', pods: 8 }, { goods: 'food', pods: 5 }], 0).flat(),
      to = restow(from, [{ goods: 'food', pods: 3 }, { goods: 'ice', pods: 12 }, { goods: 'optics', pods: 2 }], 0);
    const plan = schedule(lifts(from, to), parked, 0);
    expect(plan.length).toBeGreaterThan(5);
    let last = parked,
      clock = 0;
    for (const lift of plan) {
      expect(lift.start).toBeCloseTo(clock, 9);
      expect(lift.grab).toBeGreaterThan(lift.start);
      expect(lift.drop).toBeGreaterThan(lift.grab);
      for (let t = lift.start; t <= lift.drop; t += 0.02) {
        const pose = poseAt(lift.from, lift.legs, t - lift.start);
        expect(Math.abs(pose.x - last.x)).toBeLessThan(3);
        expect(Math.abs(pose.yaw - last.yaw)).toBeLessThan(0.1);
        expect(Math.abs(pose.out - last.out)).toBeLessThan(2);
        expect(Math.abs(pose.z - last.z)).toBeLessThan(1.5);
        last = pose;
      }
      // It closes on the pod where the pod is, and opens where the pod goes.
      const { on, low } = posesFor(lift.pod),
        ends = lift.way === 'in' ? [low, on] : [on, low];
      [lift.grab, lift.drop].forEach((t, i) => expect(poseAt(lift.from, lift.legs, t - lift.start - 1e-9).z).toBeCloseTo(ends[i].z, 6));
      clock = lift.drop;
    }
  });
});

describe('her cargo deck', () => {
  const load = (...lots: [Load['goods'], number][]): Load[] => lots.map(([goods, pods]) => ({ goods, pods }));
  const shown = (root: Object3D, name: string) => root.children.filter((part) => part.name === name && part.visible) as Mesh[];
  const long = (mesh: Mesh) => {
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox!.max.x - mesh.geometry.boundingBox!.min.x;
  };
  const make = () => cargoDeck(new MeshBasicMaterial());
  const work = (deck: ReturnType<typeof cargoDeck>, dt = 0.05) => {
    let t = 0;
    while (deck.tick(dt, false) && t < 120) t += dt;
    return t;
  };

  it('is found as it lies, and the arm folded', () => {
    const deck = make();
    deck.show(load(['machinery', 8]), 0, false);
    expect(deck.tick(0.05, false)).toBe(false);
    expect(shown(deck.root, 'Cargo')).toHaveLength(1);
    expect(shown(deck.root, 'Pod on the move')).toHaveLength(0);
    expect(deck.pose()).toEqual(parked);
    deck.dispose();
  });

  it('brings a pod in from a tug to its place, and folds the arm again', () => {
    const deck = make();
    deck.show(load(['food', 2]), 0, true);
    expect(deck.tick(0.02, false)).toBe(true);
    const [pod] = shown(deck.root, 'Pod on the move');
    // She has nothing yet: it comes from far out to starboard.
    expect(shown(deck.root, 'Cargo')).toHaveLength(0);
    expect(pod.position.y).toBeLessThan(-100);
    expect(shown(deck.root, 'Pod tug')).toHaveLength(1);
    const [place] = deck.stowed();
    let held = 0;
    for (let t = 0; t < 30 && deck.tick(0.02, false); t += 0.02) {
      if (deck.pose().z > 20 && pod.position.z > 15) held++;
      if (!pod.parent) break;
    }
    expect(held).toBeGreaterThan(10);
    expect(shown(deck.root, 'Pod on the move')).toHaveLength(0);
    expect(shown(deck.root, 'Pod tug')).toHaveLength(0);
    const [cargo] = shown(deck.root, 'Cargo');
    cargo.geometry.computeBoundingBox();
    expect((cargo.geometry.boundingBox!.min.x + cargo.geometry.boundingBox!.max.x) / 2).toBeCloseTo(podMiddle(place)[0], 1);
    expect(deck.pose()).toEqual(parked);
    deck.dispose();
  });

  it('moves only what has changed, and ends with what she carries', () => {
    const deck = make();
    deck.show(load(['machinery', 4], ['food', 4]), 0, false);
    const before = deck.stowed();
    deck.show(load(['machinery', 4], ['food', 2], ['ice', 4]), 0, true);
    deck.tick(0.01, false);
    // One double of food goes out and one quad of ice comes in.
    const now = deck.stowed();
    expect(before.filter((pod) => now.includes(pod))).toHaveLength(2);
    expect(work(deck)).toBeGreaterThan(5);
    expect(now.map((pod) => pod.goods).sort()).toEqual(['food', 'ice', 'machinery']);
    expect(shown(deck.root, 'Cargo')).toHaveLength(1);
    deck.dispose();
  });

  it('takes a new order with a pod in its hand, and loses none', () => {
    const deck = make();
    const orders = [load(['ice', 8]), load(['ice', 4], ['metals', 4]), load(['metals', 2]), [], load(['optics', 3], ['ice', 4])];
    deck.show(orders[0], 0, false);
    for (const [i, order] of orders.entries()) {
      deck.show(order, 0, true);
      // Called off in the middle of things, a little later each time.
      for (let t = 0; t < 1.3 + 0.9 * i; t += 0.05) deck.tick(0.05, false);
      // A pod is never drawn twice in one place.
      const places = shown(deck.root, 'Pod on the move').map((pod) => pod.position.toArray().map((v) => v.toFixed(2)).join() + long(pod).toFixed(1));
      expect(new Set(places).size).toBe(places.length);
    }
    work(deck);
    expect(deck.stowed().reduce((n, pod) => n + pod.size, 0)).toBe(7);
    expect(deck.pose()).toEqual(parked);
    expect(shown(deck.root, 'Cargo')).toHaveLength(1);
    expect(shown(deck.root, 'Pod on the move')).toHaveLength(0);
    deck.dispose();
  });

  it('keeps nobody waiting for a big change, and is done at once when nobody can watch', () => {
    const deck = make();
    deck.show(load(['optics', 32]), 0, true);
    deck.tick(0.01, false);
    expect(deck.root.children.filter((part) => part.name === 'Pod on the move')).toHaveLength(mostLifts);
    expect(work(deck)).toBeLessThan(30);
    deck.show(load(['machinery', 32]), 0, true);
    deck.tick(0.5, false);
    expect(deck.tick(0.05, true)).toBe(false);
    expect(deck.pose()).toEqual(parked);
    // Six quads, and four doubles at the ends of the rows.
    expect(deck.stowed().map((pod) => pod.size).sort()).toEqual([2, 2, 2, 2, 4, 4, 4, 4, 4, 4]);
    expect(deck.root.children.filter((part) => part.name.startsWith('Pod'))).toHaveLength(0);
    deck.dispose();
  });

  it('stands still while it is told to wait, and is done in the time it is given', () => {
    const deck = make(), within = (seconds?: number) => {
      deck.show([], 0, false);
      deck.show(load(['machinery', 12]), 0, true);
      deck.tick(0.01, false);
      const orders = seconds ? { within: seconds } : {};
      let t = 0;
      while (shown(deck.root, 'Pod on the move').length && t < 60) {
        deck.tick(0.05, false, orders);
        t += 0.05;
      }
      return t;
    };
    const own = within();
    expect(own).toBeGreaterThan(9);
    expect(within(6)).toBeLessThan(7.5);
    // It has a top speed, and it never dawdles.
    expect(within(0.5)).toBeGreaterThan(2);
    expect(within(500)).toBeLessThan(40);
    deck.show([], 0, true);
    deck.tick(0.05, false);
    const pose = deck.pose();
    for (let t = 0; t < 5; t += 0.05) expect(deck.tick(0.05, false, { waits: true })).toBe(false);
    expect(deck.pose()).toEqual(pose);
    expect(deck.tick(0.05, false)).toBe(true);
    expect(deck.tick(0.05, true, { waits: true })).toBe(false);
    deck.dispose();
  });

  it('leaves everything standing when a yard only adds racks', () => {
    const deck = make();
    deck.show(load(['machinery', 8], ['cells', 3]), 0, false);
    const before = deck.stowed();
    deck.show(load(['machinery', 8], ['cells', 3]), 2, true);
    expect(deck.tick(0.05, false)).toBe(false);
    expect(deck.stowed()).toEqual(before);
    deck.dispose();
  });
});
