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

  constructor(
    private readonly report: (message: string) => void,
    private readonly storage: () => StoragePort = () => window.localStorage,
  ) {}

  open(wake: () => void, nowMs: number) {
    try {
      this.last = this.storage().getItem(key);
      if (this.last !== null) return new ShipSession(wake, parseShipSave(this.last), nowMs);
    } catch {
      this.unreadable = this.last !== null;
      this.report(
        this.unreadable
          ? 'Could not restore this flight. Launch a new course to replace the save.'
          : 'Storage unavailable. This flight will not be saved.',
      );
    }
    return new ShipSession(wake, jdFromUnixMs(nowMs));
  }

  write(session: ShipSession, atMs: number) {
    if (this.stopped || (this.unreadable && !session.ship.course)) return;
    try {
      const storage = this.storage();
      if (storage.getItem(key) !== this.last) {
        this.stopped = true;
        this.report('Flight changed in another tab. Reload to continue from its save.');
        return;
      }
      const raw = saveShip(session.ship, session.nav, atMs);
      storage.setItem(key, raw);
      this.last = raw;
      this.unreadable = false;
      this.report('');
    } catch {
      this.report('Could not save this flight in this browser.');
    }
  }
}
