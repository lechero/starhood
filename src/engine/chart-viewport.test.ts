import { expect, it } from 'vitest';
import { ChartAnchor, chartViewport } from './chart-viewport';

it('keeps a chart fix and its tap target at the wheel or pinch centre through a reversal', () => {
  const anchor = new ChartAnchor();
  const view = chartViewport({ anchor });
  const point = (pixels: number) => {
    const ship = { x: 21 * pixels, y: -11 * pixels };
    view.lock(ship, pixels, 390, 600);
    return view.screen({ x: ship.x + 30 * pixels, y: ship.y - 42 * pixels, id: 'target' });
  };
  const expected = point(2);
  anchor.aim(expected.x, expected.y, true);
  expect(point(3)).toEqual(expected);
  anchor.aim(expected.x, expected.y, false);
  expect(point(4)).toEqual(expected);
  expect(point(2)).toEqual(expected);
  expect(anchor.offset).toEqual({ x: 0, y: 0 });
});

it('bounds off-centre zoom and restores the followed position on an explicit fit', () => {
  const anchor = new ChartAnchor();
  anchor.project(1, 320, 568);
  anchor.aim(140, -250, true);
  anchor.project(12, 320, 568);
  expect(Math.abs(anchor.offset.x)).toBeLessThan(160);
  expect(Math.abs(anchor.offset.y)).toBeLessThan(284);
  expect(anchor.settle(0.1)).toBe(false);
  anchor.release();
  expect(anchor.settle(0.016)).toBe(true);
  expect(anchor.settle(10)).toBe(false);
  expect(anchor.offset).toEqual({ x: 0, y: 0 });
});
