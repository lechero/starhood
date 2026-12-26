import { distribute, integrity } from '../lib/flight/aurora/grid';
import { engines } from '../lib/flight/aurora/manifest';
import { hullPose } from '../lib/flight/steering';
import { AdmiralOrbit } from './admiral-orbit';
import { advanceShip, strike } from './aurora/damage';
import type { PracticeLocation } from './battle-scenarios';
import { ShipSession } from './ship-session';
import type { VesselBattle } from './vessel-battle';

/** A fresh carrier, clock and stores. Only the date comes from the voyage.
 * The chart and the combat integrator follow the same simulated ship. */
export class PracticeOrbit extends AdmiralOrbit {
  readonly session: ShipSession;
  private status: ReturnType<ShipSession['snapshot']>;
  wear?: (seconds: number) => void;

  constructor(location: PracticeLocation, epoch: number) {
    const session = new ShipSession(() => {}, epoch);
    const { ship, nav } = session;
    nav.discard();
    const { gravity } = ship;
    const { world, radius, approach } = location;
    const index = gravity.layout.indexOf(world);
    const [x, y, z] = gravity.position(3 * index);
    const [vx, vy, vz] = gravity.velocity(3 * index, 0);
    const [radial, transverse] = approach ?? [0, Math.sqrt(gravity.mu[index] / radius)];
    ship.setFlight({
      position: [x + radius, y, z],
      velocity: [vx + radial, vy + transverse, vz],
      elapsed: 0,
      impact: null,
    }, ship.fuel);
    hullPose(Math.atan2(transverse, radial), 0, ship.attitude.orientation);
    const status = session.snapshot();
    super(status, ship);
    this.session = session;
    this.status = status;
  }

  get chart() {
    // Camera motion and selection changes can repaint a paused simulation.
    if (this.status.state.elapsed !== this.elapsed) this.status = this.session.snapshot();
    return this.status;
  }

  // Vigil belongs in the exercise formation even when the real ship is away.
  override restoreEscort() {}
}

/** Aurora's plating and circuits, as the page keeps them for a battle. */
export function practiceArmor(game: VesselBattle, session: ShipSession) {
  const { readiness } = game;
  const brief = () => {
    const { rows } = distribute(session.systems);
    readiness.thrust = engines.reduce((sum, id) => sum + (rows[id].online ? rows[id].health / 100 : 0), 0) / engines.length;
    readiness.missiles = rows.missiles.online;
    readiness.tubes = rows.tubes.online;
    readiness.pointDefense = rows.pd.online;
    game.setHull(integrity(session.systems, 'armor'));
  };
  game.armor = {
    strike(hit) {
      const { grid, report } = strike(session.systems, distribute(session.systems), hit);
      session.systems = grid;
      return { hull: report.hull, note: report.place };
    },
  };
  return (seconds: number) => {
    session.systems = advanceShip(session.systems, distribute(session.systems), seconds);
    brief();
  };
}
