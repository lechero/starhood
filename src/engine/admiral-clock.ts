import type { ShipSession } from './ship-session';

// The local field steps in whole physics ticks. Feed exactly those seconds
// to the voyage, including a partial last frame when the last craft lands.
// The voyage's saved rate can be days/s. Never apply it to a sortie or
// persist a combat rate as a voyage setting.
export class AdmiralClock {
  private draft?: { target: string; drive: number; longCoast: boolean };
  private wasPaused?: boolean;
  get active() {
    return this.wasPaused !== undefined;
  }

  step(session: ShipSession, elapsed: number) {
    const { ship, nav } = session;
    const { clock } = ship;
    this.wasPaused ??= clock.paused;
    clock.paused = true;
    if (!elapsed) return;
    if (nav.planning) {
      const { target, drive, longCoast } = nav;
      this.draft = { target, drive, longCoast };
      nav.discard();
    }
    const saved = clock.rate;
    try {
      clock.rate = 1;
      clock.paused = false;
      session.advance(elapsed);
    } finally {
      clock.paused = true;
      clock.rate = saved;
    }
  }

  release(session: ShipSession) {
    if (!this.active) return;
    const { ship, nav } = session;
    if (!nav.planning) {
      ship.clock.paused = this.wasPaused!;
      if (this.draft) nav.plan(this.draft.target, this.draft.drive, this.draft.longCoast);
    }
    this.wasPaused = undefined;
    this.draft = undefined;
  }
}
