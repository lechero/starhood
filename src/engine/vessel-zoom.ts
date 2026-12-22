import {
  distanceAt,
  orbitReach,
  orbitZoom,
  stopPosition,
  zoomStops,
  SOLAR_MIN,
  SOLAR_MAX,
  SOLAR_FIT,
  BELT_FIT,
  JUPITER_FIT,
  SHIP_MAX,
  LOCAL_RING,
  LOCAL_SYSTEM,
  type OrbitScale,
  type ZoomMode,
} from './ship-zoom';
import { AU_KM } from '../lib/astro/constants';

// A single ruler. Only the close lens uses camera units. Every stop beyond
// the hull is a radius in km, including the shared Tactical/Navigation edge.
const close = zoomStops('ship', 0);
const tactical = zoomStops('tactical', 0).slice(0, -1);
const transfer = zoomStops('transfer', 0).filter((km) => km < SOLAR_MIN);
const wide = [...tactical, ...transfer, ...zoomStops('solar', 0)];
export const vesselStops = {
  tactical: close.length,
  navigation: close.length + tactical.length,
  solar: close.length + tactical.length + transfer.length,
  count: close.length + wide.length,
};

export function vesselPosition(mode: ZoomMode, distance: number, scale: OrbitScale) {
  if (mode === 'ship') return stopPosition(close, distance);
  const km = mode === 'navigation' ? orbitReach(scale, distance) : distance;
  return close.length + stopPosition(wide, km);
}

export function vesselLens(position: number, orbit?: OrbitScale, fit = 0) {
  const index = Math.max(0, Math.min(vesselStops.count - 1, position));
  if (index < close.length) return { mode: 'ship', distance: distanceAt(close, index), following: false } as const;
  let km = distanceAt(wide, index - close.length);
  // Undo the floating point error of the log ruler at exact orbital presets.
  if (orbit) {
    if (Math.abs(km - orbit.stations) < 1e-6) km = orbit.stations;
    if (Math.abs(km - orbit.system) < 1e-6) km = orbit.system;
  }
  // A deliberately selected body remains the pivot down to its station
  // ring. Beyond it the global ruler follows Aurora again, at the same km.
  if (
    orbit &&
    km >= orbit.stations &&
    km < Math.max(SOLAR_MIN, fit * 1.1) &&
    km <= orbit.limit &&
    index < vesselStops.count - 1
  )
    return { mode: 'navigation', distance: orbitZoom(orbit, km), following: false } as const;
  if (index < vesselStops.navigation) return { mode: 'tactical', distance: km, following: false } as const;
  if (index < vesselStops.solar) return { mode: 'navigation', distance: km, following: true } as const;
  return { mode: 'solar', distance: km, following: false } as const;
}

// The admiral's ruler chooses the station system automatically as it comes
// into range. In deep space stay on the flagship until the host fits too.
export function admiralLens(position: number, orbit: OrbitScale, hostDistance: number) {
  const pose = vesselLens(position, orbit);
  if (pose.mode === 'navigation' && !pose.following && orbitReach(orbit, pose.distance) < hostDistance)
    return vesselLens(position);
  return pose;
}

export type Landmark = { name: string; index: number; smart?: boolean };

// Use physical fits as the discrete ticks. Continuous gestures still use
// the full logarithmic dolly between them. The station ring is different
// at every world, and should only take the pivot once Aurora fits inside.
export function landmarks(orbit: OrbitScale, hostDistance: number, routeKm = 0): Landmark[] {
  const local = Math.max(orbit.stations, hostDistance);
  const stops: Landmark[] = [];
  function add(name: string, mode: ZoomMode, distance: number, smart = false) {
    stops.push({ name, index: vesselPosition(mode, distance, orbit), smart });
  }
  add('Hull', 'ship', 0.5);
  add('Ship', 'ship', 1);
  add('Berth', 'ship', SHIP_MAX);
  // 4 km is the minimum fitted battle radius.
  add('Formation', 'tactical', 4, true);
  add('Engagement', 'tactical', 32);
  if (local > 400) add('Local traffic', 'tactical', 400);
  if (local > 4000) add('Sensors', 'tactical', 4000, true);
  if (hostDistance <= orbit.stations && orbit.stations < SOLAR_MIN) add('Stations', 'navigation', LOCAL_RING, true);
  if (hostDistance <= orbit.system && orbit.system < SOLAR_MIN) add('System', 'navigation', LOCAL_SYSTEM, true);
  if (routeKm > local && routeKm < SOLAR_MIN && Math.abs(Math.log(routeKm / orbit.system)) > 0.22)
    add('Route span', 'transfer', routeKm);
  for (const [label, km] of [
    ['Transfer', 0.1 * AU_KM],
    ['Inner planets', SOLAR_FIT],
    ['Asteroid belt', BELT_FIT],
    ['Jupiter', JUPITER_FIT],
    ['Saturn', 11 * AU_KM],
    ['Uranus', 22 * AU_KM],
    ['Neptune', SOLAR_MAX],
  ] as const) {
    if (label === 'Transfer' && routeKm && Math.abs(Math.log(km / routeKm)) < 0.22) continue;
    add(label, 'solar', km, label === 'Inner planets' || label === 'Neptune');
  }
  return stops.sort((a, b) => a.index - b.index);
}

export function smartFit(
  position: number,
  orbit: OrbitScale,
  hostDistance: number,
  stops = landmarks(orbit, hostDistance),
) {
  const next = stops.find((stop) => stop.smart && stop.index > position + 0.01);
  if (!next) return { name: 'Flagship', index: vesselPosition('ship', 1, orbit) };
  return next.name === 'Neptune' ? { ...next, name: 'Outer planets' } : next;
}

export function stepToLandmark(stops: Landmark[], position: number, delta: number) {
  const index =
    delta > 0 ? stops.find((s) => s.index > position + 1e-5) : stops.findLast((s) => s.index < position - 1e-5);
  return index?.index ?? (delta > 0 ? stops.at(-1)! : stops[0]).index;
}

export function vesselStep(position: number, delta: number, discrete: boolean) {
  if (discrete) return delta > 0 ? Math.floor(position + 1e-6) + 1 : Math.ceil(position - 1e-6) - 1;
  return position + Math.max(-3, Math.min(3, delta / 0.12));
}
