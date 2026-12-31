import type { DeckStatus } from './ship-ports';
import { availableDeltaV, burnDeltaV } from '../lib/flight/fuel';
import { compassDegrees, motionAt, referenceName, velocityAngles } from './ship-speed';

// The close-range line is the instantaneous track in the same translating
// frame as the flight path. A docked ship is moving with its station.
export function vesselFlight(s: DeckStatus) {
  const frame = s.motion.trackFrame;
  const motion = motionAt(s, frame);
  const { track } = velocityAngles(motion.velocity);
  const leg = s.course;
  const used = leg
    ? burnDeltaV(leg, s.state.elapsed)
    : s.freeFlight
      ? availableDeltaV(s.freeFlight.startFuel, s.mass) - availableDeltaV(s.fuel, s.mass)
      : 0;
  return {
    frame: referenceName(s, frame),
    velocity: motion.velocity,
    speed: motion.speed,
    bearing: track === null ? null : compassDegrees(track),
    used,
    left: leg ? Math.max(0, leg.deltaV - used) : 0,
    tank: availableDeltaV(s.fuel, leg?.mass ?? s.mass, leg?.drive),
  };
}
