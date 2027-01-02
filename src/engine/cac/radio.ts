import { Watchkeeper, type Call, type Cue, type Format, type Report } from './calls';
import type { AirPicture } from './types';

// One voice at a time. The most urgent report is said first, each call gets
// the time it takes to read it, and there is a pause before the next. This
// goes by the clock on the wall: a call is as long at 60 times the speed of
// the battle as it is at once.

/** Seconds a call takes to say, the pause after it, and how long a report
 * waits for its turn before it is old news, from routine to danger. */
export const speaking = (text: string) => Math.min(4.6, Math.max(1.8, 1.1 + 0.042 * text.length));
export const pause = 0.45;
const patience = [4, 9, 14, 16];
const logLength = 80;
/** Seconds before anybody speaks of the same ship or the same salvo again. */
const rest: Partial<Record<Call['kind'], number>> = { hit: 10, inbound: 7, splash: 3 };

/** Who speaks first. A kill is good news that everybody waits for, so only danger goes before it. */
const weight = (report: Report) => report.urgency + (report.kind === 'splash' ? 1.5 : 0);

interface Waiting extends Report {
  since: number;
}
export class Radio {
  /** Every call, oldest first. Those that found no room on the air are in it too. */
  log: (Call & { unsaid?: boolean })[] = [];
  /** The call on the air, or the last one that was. */
  now?: Call;
  until = -Infinity;
  private waiting: Waiting[] = [];
  private keeper = new Watchkeeper();
  private serial = 0;
  private spoken = new Map<string, number>();
  private air?: AirPicture;

  /** Take in the newest picture at `wall` seconds. Gives back the call that
   * begins with it, if one does, and what is to be heard besides. */
  hear(air: AirPicture, wall: number, format: Format): { said?: Call; cues: Cue[] } {
    const cues: Cue[] = [];
    // The clock only goes back for another fight, or for the same one again.
    if (this.air && (air.time < this.air.time - 1 || air.carrier.id !== this.air.carrier.id)) this.clear();
    if (air !== this.air) {
      this.air = air;
      for (const report of this.keeper.look(air)) {
        if (report.cue && !cues.includes(report.cue)) cues.push(report.cue);
        this.announce(report, wall);
      }
    }
    this.waiting = this.waiting.filter((report) => {
      if (wall - report.since < (report.patience ?? patience[report.urgency])) return true;
      const call = report.kind === 'order' ? undefined : this.word(report, air, format);
      if (call) this.keep({ ...call, unsaid: true });
      return false;
    });
    this.waiting.sort((a, b) => weight(b) - weight(a) || a.since - b.since);
    const due = (r: Waiting) => wall - (this.spoken.get(r.key) ?? -Infinity) >= (rest[r.kind] ?? 0);
    const next = this.waiting.find(due);
    if (!next) return { cues };
    // Only danger cuts somebody short.
    const cut = this.now && wall < this.until && next.urgency === 3 && this.now.urgency < 2;
    if (!cut && wall < this.until + pause) return { cues };
    for (const report of this.waiting.filter(due)) {
      this.waiting.splice(this.waiting.indexOf(report), 1);
      const call = this.word(report, air, format);
      if (!call) continue;
      this.spoken.set(report.key, wall);
      this.now = call;
      this.until = wall + speaking(call.text);
      this.keep(call);
      return { said: call, cues };
    }
    return { cues };
  }
  /** Something to say that is not in the picture, such as a step of a lesson. */
  announce(report: Report, wall: number) {
    const old = this.waiting.findIndex((r) => r.key === report.key);
    if (old >= 0) this.waiting.splice(old, 1, { ...report, since: this.waiting[old].since });
    else this.waiting.push({ ...report, since: wall });
  }
  clear() {
    this.log = [];
    this.now = undefined;
    this.until = -Infinity;
    this.waiting = [];
    this.spoken.clear();
    this.keeper = new Watchkeeper();
  }
  private word(report: Report, air: AirPicture, format: Format): Call | undefined {
    const words = report.say(air, format);
    if (!words) return;
    // The same words from the same mouth a moment later tell nobody anything.
    const again = this.log
      .slice(-6)
      .some((c) => c.text === words.text && c.from === words.from && air.time - c.time < 90);
    if (again) return;
    return { id: ++this.serial, time: air.time, kind: report.kind, urgency: report.urgency, ...words };
  }
  private keep(call: Call & { unsaid?: boolean }) {
    this.log.push(call);
    if (this.log.length > logLength) this.log.shift();
  }
}
