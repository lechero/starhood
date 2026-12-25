import { ShipSession } from '~/engine/ship-session';
import { jdFromUnixMs } from '~/lib/astro/time';
import { parseShipSave, saveShip } from '~/lib/flight/ship-save';

const key = 'starhood:ship';
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;

/** One local flight, separate from both the explorer and Living Sol career.
 * A stale tab must not overwrite an order issued in a newer one. */
export class ShipStore {
  private last: string | null = null;
  private unreadable = false;
  private stopped = false;
  battles?: unknown;
  checkpointBattles?: () => unknown;

  constructor(
    private readonly report: (message: string) => void,
    private readonly storage: () => StoragePort = () => window.localStorage,
  ) {}

  open(wake: () => void, nowMs: number) {
    try {
      this.last = this.storage().getItem(key);
      if (this.last !== null) {
        const save = parseShipSave(this.last);
        this.battles = save.battles;
        return new ShipSession(wake, save, nowMs);
      }
    } catch {
      this.unreadable = this.last !== null;
      this.report(
        this.unreadable
          ? 'Could not restore this flight. Reset flight or launch a new course to replace the save.'
          : 'Storage unavailable. This flight will not be saved.',
      );
    }
    return new ShipSession(wake, jdFromUnixMs(nowMs), nowMs);
  }

  write(session: ShipSession, atMs: number) {
    if (this.unreadable && !session.ship.course) return;
    this.commit(session, atMs);
  }

  // Replace only this flight, in one write. Keep the current session alive
  // until the fresh Earth departure is safely stored.
  reset(wake: () => void, atMs: number) {
    const fresh = new ShipSession(wake, jdFromUnixMs(atMs), atMs);
    if (this.commit(fresh, atMs, true)) {
      this.battles = undefined;
      return fresh;
    }
    fresh.nav.stopWorker();
  }

  private commit(session: ShipSession, atMs: number, reset = false) {
    if (this.stopped) return false;
    try {
      const storage = this.storage();
      if (storage.getItem(key) !== this.last) {
        this.stopped = true;
        this.report('Flight changed in another tab. Reload to continue from its save.');
        return false;
      }
      const raw = saveShip(
        session.ship,
        session.nav,
        atMs,
        session.cinematic,
        session.mining,
        session.systems,
        session.fleet,
        session.jobs,
        session.docks,
        session.industry,
        reset ? undefined : this.checkpointBattles ? this.checkpointBattles() : this.battles,
        session.story,
      );
      storage.setItem(key, raw);
      this.last = raw;
      this.unreadable = false;
      this.report('');
      return true;
    } catch {
      this.report('Could not save this flight in this browser.');
      return false;
    }
  }
}
