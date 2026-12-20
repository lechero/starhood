import { AU_KM } from '../lib/astro/constants';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, rings } from './ship-tactical';
import type { ShipCamera } from './ship-solar';

export type ZoomMode = ShipCamera | 'surface';
export const SHIP_MAX = 1.65;
export const NAV_MIN = 0.8;
export const NAV_MAX = 1.5;
export const SOLAR_FIT = 1.72 * AU_KM;
export const SOLAR_MIN = 1.05 * AU_KM;
export const SOLAR_MAX = 3.6 * AU_KM;
export const LOCAL_RING = 1;
export const LOCAL_SYSTEM = 2;

export function zoomRange(mode: ZoomMode, overview = PULSE_RANGE) {
  switch (mode) {
    case 'ship':
      return { min: 0.5, max: SHIP_MAX, near: 'board', far: 'navigation' } as const;
    case 'cinematic':
      return { min: 0.65, max: SHIP_MAX, near: null, far: 'navigation' } as const;
    case 'navigation':
      return { min: NAV_MIN, max: NAV_MAX, near: 'ship', far: 'tactical' } as const;
    case 'tactical':
      return { min: HULL_RANGE, max: 1.9 * Math.max(PULSE_RANGE, overview), near: 'navigation', far: 'local' } as const;
    case 'local':
      return { min: LOCAL_RING, max: LOCAL_SYSTEM, near: 'tactical', far: 'solar' } as const;
    case 'solar':
      return { min: SOLAR_MIN, max: SOLAR_MAX, near: 'local', far: null } as const;
    case 'surface':
      return { min: 0.3, max: 1.5, near: null, far: 'local' } as const;
  }
}

// Buttons and keyboard follow the same stops in both directions. Split
// long gaps between weapon ranges, keeping each exact equipment fit.
export function zoomStops(mode: ZoomMode, overview: number) {
  const { min, max } = zoomRange(mode, overview);
  switch (mode) {
    case 'local':
      return [min, 1.25, 1.5, 1.75, max];
    case 'solar':
      return [min, 1.35 * AU_KM, SOLAR_FIT, 2.2 * AU_KM, 2.8 * AU_KM, max];
    case 'navigation':
      return [min, 0.9, 1, 1.15, 1.32, max];
    case 'tactical': {
      const stops = [min];
      for (const end of [...rings.map((r) => r.km), overview, max].sort((a, b) => a - b)) {
        const start = stops.at(-1)!;
        if (end <= start * (1 + 1e-6)) continue;
        const steps = Math.ceil(Math.log(end / start) / Math.log(3.5));
        for (let i = 1; i < steps; i++) stops.push(start * (end / start) ** (i / steps));
        stops.push(end);
      }
      return stops;
    }
    default:
      return [min, ...[0.4, 0.5, 0.65, 0.8, 1, 1.18, 1.4].filter((d) => d > min), max];
  }
}

const at = (a: number, b: number) => Math.abs(Math.log(a / b)) < 1e-6;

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
    if (fresh || this.crossed === -sign) this.crossed = 0;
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
