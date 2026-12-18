import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { LunarPlan, TransferRequest, TransferResult } from '../lib/flight/lunar';
import { subtract } from '../lib/flight/propagator';
import type { FlightSimulation } from '../lib/flight/simulation';

export type FlightCamera = 'orbit' | 'chase' | 'route' | 'flyby';

/** Move lunar calculations off the render thread. A preview is valid only
 * while the ship is frozen at the exact state the worker received. */
export class LunarGuidance {
  targeted = false;
  days = 3;
  private preview: LunarPlan | null = null;
  private error = '';
  private worker: Worker | null = null;
  private readonly moonOffset: number;
  private wasPaused = false;

  constructor(
    private readonly sim: FlightSimulation,
    private readonly wake: () => void,
  ) {
    this.moonOffset = sim.gravity.layout.indexOf('moon') * 3;
  }

  get planning() {
    return !!(this.worker || this.preview || this.error);
  }

  get plan() {
    return this.preview ?? this.sim.transfer?.plan ?? null;
  }

  get position() {
    const gravity = this.sim.gravity;
    return subtract(gravity.position(this.moonOffset), gravity.position(gravity.layout.indexOf('earth') * 3));
  }

  planFlyby(days: number) {
    if (this.sim.reference.id !== 'earth' || this.sim.state.impact || this.sim.transfer) return;
    if (!this.planning) this.wasPaused = this.sim.paused;
    this.sim.controls.clear();
    this.sim.paused = true;
    this.targeted = true;
    this.days = days;
    this.clearPreview();
    const complete = (result: TransferResult) => {
      this.clearPreview();
      if ('error' in result) this.error = result.error;
      else this.preview = result.plan;
      this.wake();
    };
    try {
      const worker = new Worker(new URL('../lib/flight/lunar.worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      worker.onmessage = ({ data }: MessageEvent<TransferResult>) => {
        if (this.worker === worker) complete(data);
      };
      worker.onerror = () => {
        if (this.worker === worker) complete({ error: 'The planner could not load. Try again.' });
      };
      worker.postMessage({ epoch: this.sim.epoch, state: this.sim.state, days } satisfies TransferRequest);
    } catch {
      complete({ error: 'This browser could not start the planner.' });
    }
  }

  execute() {
    if (!this.preview) return;
    this.sim.execute(this.preview);
    this.clearPreview();
  }

  private clearPreview() {
    this.worker?.terminate();
    this.worker = null;
    this.error = '';
    this.preview = null;
  }

  cancel(keepTarget: boolean) {
    if (this.planning) this.sim.paused = this.wasPaused;
    this.clearPreview();
    this.sim.cancelTransfer();
    this.targeted = keepTarget;
  }

  snapshot() {
    if (!this.targeted) return null;
    const { state, gravity } = this.sim;
    const moon = gravity.position(this.moonOffset);
    const delta = subtract(moon, state.position);
    const distance = Math.hypot(...delta);
    const velocity = subtract(state.velocity, gravity.velocity(this.moonOffset, state.elapsed));
    const closing = (delta[0] * velocity[0] + delta[1] * velocity[1] + delta[2] * velocity[2]) / distance;
    const plan = this.plan;
    return {
      distance,
      closing,
      altitude: distance - gravity.layout.nodes[this.moonOffset / 3].body.radiusKm,
      days: this.days,
      planning: this.planning,
      error: this.error,
      phase: this.sim.transfer?.phase ?? (this.preview ? 'ready' : this.worker ? 'computing' : 'tracking'),
      plan: plan
        ? {
            deltaV: Math.hypot(...plan.deltaV),
            altitude: plan.altitude,
            wait: Math.max(0, plan.departure - state.elapsed),
            eta: Math.max(0, plan.encounter - state.elapsed),
          }
        : null,
    };
  }
}

/** A directional marker remains on the edge when the target is behind the camera. */
export class FlightMarker {
  readonly el = document.createElement('div');
  private readonly vector = new Vector3();

  constructor(host: HTMLElement, label: string, kind: string) {
    this.el.className = 'sh-flight-marker';
    this.el.dataset.marker = kind;
    this.el.append(document.createElement('i'), label);
    this.el.hidden = true;
    host.append(this.el);
  }

  place(
    position: Vec3 | null,
    origin: Vec3,
    distance: number,
    camera: PerspectiveCamera,
    width: number,
    height: number,
  ) {
    this.el.hidden = !position;
    if (!position) return;
    const [x, y, z] = subtract(position, origin);
    const p = this.vector.set(x, z, -y).divideScalar(distance).applyMatrix4(camera.matrixWorldInverse);
    const behind = p.z >= 0;
    p.z = -Math.max(1e-6, Math.abs(p.z));
    p.applyMatrix4(camera.projectionMatrix);
    const dx = (p.x * width) / 2;
    const dy = (-p.y * height) / 2;
    const padX = Math.max(50, width / 2 - 50);
    const padY = Math.max(50, height / 2 - (height <= 545 ? 66 : dy < 0 ? 92 : 150));
    const ratio = Math.max(Math.abs(dx) / padX, Math.abs(dy) / padY);
    const edge = behind || ratio > 1;
    const k = edge ? 1 / Math.max(ratio, 1e-9) : 1;
    this.el.toggleAttribute('data-edge', edge);
    this.el.style.setProperty('--bearing', Math.atan2(dy, dx) + 'rad');
    this.el.style.transform = `translate(${width / 2 + dx * k}px,${height / 2 + dy * k}px)`;
  }
}
