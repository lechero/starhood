import type { Vec3 } from '../lib/astro/kepler';
import { fleetPositions } from './capitals';
import { facilityPositions, supportContact } from './facilities';
import type { DeckStatus, LocalStation } from './ship-ports';
import { sailsWith } from './task-force';

// A hull is drawn beside Aurora inside a few of her own lengths, and never
// inside less than this. Past it the chart's markers stand for her.
export const HULL_SIGHT_KM = 60;
const HULL_SIGHT_LENGTHS = 5;
// A station she has no berth at is drawn inside this range.
export const STATION_SIGHT_KM = 40;

const from = (s: DeckStatus, centre: Vec3, offset: Vec3) =>
  offset.map((x, i) => x + centre[i] - s.state.position[i]) as Vec3;

// The nearest ship of the world Aurora circles, while she is close enough to
// see her: where she lies from Aurora and the way she is going. The ships of
// her own formation are drawn at their stations instead.
export function hullInSight(s: DeckStatus) {
  const ring = s.orbitFor(s.reference);
  let best: { ship: ReturnType<typeof fleetPositions>[number]['ship']; offset: Vec3; tangent: Vec3; range: number } | undefined;
  for (const p of fleetPositions(s, ring)) {
    if (sailsWith(s.force, p.ship)) continue;
    const offset = from(s, ring.position, p.offset);
    const range = Math.hypot(...offset);
    const sight = Math.max(HULL_SIGHT_KM, (HULL_SIGHT_LENGTHS * p.ship.span) / 1000);
    if (range < sight && (!best || range < best.range)) best = { ship: p.ship, offset, tangent: p.tangent, range };
  }
  return best;
}

// The nearest station of that world while she has no berth of her own: one
// she stands off, or one she is passing. It is given as a berth is, so the
// view draws it as it draws the station she is docked at.
export function stationInSight(s: DeckStatus): LocalStation | null {
  if (s.local) return null;
  const ring = s.orbitFor(s.reference);
  let best: LocalStation | null = null;
  for (const { port, offset } of facilityPositions(s, ring)) {
    const toward = from(s, ring.position, offset);
    const range = Math.hypot(...toward);
    if (range >= STATION_SIGHT_KM || (best && range >= best.range)) continue;
    const slot = port.slot;
    // The way the station goes round the world: a quarter turn on from where it is.
    const tangent: Vec3 =
      slot === null
        ? [-offset[1], offset[0], 0]
        : slot < 8
          ? ring.slots[(slot + 2) % 8]
          : supportContact(ring, slot, s.state.elapsed)!.tangent;
    best = { port, range, speed: 0, offset: toward, tangent, towardBody: offset.map((x) => -x) as Vec3 };
  }
  return best;
}
