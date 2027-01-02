import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import type { AirPicture } from './types';
import {
  bearingOf,
  ease,
  fit,
  heightOf,
  keepUp,
  openingView,
  plotFrame,
  plotHit,
  ringStep,
  slide,
  turn,
  zoom,
} from './view';

const view = { ...openingView, yaw: 0.7, pitch: 0.9, reach: 50_000 };

it('finds the point of the floor that stands under a place on the screen', () => {
  const frame = plotFrame(900, 600, view);
  for (const point of [
    [0, 0, 0],
    [12_000, -7_000, 0],
    [-30_000, 21_000, 4_000],
  ] as Vec3[]) {
    const p = frame.project(point);
    frame.ground(p.x, p.y, point[2]).forEach((x, i) => expect(x).toBeCloseTo(point[i], 3));
  }
});
it('shows height as height and nearness as depth', () => {
  const frame = plotFrame(900, 600, view);
  const low = frame.project([0, 0, 0]),
    high = frame.project([0, 0, 9_000]);
  expect(high.x).toBeCloseTo(low.x, 6);
  expect(high.y).toBeLessThan(low.y);
  expect(high.depth).toBeGreaterThan(low.depth);
});
it('carries the plane along under the finger', () => {
  const frame = plotFrame(900, 600, view);
  const held = frame.ground(300, 250);
  const moved = plotFrame(900, 600, slide(view, frame, [300, 250], [420, 330]));
  const p = moved.project(held);
  expect(p.x).toBeCloseTo(420, 4);
  expect(p.y).toBeCloseTo(330, 4);
});
it('never turns the plot over, and keeps zoom within its ends', () => {
  let v = view;
  for (let i = 0; i < 50; i++) v = turn(v, 40, 90);
  expect(v.pitch).toBeLessThanOrEqual(Math.PI / 2);
  for (let i = 0; i < 50; i++) v = turn(v, -40, -90);
  expect(v.pitch).toBeGreaterThan(0);
  expect(zoom(view, 1e9).reach).toBe(300);
  expect(zoom(view, 1e-9).reach).toBe(120_000_000);
});
it('fits every track on the screen', () => {
  const tracks = [{ at: [200_000, 10_000, 5_000] as Vec3 }, { at: [-90_000, 80_000, -60_000] as Vec3 }];
  const frame = plotFrame(390, 500, fit(view, tracks));
  for (const { at } of tracks) {
    const p = frame.project(at);
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(390);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(500);
  }
});
it('arrives at the view it was sent to', () => {
  const goal = { ...view, reach: 4_000_000, yaw: 2, center: [9_000, 0, 0] as Vec3 };
  let v: typeof goal = view as typeof goal;
  let steps = 0;
  while (v !== goal && steps++ < 200) v = ease(v, goal, 1 / 30) as typeof goal;
  expect(v).toBe(goal);
  expect(steps).toBeLessThan(60);
});
it('reads bearings clockwise and heights upwards', () => {
  expect(bearingOf([1, 0, 0])).toBe(0);
  expect(bearingOf([0, -1, 0])).toBe(90);
  expect(heightOf([1, 0, 1])).toBeCloseTo(45);
});
it('picks a round distance for about four rings', () => {
  for (const reach of [900, 7_300, 55_000, 410_000, 78_000_000]) {
    const step = ringStep(reach);
    expect(reach / step).toBeGreaterThan(1.9);
    expect(reach / step).toBeLessThan(5);
  }
});
it('gives a tap to the nearest thing within its own reach', () => {
  const hits = [
    { x: 100, y: 100, radius: 20, track: 1 },
    { x: 115, y: 100, radius: 20, track: 2 },
  ];
  expect(plotHit(hits, 104, 100)?.track).toBe(1);
  expect(plotHit(hits, 112, 100)?.track).toBe(2);
  expect(plotHit(hits, 200, 100)).toBeUndefined();
});
it('rests while the one it follows does, and lets go of one that is gone', () => {
  const air = (at: Vec3[]) =>
    ({ carrier: { id: 1 }, tracks: at.map((p) => ({ id: 7, at: p })) }) as unknown as AirPicture;
  const following = keepUp({ ...view, follow: 7 }, air([[5, 6, 7]]));
  expect(following.center).toEqual([5, 6, 7]);
  expect(keepUp(following, air([[5, 6, 7]]))).toBe(following);
  expect(keepUp(following, air([[5, 6, 8]])).center).toEqual([5, 6, 8]);
  expect(keepUp(following, air([])).follow).toBeUndefined();
});
