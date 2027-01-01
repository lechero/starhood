import { describe, expect, it } from 'vitest';

import { LETS_GO, seatAt, TURN, VISIT, workAt } from '../windfall/deck';
import { poseAt, solve, tipOf } from './arm-motion';
import { along, FLIGHTS, LAUNCH, onBerth, ROUND, STATIONS, type Station } from './dock-plan';
import { coverCrop, horizon, OUTLINES, PLATE, SUN } from './plate';

const moments = (round: number) => Array.from({ length: round * 10 }, (_, i) => i / 10);
const station = (name: string) => STATIONS.find((s) => s.name === name)!;
const posed = ({ marks, round }: Station, time: number) => poseAt(marks, round ?? ROUND, time);

/** Where the tip of an arm's tool is, in pixels of the picture and in depth. */
function tip(plan: Station, time: number) {
  const { build, foot } = plan;
  const pose = posed(plan, time),
    at = tipOf(build, solve(build, pose, pose.tool));
  return { x: foot.x + Math.cos(at.yaw) * at.out, y: foot.y - at.up, z: foot.z + Math.sin(at.yaw) * at.out, pose };
}
/** What hides a place in the picture, if something does. */
const coverOf = (at: { x: number; z: number }) =>
  Object.values(OUTLINES).find(({ points, z }) => {
    const xs = points.map(([x]) => x);
    return at.z < z && at.x > Math.min(...xs) && at.x < Math.max(...xs);
  });

describe('the arms of the Highport dock', () => {
  it.each(STATIONS)('reaches every place on its round: $name', (plan) => {
    const { build } = plan;
    for (const t of moments(plan.round ?? ROUND)) {
      const pose = posed(plan, t),
        joints = solve(build, pose, pose.tool),
        at = tipOf(build, joints);
      expect(joints.short, `at ${t} s`).toBe(false);
      expect(at.out).toBeCloseTo(pose.out, 3);
      expect(at.up).toBeCloseTo(pose.up, 3);
    }
  });

  it.each(STATIONS)('ends its round where it begins the next: $name', (plan) => {
    const round = plan.round ?? ROUND,
      before = posed(plan, round - 0.001),
      after = posed(plan, round + 0.001);
    for (const key of ['yaw', 'out', 'up', 'tool'] as const) expect(after[key]).toBeCloseTo(before[key], 0);
  });

  it.each(STATIONS)('never jerks: $name', (plan) => {
    for (const t of moments(plan.round ?? ROUND)) {
      const a = posed(plan, t),
        b = posed(plan, t + 0.1);
      expect(Math.abs(b.yaw - a.yaw), `turn at ${t} s`).toBeLessThan(0.16);
      expect(Math.hypot(b.out - a.out, b.up - a.up), `reach at ${t} s`).toBeLessThan(22);
    }
  });

  it('holds a box with a closed claw, and lets go and takes hold out of sight', () => {
    for (const plan of STATIONS)
      for (const [from, to] of plan.carries ?? []) {
        for (const t of moments(ROUND).filter((m) => m >= from + 0.7 && m < to - 0.5))
          expect(posed(plan, t).grip, `${plan.name} at ${t} s`).toBeGreaterThan(0.6);
        for (const t of [from, to]) {
          const at = tip(plan, t),
            cover = coverOf(at);
          expect(
            cover,
            `${plan.name} at ${t} s, ${Math.round(at.x)} ${Math.round(at.y)} ${Math.round(at.z)}`,
          ).toBeDefined();
          // Even the top of the box is below the edge of what hides it.
          expect(at.y).toBeGreaterThan(Math.min(...cover!.points.map(([, y]) => y)));
        }
      }
  });

  it('has a hand free when Windfall leaves, and its way there is within reach', () => {
    for (const { name, build, clear } of STATIONS)
      if (clear) expect(solve(build, clear, clear.tool).short, name).toBe(false);
    expect(station('loader').clear).toBeDefined();
  });
});

describe('the pods that the gantry and Windfall hand over', () => {
  const loader = station('loader');
  const held = (t: number) => workAt(t).pods.includes('gantry');

  it('takes the same time as the work on her deck', () => expect(loader.round).toBe(TURN));

  it('sets one down on her aft rack, and takes the other from there', () => {
    const [x, y, z] = onBerth(seatAt('drop').toArray());
    for (const t of [LETS_GO, VISIT + LETS_GO]) {
      const at = tip(loader, t);
      expect(Math.hypot(at.x - x, at.y - y, at.z - z), `at ${t} s`).toBeLessThan(2);
    }
  });

  it('holds them with a closed claw, and has them come and go behind the dome', () => {
    let changes = 0;
    for (const t of moments(TURN)) {
      if (held(t) && held(t - 0.7) && held(t + 0.5)) expect(posed(loader, t).grip, `at ${t} s`).toBeGreaterThan(0.6);
      const gone = (at: number) => workAt(at).pods.filter((holder) => holder === 'gone').length;
      if (gone(t) === gone(t + 0.1)) continue;
      changes++;
      const at = tip(loader, t),
        cover = coverOf(at);
      expect(cover, `at ${t} s, ${Math.round(at.x)} ${Math.round(at.y)} ${Math.round(at.z)}`).toBeDefined();
      expect(at.y).toBeGreaterThan(Math.min(...cover!.points.map(([, y]) => y)));
    }
    expect(changes).toBeGreaterThan(1);
  });
});

describe('the traffic at Highport', () => {
  it.each([...FLIGHTS, LAUNCH])('flies through every point of its way', ({ way, period, takes }) => {
    way.forEach((point, i) => {
      const at = along(way, i / (way.length - 1));
      point.forEach((v, k) => expect(at[k]).toBeCloseTo(v, 6));
    });
    expect(takes).toBeLessThan(period);
  });
});

describe('the Highport picture', () => {
  it('has the sun on the horizon', () => expect(Math.abs(horizon(SUN[0]) - SUN[1])).toBeLessThan(20));

  it('is cropped as object-fit: cover crops it', () => {
    const wide = coverCrop({ width: 2560, height: 1080 }, { x: 0.5, y: 0.38 });
    expect(wide.width).toBeCloseTo(PLATE.width, 6);
    expect(wide.y).toBeCloseTo((PLATE.height - wide.height) * 0.38, 6);
    const tall = coverCrop({ width: 390, height: 565 }, { x: 0.08, y: 0.3 });
    expect(tall.height).toBeCloseTo(PLATE.height, 6);
    expect(tall.x).toBeCloseTo((PLATE.width - tall.width) * 0.08, 6);
    expect(tall.width / tall.height).toBeCloseTo(390 / 565, 6);
  });
});
