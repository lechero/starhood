import { afterEach, expect, it, vi } from 'vitest';
import { fanStep, tabThroughFan } from './fan-tabs';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const fan = ['switch', 'Top', 'Tilt', 'More', 'Zoom', 'Units'];
/** The deck as the page holds it: View's key near the front, its rings inside the rail. */
const page = ['ship', 'View', 'Status', 'Settings', 'Go ashore', 'Zoom in', ...fan, 'slider', 'Zoom out'];

/** Presses Tab from `at` until the page ends, stepping as the browser would. */
function walk(at: string, back: boolean) {
  const seen = [at];
  while (seen.length < 50) {
    const { to, from, over } = fanStep(at, back, 'View', 'Status', fan);
    if (to) at = to;
    else {
      const open = over ? page.filter(stop => !fan.includes(stop)) : page;
      const next = open[open.indexOf(from ?? at) + (back ? -1 : 1)];
      if (!next) return seen;
      at = next;
    }
    seen.push(at);
  }
  throw new Error('Tab goes round: ' + seen.join(' › '));
}
const order = ['ship', 'View', ...fan, 'Status', 'Settings', 'Go ashore', 'Zoom in', 'slider', 'Zoom out'];

it('walks an open fan right after its key, once, and then the rest of the deck', () => {
  expect(walk('ship', false)).toEqual(order);
});

it('walks the same way back', () => {
  expect(walk('Zoom out', true)).toEqual([...order].reverse());
});

it('leaves Tab to the browser while the fan has nothing to stop at', () => {
  for (const at of ['View', 'Status', 'Zoom in']) expect(fanStep(at, false, 'View', 'Status', [])).toEqual({});
});

it('finds the fan again when Tab comes faster than the page', () => {
  vi.useFakeTimers();
  const status = {}, settings = {}, last = vi.fn(), page = { activeElement: settings };
  const box = { inert: false, querySelectorAll: () => [{ matches: () => box.inert, checkVisibility: () => true, focus: last }] };
  const press = () => tabThroughFan({ shiftKey: true, preventDefault() {} } as KeyboardEvent,
    { nextElementSibling: status } as HTMLElement, box as unknown as HTMLElement);
  vi.stubGlobal('document', page);
  // Shift+Tab from Settings to Status passes over the fan. The timer that opens it again has yet to run.
  press();
  expect(box.inert).toBe(true);
  page.activeElement = status;
  press();
  expect(last).toHaveBeenCalledOnce();
  vi.runAllTimers();
  expect(box.inert).toBe(false);
});
