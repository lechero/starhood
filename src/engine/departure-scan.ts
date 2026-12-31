import type { Order, Result } from '../lib/flight/navigation';

/** The order is frozen for one open timeline. Keep completed solutions when
 * refining or changing horizons, and identify replies by slot, not arrival
 * order. A busy worker is always cancelled on a new search. */
export function departureScan(order: Order) {
  const cache = new Map<number, Result>();
  return (times: number[], parallel: number, publish: (rows: (Result | undefined)[]) => void, fail: () => void) => {
    const rows = times.map(delay => cache.get(delay));
    const pending = times.flatMap((_, i) => rows[i] ? [] : [i]);
    const workers = new Set<Worker>();
    let active = true;
    const stop = () => {
      active = false;
      for (const worker of workers) worker.terminate();
      workers.clear();
    };
    const error = () => {
      if (!active) return;
      stop();
      fail();
    };
    function assign(worker: Worker) {
      const index = pending.shift();
      if (index === undefined) {
        worker.terminate();
        workers.delete(worker);
        return;
      }
      const delay = times[index];
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        if (!active || !workers.has(worker)) return;
        rows[index] = data;
        cache.set(delay, data);
        if (cache.size > 24) cache.delete(cache.keys().next().value!);
        publish(rows.slice());
        assign(worker);
      };
      try {
        worker.postMessage({ ...order, delay });
      } catch {
        error();
      }
    }
    publish(rows.slice());
    const count = Math.min(pending.length, parallel);
    try {
      for (let i = 0; active && i < count; i++) {
        const worker = new Worker(new URL('../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
        workers.add(worker);
        worker.onerror = worker.onmessageerror = error;
        assign(worker);
      }
    } catch {
      error();
    }
    return stop;
  };
}
