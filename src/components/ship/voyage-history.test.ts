import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { modalBack } from './voyage-history';

// A browser's history as far as dialogs use it: going back answers later, with a popstate.
let steps: unknown[] = [];
let listeners: ((event: object) => void)[] = [];
const turn = () => new Promise((done) => setTimeout(done, 10));
beforeEach(() => {
  steps = [null];
  listeners = [];
  vi.stubGlobal('history', {
    get state() {
      return steps.at(-1);
    },
    pushState: (state: unknown) => steps.push(state),
    replaceState: (state: unknown) => (steps[steps.length - 1] = state),
    back: () =>
      setTimeout(() => {
        steps.pop();
        for (const listener of [...listeners]) listener({});
      }, 0),
  });
  vi.stubGlobal('window', {
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => (listeners = listeners.filter((l) => l !== listener)),
  });
});
afterEach(() => vi.unstubAllGlobals());
const dialog = () => ({ open: true }) as HTMLDialogElement;

it('takes its step back when a dialog closes', async () => {
  const close = modalBack(dialog(), () => {});
  expect(steps).toHaveLength(2);
  close();
  await turn();
  expect(steps).toEqual([null]);
});
it('lets one dialog hand over to another without closing it', async () => {
  const gone = vi.fn();
  const first = modalBack(dialog(), () => {});
  first();
  const second = modalBack(dialog(), gone);
  await turn();
  expect(gone).not.toHaveBeenCalled();
  expect(steps).toHaveLength(2);
  // Back still closes the new one, and nothing is left behind.
  history.back();
  await turn();
  expect(gone).toHaveBeenCalledTimes(1);
  second();
  await turn();
  expect(steps).toEqual([null]);
});
it('closes only the dialog on top', async () => {
  const under = vi.fn(),
    over = vi.fn();
  const first = modalBack(dialog(), under);
  const second = modalBack(dialog(), over);
  history.back();
  await turn();
  expect([over.mock.calls.length, under.mock.calls.length]).toEqual([1, 0]);
  second();
  first();
  await turn();
  expect(steps).toEqual([null]);
});
