import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Result } from '../lib/flight/navigation';
import type { Ask } from '../lib/flight/solve';
import { Solvers } from './solvers';

class Bench {
  static all: Bench[] = [];
  onmessage!: (event: { data: Result }) => void;
  onerror!: () => void;
  asked: string[] = [];
  terminate = vi.fn();
  constructor() {
    Bench.all.push(this);
  }
  postMessage(ask: { name: string }) {
    this.asked.push(ask.name);
  }
  answer(text: string) {
    this.onmessage({ data: { error: text } });
  }
}
const ask = (name: string) => ({ name }) as unknown as Ask;
beforeEach(() => {
  vi.stubGlobal('Worker', Bench);
});
afterEach(() => {
  vi.unstubAllGlobals();
  Bench.all.length = 0;
});

it('keeps a worker warm and remembers its answers', async () => {
  const pool = new Solvers(() => 3);
  const got: string[] = [];
  const done = (r: Result) => got.push('error' in r ? r.error : '');
  pool.solve(ask('a'), 0, done);
  Bench.all[0].answer('A');
  pool.solve(ask('b'), 0, done);
  expect(Bench.all).toHaveLength(1);
  Bench.all[0].answer('B');
  expect(pool.known(ask('a'))).toEqual({ error: 'A' });
  pool.solve(ask('a'), 0, done);
  expect(got).toEqual(['A', 'B']);
  await Promise.resolve();
  expect(got).toEqual(['A', 'B', 'A']);
  expect(Bench.all[0].asked).toEqual(['a', 'b']);
});

it('lets a replaced edit finish while another worker is free, and interrupts it when none is', () => {
  let cores = 2;
  const pool = new Solvers(() => cores);
  const old = vi.fn(),
    current = vi.fn(),
    last = vi.fn();
  pool.solve(ask('old'), 0, old)();
  pool.solve(ask('current'), 0, current);
  expect(Bench.all.map((w) => w.asked[0])).toEqual(['old', 'current']);
  expect(Bench.all[0].terminate).not.toHaveBeenCalled();
  Bench.all[0].answer('late');
  expect(old).not.toHaveBeenCalled();
  expect(pool.known(ask('old'))).toEqual({ error: 'late' });
  cores = 1;
  pool.solve(ask('current'), 0, () => {})();
  const stop = pool.solve(ask('last'), 0, last);
  // Somebody still waits for the current one, so the last has to queue.
  expect(Bench.all[1].terminate).not.toHaveBeenCalled();
  Bench.all[1].answer('now');
  expect(current).toHaveBeenCalledOnce();
  expect(Bench.all.some((w) => w.asked.includes('last'))).toBe(true);
  stop();
  pool.solve(ask('newest'), 0, () => {});
  expect(Bench.all.filter((w) => w.terminate.mock.calls.length)).toHaveLength(1);
});

it('works ahead with one worker held back for an edit', () => {
  const pool = new Solvers(() => 3);
  const rows: string[] = [];
  for (const name of ['1', '2', '3', '4']) pool.solve(ask(name), 1, () => rows.push(name));
  expect(Bench.all).toHaveLength(2);
  pool.solve(ask('edit'), 0, () => rows.push('edit'));
  expect(Bench.all).toHaveLength(3);
  Bench.all[2].answer('');
  Bench.all[0].answer('');
  Bench.all[1].answer('');
  expect(rows).toEqual(['edit', '1', '2']);
  // A job that was only being prepared makes way, and is taken up again.
  const lone = new Solvers(() => 1);
  Bench.all.length = 0;
  lone.solve(ask('ahead'), 1, () => rows.push('ahead'));
  lone.solve(ask('urgent'), 0, () => rows.push('urgent'));
  expect(Bench.all[0].terminate).toHaveBeenCalledOnce();
  Bench.all[1].answer('');
  Bench.all[1].answer('');
  expect(rows.slice(-2)).toEqual(['urgent', 'ahead']);
});

it('asks once for what two are waiting for, and survives a crash', () => {
  const pool = new Solvers(() => 2);
  const a = vi.fn(),
    b = vi.fn();
  pool.solve(ask('same'), 1, a);
  pool.solve(ask('same'), 0, b);
  expect(Bench.all).toHaveLength(1);
  Bench.all[0].onerror();
  expect(a.mock.calls[0][0].error).toMatch(/Try again/);
  expect(b).toHaveBeenCalledOnce();
  pool.solve(ask('same'), 0, b);
  expect(Bench.all).toHaveLength(2);
  pool.close();
  expect(Bench.all[1].terminate).toHaveBeenCalledOnce();
});
