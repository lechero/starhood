import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import type { AirPicture } from './types';
import {
  bearingOf,
  clearOf,
  ease,
  fit,
  floorRings,
  heightOf,
  keepUp,
  openingView,
  plotFrame,
  plotHit,
  ringStep,
  slide,
  turn,
  zoom,
  zoomAt,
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

const places = [
  [0, 0, 0],
  [3_000, 1_000, 0],
  [12_000, -7_000, 0],
  [-210_000, 90_000, 30_000],
  [40_000_000, -9_000_000, -2_000_000],
] as Vec3[];
const wide = { ...view, reach: 60_000_000 };

it('has a pair near the carrier and raiders far out on one plot', () => {
  const frame = plotFrame(900, 600, wide);
  const off = (at: Vec3) => Math.hypot(frame.project(at).x - 450, frame.project(at).y - 300);
  expect(off([5_000, 0, 0])).toBeGreaterThan(15);
  expect(off([200_000, 0, 0])).toBeGreaterThan(off([5_000, 0, 0]) + 50);
  expect(off([50_000_000, 0, 0])).toBeLessThan(frame.rim);
  // To scale the pair would stand on the carrier.
  const scaled = plotFrame(900, 600, { ...wide, near: undefined });
  expect(scaled.project([5_000, 0, 0]).x - 450).toBeLessThan(0.1);
});
it('finds the way back from the screen where distance is squeezed', () => {
  const frame = plotFrame(900, 600, wide);
  for (const point of places) {
    const p = frame.project(point);
    const back = frame.ground(p.x, p.y, point[2]);
    const slip = Math.hypot(...back.map((x, i) => x - point[i]));
    expect(slip).toBeLessThan(1 + 0.002 * Math.hypot(...point));
  }
});
it('keeps bearings true where distance is squeezed, and heights to a degree', () => {
  const angles = (near: number | undefined, at: Vec3) => {
    const p = plotFrame(900, 600, { ...wide, near }).project(at);
    return Math.atan2(p.y - 300, p.x - 450);
  };
  for (const at of places.slice(1)) {
    const floor: Vec3 = [at[0], at[1], 0];
    expect(angles(6_000, floor)).toBeCloseTo(angles(undefined, floor), 6);
    expect(Math.abs(angles(6_000, at) - angles(undefined, at))).toBeLessThan(Math.PI / 180);
    // She stands straight over her own place.
    const frame = plotFrame(900, 600, wide);
    expect(frame.project(at).x).toBeCloseTo(frame.project(floor).x, 6);
  }
});
it('is to scale by itself once it is zoomed in', () => {
  const near = { ...view, reach: 100 };
  expect(plotFrame(900, 600, near).flat).toBe(true);
  const frame = plotFrame(900, 600, { ...view, reach: 1_500 });
  const a = frame.project([500, 0, 0]),
    b = frame.project([1_000, 0, 0]);
  const ratio = Math.hypot(b.x - 450, b.y - 300) / Math.hypot(a.x - 450, a.y - 300);
  expect(ratio).toBeCloseTo(2, 1);
});
it('holds what is under the finger and under the wheel on a squeezed plot', () => {
  const frame = plotFrame(900, 600, wide);
  const held = frame.ground(520, 330);
  const p = plotFrame(900, 600, slide(wide, frame, [520, 330], [560, 310])).project(held);
  expect(Math.hypot(p.x - 560, p.y - 310)).toBeLessThan(25);
  const q = plotFrame(900, 600, zoomAt(wide, [900, 600], [520, 330], 1.2)).project(held);
  expect(Math.hypot(q.x - 520, q.y - 330)).toBeLessThan(25);
  const following = { ...wide, follow: 7 };
  expect(zoomAt(following, [900, 600], [520, 330], 1.2).center).toEqual(wide.center);
});
it('makes the middle larger by the factor of the zoom, at every distance', () => {
  for (const reach of [2_000, 80_000, 40_000_000]) {
    const v = { ...view, reach };
    expect(plotFrame(900, 600, zoom(v, 1.5)).pixels / plotFrame(900, 600, v).pixels).toBeCloseTo(1.5, 4);
  }
});
it('fits the battle into what the panels leave free, and keeps the one it follows in the middle', () => {
  const free = { x: 306, y: 66, w: 828, h: 612 };
  const screen = { width: 1440, height: 756, free };
  const tracks = [{ at: [-190_000, -90_000, -50_000] as Vec3 }, { at: [6_000, 2_000, 0] as Vec3 }];
  const on = (v: typeof view, at: Vec3) => {
    const p = plotFrame(1440, 756, v).project(at);
    return p.x > free.x && p.x < free.x + free.w && p.y > free.y && p.y < free.y + free.h;
  };
  const whole = fit({ ...view, follow: 7, center: tracks[1].at }, tracks, screen);
  expect(whole).toMatchObject({ center: [0, 0, 0], follow: undefined });
  expect(tracks.every((t) => on(whole, t.at))).toBe(true);
  const along = fit({ ...view, follow: 7, center: tracks[1].at }, tracks, screen, true);
  expect(along).toMatchObject({ center: tracks[1].at, follow: 7 });
  expect([...tracks.map((t) => t.at), [0, 0, 0] as Vec3].every((at) => on(along, at))).toBe(true);
});
it('has even rings to scale, and steps of ten where distance is squeezed', () => {
  const even = floorRings({ ...view, near: undefined, reach: 50_000 }, 0.005);
  expect(even.slice(0, 3).map((r) => r.metres)).toEqual([20_000, 40_000, 60_000].slice(0, even.length));
  const v = { ...view, reach: 60_000_000 };
  const full = floorRings(v, plotFrame(900, 600, v).pixels).filter((r) => r.full);
  expect(full.length).toBeGreaterThan(2);
  for (let i = 1; i < full.length; i++) expect(full[i].metres / full[i - 1].metres).toBe(10);
});
it('gives the next tap on a pile to the next one in it', () => {
  const hits = [
    { x: 100, y: 100, radius: 20, track: 1 },
    { x: 102, y: 100, radius: 20, track: 2 },
    { x: 100, y: 100, radius: 90, handle: 'group', behind: true },
  ];
  const picked = [0, 0, 0].reduce<(number | undefined)[]>((seen) => {
    const last = seen.at(-1);
    return [...seen, plotHit(hits, 100, 100, (h) => h.track !== undefined && h.track === last)?.track];
  }, []);
  expect(new Set(picked.slice(0, 2)).size).toBe(2);
  expect(picked[2]).toBe(picked[0]);
  // What lies behind answers only where nothing else does.
  expect(plotHit(hits, 160, 100)?.handle).toBe('group');
});
it('leaves the sides and the top to the panels, and goes round a small thing in a corner', () => {
  const rails = [
    { x: 14, y: 14, w: 288, h: 500 },
    { x: 1138, y: 14, w: 288, h: 380 },
  ];
  const line = { x: 560, y: 24, w: 320, h: 36 };
  const free = clearOf(1440, 756, [...rails, line]);
  expect(free.x).toBeGreaterThan(302);
  expect(free.x + free.w).toBeLessThan(1138);
  expect(free.y).toBeGreaterThan(60);
  expect(clearOf(1440, 756, [{ x: 1300, y: 700, w: 120, h: 40 }])).toEqual({ x: 4, y: 4, w: 1432, h: 748 });
  // Panels all over it leave nothing to go by.
  expect(
    clearOf(400, 300, [
      { x: 0, y: 0, w: 170, h: 300 },
      { x: 180, y: 0, w: 170, h: 300 },
    ]).w,
  ).toBe(392);
});
