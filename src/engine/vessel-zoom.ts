import {
  distanceAt,
  orbitReach,
  orbitZoom,
  stopPosition,
  zoomStops,
  SOLAR_MIN,
  type OrbitScale,
  type ZoomMode,
} from './ship-zoom';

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
  const km = distanceAt(wide, index - close.length);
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

export function vesselStep(position: number, delta: number, discrete: boolean) {
  if (discrete) return delta > 0 ? Math.floor(position + 1e-6) + 1 : Math.ceil(position - 1e-6) - 1;
  return position + Math.max(-3, Math.min(3, delta / 0.12));
}
