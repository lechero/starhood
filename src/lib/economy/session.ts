import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { Lanes, type Frame, flights } from './traffic';

// A session owns one worker. Switching to a ship card stops the playback
// clock but preserves the event queue and all running flights.
export class TradeSession extends Lanes {
  private worker?: Worker;
  private requested = -Infinity;
  preparing = 0;
  failed = false;
  selected = 0;
  paused = false;
  rate = 1;

  constructor(readonly epoch = 2461200.5) {
    super();
  }

  start() {
    if (this.worker) return;
    try {
      this.worker = new Worker(new URL('./traffic.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<Frame | { preparing: number }>) => {
        if ('preparing' in data) this.preparing = data.preparing;
        else {
          this.receive(data);
          if (!this.selected) this.selected = flights(this.ships)[0]?.id ?? 1;
        }
      };
      this.worker.onerror = () => {
        this.failed = true;
      };
      this.request();
    } catch {
      this.failed = true;
    }
  }
  private request() {
    if (this.worker && this.requested < this.time + 2 * DAY) {
      this.requested = this.time + 5 * DAY;
      this.worker.postMessage({ epoch: this.epoch, until: this.requested });
    }
  }
  tick(seconds: number) {
    if (!this.paused && !this.failed) this.advance(seconds * this.rate);
    this.request();
    return this.epoch + this.time / DAY;
  }
  dispose() {
    this.worker?.terminate();
  }
}
