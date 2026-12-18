import type { Vec3 } from '../astro/kepler';
import { subtract } from './propagator';
import { passiveRange, type Signal, type Contact } from './sensors';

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
  private readonly known = new Map<number, Track>();

  private nextNumber = 1;

  find(number: number) {
    for (const [id, track] of this.known) if (track.number === number) return { id, track };
  }

  numberOf(id: number) {
    return this.known.get(id)?.number;
  }

  remove(id: number) {
    this.known.delete(id);
  }

  observe(now: number, earth: Vec3, receivers: Signal[], hostiles: Signal[]) {
    for (const target of hostiles) {
      let best: Track | undefined;
      const previous = this.known.get(target.id);
      for (const ship of receivers) {
        const distance = Math.hypot(...subtract(ship.position, target.position));
        const live = distance <= passiveRange(target.burn);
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
      if (best) this.known.set(target.id, best);
      else if (previous?.live) this.known.set(target.id, { ...previous, live: false });
    }
  }

  get tracks(): readonly Track[] {
    return Array.from(this.known.values());
  }
}
