import { AU_KM } from '../lib/astro/constants';
import { PD_RANGE } from '../lib/flight/defense';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, TACTICAL_MAX, rings } from './ship-tactical';
import {
  BELT_FIT,
  SHIP_MAX,
  SOLAR_FIT,
  SOLAR_MAX,
  SOLAR_MIN,
  distanceAt,
  orbitReach,
  orbitZoom,
  stopPosition,
  type OrbitScale,
  type ZoomMode,
} from './ship-zoom';

type Zone = 'ship' | 'tactical' | 'navigation' | 'solar';
export const ADMIRAL_FORMATION = 4;
type Level = { name: string; zone: Zone; range: string };
export type AdmiralScale = { levels: Level[]; position: number; current: Level };

function rangeText(span: number) {
  if (span < 1) return (1 / (span * SHIP_MAX)).toFixed(2) + '×';
  if (span >= 0.0999 * AU_KM) return (span / AU_KM).toFixed(2) + ' AU';
  return span.toLocaleString('en-US', { maximumFractionDigits: span <= 32 ? 1 : 0 }) + ' km';
}

// Each useful framing gets the same amount of gesture travel. Interpolate
// logarithmically *inside* a level so small movements still give fine control.
// Hull magnification meets the kilometre scale at the edge of the ship lens.
export function admiralZoom(orbit: OrbitScale, hostDistance: number, routeKm: number, engagementKm = 0) {
  const levels: Level[] = [];
  const spans: number[] = [];
  function add(name: string, zone: Zone, span: number) {
    levels.push({ name, zone, range: rangeText(span) });
    spans.push(span);
  }
  add('Hull', 'ship', 0.5 / SHIP_MAX);
  add('Ship', 'ship', 1 / SHIP_MAX);
  if (engagementKm !== ADMIRAL_FORMATION) add('Formation', 'tactical', ADMIRAL_FORMATION);
  if (engagementKm) add('Engagement', 'tactical', engagementKm);
  const local = Math.max(orbit.stations, hostDistance);
  if (local > HULL_RANGE * 1.25) add('Traffic', 'tactical', HULL_RANGE);
  if (local > PD_RANGE * 1.25) add('Point defense', 'tactical', PD_RANGE);
  if (local > PULSE_RANGE * 1.25) add('Sensor sweep', 'tactical', PULSE_RANGE);
  if (hostDistance <= orbit.stations) add('Stations', 'navigation', orbit.stations);
  if (hostDistance <= orbit.system) add('Local system', 'navigation', orbit.system);
  // A transfer should frame actual course geometry when it spans systems.
  // Never insert a nearly identical stop next to a system or planet fit.
  if (routeKm > Math.max(local, orbit.system) * 1.35 && routeKm < SOLAR_MIN) add('Transfer', 'navigation', routeKm);
  add('Inner Sol', 'solar', SOLAR_FIT);
  add('Belt', 'solar', BELT_FIT);
  add('Giants', 'solar', 11 * AU_KM);
  add('Outer Sol', 'solar', SOLAR_MAX);

  function nextFit(position: number) {
    const index = levels.findIndex(
      (level, i) =>
        i > position + 0.01 &&
        level.name !== 'Traffic' &&
        !(engagementKm && level.name === 'Formation') &&
        level.name !== 'Belt',
    );
    return index < 0 ? { name: 'Flagship', index: 1 } : { name: levels[index].name, index };
  }
  function frameIndex(layer: 'tactical' | 'navigation') {
    // When the flagship is in transit its nearest ring may be out of reach.
    if (layer === 'navigation')
      return levels.findIndex((level) => level.zone === 'navigation' || level.zone === 'solar');
    const pd = levels.findIndex((level) => level.name === 'Point defense');
    return pd >= 0 ? pd : levels.findLastIndex((level) => level.zone === 'tactical');
  }
  function read(mode: ZoomMode, distance: number): AdmiralScale {
    const span = mode === 'ship' ? distance / SHIP_MAX : mode === 'navigation' ? orbitReach(orbit, distance) : distance;
    const position = stopPosition(spans, span);
    const zone = mode === 'transfer' ? 'navigation' : mode === 'surface' || mode === 'cinematic' ? 'ship' : mode;
    const match = levels[position];
    // The range panel can frame an equipment ring between two stops, or
    // show it at a distance normally occupied by a planetary chart.
    if (match?.zone === zone) return { levels, position, current: match };
    const name =
      zone === 'tactical'
        ? (rings.find((r) => r.km === span)?.short ?? 'Tactical')
        : zone === 'ship'
          ? 'Ship'
          : zone === 'solar'
            ? 'Solar'
            : mode === 'transfer'
              ? 'Transfer'
              : 'Orbit';
    return { levels, position, current: { name, zone, range: rangeText(span) } };
  }
  function lens(position: number, distanceToHost: number) {
    const span = distanceAt(spans, position);
    if (span < 1) return { mode: 'ship', distance: span * SHIP_MAX, following: false } as const;
    if (span >= SOLAR_MIN) return { mode: 'solar', distance: span, following: false } as const;
    if (span >= Math.max(orbit.stations, distanceToHost))
      return { mode: 'navigation', distance: orbitZoom(orbit, span), following: false } as const;
    if (span >= TACTICAL_MAX) return { mode: 'navigation', distance: span, following: true } as const;
    return { mode: 'tactical', distance: span, following: false } as const;
  }
  const boundaries = [
    orbit.stations,
    orbit.system,
    HULL_RANGE * 1.25,
    PD_RANGE * 1.25,
    PULSE_RANGE * 1.25,
    routeKm / 1.35,
  ];
  function needsUpdate(distance: number, battleKm: number) {
    return engagementKm !== battleKm || boundaries.some((km) => hostDistance <= km !== distance <= km);
  }
  return { levels, read, lens, needsUpdate, nextFit, frameIndex };
}

// One mouse detent or key can cross at most one landmark. A trackpad can
// stop anywhere between them. Don't skip a fit on a large initial input.
export function stepAdmiral(scale: AdmiralScale, delta: number, discrete: boolean) {
  const p = scale.position;
  const next = delta > 0 ? Math.floor(p + 1e-6) + 1 : Math.ceil(p - 1e-6) - 1;
  const out = Math.min(scale.levels.length - 1, Math.max(0, next));
  if (discrete) return out;
  return p + Math.sign(delta) * Math.min(Math.abs(delta) / 0.16, Math.abs(out - p));
}
