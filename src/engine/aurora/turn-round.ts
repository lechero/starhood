import type { Unit } from '../vessel-battle';

// What happens to a fighter between two sorties. She is struck below, fuelled,
// armed, patched and given back to the squadron. It all takes time, and a bay
// has only so many crews, so a controller has to think about whom to call home
// and when. Every time of the flight deck stands in the table below. The
// figures are ours: no book gives any.

/**
 * Seconds, unless a row says otherwise. They were set against what a sortie
 * takes in the exercises: an Eagle fights for two or three minutes, flies home
 * for three or four, and lands nearly dry. A full turn-round of four to five
 * minutes keeps a third of a squadron over the ship if its three flights take
 * turns. A fight that is over in a minute never gets this far.
 */
export const turnRound = {
  /** From the lift or the lock to her stand. Engines safe, chocks in, hoses on. */
  stow: 40,
  /** m/s of Δv one hose puts in her each second. A dry Eagle is full after 200 s, which is most of the time she is down. */
  flow: 25,
  /** For each point of hull she has lost. Half a hull is two minutes, so a hurt fighter is late for her flight. */
  patch: 10,
  /** Her pilots are called from the ready room and strapped in. A flight on alert never leaves her seats. */
  man: 30,
  /** The flight on alert stands in the launch airlocks. To let another one by, she is rolled back first. */
  swap: 10,
  /** Both Petrels are towed inside through the side locks, or out again. */
  clear: 40,
} as const;

/**
 * The one place where weapons join the turn-round. `seconds` is asked as she
 * lands, with the craft as she came home. `load` is called with the craft that
 * leaves the deck, if her crew got as far as arming her. Both are for
 * `rearmSeconds(unit)` and `rearm(unit)` of src/engine/cac/stores.ts.
 */
export const armoury: { seconds: (unit: Unit) => number; load: (unit: Unit) => void } = {
  seconds: () => 0,
  load: () => {},
};

export type TurnStep = 'Waiting' | 'Stow' | 'Fuel' | 'Arms' | 'Patch';
/** One craft in the hands of a crew, or in line for one. It goes into saves as it is. */
export interface TurnJob {
  /** Her berth, as the deck counts them. */
  slot: number;
  /** Which bay she stands in. Each has crews of its own. */
  bay: number;
  landed: number;
  /** When a crew took her on. Not set while she waits for one. */
  begun?: number;
  /** She goes before the others that wait. */
  first?: boolean;
  /** Δv in her tank as she landed, and when she is full. */
  from: number;
  to: number;
  /** Seconds for her weapons, and points of hull to make good. */
  arms: number;
  holes: number;
}

// Fuel first and then rounds, never both at once. Patching comes last: a
// fighter wanted in a hurry can go without it.
const stepsOf = (job: TurnJob): [TurnStep, number][] => [
  ['Stow', turnRound.stow],
  ['Fuel', Math.max(0, job.to - job.from) / turnRound.flow],
  ['Arms', job.arms],
  ['Patch', job.holes * turnRound.patch],
];
/** Seconds a crew needs for her. */
export const workOf = (job: TurnJob) => stepsOf(job).reduce((sum, [, seconds]) => sum + seconds, 0);

/** The crews of every bay and whom they have in hand. */
export class TurnRound {
  private readonly jobs = new Map<number, TurnJob>();
  // When each of them starts, worked out again only when the line changes.
  private starts = new Map<number, number>();
  /** When the first of them is done. Until then a tick costs nothing. */
  next = Infinity;
  constructor(readonly crews: number) {}

  get size() {
    return this.jobs.size;
  }
  has(slot: number) {
    return this.jobs.has(slot);
  }
  checkpoint(now: number) {
    this.begin(now);
    return [...this.jobs.values()].map((job) => ({ ...job }));
  }
  restore(jobs: TurnJob[]) {
    this.jobs.clear();
    for (const job of jobs) this.jobs.set(job.slot, { ...job });
    this.plan();
  }

  add(job: TurnJob, now: number) {
    this.begin(now);
    this.jobs.set(job.slot, job);
    this.plan();
  }
  /** Send these to the head of the line, or back to their places in it. */
  hurry(slots: readonly number[], first: boolean, now: number) {
    this.begin(now);
    for (const slot of slots) {
      const job = this.jobs.get(slot);
      if (job) job.first = first || undefined;
    }
    this.plan();
  }
  /** Whoever is done by now leaves the line. */
  settle(now: number): TurnJob[] {
    if (now < this.next) return [];
    const done = [...this.jobs.values()].filter((job) => this.readyAt(job.slot)! <= now);
    // Their crews are free from the moment each was done, not from now: the
    // clock may have run on a minute since.
    this.begin(now);
    for (const job of done) this.jobs.delete(job.slot);
    this.plan();
    return done;
  }
  /** Take her out of the crew's hands as she stands. */
  pull(slot: number, now: number) {
    const job = this.jobs.get(slot);
    if (!job) return;
    this.begin(now);
    const fuel = this.fuel(slot, now)!;
    const armed = this.reached(job, 'Patch', now);
    const patched = Math.floor(Math.max(0, now - this.readyAt(slot)! + job.holes * turnRound.patch) / turnRound.patch);
    this.jobs.delete(slot);
    // Her crew turns to the next one now, and not when they would have been done.
    this.plan(now);
    return { fuel, armed, patched };
  }
  /** The crews have all the time there is. */
  finish() {
    const done = [...this.jobs.values()];
    this.jobs.clear();
    this.plan();
    return done;
  }

  /** When these would be ready if they came down as they say, after all who are here. Nothing is booked by asking. */
  quote(jobs: readonly TurnJob[], now: number) {
    const then = new TurnRound(this.crews);
    then.restore([...this.checkpoint(now), ...jobs]);
    return jobs.map((job) => then.readyAt(job.slot)!);
  }

  readyAt(slot: number) {
    const job = this.jobs.get(slot);
    return job && this.starts.get(slot)! + workOf(job);
  }
  /** What is being done to her, and for how many more seconds. */
  step(slot: number, now: number): { step: TurnStep; left: number } | undefined {
    const job = this.jobs.get(slot);
    if (!job) return;
    let at = this.starts.get(slot)!;
    if (now < at) return { step: 'Waiting', left: at - now };
    const steps = stepsOf(job);
    for (const [step, seconds] of steps) {
      at += seconds;
      if (now < at) return { step, left: at - now };
    }
    return { step: steps.at(-1)![0], left: 0 };
  }
  /** Δv in her tank by now. */
  fuel(slot: number, now: number) {
    const job = this.jobs.get(slot);
    if (!job) return;
    const pumped = (now - this.starts.get(slot)! - turnRound.stow) * turnRound.flow;
    return Math.max(job.from, Math.min(job.to, job.from + Math.max(0, pumped)));
  }
  /** She is off the lift and on her stand. Before that nobody can send her out again. */
  stowed(slot: number, now: number) {
    const job = this.jobs.get(slot);
    return !!job && this.reached(job, 'Fuel', now);
  }

  /** How many a crew has in hand, and how many wait for one. */
  load(now: number) {
    const busy = [...this.starts.values()].filter((start) => start <= now).length;
    return { busy, waiting: this.jobs.size - busy };
  }

  private reached(job: TurnJob, wanted: TurnStep, now: number) {
    let at = this.starts.get(job.slot)!;
    for (const [step, seconds] of stepsOf(job)) {
      if (step === wanted) return now >= at;
      at += seconds;
    }
    return false;
  }
  // Whoever a crew has laid hands on by now keeps it, whoever comes later.
  private begin(now: number) {
    for (const job of this.jobs.values()) {
      const start = this.starts.get(job.slot)!;
      if (job.begun === undefined && start <= now) job.begun = start;
    }
  }
  // Every bay works through its own line: those in hand first, then whoever
  // was sent to the head, then in order of landing.
  private plan(earliest = -Infinity) {
    this.starts.clear();
    this.next = Infinity;
    for (const bay of new Set([...this.jobs.values()].map((job) => job.bay))) {
      const line = [...this.jobs.values()].filter((job) => job.bay === bay);
      const free = Array<number>(this.crews).fill(earliest);
      const next = () => free.indexOf(Math.min(...free));
      line.sort(
        (a, b) =>
          Number(a.begun === undefined) - Number(b.begun === undefined) ||
          Number(!!b.first) - Number(!!a.first) ||
          a.landed - b.landed ||
          a.slot - b.slot,
      );
      for (const job of line) {
        const crew = next();
        const start = job.begun ?? Math.max(job.landed, free[crew]);
        this.starts.set(job.slot, start);
        free[crew] = start + workOf(job);
        this.next = Math.min(this.next, free[crew]);
      }
    }
  }
}
