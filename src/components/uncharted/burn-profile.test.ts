import { expect, it, vi } from 'vitest';
import { G } from '~/lib/flight/controls';
import { type Course } from '~/lib/flight/navigation';
import { boundaryLimit, moveBoundary, phaseShare, profileDrag, profileTimes } from './burn-profile';

const course = {
  departure: 100, cutoff: 700, brake: 100700, arrival: 101400, portArcs: 'both',
  outbound: [G, 0, 0], inbound: [-G, 0, 0], drive: 1,
} as Course;

it('drags the two grips in opposite directions and ignores other pointers after capture', () => {
  const select = vi.fn(), resize = vi.fn(), setPointerCapture = vi.fn();
  const drag = profileDrag(select);
  const event = (id: number, y: number) => ({
    button: 0, pointerId: id, currentTarget: { setPointerCapture }, clientY: y,
  } as unknown as PointerEvent);
  drag.start(event(1, 200), 'burn', 600, 150);
  drag.start(event(2, 20), 'brake', 700, 150);
  drag.move(event(2, 44), resize);
  drag.release(event(2, 44));
  expect(setPointerCapture.mock.calls).toEqual([[1]]);
  expect(select).toHaveBeenLastCalledWith('burn');
  expect(resize).not.toHaveBeenCalled();
  drag.move(event(1, 176), resize);
  expect(resize).toHaveBeenLastCalledWith('burn', 1200);
  drag.move(event(1, 224), resize);
  expect(resize).toHaveBeenLastCalledWith('burn', 300);
  drag.release(event(1, 224));
  drag.move(event(1, 200), resize);
  expect(resize).toHaveBeenCalledTimes(2);
  drag.start(event(3, 80), 'brake', 700, 150);
  drag.move(event(3, 104), resize);
  expect(resize).toHaveBeenLastCalledWith('brake', 1400);
  drag.release(event(3, 104));
  drag.move(event(3, 105), resize);
  expect(resize).toHaveBeenCalledTimes(3);
});

it('preserves the opposite boundary, flip allowance and hand-entered timing', () => {
  const base = profileTimes(course, { nodes: [] });
  expect(base).toEqual({ burn: 600, coast: 100000, brake: 700 });
  const longer = moveBoundary(base, 'burn', 1200, false);
  expect(longer).toEqual({ burn: 1200, coast: 99400, brake: 700 });
  expect(profileTimes(course, { nodes: [], burn: 1200 })).toEqual(longer);
  expect(profileTimes(course, { nodes: [] }, longer)).toBe(longer);
  expect(profileTimes(course, { nodes: [], duration: 95000, brake: 900 })).toEqual({
    burn: 600, coast: 93500, brake: 900,
  });
  expect(boundaryLimit(base, 'burn', false)).toBe(86400);
  expect(moveBoundary(base, 'burn', 95000, false, .05)).toEqual({ burn: 95000, coast: 5600, brake: 700 });
  expect(moveBoundary(base, 'brake', 250000, true).coast).toBe(60);
  expect(phaseShare(course, 'burn', 1200)).toBeGreaterThan(phaseShare(course, 'burn', 600));
  expect(phaseShare(course, 'brake', 350)).toBeLessThan(phaseShare(course, 'brake', 700));
});
