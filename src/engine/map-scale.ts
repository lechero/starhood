import { AU_KM } from '../lib/astro/constants';

// Radius in the ecliptic plane, in kilometers. A single projection travels
// across the system, fleet and radar detail thresholds.
export const MIN_RANGE = 2500;
export const RADAR_EDGE = 30000;
export const FLEET_RANGE = 48000;
export const FLEET_EDGE = 720000;
export const SYSTEM_RANGE = 2.2 * AU_KM;
export const MAX_RANGE = 36 * AU_KM;

export const clampRange = (r: number) => Math.min(MAX_RANGE, Math.max(MIN_RANGE, r));
export const levelAt = (r: number) => (r <= RADAR_EDGE ? 'radar' : r <= FLEET_EDGE ? 'fleet' : 'system');
export const scaleName = (r: number) => ({ radar: 'Radar', fleet: 'Fleet', system: 'System' })[levelAt(r)];
export const sliderPosition = (range: number) =>
  Math.log(MAX_RANGE / clampRange(range)) / Math.log(MAX_RANGE / MIN_RANGE);
export const sliderRange = (value: number) => clampRange(MAX_RANGE * (MIN_RANGE / MAX_RANGE) ** value);
export const mixScale = (start: number, end: number, t: number) => (t >= 1 ? end : start * (end / start) ** t);

// A long jump starts gently. During wheel or slider input the camera already
// has momentum, so restarting an ease-in on every event would stall it.
function zoomEase(t: number, duration: number, moving: boolean) {
  if (duration > 480 && !moving) return t * t * (3 - 2 * t);
  return 1 - (1 - t) ** 3;
}
export const zoomDuration = (start: number, end: number) => Math.min(1150, 180 + 95 * Math.abs(Math.log(end / start)));
/** Keep the pending frame when more wheel or slider events arrive. The
 * next step uses the time since the last paint and the latest target. */
export class ZoomTransition {
  private frame: number | null = null;
  private painted = 0;
  private step?: (now: number) => void;
  get active() {
    return this.frame !== null;
  }
  stop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.step = undefined;
  }
  private tick = (now: number) => this.step?.(now);
  start(duration: number, render: (amount: number, done: boolean) => void) {
    const moving = this.active;
    if (!moving) this.painted = performance.now();
    const start = this.painted;
    this.step = (now: number) => {
      this.painted = now;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      if (t < 1) this.frame = requestAnimationFrame(this.tick);
      else {
        this.frame = null;
        this.step = undefined;
      }
      render(zoomEase(t, duration, moving), t === 1);
    };
    if (!moving) this.frame = requestAnimationFrame(this.tick);
  }
}

export function scaleBlend(range: number, near: number, far: number) {
  const u = Math.min(1, Math.max(0, Math.log(range / near) / Math.log(far / near)));
  return u * u * (3 - 2 * u);
}

// At wide scales the Sun is centered. Move the center onto the selected
// ship before it could leave the viewport, even for an outer planet.
export function solarWeight(range: number, distance: number) {
  const extent = Math.max(1, distance);
  return scaleBlend(range, extent * 0.52, extent * 1.65);
}

export function zoomFactor(delta: number, fine: boolean, range: number) {
  // Traverse interplanetary distances faster, retaining close control on radar.
  const gain = fine ? 0.01 : 0.0026 + 0.0032 * scaleBlend(range, RADAR_EDGE, FLEET_EDGE);
  return Math.exp(Math.max(-2.2, Math.min(2.2, -delta * gain)));
}

export function describeRange(range: number) {
  if (range >= 0.1 * AU_KM) return (range / AU_KM).toFixed(2) + ' AU';
  return Math.round(range).toLocaleString('en-US') + ' km';
}
