import type { Course } from '~/lib/flight/navigation';
import type { TrafficView } from '~/engine/trade-chart';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { transponders } from '~/lib/economy/traffic';
import type { Career } from '~/lib/world/career';
import type { Request, Response, Settled } from '~/lib/world/market.worker';
import type { Command } from '~/lib/world/trading';
import type { ContractCommand } from '~/lib/world/desk';
import type { LentCommand } from '~/lib/world/lent-ship';

// Paint between authoritative events on the UI thread. Only the worker settles
// arrivals and orders. A command at a busy tick is checked against the new price.
export class MarketSession implements TrafficView {
  readonly ships = transponders();
  readonly player = this.ships.length + 1;
  readonly epoch: number;
  selected = this.player;
  revision = 0;
  beltCourse: Course | null = null;
  miningShip?: number;
  time: number;
  private next = Infinity;
  private busy = true;
  private queued?: Command | ContractCommand | LentCommand;
  private sending = false;
  private away = 0;
  private readonly worker = new Worker(new URL('../../lib/world/market.worker.ts', import.meta.url), {
    type: 'module',
  });

  constructor(career: Career, commit: (result: Settled) => void, failed: (message: string) => void) {
    this.epoch = career.trade?.epoch ?? career.clock.jd;
    this.time = Math.max(career.trade?.time ?? 0, (career.clock.jd - this.epoch) * DAY);
    this.worker.onerror = () => failed('Trading is unavailable. Reload to restore your last save.');
    this.worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if ('error' in data) {
        failed(data.error);
        return;
      }
      this.busy = false;
      this.next = data.next;
      this.time = data.career.trade!.time;
      if (data.beltCourse !== undefined) this.beltCourse = data.beltCourse;
      const miner = data.career.trade?.belt?.run?.shipId;
      this.miningShip = miner ? this.player + data.career.ships.findIndex((s) => s.id === miner) : undefined;
      for (const s of data.changes) this.ships[s.id - 1] = s;
      if (data.changes.length) this.revision++;
      if (data.handled) this.sending = false;
      commit(data);
      if (this.queued || this.away) this.send();
    };
    this.post({ open: career });
  }
  get jd() {
    return this.epoch + (this.time + this.away) / DAY;
  }
  private post(request: Request) {
    this.worker.postMessage(request);
  }
  private send() {
    if (this.busy) return;
    this.busy = true;
    this.time += this.away;
    this.away = 0;
    this.post({ until: this.time, command: this.queued });
    this.queued = undefined;
  }
  order(command: Command | ContractCommand | LentCommand) {
    if (this.queued || this.sending) return;
    this.sending = true;
    this.queued = command;
    this.send();
  }
  catchUp(seconds: number) {
    this.away += seconds;
    this.send();
  }
  advance(seconds: number) {
    if (this.busy) return;
    this.time = Math.min(this.next, this.time + seconds);
    if (this.time >= this.next) this.send();
  }
  dispose() {
    this.worker.terminate();
  }
}
