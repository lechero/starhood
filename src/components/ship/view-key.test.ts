import { expect, it } from 'vitest';
import { viewKey } from './view-key';

const here = { above: false, middle: 'Windfall' };

it('goes between top down and perspective, and says which comes next', () => {
  expect(viewKey(here)).toEqual({ does: 'top', label: 'Switch to top down' });
  expect(viewKey({ ...here, above: true })).toEqual({ does: 'angled', label: 'Switch to perspective' });
});

it('brings a view that has gone astray back first, whichever way it looks', () => {
  for (const above of [false, true]) {
    expect(viewKey({ ...here, above, astray: 'slid', middle: 'Mars' })).toEqual({ does: 'center', label: 'Center Mars' });
    expect(viewKey({ ...here, above, astray: 'pinned' })).toEqual({ does: 'grid', label: 'Center Windfall' });
    expect(viewKey({ ...here, above, coursePart: true }).does).toBe('course');
    expect(viewKey({ ...here, above, following: 'Red Kite', astray: 'slid' }).label).toBe('Resume following Red Kite');
  }
});

it('takes one press back to the voyage view, and never two to leave top down', () => {
  expect(viewKey({ ...here, astray: 'turned' }).does).toBe('voyage');
  expect(viewKey({ ...here, above: true, astray: 'turned' }).does).toBe('angled');
});
