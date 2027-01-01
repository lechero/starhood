import { OTHER_HULL, ShipSession, type FlightOptions } from '~/engine/ship-session';
import { jdFromUnixMs } from '~/lib/astro/time';
import { parseShipSave, saveShip } from '~/lib/flight/ship-save';
import { SHIP_KEY, type DeckProfile } from '~/lib/flight/deck-profile';

type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
/** Another ship than Aurora: her own key, and what her flight is told of her. */
export interface StoreShip {
  key: string;
  flight: FlightOptions;
}
/** What the store is told of a profile's ship. Aurora's profiles tell it nothing. */
export const storeShip = (profile?: DeckProfile): StoreShip | undefined =>
  profile?.ship.hull
    ? {
        key: profile.saveKey,
        flight: {
          hull: profile.ship.hull,
          name: profile.ship.name,
          navy: profile.fleet === 'navy',
          system: profile.system,
          open: profile.game?.open,
          mass: profile.game?.mass,
          instruments: profile.game?.instruments,
          pace: profile.game?.pace,
          rest: profile.game?.rest,
          step: profile.game?.step,
          turn: profile.game?.turn,
          fuel: profile.game?.startFuel,
          // A game opens in port, on a phone as often as not. Its deck asks once a chart is up.
          compare: !profile.game,
          // A game's lists quote a crossing at 1 G. She can fly that one when the last flight's setting asks too much.
          eases: !!profile.game,
        },
      }
    : undefined;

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
    private readonly other: () => StoreShip | undefined = () => undefined,
  ) {}

  /** Another tab has the flight by now. Only a reload brings this one up to date. */
  get overtaken() {
    return this.stopped;
  }

  private get key() {
    return this.other()?.key ?? SHIP_KEY;
  }
  private flight() {
    return this.other()?.flight;
  }

  open(wake: () => void, nowMs: number) {
    try {
      this.last = this.storage().getItem(this.key);
      if (this.last !== null) {
        const save = parseShipSave(this.last);
        this.battles = save.battles;
        return new ShipSession(wake, save, nowMs, this.flight());
      }
    } catch (error) {
      this.unreadable = this.last !== null;
      this.report(
        this.unreadable
          ? error instanceof Error && error.message === OTHER_HULL
            ? OTHER_HULL + ' Reset flight to start a new one here.'
            : 'Could not restore this flight. Reset flight or launch a new course to replace the save.'
          : 'Storage unavailable. This flight will not be saved.',
      );
    }
    return new ShipSession(wake, jdFromUnixMs(nowMs), nowMs, this.flight());
  }

  write(session: ShipSession, atMs: number) {
    if (this.unreadable && !session.ship.course) return;
    this.commit(session, atMs);
  }

  // Replace only this flight, in one write. Keep the current session alive
  // until the fresh Earth departure is safely stored.
  reset(wake: () => void, atMs: number) {
    const fresh = new ShipSession(wake, jdFromUnixMs(atMs), atMs, this.flight());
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
      if (storage.getItem(this.key) !== this.last) {
        this.stopped = true;
        this.report('Your flight went on in another tab. This one no longer saves.');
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
        session.hull || session.extra !== undefined ? { hull: session.hull, extra: session.extra } : undefined,
      );
      storage.setItem(this.key, raw);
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
