import { AU_KM } from '../lib/astro/constants';
import type { Course } from '../lib/flight/navigation';
import { reserve } from '../lib/flight/route';
import { capacity, inbound, ready, room, stored, type Industry } from '../lib/flight/ship-industry';
import { watchAt, zoneAt, zones, type Muster } from '../lib/vessel/security';

export const riskNames = ['Secure', 'Caution', 'High', 'Hostile'] as const;

export function musterLine(muster: Muster) {
  function count(n: number | undefined, type: string) {
    return n ? n + ' ' + type + (n === 1 ? '' : 's') : '';
  }
  return (
    [count(muster.hostile, 'Jung warship'), count(muster.pirate, 'raider'), count(muster.police, 'police cutter')]
      .filter(Boolean)
      .join(' · ') || 'No patrols or raiders reported'
  );
}

export function resourceReport(industry: Industry, leg?: Course) {
  return {
    aboard: stored(industry),
    inbound: inbound(industry),
    free: room(industry),
    capacity: capacity(industry),
    scouts: ready(industry, 'scout'),
    harvesters: ready(industry, 'harvester'),
    arrivalFuel: leg && reserve(leg),
  };
}

// A port can be policed even when the approach to it is dangerous.
// Examine only the unflown track, including the ship's current fix between
// samples. The port roster describes standing, not live radar contacts.
export function legWatch(
  leg: Pick<Course, 'samples' | 'targetPath' | 'arrival'>,
  elapsed: number,
  au: number,
  destination: { name: string; muster: Muster },
) {
  if (elapsed >= leg.arrival) return;
  let peak = zoneAt(au);
  for (const point of leg.samples) {
    if (point.elapsed < elapsed) continue;
    const zone = zoneAt(Math.hypot(...point.position) / AU_KM);
    if (zones[zone].threat > zones[peak].threat) peak = zone;
  }
  const arrival = watchAt(Math.hypot(...leg.targetPath.at(-1)!) / AU_KM, destination);
  return { peak, arrival };
}
