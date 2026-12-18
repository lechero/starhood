import type { Vec3 } from '../astro/kepler';
import { PositionLog } from './history';
import { subtract } from './propagator';
import { signatureRange, type Signal, type Contact } from './sensors';

/** Everything the player is allowed to know about a hostile. The number
 * is assigned on discovery, independently of the patrol's internal ID. */
export interface Track {
  number: number;
  position: Vec3;
  earthAtFix: Vec3;
  time: number;
  range: number;
  observer: number;
  source: Contact['source'];
  live: boolean;
}

export function chartPosition(track: Track, local: boolean) {
  return local ? subtract(track.position, track.earthAtFix) : track.position;
}

/** One shared plot for friendly receivers. Never extrapolate, refresh a
 * timed fix from a cached echo, or publish a reference to a moving ship. */
export class ContactPlot {
  constructor(private readonly recordFriendly = true) {}

  private readonly known = new Map<number, Track>();

  private nextNumber = 1;
  private readonly friendly = new Map<number, PositionLog>();
  private readonly detected = new Map<number, PositionLog>();

  friendlyTrail(id: number) {
    return this.friendly.get(id)?.trail;
  }
  detectedTrail(number: number) {
    return this.detected.get(number)?.trail;
  }
  resetFriendly(id: number) {
    this.friendly.delete(id);
  }

  find(number: number) {
    for (const [id, track] of this.known) if (track.number === number) return { id, track };
  }

  trackFor(id: number) {
    return this.known.get(id);
  }

  remove(id: number) {
    const track = this.known.get(id);
    if (track) this.detected.delete(track.number);
    this.known.delete(id);
  }

  observe(now: number, earth: Vec3, receivers: Signal[], hostiles: Signal[]) {
    if (this.recordFriendly)
      for (const ship of receivers) {
        const log = this.friendly.get(ship.id) ?? new PositionLog();
        log.record(now, ship.position, earth, true);
        this.friendly.set(ship.id, log);
      }
    // An absent return is also a break. Destroyed ships are removed by
    // combat, while surviving vessels retain the last reported position.
    for (const [id, track] of this.known) {
      if (track.live && !hostiles.some((target) => target.id === id)) this.lost(id, track);
    }
    for (const target of hostiles) {
      let best: Track | undefined;
      const previous = this.known.get(target.id);
      for (const ship of receivers) {
        const distance = Math.hypot(...subtract(ship.position, target.position));
        const live = distance <= signatureRange(target);
        const echo = ship.pulse?.time === now && ship.pulse.echoes.get(target.id);
        const intercept = target.pulse?.time === now && target.pulse.heardBy.get(ship.id);
        if (!live && !echo && !intercept) continue;
        // A live track wins over a one-off sample. Prefer the closest receiver.
        if (best && (best.live === live ? best.range <= distance : best.live)) continue;
        const fix = echo || intercept;
        best = {
          number: previous?.number ?? best?.number ?? this.nextNumber++,
          position: [...(!live && fix ? fix.position : target.position)],
          earthAtFix: [...earth],
          time: now,
          range: !live && fix ? fix.distance : distance,
          observer: ship.id,
          source: live ? (target.burn > 0 ? 'Engine' : 'Passive') : echo ? 'Echo' : 'Pulse',
          live,
        };
      }
      if (best) {
        const log = this.detected.get(best.number) ?? new PositionLog();
        log.record(now, best.position, earth, best.live);
        this.detected.set(best.number, log);
        this.known.set(target.id, best);
      } else if (previous?.live) this.lost(target.id, previous);
    }
  }

  private lost(id: number, previous: Track) {
    this.detected.get(previous.number)?.lose();
    this.known.set(id, { ...previous, live: false });
  }

  get tracks(): readonly Track[] {
    return Array.from(this.known.values());
  }
}
