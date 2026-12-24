import { expect, it } from 'vitest';
import { chartViewport } from './chart-viewport';

it('holds the followed ship in the middle of the chart at every scale and puts each fix back when a zoom is reversed', () => {
  const view = chartViewport({});
  // A chart scales about its own origin, the host world or the Sun. The view
  // then moves to the ship, so on screen the picture opens and closes about her.
  const at = (pixels: number) => {
    const ship = { x: 21 * pixels, y: -11 * pixels };
    view.lock(ship);
    return {
      ship: view.screen(ship),
      target: view.screen({ x: ship.x + 30 * pixels, y: ship.y - 42 * pixels, id: 'target' }),
    };
  };
  const start = at(2);
  for (const pixels of [3, 12, 0.01, 480]) expect(at(pixels).ship).toEqual({ x: 0, y: 0 });
  // Twice the scale puts a fix twice as far from her, on the same bearing.
  expect(at(4).target).toEqual({ x: 2 * start.target.x, y: 2 * start.target.y, id: 'target' });
  expect(at(2)).toEqual(start);
});

it('leaves a chart that follows nothing on its own origin', () => {
  const view = chartViewport();
  view.lock({ x: 140, y: -250 });
  expect(view.centre).toEqual({ x: 0, y: 0 });
  expect(view.screen({ x: 140, y: -250 })).toEqual({ x: 140, y: -250 });
});
