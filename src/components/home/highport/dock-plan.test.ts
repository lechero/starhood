import { describe, expect, it } from 'vitest';

import { poseAt, solve, tipOf } from './arm-motion';
import {
  along,
  FLIGHTS,
  HATCH,
  LAUNCH,
  LETS_GO,
  onRails,
  rollAt,
  ROUND,
  RUNWAY,
  STATIONS,
  type Station,
} from './dock-plan';
import { coverCrop, horizon, inScene, OUTLINES, PHONE, PLATE, SUN } from './plate';

const moments = (round: number) => Array.from({ length: round * 10 }, (_, i) => i / 10);
const station = (name: string) => STATIONS.find((s) => s.name === name)!;
const posed = ({ marks }: Station, time: number) => poseAt(marks, ROUND, time);

/** Where the tip of an arm's tool is, in pixels of the picture and in depth. */
function tip(plan: Station, time: number) {
  const { build } = plan,
    foot = plan.head ? plan.foot : onRails(rollAt(time));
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
    for (const t of moments(ROUND)) {
      const pose = posed(plan, t),
        joints = solve(build, pose, pose.tool),
        at = tipOf(build, joints);
      expect(joints.short, `at ${t} s`).toBe(false);
      expect(at.out).toBeCloseTo(pose.out, 3);
      expect(at.up).toBeCloseTo(pose.up, 3);
    }
  });

  it.each(STATIONS)('ends its round where it begins the next: $name', (plan) => {
    const before = posed(plan, ROUND - 0.001),
      after = posed(plan, ROUND + 0.001);
    for (const key of ['yaw', 'out', 'up', 'tool'] as const) expect(after[key]).toBeCloseTo(before[key], 0);
  });

  it.each(STATIONS)('never jerks: $name', (plan) => {
    for (const t of moments(ROUND)) {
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
});

describe('the carriage of the big arm', () => {
  it('stays on its rails, and never jerks', () => {
    for (const t of moments(ROUND)) {
      const at = rollAt(t);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThanOrEqual(1);
      expect(Math.abs(rollAt(t + 0.1) - at) * RUNWAY.run, `at ${t} s`).toBeLessThan(4);
    }
  });

  it('stands still while a box goes down the hatch', () => {
    for (const t of [LETS_GO - 1.5, LETS_GO, LETS_GO + 0.8]) expect(rollAt(t), `at ${t} s`).toBe(0);
  });

  it('is at the dome when it fetches the next one', () => {
    for (const t of [0.6, 2, 24, 25]) expect(rollAt(t), `at ${t} s`).toBe(1);
  });

  it('is the only thing an arm stands on without a head', () =>
    expect(STATIONS.filter(({ head }) => !head).map(({ name }) => name)).toEqual(['loader']));
});

describe('the ship in the berth', () => {
  const loader = station('loader'),
    { points, z: depth } = OUTLINES.ship;
  /** Whether a place in the picture lies inside her outline. */
  const within = (x: number, y: number) =>
    points.reduce((on, [ax, ay], i) => {
      const [bx, by] = points.at(i - 1)!;
      return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on;
    }, false);

  it('takes the box in through her hatch, right under the claw', () => {
    expect(within(HATCH[0], HATCH[1])).toBe(true);
    // Just over it there is nothing of her.
    expect(within(HATCH[0], HATCH[1] - 50)).toBe(false);
    const from = tip(loader, 11.4),
      to = tip(loader, LETS_GO);
    for (const key of ['x', 'z'] as const) expect(Math.abs(to[key] - from[key]), key).toBeLessThan(2);
    expect(Math.abs(to.y - inScene(...HATCH)[1])).toBeLessThan(40);
  });

  it('lies between the towers of the gantry: the west one stands behind her', () => {
    expect(RUNWAY.z).toBeLessThan(depth);
    expect(RUNWAY.x).toBeLessThan(Math.max(...points.map(([x]) => x)));
  });

  it('is welded on from in front', () => {
    const welder = station('welder');
    for (const t of moments(ROUND).filter((m) => posed(welder, m).grip > 0.9))
      expect(tip(welder, t).z, `at ${t} s`).toBeGreaterThan(depth);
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

  it('puts a thing in the scene where it shows up in the picture', () => {
    for (const z of [-420, -60, 0, 120]) {
      const [x, y] = inScene(300, 800, z),
        w = 1 - z / 2600;
      expect(PLATE.width / 2 + (x - PLATE.width / 2) / w).toBeCloseTo(300, 6);
      expect(PLATE.height / 2 + (y - PLATE.height / 2 + 0.3 * z) / w).toBeCloseTo(800, 6);
    }
  });

  it('shows all of the sun on an upright phone', () => {
    const { x } = coverCrop({ width: 390, height: 844 }, { x: 0.05, y: 0.3 });
    expect(x).toBeGreaterThan(PHONE.x);
    expect(x).toBeLessThan(SUN[0] - 45);
  });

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
