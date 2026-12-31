import { afterEach, expect, it, vi } from 'vitest';
import type { Order, Result } from '../lib/flight/navigation';
import { departureScan } from './departure-scan';

class Lane {
  static all: Lane[] = [];
  onmessage!: (event: { data: Result }) => void;
  onerror!: () => void;
  terminate = vi.fn();
  order!: Order;
  constructor() { Lane.all.push(this); }
  postMessage(order: Order) { this.order = order; }
  reply() { this.onmessage({ data: { error: 'slot ' + this.order.delay } }); }
}
afterEach(() => {
  Lane.all = [];
  vi.unstubAllGlobals();
});

it('bounds concurrent work, indexes unordered replies and reuses overlapping slots', () => {
  vi.stubGlobal('Worker', Lane);
  const scan = departureScan({} as Order);
  const update = vi.fn(), failed = vi.fn();
  const close = scan([0, 60, 120, 180], 2, update, failed);
  expect(Lane.all).toHaveLength(2);
  const [a, b] = Lane.all;
  b.reply();
  expect(update).toHaveBeenLastCalledWith([undefined, { error: 'slot 60' }, undefined, undefined]);
  expect(b.order.delay).toBe(120);
  a.reply();
  close();
  expect(a.terminate).toHaveBeenCalledOnce();
  const stop = scan([0, 30, 60], 2, update, failed);
  expect(Lane.all).toHaveLength(3);
  expect(Lane.all[2].order.delay).toBe(30);
  b.reply();
  expect(update).toHaveBeenLastCalledWith([{ error: 'slot 0' }, undefined, { error: 'slot 60' }]);
  Lane.all[2].reply();
  expect(Lane.all[2].terminate).toHaveBeenCalledOnce();
  stop();
  expect(failed).not.toHaveBeenCalled();
});

it('stops sibling workers on an error and ignores late replies', () => {
  vi.stubGlobal('Worker', Lane);
  const update = vi.fn(), failed = vi.fn();
  departureScan({} as Order)([0, 1, 2], 2, update, failed);
  Lane.all[0].onerror();
  Lane.all[1].reply();
  expect(failed).toHaveBeenCalledOnce();
  expect(update).toHaveBeenCalledOnce();
  for (const worker of Lane.all) expect(worker.terminate).toHaveBeenCalledOnce();
});
