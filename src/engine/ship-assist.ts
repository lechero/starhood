import type { Vec3 } from '../lib/astro/kepler';
import { flyby } from '../lib/flight/flyby';
import type { DeckStatus } from './ship-ports';
import { motionAt } from './ship-speed';

// A hypothetical encounter at the body's current velocity. Use the actual
// relative bearing if requested, never the local orbital speed as v-infinity.
export function assistTrial(s: DeckStatus, id: string, speed: number, altitude: number, follow: boolean) {
  const { host, mu, velocity } = s.orbitFor(id);
  const approach = follow ? motionAt(s, id).velocity : [velocity[1], -velocity[0], 0];
  const magnitude = Math.hypot(...approach);
  if (!magnitude || !speed) return null;
  const incoming = approach.map((v) => (v * speed) / magnitude) as Vec3;
  const periapsis = host.radiusKm + altitude;
  const result = flyby(mu, host.radiusKm, periapsis, incoming, velocity, [0, 0, 1]);
  if (!result) return null;
  const passes = result.passes
    .map((p, i) => ({
      side: i === 0 ? 1 : -1,
      outbound: p.outbound,
      change: p.change,
      speed: result.incoming + p.change,
    }))
    .sort((a, b) => b.change - a.change);
  return { ...result, passes, periapsis, excess: incoming };
}

export const defaultAssist = { body: 'earth', speed: 5, height: 0.25, follow: false, side: 0 };
export type AssistSettings = typeof defaultAssist;
export function encounter(s: DeckStatus, settings: AssistSettings) {
  const host = s.bodies.find((site) => site.body.id === settings.body)!.body;
  const altitude = Math.round(host.radiusKm * settings.height);
  const trial = assistTrial(s, host.id, settings.speed, altitude, settings.follow);
  return { host, altitude, trial };
}

// Focus at the planet. Rotate each hyperbolic branch so the inbound
// asymptote runs left-to-right. Both curves have the same periapsis.
export function assistCurve(turn: number, side: number) {
  const e = 1 / Math.sin(turn / 2);
  const limit = Math.acos(((1 + e) / 5 - 1) / e);
  return Array.from({ length: 81 }, (_, i) => {
    const theta = limit * (i / 40 - 1);
    const radius = (1 + e) / (1 + e * Math.cos(theta));
    const a = theta - Math.PI / 2 + turn / 2;
    return { x: radius * Math.cos(a), y: -side * radius * Math.sin(a) };
  });
}
