import { expect, it } from 'vitest';
import type { LaneShip } from '../lib/flight/chart-field';
import { drawLanes, laneMarks } from './lanes-chart';

const at: Record<string, { x: number; y: number }> = { earth: { x: 100, y: 0 }, ceres: { x: -60, y: 220 }, moon: { x: 104, y: 2 } };
const sun = { x: 0, y: 0 };
const ship = (over: Partial<LaneShip> = {}): LaneShip => ({ id: 'vi', name: 'Auntie Vi', from: 'earth', to: 'ceres', since: 0, until: 100, full: true, ...over });
const marks = (ships: LaneShip[], elapsed: number) => laneMarks(ships, (id) => at[id], sun, elapsed);

it('has a ship leave one world and come to the other, on a bow that keeps off the Sun', () => {
  const [start] = marks([ship()], 0).marks, [end] = marks([ship()], 100).marks, [half] = marks([ship()], 50).marks;
  expect(start.p).toEqual(at.earth);
  expect(end.p.x).toBeCloseTo(at.ceres.x);
  expect(end.p.y).toBeCloseTo(at.ceres.y);
  const middle = { x: (at.earth.x + at.ceres.x) / 2, y: (at.earth.y + at.ceres.y) / 2 };
  expect(Math.hypot(half.p.x, half.p.y)).toBeGreaterThan(Math.hypot(middle.x, middle.y));
});
it('draws one bow for the ships on one way, and nothing where there is no way to draw', () => {
  const two = marks([ship(), ship({ id: 'b', from: 'ceres', to: 'earth', full: false })], 30);
  expect(two.bows).toHaveLength(1);
  expect(two.marks).toHaveLength(2);
  // In port, off the chart, or between two worlds that are one point here.
  expect(marks([ship({ since: 40 })], 30).marks).toEqual([]);
  expect(marks([ship({ to: 'vesta' })], 30).marks).toEqual([]);
  expect(marks([ship({ to: 'moon' })], 30)).toEqual({ bows: [], marks: [] });
});
it('has a convoy fly in a wedge, each in a place of her own and none off the chart', () => {
  const five = marks(Array.from({ length: 5 }, (_, place) => ship({ id: 's' + place, convoy: { name: 'Wet Cargo', place } })), 50).marks;
  for (const [i, a] of five.entries()) for (const b of five.slice(i + 1)) expect(Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y)).toBeGreaterThan(9);
  expect(five[0].p).toEqual(marks([ship()], 50).marks[0].p);
  for (const { p } of five) expect(Math.hypot(p.x - five[0].p.x, p.y - five[0].p.y)).toBeLessThan(36);
});
it('fills a ship with cargo and leaves an empty one open', () => {
  const fills: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, key: string) => (key === 'fill' ? () => fills.push(String(o.fillStyle)) : (o[key] ?? (() => {}))), set: (o, key: string, v) => ((o[key] = v), true) });
  drawLanes(ctx as unknown as CanvasRenderingContext2D, marks([ship(), ship({ id: 'b', full: false })], 30), () => true);
  expect(new Set(fills).size).toBe(2);
});
