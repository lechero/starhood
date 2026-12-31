import { describe, expect, it } from 'vitest';

import { poseAt, solve, tipOf } from './arm-motion';
import { along, FLIGHTS, LAUNCH, ROUND, STATIONS } from './dock-plan';
import { coverCrop, horizon, OUTLINES, PLATE, SUN } from './plate';

const moments = Array.from({ length: ROUND * 10 }, (_, i) => i / 10);

/** Where the tip of an arm's tool is, in pixels of the picture and in depth. */
function tip(name: string, time: number) {
  const { build, foot, marks } = STATIONS.find((s) => s.name === name)!;
  const pose = poseAt(marks, ROUND, time),
    at = tipOf(build, solve(build, pose, pose.tool));
  return { x: foot.x + Math.cos(at.yaw) * at.out, y: foot.y - at.up, z: foot.z + Math.sin(at.yaw) * at.out, pose };
}

describe('the arms of the Highport dock', () => {
  it.each(STATIONS)('reaches every place on its round: $name', ({ build, marks }) => {
    for (const t of moments) {
      const pose = poseAt(marks, ROUND, t),
        joints = solve(build, pose, pose.tool),
        at = tipOf(build, joints);
      expect(joints.short, `at ${t} s`).toBe(false);
      expect(at.out).toBeCloseTo(pose.out, 3);
      expect(at.up).toBeCloseTo(pose.up, 3);
    }
  });

  it.each(STATIONS)('ends its round where it begins the next: $name', ({ marks }) => {
    const before = poseAt(marks, ROUND, ROUND - 0.001),
      after = poseAt(marks, ROUND, ROUND + 0.001);
    for (const key of ['yaw', 'out', 'up', 'tool'] as const) expect(after[key]).toBeCloseTo(before[key], 0);
  });

  it.each(STATIONS)('never jerks: $name', ({ marks }) => {
    for (const t of moments) {
      const a = poseAt(marks, ROUND, t),
        b = poseAt(marks, ROUND, t + 0.1);
      expect(Math.abs(b.yaw - a.yaw), `turn at ${t} s`).toBeLessThan(0.16);
      expect(Math.hypot(b.out - a.out, b.up - a.up), `reach at ${t} s`).toBeLessThan(22);
    }
  });

  it('holds a box with a closed claw, and lets go and takes hold out of sight', () => {
    for (const { name, marks, carries } of STATIONS.filter((s) => s.carries))
      for (const [from, to] of carries!) {
        for (const t of moments.filter((m) => m >= from + 0.7 && m < to - 0.5))
          expect(poseAt(marks, ROUND, t).grip, `${name} at ${t} s`).toBeGreaterThan(0.6);
        for (const t of [from, to]) {
          const at = tip(name, t);
          const cover = Object.values(OUTLINES).find(({ points, z }) => {
            const xs = points.map(([x]) => x);
            return at.z < z && at.x > Math.min(...xs) && at.x < Math.max(...xs);
          });
          expect(cover, `${name} at ${t} s, ${Math.round(at.x)} ${Math.round(at.y)} ${Math.round(at.z)}`).toBeDefined();
          // Even the top of the box is below the edge of what hides it.
          expect(at.y).toBeGreaterThan(Math.min(...cover!.points.map(([, y]) => y)));
        }
      }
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
