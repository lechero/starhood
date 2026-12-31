import { AU_KM, LIGHT_SECOND_AU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { blocker, type Mask } from '../flight/orbit-sensors';
import { subtract } from '../flight/propagator';
import { ForceSchedule, flightSeconds } from '../world/forces';
import { PORTS } from '../world/ports';
import { RESPONSE_DRIVE } from '../world/security';
import type { DistressRoute } from './types';

const duty = new ForceSchedule();

/** The distress aerial can reach a port across Sol. Its challenge comes
 * back at light speed. The ship itself has to fly the distance. As on
 * the security map, committed task groups and home guards stay put. */
export function distressRoutes(jd: number, position: Vec3,
  bodies: readonly { body: { id: string }; position: Vec3 }[], masks: Mask[]): DistressRoute[] {
  const nearest = new Map<DistressRoute['channel'], DistressRoute>();
  for (const [port, ships] of duty.presence(jd)) {
    const world = bodies.find(b => b.body.id === PORTS[port].bodyId);
    if (!world) continue;
    const at = subtract(world.position, position);
    // A receiving station orbits the destination body. Only intervening
    // bodies mask the relay, not the centre used to estimate light time.
    const between = masks.filter(m => Math.hypot(...subtract(m.at, at)) > m.radius);
    if (blocker(between, [0, 0, 0], at)) continue;
    const range = Math.hypot(...at);
    for (const s of ships) {
      const navy = s.role === 'navy' && s.taskGroup && !s.homeGuard;
      if (!navy && s.role !== 'police' && s.role !== 'security') continue;
      const channel = navy ? 'navy' : 'guard';
      const light = range / (LIGHT_SECOND_AU * AU_KM);
      const dispatch = navy ? 120 : 45;
      const reply = Math.ceil(2 * light + dispatch);
      const arrival = Math.ceil(light + dispatch + flightSeconds(range, RESPONSE_DRIVE));
      if ((nearest.get(channel)?.arrival ?? Infinity) <= arrival) continue;
      nearest.set(channel, {
        channel, force: navy ? s.force : s.name, ship: s.ships[0].name, port: PORTS[port].name, reply,
        arrival,
        chance: navy ? 70 : 45,
      });
    }
  }
  return [...nearest.values()].sort((a, b) => a.reply - b.reply);
}
