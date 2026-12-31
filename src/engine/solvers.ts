import type { Result } from '../lib/flight/navigation';
import type { Ask } from '../lib/flight/solve';

interface Job {
  key: string;
  ask: Ask;
  /** 0 for what the pilot is waiting for. Higher for what may be wanted next. */
  rank: number;
  listeners: Set<(result: Result) => void>;
}

const failed: Result = { error: 'Could not calculate this transfer. Try again.' };
const KEPT = 64;

/** Course workers that stay warm between edits.
 *
 * Starting a worker takes longer than most courses do, so none is thrown away
 * while a core is free. An edit goes to an idle worker at once. The one it
 * replaces may finish, and its answer is kept: a lever pushed back finds its
 * course ready. Only when every worker is busy does an edit interrupt one. */
export class Solvers {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Job>();
  private queue: Job[] = [];
  private readonly kept = new Map<string, Result>();

  constructor(private readonly limit: () => number) {}

  /** The answer to a question asked before. */
  known(ask: Ask) {
    return this.kept.get(JSON.stringify(ask));
  }

  /** Ask for a course. The reply never comes before this returns. Call what
   * it returns to stop waiting. */
  solve(ask: Ask, rank: number, done: (result: Result) => void): () => void {
    const key = JSON.stringify(ask);
    let waiting = true;
    const listener = (result: Result) => {
      if (waiting) done(result);
      waiting = false;
    };
    const known = this.kept.get(key);
    if (known) {
      // Read again, so the oldest answers make way first.
      this.kept.delete(key);
      this.kept.set(key, known);
      queueMicrotask(() => listener(known));
      return () => {
        waiting = false;
      };
    }
    let job = [...this.running.values(), ...this.queue].find((other) => other.key === key);
    if (job) job.rank = Math.min(job.rank, rank);
    else this.queue.push((job = { key, ask, rank, listeners: new Set() }));
    job.listeners.add(listener);
    this.next();
    return () => {
      waiting = false;
      job.listeners.delete(listener);
      if (!job.listeners.size) this.queue = this.queue.filter((other) => other !== job);
    };
  }

  private next() {
    this.queue.sort((a, b) => a.rank - b.rank);
    while (this.queue.length) {
      const job = this.queue[0];
      const limit = Math.max(1, this.limit());
      // Work ahead leaves a worker free for the next edit.
      if (job.rank && this.running.size >= Math.max(1, limit - 1)) return;
      if (this.running.size >= limit && !this.interrupt(job.rank)) return;
      this.queue.shift();
      let worker: Worker;
      try {
        worker =
          this.idle.pop() ??
          new Worker(new URL('../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
      } catch {
        this.settle(job, failed);
        continue;
      }
      this.running.set(worker, job);
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        if (this.running.get(worker) !== job) return;
        this.running.delete(worker);
        this.idle.push(worker);
        this.kept.set(job.key, data);
        if (this.kept.size > KEPT) this.kept.delete(this.kept.keys().next().value!);
        this.settle(job, data);
        this.next();
      };
      worker.onerror = worker.onmessageerror = () => {
        if (this.running.get(worker) !== job) return;
        this.running.delete(worker);
        worker.terminate();
        this.settle(job, failed);
        this.next();
      };
      worker.postMessage(job.ask);
    }
  }

  private settle(job: Job, result: Result) {
    for (const listener of job.listeners) listener(result);
    job.listeners.clear();
  }

  /** Make room: first a job nobody waits for, then the least urgent. */
  private interrupt(rank: number) {
    const busy = [...this.running].sort(
      ([, a], [, b]) => Number(!!a.listeners.size) - Number(!!b.listeners.size) || b.rank - a.rank,
    );
    const [worker, job] = busy[0];
    if (job.listeners.size && job.rank <= rank) return false;
    this.running.delete(worker);
    worker.terminate();
    if (job.listeners.size) this.queue.push(job);
    return true;
  }

  /** Stop every worker. Answers already found stay. */
  close() {
    for (const worker of [...this.idle, ...this.running.keys()]) worker.terminate();
    this.idle.length = 0;
    this.running.clear();
    this.queue = [];
  }
}
