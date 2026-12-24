import { expect, it } from 'vitest';
import { worldMarks } from './chart-outskirts';
import { chartViewport, clearBounds } from './chart-viewport';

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

it('marks a world off the view on her bearing from the followed ship, and a zoom leaves the mark where it is', () => {
  const view = chartViewport({});
  // The clear part of a desktop chart: less at the top and under the ruler.
  const clear = clearBounds(1280, 592, { left: 0, top: 40, right: 96, bottom: 0 });
  const marks = (pixels: number) => {
    const ship = { x: 21 * pixels, y: -11 * pixels };
    view.lock(ship);
    const worlds = [
      { id: 'jupiter', km: 5, x: ship.x + 900 * pixels, y: ship.y - 300 * pixels },
      { id: 'saturn', km: 9, x: ship.x - 200 * pixels, y: ship.y + 700 * pixels },
    ];
    return worldMarks(worlds, view.centre, clear, [], []).map(({ x, y, members: [world] }) => ({
      id: world.id,
      at: view.screen({ x, y }),
      world: view.screen({ x: world.x, y: world.y }),
    }));
  };
  const wide = marks(1);
  expect(wide.map((mark) => mark.id)).toEqual(['jupiter', 'saturn']);
  for (const { at, world } of wide) {
    // On the line from her to the world, short of it, at the edge of the clear part.
    expect(at.x * world.y - at.y * world.x).toBeCloseTo(0, 6);
    expect(at.x * world.x + at.y * world.y).toBeGreaterThan(0);
    expect(Math.hypot(at.x, at.y)).toBeLessThan(Math.hypot(world.x, world.y));
    expect(at.x === clear.right - 11 || at.y === clear.bottom - 11).toBe(true);
  }
  // Closing in sends each world farther off along the same bearing.
  for (const pixels of [2, 7, 40]) {
    const closer = marks(pixels);
    closer.forEach(({ at }, i) => {
      expect(at.x).toBeCloseTo(wide[i].at.x, 6);
      expect(at.y).toBeCloseTo(wide[i].at.y, 6);
    });
  }
});
