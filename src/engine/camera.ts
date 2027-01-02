// Keep the near plane proportional to the orbit radius. At the pivot a
// 24-bit depth buffer can then resolve details ~2.4 millionths of that
// radius, even when switching from a cockpit to a kilometre-long ship.
export const modelNear = (distance: number) => distance * 0.025;

/** What a dolly is even in. A camera whose zoom units are not a range can ease in the range itself. */
export type ZoomRuler = { level: (distance: number) => number; distance: (level: number) => number };
const logarithmic: ZoomRuler = { level: Math.log, distance: Math.exp };

/** How far a drag carries a camera round what it orbits. */
export const ORBIT_TURN: Readonly<{ x: number; y: number }> = { x: 0.0055, y: -0.0055 };

/**
 * Pointer, wheel, touch and keyboard input for an orbiting camera.
 *
 * Distance is kept as a logarithm: the view spans from a moon's surface to
 * the Oort cloud, so zoom has to be multiplicative. The engine reads
 * `azimuth`, `polar` and `distance` each frame; it owns the camera itself.
 */
export class OrbitInput {
  azimuth = -0.9;
  /** Angle from straight overhead, radians. */
  polar = 1.05;
  private logDistance = 0;
  private targetAzimuth = this.azimuth;
  private targetPolar = this.polar;
  private targetLog = 0;
  private ruler = logarithmic;
  /** Speed of the damped dolly, in levels of its ruler a second. */
  zoomVelocity = 0;
  /** Optional critically damped dolly, in inverse seconds. */
  zoomFrequency = 0;

  minDistance = 1e-12;
  maxDistance = 1e12;
  /** Cameras with an explicit rotation can orbit all the way to the pole. */
  minPolar = 0.04;
  /** Surface views stop at the local horizon. */
  maxPolar = Math.PI - 0.04;
  /** Bumped whenever the user zooms, so automatic framing knows to let go. */
  zoomGeneration = 0;
  /** Manual rotation releases any bearing lock owned by the view. */
  rotationGeneration = 0;
  /** Multiplies wheel and pinch zoom. The engine raises it across empty stretches of space. */
  zoomSpeed = 1;
  /** Radians that one pixel of a drag turns the view, across and down. A camera that turns on the spot sets its own. */
  turnRate = ORBIT_TURN;

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragging = false;
  private pinch = 0;
  private pinchStart = false;
  private wheelTime = -Infinity;
  onBox?: (start: { x: number; y: number }, event: PointerEvent, phase: 'drag' | 'end' | 'cancel') => void;
  /** Opt-in selection gestures can leave ordinary orbit drags and pinches alone. */
  boxWhen?: (event: PointerEvent) => boolean;
  private boxStart?: { x: number; y: number };
  /** A top-down map can translate the camera instead of orbiting. */
  onPan?: (dx: number, dy: number) => void;
  /** Inspection views also pan with Shift, a secondary button or two fingers. */
  onAlternatePan?: (dx: number, dy: number) => void;
  /** Shift turns a drag into a pan at any bearing. The owner pans on Shift with the arrow keys. */
  onShiftPan?: (dx: number, dy: number) => void;
  /** The same for Shift with the arrow keys, where the owner has no use of its own for them. */
  shiftKeysPan = false;
  private shiftDrag = false;
  /**
   * A multi-scale camera may supply its own limits and step sizes. A zoom is
   * a change of scale and nothing else: where the wheel turned or the fingers
   * met is not reported, so no view can zoom differently from place to place.
   */
  onZoom?: (deltaLog: number, fresh: boolean, discrete: boolean) => void;
  /** Another outward gesture at the far limit: what lies farther out belongs to another view. */
  onFarZoom?: () => void;
  private readonly abort = new AbortController();

  constructor(
    private readonly el: HTMLElement,
    private readonly wake: () => void,
    private readonly onCloseZoom?: () => void,
  ) {
    const opts = { signal: this.abort.signal };
    el.addEventListener('pointerdown', this.onDown, opts);
    el.addEventListener('pointermove', this.onMove, opts);
    el.addEventListener('pointerup', this.onUp, opts);
    el.addEventListener('pointercancel', this.onUp, opts);
    el.addEventListener('wheel', this.onWheel, { ...opts, passive: false });
    el.addEventListener('keydown', this.onKey, opts);
    // A drag that ends over a label must not count as a click on it.
    el.addEventListener('click', this.onClickCapture, { ...opts, capture: true });
  }

  get distance(): number {
    return this.ruler.distance(this.logDistance);
  }

  /** Includes wheel, pinch and keyboard input before update clamps the zoom. */
  get requestedDistance(): number {
    return this.ruler.distance(this.targetLog);
  }

  /** Ease along another ruler from here on, at the distances already set. */
  setRuler(ruler: ZoomRuler = logarithmic): void {
    if (ruler === this.ruler) return;
    const { distance, requestedDistance } = this;
    this.ruler = ruler;
    this.logDistance = ruler.level(distance);
    this.targetLog = ruler.level(requestedDistance);
  }

  /** Jump straight to a distance, with no easing. */
  setDistance(d: number): void {
    this.logDistance = this.targetLog = this.ruler.level(d);
    this.zoomVelocity = 0;
  }

  /** Jump straight to a viewing direction, with no easing. */
  setAngles(azimuth: number, polar: number): void {
    this.azimuth = this.targetAzimuth = azimuth;
    this.polar = this.targetPolar = Math.min(this.maxPolar, Math.max(this.minPolar, polar));
  }

  /** Ease back to a bearing by the shortest arc, including after several turns. */
  turnTo(azimuth: number, polar: number): void {
    const delta = azimuth - this.azimuth;
    this.targetAzimuth = this.azimuth + Math.atan2(Math.sin(delta), Math.cos(delta));
    this.targetPolar = Math.min(this.maxPolar, Math.max(this.minPolar, polar));
    this.wake();
  }

  /** True while a pointer is held down on the view. */
  get pressed(): boolean {
    return this.pointers.size > 0;
  }

  zoomBy(factor: number): void {
    this.zoom(Math.log(factor), 1);
  }

  /** Ease toward a distance. */
  zoomTo(d: number): void {
    this.targetLog = this.ruler.level(d);
    if ((this.targetLog - this.logDistance) * this.zoomVelocity <= 0) this.zoomVelocity = 0;
    this.wake();
  }

  /** Advance the easing. Returns true while the camera is still moving. */
  update(dt: number): boolean {
    const lo = this.ruler.level(this.minDistance);
    const hi = this.ruler.level(this.maxDistance);
    this.targetLog = Math.min(hi, Math.max(lo, this.targetLog));
    this.logDistance = Math.min(hi, Math.max(lo, this.logDistance));

    const f = 1 - Math.exp(-dt * 11);
    const dAz = this.targetAzimuth - this.azimuth;
    const dPol = this.targetPolar - this.polar;
    const dLog = this.targetLog - this.logDistance;
    const moving = Math.abs(dAz) > 1e-5 || Math.abs(dPol) > 1e-5 || Math.abs(dLog) > 1e-5;
    if (moving) {
      this.azimuth += dAz * f;
      this.polar += dPol * f;
      if (this.zoomFrequency) {
        // Exact solution in log distance. Bound the initial velocity when
        // the pilot shortens a move so the camera never overshoots a stop.
        const omega = this.zoomFrequency;
        const speed = Math.sign(dLog) * Math.min(Math.abs(this.zoomVelocity), omega * Math.abs(dLog));
        const drift = (speed - omega * dLog) * dt;
        const decay = Math.exp(-omega * dt);
        this.logDistance = this.targetLog + (drift - dLog) * decay;
        this.zoomVelocity = (speed - omega * drift) * decay;
      } else this.logDistance += dLog * (this.onZoom ? 1 - Math.exp(-dt * 8) : f);
    } else {
      this.azimuth = this.targetAzimuth;
      this.polar = this.targetPolar;
      this.logDistance = this.targetLog;
      this.zoomVelocity = 0;
    }
    return moving;
  }

  dispose(): void {
    this.abort.abort();
  }

  private rotate(dx: number, dy: number): void {
    this.rotationGeneration++;
    this.targetAzimuth += dx * this.turnRate.x;
    this.targetPolar = Math.min(this.maxPolar, Math.max(this.minPolar, this.targetPolar + dy * this.turnRate.y));
    this.wake();
  }

  private gesture(deltaLog: number, fresh: boolean, discrete = false) {
    if (!this.onZoom) return this.zoom(deltaLog);
    this.zoomGeneration++;
    this.onZoom(deltaLog, fresh, discrete);
  }

  private zoom(deltaLog: number, speed = this.zoomSpeed): void {
    // Only another inward gesture at the close limit can enter the local map.
    // Flying to a focus, a resize or an automatic dolly must never trigger it.
    if (deltaLog < 0 && this.distance <= this.minDistance * 1.02) this.onCloseZoom?.();
    else if (deltaLog > 0 && this.distance >= this.maxDistance / 1.02) this.onFarZoom?.();
    this.targetLog += deltaLog * speed;
    this.zoomGeneration++;
    this.wake();
  }

  private onDown = (e: PointerEvent) => {
    if (this.onBox && e.button === 2 && !this.boxWhen) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.dragging = false;
      this.shiftDrag = !!this.onShiftPan && e.shiftKey;
      this.boxStart =
        this.onBox && e.button === 0 && !e.altKey && !this.shiftDrag &&
        (this.boxWhen ? this.boxWhen(e) : e.pointerType !== 'touch')
          ? { x: e.clientX, y: e.clientY }
          : undefined;
    }
    if (this.pointers.size === 2) {
      if (this.boxStart) this.onBox?.(this.boxStart, e, 'cancel');
      this.boxStart = undefined;
      this.dragging = true;
      this.pinch = this.pinchDistance();
      this.pinchStart = true;
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (this.pointers.size === 1) {
      if (!this.dragging) {
        if (Math.hypot(dx, dy) < 4) return;
        this.dragging = true;
        this.el.setPointerCapture(e.pointerId);
      }
      // Letting go of Shift before the button must not end a pan in a turn.
      if (e.shiftKey) this.shiftDrag = true;
      if (this.boxStart) this.onBox?.(this.boxStart, e, 'drag');
      else if (this.onShiftPan && this.shiftDrag) this.onShiftPan(dx, dy);
      else if (this.onAlternatePan && (e.shiftKey || (e.buttons & 6))) this.onAlternatePan(dx, dy);
      else if (this.onPan) this.onPan(dx, dy);
      else this.rotate(dx, dy);
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 2) {
      this.onAlternatePan?.(dx / 2, dy / 2);
      const d = this.pinchDistance();
      if (this.pinch > 0 && d > 0 && d !== this.pinch) {
        this.gesture(Math.log(this.pinch / d), this.pinchStart);
        this.pinchStart = false;
      }
      this.pinch = d;
    }
  };

  private onUp = (e: PointerEvent) => {
    if (this.pointers.has(e.pointerId) && this.boxStart) {
      if (this.dragging) this.onBox?.(this.boxStart, e, e.type === 'pointerup' ? 'end' : 'cancel');
      this.boxStart = undefined;
    }
    this.pointers.delete(e.pointerId);
    if (this.el.hasPointerCapture(e.pointerId)) this.el.releasePointerCapture(e.pointerId);
    this.pinch = 0;
  };

  private onClickCapture = (e: MouseEvent) => {
    if (this.dragging) {
      if (this.onPan) e.stopImmediatePropagation();
      else e.stopPropagation();
      e.preventDefault();
      this.dragging = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    // ctrlKey is how browsers report a trackpad pinch.
    if (!e.deltaY) return;
    this.gesture(e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0016), e.timeStamp - this.wheelTime > 250);
    this.wheelTime = e.timeStamp;
  };

  private onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 60 : 20;
    const pan = this.onAlternatePan && (this.onPan || e.shiftKey) ? this.onAlternatePan
      : this.shiftKeysPan && e.shiftKey ? this.onShiftPan : undefined;
    if (pan && e.key.startsWith('Arrow')) {
      const dx = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
      const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
      pan(dx, dy);
      e.preventDefault();
      return;
    }
    if ((this.onPan || (this.onShiftPan && e.shiftKey)) && e.key.startsWith('Arrow')) return;
    switch (e.key) {
      case 'ArrowLeft':
        this.rotate(step, 0);
        break;
      case 'ArrowRight':
        this.rotate(-step, 0);
        break;
      case 'ArrowUp':
        this.rotate(0, step);
        break;
      case 'ArrowDown':
        this.rotate(0, -step);
        break;
      case '+':
      case '=':
        this.gesture(-0.35, !e.repeat, true);
        break;
      case '-':
      case '_':
        this.gesture(0.35, !e.repeat, true);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  private pinchDistance(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
}
