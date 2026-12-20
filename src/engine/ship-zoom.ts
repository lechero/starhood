import { AU_KM } from '../lib/astro/constants';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, rings, smooth } from './ship-tactical';
import type { ShipCamera } from './ship-solar';

export type ZoomMode = ShipCamera | 'surface';
export const SHIP_MAX = 2.2;
// Both instruments measure slant range from Aurora, in kilometres.
export const FORMATION_FIT = 2;
export const TACTICAL_MIN = 1;
// The scope continues beyond the pulse envelope. A fitted overview still
// has a few outward steps before the instrument changes to Navigation.
export const TACTICAL_FIT = 2.5 * PULSE_RANGE;
export const TACTICAL_MAX = 4 * PULSE_RANGE;
export const NAV_FIT = 1.5 * AU_KM;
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
export const SOLAR_MAX = 6.2 * AU_KM;
export const LOCAL_RING = 1;
export const LOCAL_SYSTEM = 2;
export const LOCAL_MAX = 2.5;

const levels = { ship: 0, cinematic: 0, tactical: 1, navigation: 2, local: 3, solar: 4 };

// Each value is the share of the frame at this scale or farther out.
// Retarget from the last painted mix, including on an immediate reversal.
// A direct jump to Solar never visits the station or sensor presets.
export class CameraTravel {
  private goal = 0;
  private duration = 0;
  private elapsed = 0;
  private start = [0, 0, 0, 0];
  private mix = [0, 0, 0, 0];

  // If a reversal revisits a still-visible scale, ease its old distance
  // to the requested stop rather than moving its contribution in one frame.
  visible(mode: ShipCamera) {
    const index = levels[mode];
    return (this.mix[index - 1] ?? 1) > (this.mix[index] ?? 0);
  }

  update(mode: ShipCamera, dt: number, reduced: boolean) {
    const goal = levels[mode];
    if (goal !== this.goal) {
      this.goal = goal;
      this.start = this.mix.slice();
      const gap = this.start.reduce((sum, weight, i) => sum + Math.abs(Number(i < goal) - weight), 0);
      this.duration = 0.3 + 0.29 * Math.sqrt(gap);
      this.elapsed = 0;
    }
    this.elapsed = reduced ? this.duration : Math.min(this.duration, this.elapsed + dt);
    const moving = this.elapsed < this.duration;
    const t = moving ? this.elapsed / this.duration : 1;
    const amount = smooth(smooth(t));
    for (let i = 0; i < this.mix.length; i++) {
      const end = Number(i < goal);
      this.mix[i] = moving ? this.start[i] * (1 - amount) + end * amount : end;
    }
    const [tactical, navigation, local, solar] = this.mix;
    return { tactical, navigation, local, solar, moving };
  }
}

export function zoomRange(mode: ZoomMode, overview = PULSE_RANGE) {
  switch (mode) {
    case 'ship':
      return { min: 0.5, max: SHIP_MAX, near: 'board', far: 'tactical' } as const;
    case 'cinematic':
      return { min: 0.65, max: SHIP_MAX, near: null, far: 'tactical' } as const;
    case 'tactical':
      return { min: TACTICAL_MIN, max: TACTICAL_MAX, near: 'ship', far: 'navigation' } as const;
    case 'navigation':
      return { min: TACTICAL_MAX, max: Math.max(NAV_MAX, overview * 1.35), near: 'tactical', far: 'local' } as const;
    case 'local':
      return { min: LOCAL_RING, max: LOCAL_MAX, near: 'navigation', far: 'solar' } as const;
    case 'solar':
      return { min: SOLAR_MIN, max: SOLAR_MAX, near: 'local', far: null } as const;
    case 'surface':
      return { min: 0.3, max: 2, near: null, far: 'local' } as const;
  }
}

// Buttons and keyboard follow the same stops in both directions. Split
// long gaps between weapon ranges, keeping each exact equipment fit.
export function zoomStops(mode: ZoomMode, overview: number) {
  const { min, max } = zoomRange(mode, overview);
  switch (mode) {
    case 'local':
      return [min, 1.125, 1.25, 1.5, 1.75, LOCAL_SYSTEM, 2.25, max];
    case 'solar':
      return [min, 1.35 * AU_KM, SOLAR_FIT, 2.2 * AU_KM, 2.8 * AU_KM, BELT_FIT, 4.7 * AU_KM, max];
    case 'tactical':
    case 'navigation': {
      const stops = [min];
      const fits =
        mode === 'tactical'
          ? [
              1.4,
              FORMATION_FIT,
              3,
              4,
              8,
              16,
              HULL_RANGE,
              ...rings.map((r) => r.km),
              1.5 * PULSE_RANGE,
              TACTICAL_FIT,
              3.25 * PULSE_RANGE,
            ]
          : [0.1, 0.15, 0.25, 0.5, 1, 1.5, 2.4, 3.6, 6, 9.5, 12].map((au) => au * AU_KM).concat(overview);
      for (const end of [...fits, max].sort((a, b) => a - b)) {
        const start = stops.at(-1)!;
        if (end <= start * (1 + 1e-6)) continue;
        const steps = Math.ceil(Math.log(end / start) / Math.log(3.5));
        for (let i = 1; i < steps; i++) stops.push(start * (end / start) ** (i / steps));
        stops.push(end);
      }
      return stops;
    }
    default:
      return [min, ...[0.4, 0.5, 0.65, 0.8, 1, 1.18, 1.4, 1.65, 1.9].filter((d) => d > min && d < max), max];
  }
}

const at = (a: number, b: number) => Math.abs(Math.log(a / b)) < 1e-6;

// The ruler gives every stop equal travel, even when two weapon ranges
// are close together. Wheel and pinch remain continuous between stops.
export function nearestStop(stops: number[], distance: number) {
  const index = stops.findIndex((value, i) => i > 0 && distance < Math.sqrt(value * stops[i - 1]));
  return (index < 0 ? stops.length : index) - 1;
}

export function stopLabel(mode: ZoomMode, distance: number, overview: number) {
  const format = (km: number) =>
    km >= 0.0999 * AU_KM
      ? (km / AU_KM).toFixed(2) + ' AU'
      : km.toLocaleString('en-US', { maximumFractionDigits: km < 10 ? 1 : 0 }) + ' km';
  switch (mode) {
    case 'tactical':
      if (distance <= 4) return 'Formation';
      if (distance === TACTICAL_FIT) return 'Overview';
      return rings.find((r) => r.km === distance)?.short ?? format(distance);
    case 'navigation':
      return distance === overview ? 'Route fit' : format(distance);
    case 'local':
      if (distance === LOCAL_RING) return 'Stations';
      if (distance === LOCAL_SYSTEM) return 'System';
      return distance > LOCAL_SYSTEM ? 'Wide orbit' : 'Local orbits';
    case 'solar':
      if (distance === SOLAR_FIT) return 'Inner planets';
      if (distance === BELT_FIT) return 'Asteroid belt';
      if (distance === SOLAR_MAX) return 'Jupiter';
      return format(distance);
    default:
      return distance === 1 ? 'Standard' : (1 / distance).toFixed(2) + '×';
  }
}

export type ZoomSelection = { count: number; index: number; exact?: number; label: string };

// Distance belongs to the current camera until the view has actually
// reached its limit. A single wheel burst or pinch may cross one boundary.
// Programmatic fits have no way to request a handoff.
export class ZoomGesture {
  private pressure = 0;
  private crossed = 0;
  private pending?: { limit: number; side: 'near' | 'far' };

  reset() {
    this.pressure = 0;
    this.crossed = 0;
    this.pending = undefined;
  }

  request(
    bounds: { min: number; max: number },
    current: number,
    delta: number,
    fresh: boolean,
    gain: number,
    stops?: number[],
  ) {
    if (!delta) return current;
    const sign = Math.sign(delta);
    if (fresh || this.crossed === -sign) {
      this.crossed = 0;
      this.pressure = 0;
    }
    if (this.crossed === sign) return current;
    const { min, max } = bounds;
    const limit = sign > 0 ? max : min;
    if (Math.sign(this.pressure) !== sign) this.pressure = 0;
    this.pending = undefined;
    // The sample that reaches a limit only lands on it, however big the
    // wheel delta. Require more travel in the same direction to leave.
    if (at(current, limit)) {
      this.pressure += delta;
      if (stops || Math.abs(this.pressure) >= 0.12) {
        this.pending = { limit, side: sign > 0 ? 'far' : 'near' };
        this.crossed = sign;
        this.pressure = 0;
      }
      return limit;
    }
    this.pressure = 0;
    if (stops) {
      const inDirection = (d: number) => !at(d, current) && (d - current) * sign > 0;
      return (sign > 0 ? stops.find(inDirection) : stops.findLast(inDirection)) ?? limit;
    }
    const step = Math.max(-0.22, Math.min(0.22, delta)) * gain;
    return Math.max(min, Math.min(max, current * Math.exp(step)));
  }

  take(distance: number, requested: number) {
    const crossing = this.pending;
    if (!crossing) return;
    if (!at(crossing.limit, requested)) {
      this.reset();
      return;
    }
    if (Math.abs(Math.log(distance / crossing.limit)) > 0.035) return;
    this.pending = undefined;
    return crossing.side;
  }
}
