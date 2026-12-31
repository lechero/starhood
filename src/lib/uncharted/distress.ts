import { AU_KM, LIGHT_SECOND_AU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { G } from '../flight/controls';
import { LINK_RANGE, partReach, tacticalReach } from '../flight/ranges';
import { blocker, type Mask } from '../flight/orbit-sensors';
import { subtract } from '../flight/propagator';
import { ForceSchedule, flightSeconds } from '../world/forces';
import { PORTS } from '../world/ports';
import { RESPONSE_DRIVE } from '../world/security';
import { roll, type DistressRoute, type Game, type Skirmish } from './types';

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

const origin: Vec3 = [0, 0, 0];
const station = partReach.laser / 8;
const flank = (distance: number, side: number): Vec3 => [-0.8 * distance, side * 0.6 * distance, 0];

/** The port supplies the affiliation and open channel. These are separate
 * pickets on the lane, addressed directly, never the ships still at port.
 * A full-drive intercept burns halfway, then brakes to match the trader. */
export function patrolRoutes(g: Game, routes: DistressRoute[], masks: Mask[]): DistressRoute[] {
  if (!g.meeting) return [];
  const incident = g.meeting.id;
  return routes.flatMap(route => {
    const navy = route.channel === 'navy';
    const prefix = route.ship.split(' ')[0] + ' ';
    const distance = Math.round((navy ? 14_000 : 8000) + 4000 * roll(g.seed, incident, route.channel));
    if ([-1, 1].some(side => blocker(masks, origin, flank(distance + station, side)))) return [];
    const reply = navy ? 90 : 45;
    const flight = Math.ceil(2 * Math.sqrt(distance / (RESPONSE_DRIVE * G)));
    return [{
      ...route, ship: prefix + (navy ? 'Kestrel' : 'Swift'), reply, arrival: reply + flight, chance: 0,
      patrol: { wing: prefix + (navy ? 'Merlin' : 'Kite'), distance },
    }];
  });
}

export function patrolAt(t: Skirmish, target: Vec3, masks: Mask[], early: boolean, radar: number) {
  const call = t.distress;
  if (!call?.patrol || t.elapsed < call.sent + call.reply) return;
  const duration = call.arrival - call.reply;
  const left = Math.max(0, call.sent + call.arrival - t.elapsed);
  const fraction = duration > 0 ? Math.min(1, left / duration) : 0;
  const remaining = fraction < 0.5 ? 2 * fraction ** 2 : 1 - 2 * (1 - fraction) ** 2;
  const distance = call.patrol.distance * remaining + station;
  const lead = flank(distance, 1), wing = flank(distance, -1);
  const separation = Math.hypot(...subtract(target, lead));
  const linked = !left && distance <= LINK_RANGE && !blocker(masks, origin, lead);
  const tracking = linked && !early && separation <= radar && !blocker(masks, lead, target);
  const cover = !left && distance <= partReach.laser && !blocker(masks, origin, wing);
  return {
    ship: call.ship, partner: call.patrol.wing,
    distance, remaining, tracking, cover, fire: tracking && separation <= tacticalReach.rail,
    damage: call.channel === 'navy' ? 15 : 9,
  };
}
