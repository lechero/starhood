import { Quaternion, Vector3 } from 'three';
import { ADMIRAL_FORMATION, ADMIRAL_THEATER } from './admiral-zoom';
import { shipOrbit } from './ship-transit';
import type { BattleLayer } from './vessel-battle-view';

const aspect = 176 / 112;
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

// Looking along the plane, a pixel up the screen covers more and more of it.
// Past about 70 degrees of tilt, stop chasing the pointer.
const grazing = 0.35;

// The camera and inset share one screen basis in the encounter's free-fall
// frame. Moving the map must not steer a ship or follow Aurora's drift.
// Every bearing pans over the plane that Top down looks straight at.
export class AdmiralMap {
  private right = new Vector3();
  private down = new Vector3();
  private along = new Vector3();
  private slope = 1;
  private rotation = new Quaternion();
  private point = new Vector3();
  private centre = new Vector3();
  private keys = new Set<string>();
  private extent = 12000;
  private metresPerPixel = 1;
  private speed = 0;
  private detached = false;
  private edgeX = 0;
  private edgeY = 0;
  /** Top down: the plain keys, the screen edges and the inset steer too. */
  active = false;
  /** Any bearing over a local battle: Shift pans. */
  ready = false;

  constructor(
    private wake: () => void,
    private report: (free: boolean) => void,
  ) {}

  get pivot() {
    return this.detached ? this.centre : undefined;
  }

  get moving() {
    return !!(this.keys.size || this.edgeX || this.edgeY);
  }

  stop() {
    this.keys.clear();
    this.edgeX = this.edgeY = 0;
  }

  follow() {
    this.stop();
    if (!this.detached) return;
    this.detached = false;
    this.report(false);
    this.wake();
  }

  enable(active: boolean, ready = active) {
    if (active !== this.active) this.stop();
    this.active = active;
    this.ready = ready;
    if (!ready) {
      this.follow();
      this.extent = 12000;
    }
  }

  // Use the available width on a landscape screen (height on a phone).
  // Only a deliberate Battle fit uses this range. Panning releases it.
  fit(
    { game, focus }: BattleLayer,
    ship: Quaternion,
    azimuth: number,
    width: number,
    height: number,
    polar = 0,
    span = Math.min(width, height),
  ) {
    // Measure both axes in the camera plane. A phone in landscape can fit
    // a long formation across the screen even with very little headroom.
    shipOrbit(azimuth, polar, this.rotation).invert().multiply(ship);
    let reach = 0;
    const [x, y, z] = focus.position;
    // Contacts beyond the theater belong to the chart, whoever they are.
    for (const unit of game.contacts) {
      if (
        unit !== focus &&
        Math.hypot(unit.position[0] - x, unit.position[1] - y, unit.position[2] - z) > ADMIRAL_THEATER * 1000
      )
        continue;
      const [a, b, c] = unit.position;
      const p = this.point.set(a - x, b - y, c - z).applyQuaternion(this.rotation);
      const r = unit.length / 2;
      const extent = Math.max(
        (Math.abs(p.x) + r) / Math.max(1, width - 82),
        (Math.abs(p.y) + r) / Math.max(1, height - 82),
      );
      reach = Math.max(reach, span * extent + Math.max(0, p.z) / 2);
    }
    return Math.max(
      ADMIRAL_FORMATION,
      Math.min(ADMIRAL_THEATER, Math.ceil(reach / 500) / 2),
    );
  }

  update(
    game: BattleLayer['game'],
    ship: Quaternion,
    camera: Quaternion,
    centreMetres: Vector3,
    metresPerPixel: number,
    span: number,
  ) {
    this.rotation.copy(ship).invert();
    if (!this.detached)
      this.centre.copy(centreMetres).applyQuaternion(this.rotation).add(this.point.fromArray(game.flag.position));
    const up = this.point.set(0, 0, 1).applyQuaternion(this.rotation);
    this.rotation.multiply(camera);
    this.right.set(1, 0, 0).applyQuaternion(this.rotation);
    this.down.set(0, -1, 0).applyQuaternion(this.rotation);
    this.along.crossVectors(this.right, up).normalize();
    // Negative from beneath the plane, where down the screen is away.
    const slope = this.along.dot(this.down);
    this.slope = slope < 0 ? Math.min(-grazing, slope) : Math.max(grazing, slope);
    this.metresPerPixel = metresPerPixel;
    this.speed = span * 0.9;
    // Keep the overview stable as rounds cross the screen. Expand only
    // when a contact would run off the edge, in whole 2 km increments.
    let radius = this.extent;
    const [x, y, z] = game.flag.position;
    for (const unit of game.contacts) {
      const [a, b, c] = (unit.friendly ? unit : game.tracks.estimate(unit)).position;
      const reach = Math.hypot(a, b, c) + 1000;
      if (Math.hypot(a - x, b - y, c - z) < ADMIRAL_THEATER * 1000) radius = Math.max(radius, reach);
    }
    this.extent = Math.ceil(radius / 2000) * 2000;
  }

  private move(x: number, y: number) {
    if (!this.ready) return;
    const limit = (axis: Vector3, delta: number, radius: number) => {
      const current = this.centre.dot(axis);
      return Math.max(-radius, Math.min(radius, current + delta)) - current;
    };
    this.centre.addScaledVector(this.right, limit(this.right, x, this.extent * aspect));
    this.centre.addScaledVector(this.along, limit(this.along, y / this.slope, this.extent));
    if (!this.detached) {
      this.detached = true;
      this.report(true);
    }
    this.wake();
  }

  drag = (dx: number, dy: number) => {
    this.move(-dx * this.metresPerPixel, -dy * this.metresPerPixel);
  };

  // Inverse projection on the visible focal plane, in encounter metres.
  destination(dx: number, dy: number) {
    return this.centre
      .clone()
      .addScaledVector(this.right, dx * this.metresPerPixel)
      .addScaledVector(this.down, dy * this.metresPerPixel)
      .toArray();
  }

  locate(x: number, y: number) {
    // Normalised inset coordinates. Retain the depth of the focal plane.
    this.move(
      (2 * x - 1) * this.extent * aspect - this.centre.dot(this.right),
      (2 * y - 1) * this.extent - this.centre.dot(this.down),
    );
  }

  key(code: string, down: boolean, shift = false) {
    // Away from Top down an arrow on its own turns the camera.
    if (!down && !this.active && code.startsWith('Shift')) this.keys.clear();
    if (!this.ready || !Object.hasOwn(directions, code)) return false;
    if (down) {
      if (!this.active && !(shift && code.startsWith('Arrow'))) return false;
      if (this.keys.has(code)) return true;
      this.keys.add(code);
      // A quick key tap can begin and end between two rendered frames.
      this.tick(1 / 60);
    } else this.keys.delete(code);
    return true;
  }

  edge(x = 0, y = 0) {
    if (!this.active) return;
    this.edgeX = x;
    this.edgeY = y;
    if (x || y) this.wake();
  }

  tick(dt: number) {
    let x = this.edgeX,
      y = this.edgeY;
    for (const key of this.keys) {
      x += directions[key][0];
      y += directions[key][1];
    }
    if (!x && !y) return;
    const step = (this.speed * this.metresPerPixel * Math.min(dt, 0.05)) / Math.max(1, Math.hypot(x, y));
    this.move(x * step, y * step);
  }

  draw(canvas: HTMLCanvasElement, { game, focus }: BattleLayer, width: number, height: number) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 176,
      h = w / aspect;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-w / 2, -h / 2, w, h);
    const scale = h / (2 * this.extent);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#7dbee737';
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo(i * 18, -h / 2);
      ctx.lineTo(i * 18, h / 2);
      ctx.moveTo(-w / 2, i * 18);
      ctx.lineTo(w / 2, i * 18);
    }
    ctx.stroke();
    const cx = this.centre.dot(this.right) * scale,
      cy = this.centre.dot(this.down) * scale;
    // Clip the footprint to the chart, keeping the outline visible even
    // when the main camera takes in the entire battle.
    const rx = Math.max(2, (width * this.metresPerPixel * scale) / 2);
    const ry = Math.max(2, (height * this.metresPerPixel * scale) / 2);
    const left = Math.max(2 - w / 2, cx - rx),
      top = Math.max(2 - h / 2, cy - ry);
    const vw = Math.min(w / 2 - 2, cx + rx) - left,
      vh = Math.min(h / 2 - 2, cy + ry) - top;
    ctx.fillStyle = '#78daff18';
    ctx.strokeStyle = '#91eaffc9';
    ctx.fillRect(left, top, vw, vh);
    ctx.strokeRect(left, top, vw, vh);
    ctx.fillStyle = '#b3d3e6';
    ctx.font = '10px ui-monospace, monospace';
    const bar = [500, 200, 100, 50, 20, 10, 5].find((km) => km * 1000 * scale < w * 0.4) ?? 2;
    ctx.fillText(bar + ' km', 8 - w / 2, h / 2 - 12);
    ctx.fillRect(8 - w / 2, h / 2 - 8, bar * 1000 * scale, 1);
    ctx.fillStyle = '#e5faff';
    ctx.fillRect(cx - 4, cy - 0.5, 8, 1);
    ctx.fillRect(cx - 0.5, cy - 4, 1, 8);
    for (const unit of game.contacts) {
      // A raider is drawn where the plot has her, and not at all before that.
      this.point.fromArray((unit.friendly ? unit : game.tracks.estimate(unit)).position);
      const x = this.point.dot(this.right) * scale,
        y = this.point.dot(this.down) * scale;
      if (Math.abs(x) > w / 2 || Math.abs(y) > h / 2) continue;
      const r = unit.kind === 'Ship' ? 3.2 : unit.kind === 'Fighter' ? 2 : 1.25;
      ctx.fillStyle = unit === game.flag ? '#ffda8b' : unit.friendly ? '#70ebff' : '#ff907c';
      ctx.beginPath();
      if (unit.friendly) ctx.arc(x, y, r, 0, 2 * Math.PI);
      else {
        ctx.moveTo(x, y - r * 1.3);
        ctx.lineTo(x + r * 1.3, y);
        ctx.lineTo(x, y + r * 1.3);
        ctx.lineTo(x - r * 1.3, y);
        ctx.closePath();
      }
      ctx.fill();
      if (unit === focus) {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
  }
}
