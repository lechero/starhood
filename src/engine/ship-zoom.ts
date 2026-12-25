import { AU_KM } from '../lib/astro/constants';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, rings, smooth, TACTICAL_MAX } from './ship-tactical';
import type { ShipCamera } from './ship-solar';

// Nav has two frames. Zooming through Tactical keeps Aurora at the origin
// in km. An explicit orbit preset uses the chosen body's orbital scale.
export type ZoomMode = ShipCamera | 'transfer' | 'surface';
export const SHIP_MAX = 2.8;
// Both instruments measure slant range from Aurora, in kilometres.
export const FORMATION_FIT = 2;
export const TACTICAL_MIN = 1;
// The scope continues beyond the pulse envelope. A fitted overview still
// has a few outward steps before the instrument changes to Navigation.
export const TACTICAL_FIT = 2.5 * PULSE_RANGE;
export { TACTICAL_MAX };
export const NAV_MAX = 12 * AU_KM;
export function tacticalZoom(km: number) {
  // At close range keep the actual flight deck and escort positions.
  // Ease into the range projection before the first equipment ring.
  const blend = smooth(Math.max(0, Math.min(1, Math.log2(km / 4))));
  return { blend, pullback: Math.max(0, Math.min(1, Math.log2(km) / 3)) };
}

// A yard is already framed much farther away than the hull alone. Ease
// off the extra pullback so the first formation shot never enlarges it.
export function berthZoom(distance: number, yard: number) {
  return distance <= 1 ? distance : 1 + (distance - 1) / (1 + 3 * yard);
}

export const SOLAR_FIT = 1.72 * AU_KM;
export const SOLAR_MIN = 1.05 * AU_KM;
export const BELT_FIT = 3.6 * AU_KM;
export const SOLAR_MAX = 34 * AU_KM;
export const LOCAL_RING = 1;
export const LOCAL_SYSTEM = 2;
export const NAV_WIDE = 2.5;
export const NAV_LIMIT = 4;
export const JUPITER_FIT = 6.2 * AU_KM;

export type OrbitScale = { stations: number; system: number; limit: number };

// The orbit ruler always reserves its first half for the chosen system.
// The remaining travel spans interplanetary space without an extra camera.
export function orbitReach(scale: OrbitScale, zoom: number) {
  const { stations, system, limit } = scale;
  if (zoom < LOCAL_RING) return stations * zoom ** Math.log(system / stations);
  if (zoom <= LOCAL_SYSTEM) return stations * (system / stations) ** (zoom - LOCAL_RING);
  if (zoom <= NAV_WIDE) return system * 4 ** (zoom - LOCAL_SYSTEM);
  return 2 * system * (limit / (2 * system)) ** ((zoom - NAV_WIDE) / (NAV_LIMIT - NAV_WIDE));
}

export function orbitZoom(scale: OrbitScale, km: number) {
  const { stations, system, limit } = scale;
  if (km <= stations) return LOCAL_RING;
  if (km <= system) return LOCAL_RING + Math.log(km / stations) / Math.log(system / stations);
  if (km <= 2 * system) return LOCAL_SYSTEM + Math.log(km / system) / Math.log(4);
  return NAV_WIDE + (NAV_LIMIT - NAV_WIDE) * Math.min(1, Math.log(km / (2 * system)) / Math.log(limit / (2 * system)));
}

// Admiral closes on the followed ship inside the station ring. Below its
// first stop the orbit ruler is a power of the range: it meets the ruler
// above with the same slope and stays positive however close the chart
// gets, so the camera's logarithmic easing is an even zoom all the way in.
export function chartZoom(scale: OrbitScale, km: number) {
  const { stations, system } = scale;
  if (km >= stations) return orbitZoom(scale, km);
  return (km / stations) ** (1 / Math.log(system / stations));
}

const levels = { ship: 0, cinematic: 0, tactical: 1, navigation: 2, solar: 3 };

// Each value is the share of the frame at this scale or farther out.
// Retarget from the last painted mix, including on an immediate reversal.
// A direct jump to Solar never visits the station or sensor presets.
export class CameraTravel {
  private goal = 0;
  private duration = 0;
  private elapsed = 0;
  private start = [0, 0, 0];
  private mix = [0, 0, 0];

  // If a reversal revisits a still-visible scale, ease its old distance
  // to the requested stop rather than moving its contribution in one frame.
  visible(mode: ShipCamera) {
    const index = levels[mode];
    return (this.mix[index - 1] ?? 1) > (this.mix[index] ?? 0);
  }

  update(mode: ShipCamera, dt: number, reduced: boolean, preset = false) {
    const goal = levels[mode];
    if (goal !== this.goal) {
      this.goal = goal;
      this.start = this.mix.slice();
      const gap = this.start.reduce((sum, weight, i) => sum + Math.abs(Number(i < goal) - weight), 0);
      // Let a long Admiral preset carry the hulls across the screen.
      // Short gestures and mid-flight reversals stay responsive.
      const charts = preset && goal >= 1 && (goal >= 2 || this.start[1] > 0);
      this.duration = 0.27 + 0.26 * Math.sqrt(gap) + (charts ? 0.22 * Math.min(1, gap) : 0);
      this.elapsed = 0;
    }
    this.elapsed = reduced ? this.duration : Math.min(this.duration, this.elapsed + dt);
    const moving = this.elapsed < this.duration;
    const t = moving ? this.elapsed / this.duration : 1;
    const amount = smooth(t);
    for (let i = 0; i < this.mix.length; i++) {
      const end = Number(i < goal);
      this.mix[i] = moving ? this.start[i] * (1 - amount) + end * amount : end;
    }
    const [tactical, navigation, solar] = this.mix;
    return { tactical, navigation, solar, moving };
  }
}

export function zoomRange(mode: ZoomMode) {
  switch (mode) {
    case 'ship':
      return { min: 0.5, max: SHIP_MAX, near: 'board', far: 'tactical' } as const;
    case 'cinematic':
      return { min: 0.65, max: SHIP_MAX, near: null, far: 'tactical' } as const;
    case 'tactical':
      return { min: TACTICAL_MIN, max: TACTICAL_MAX, near: 'ship', far: 'navigation' } as const;
    case 'transfer':
      return { min: TACTICAL_MAX, max: NAV_MAX, near: 'tactical', far: 'solar' } as const;
    case 'navigation':
      return { min: LOCAL_RING, max: NAV_LIMIT, near: 'tactical', far: 'solar' } as const;
    case 'solar':
      return { min: SOLAR_MIN, max: SOLAR_MAX, near: 'navigation', far: null } as const;
    case 'surface':
      return { min: 0.3, max: 2, near: null, far: 'navigation' } as const;
  }
}

// Keep each named fit, including the exact camera handoff distances.
// Divide long gaps geometrically so a step has a similar apparent size
// whether the dial is showing nearby hulls or the outer planets.
export function subdivideStops(anchors: number[], maxRatio: number) {
  const stops = [anchors[0]];
  for (const end of anchors.slice(1)) {
    const start = stops.at(-1)!;
    const steps = Math.ceil(Math.log(end / start) / Math.log(maxRatio));
    for (let i = 1; i < steps; i++) stops.push(start * (end / start) ** (i / steps));
    stops.push(end);
  }
  return stops;
}

export function zoomStops(mode: ZoomMode, overview: number) {
  const { min, max } = zoomRange(mode);
  switch (mode) {
    case 'transfer':
      return subdivideStops([min, 0.1 * AU_KM, 0.25 * AU_KM, AU_KM, SOLAR_FIT, BELT_FIT, JUPITER_FIT, max], 1.24);
    case 'navigation': {
      // Navigation already encodes log range. Its outer segment covers
      // much more space, so give it a finer interval than the station map.
      const stops = Array.from({ length: 13 }, (_, i) => min + i / 8);
      for (let i = 1; i <= 20; i++) stops.push(NAV_WIDE + ((max - NAV_WIDE) * i) / 20);
      if (overview > min && overview < max) {
        const index = stops.findIndex((d) => Math.abs(d - overview) < 0.025);
        if (index < 0) {
          stops.push(overview);
          stops.sort((a, b) => a - b);
        } else if (![min, LOCAL_SYSTEM, NAV_WIDE, max].includes(stops[index])) {
          stops[index] = overview;
        }
      }
      return stops;
    }
    case 'solar':
      return subdivideStops([min, SOLAR_FIT, BELT_FIT, JUPITER_FIT, 11 * AU_KM, 22 * AU_KM, max], 1.15);
    case 'tactical': {
      const fits = [
        ...subdivideStops([min, 1.4, FORMATION_FIT, 3, 4], 1.25),
        8,
        16,
        HULL_RANGE,
        ...rings.map((r) => r.km),
        1.5 * PULSE_RANGE,
        ...subdivideStops([TACTICAL_FIT, 3.25 * PULSE_RANGE, max], 1.15),
      ];
      // Reserve fine steps around the formation and on either side of the
      // overview. The sensor ranges in between span several orders of magnitude.
      return subdivideStops(
        fits.sort((a, b) => a - b),
        1.7,
      );
    }
    default:
      return subdivideStops([min, ...[0.5, 0.65, 0.8, 1, 1.4, 1.9].filter((d) => d > min && d < max), max], 1.1);
  }
}

const at = (a: number, b: number) => Math.abs(Math.log(a / b)) < 1e-6;

export type ZoomPose = { distance: number; following: boolean };

// Use the same physical stop for a crossing and its immediate inverse.
// The orbital presets overlap Tactical, so the distance also tells us
// whether the pilot came from a station ring or the wide transfer chart.
export function crossingPose(from: ZoomMode, to: ShipCamera, requested: number, scale: OrbitScale): ZoomPose {
  if (to === 'navigation') {
    if (from === 'tactical' && at(requested, TACTICAL_MAX)) return { distance: TACTICAL_MAX, following: true };
    return { distance: orbitZoom(scale, requested), following: false };
  }
  const { min, max, near } = zoomRange(to);
  if (from === 'navigation' || from === 'transfer') {
    const km = from === 'transfer' ? requested : orbitReach(scale, requested);
    return { distance: Math.max(min, Math.min(max, km)), following: false };
  }
  return { distance: near === (from === 'cinematic' ? 'ship' : from) ? min : max, following: false };
}

// Only an immediate outward reversal needs a shorter set of stops.
// The slider always spans the full Tactical range.
export function returnStops(stops: number[], radius: number) {
  return [...stops.filter((km) => km < radius && !at(km, radius)), radius];
}

// One coordinate for the ruler, wheel and pinch. Keep fractional travel
// between ticks so reversing a gesture retraces the exact same path.
export function stopPosition(stops: number[], distance: number) {
  const i = stops.findIndex((value) => value >= distance);
  if (i < 0) return stops.length - 1;
  if (!i || at(distance, stops[i])) return i;
  const start = stops[i - 1];
  if (at(distance, start)) return i - 1;
  return i - 1 + Math.log(distance / start) / Math.log(stops[i] / start);
}

export function distanceAt(stops: number[], position: number) {
  if (position <= 0) return stops[0];
  if (position >= stops.length - 1) return stops.at(-1)!;
  const i = Math.floor(position);
  return stops[i] * (stops[i + 1] / stops[i]) ** (position - i);
}

export function stopLabel(mode: ZoomMode, distance: number, overview: number, scale?: OrbitScale) {
  const format = (km: number) =>
    km >= 0.0999 * AU_KM
      ? (km / AU_KM).toFixed(2) + ' AU'
      : km.toLocaleString('en-US', { maximumFractionDigits: km < 10 ? 1 : 0 }) + ' km';
  switch (mode) {
    case 'tactical':
      if (distance === FORMATION_FIT) return 'Formation';
      if (distance === TACTICAL_FIT) return 'Overview';
      return rings.find((r) => r.km === distance)?.short ?? format(distance);
    case 'transfer':
      return format(distance);
    case 'navigation':
      if (distance === overview) return 'Route fit';
      if (distance === LOCAL_RING) return 'Stations';
      if (distance === LOCAL_SYSTEM) return 'System';
      return scale ? format(orbitReach(scale, distance)) : 'Orbits';
    case 'solar':
      if (distance === SOLAR_FIT) return 'Inner planets';
      if (distance === BELT_FIT) return 'Asteroid belt';
      if (distance === JUPITER_FIT) return 'Jupiter';
      if (distance === 11 * AU_KM) return 'Saturn';
      if (distance === 22 * AU_KM) return 'Uranus';
      if (distance === SOLAR_MAX) return 'Neptune';
      return format(distance);
    default:
      return distance === 1 ? 'Standard' : (1 / distance).toFixed(2) + '×';
  }
}

export type ZoomSelection = {
  admiral?: import('./admiral-zoom').AdmiralScale;
  grid?: import('./admiral-local').GridReading;
  landmarks?: import('./vessel-zoom').Landmark[];
  nextFit?: { name: string; index: number };
  count: number;
  index: number;
  exact?: number;
  label: string;
  following: boolean;
};

export type ZoomHint = { direction: 'in' | 'out'; destination?: string; stopped: boolean };

export function zoomHint(stops: number[], target: number, delta: number, destination?: string): ZoomHint | undefined {
  const outward = delta > 0;
  const position = stopPosition(stops, target);
  const remaining = outward ? stops.length - 1 - position : position;
  if (remaining > 2 || (!destination && remaining > 0)) return;
  return { direction: outward ? 'out' : 'in', destination, stopped: remaining === 0 };
}

export function zoomDestination(mode: ZoomMode, delta: number) {
  const to = zoomRange(mode)[delta > 0 ? 'far' : 'near'];
  const names = {
    board: 'Decks',
    ship: 'Ship',
    tactical: 'Tactical',
    navigation: mode === 'surface' ? 'Stations' : 'Navigation',
    solar: 'Inner Solar',
  };
  return to ? names[to] : undefined;
}

// A single gesture can reach an edge OR leave it. Even unlimited wheel
// momentum, key repeats or a paused two-finger pinch cannot do both.
export class ZoomGesture {
  private edge?: { sign: number; limit: number; recoil: number; progress: number };
  private retry?: number;
  private pending?: { limit: number; side: 'near' | 'far' };
  private consumed = false;

  reset() {
    this.edge = undefined;
    this.retry = undefined;
    this.pending = undefined;
    // A view change may reset its camera, but the fingers can still be down.
    // Only the start of another gesture clears consumed.
  }

  // The range input can land on either edge, but never changes cameras.
  seek(stops: number[], index: number) {
    this.reset();
    if (index === 0 || index === stops.length - 1) this.land(stops, index === 0 ? -1 : 1);
  }

  private land(stops: number[], sign: number) {
    const limit = sign > 0 ? stops.at(-1)! : stops[0];
    const inside = sign > 0 ? stops.at(-2)! : stops[1];
    // Rebound into the current view by a fraction of its last tick.
    const recoil = Math.min(0.018, Math.abs(Math.log(inside / limit)) * 0.14);
    this.edge = { sign, limit, recoil, progress: 0 };
  }

  get moving() {
    return !!this.edge && this.edge.progress > 0 && this.edge.progress < 1;
  }

  // Animate only the projected distance. A bump must never change the
  // requested scale, trigger a handoff, or affect the next gesture.
  display(distance: number, dt: number, reduced: boolean) {
    const edge = this.edge;
    if (!edge || edge.progress === 1) return distance;
    if (reduced) edge.progress = 1;
    if (Math.abs(Math.log(distance / edge.limit)) > 0.003) return distance;
    edge.progress = Math.min(1, edge.progress + dt / 0.26);
    const offset = Math.sin(Math.PI * edge.progress) ** 2 * edge.recoil;
    return distance * Math.exp(-edge.sign * offset);
  }

  request(stops: number[], current: number, delta: number, fresh: boolean, discrete = false) {
    if (!delta || (this.consumed && !fresh)) return current;
    this.consumed = false;
    const sign = Math.sign(delta);
    const limit = sign > 0 ? stops.at(-1)! : stops[0];
    if (at(current, limit)) {
      if (this.pending) return limit;
      if (fresh) this.retry = this.edge?.sign === sign ? 0 : undefined;
      if (this.edge?.sign !== sign) this.land(stops, sign);
      if (this.retry !== undefined) {
        this.retry += Math.abs(delta);
        // Ignore small trackpad tails and finger jitter on a new gesture.
        if (discrete || this.retry >= 0.05) this.pending = { limit, side: sign > 0 ? 'far' : 'near' };
      }
      return limit;
    }
    this.reset();
    const position = stopPosition(stops, current);
    const next = discrete
      ? sign > 0
        ? Math.floor(position) + 1
        : Math.ceil(position) - 1
      : position + Math.max(-1.5, Math.min(1.5, delta / 0.16));
    const distance = distanceAt(stops, next);
    if (at(distance, limit)) this.land(stops, sign);
    return distance;
  }

  take(distance: number, requested: number) {
    const crossing = this.pending;
    if (!crossing) return;
    if (!at(crossing.limit, requested)) {
      this.reset();
      return;
    }
    if (Math.abs(Math.log(distance / crossing.limit)) > 0.005) return;
    this.reset();
    this.consumed = true;
    return crossing.side;
  }
}
