import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';

// Negative keys are public H numbers. No patrol IDs enter the scene.
export class OrbitLabels {
  private readonly tags = new Map<number, { button: HTMLButtonElement; offset: number }>();
  private readonly occupied: [number, number][] = [];
  private readonly visible = new Set<number>();
  private readonly p = new Vector3();
  constructor(
    private host: HTMLElement,
    private pick: (key: number) => void,
  ) {}
  begin() {
    this.visible.clear();
    this.occupied.length = 0;
  }
  finish() {
    for (const [id, tag] of this.tags) tag.button.hidden = !this.visible.has(id);
  }
  clear() {
    for (const tag of this.tags.values()) tag.button.remove();
    this.tags.clear();
  }
  place(
    id: number,
    name: string,
    tint: string,
    selected: boolean,
    position: Vec3,
    origin: Vec3,
    distance: number,
    camera: PerspectiveCamera,
    w: number,
    h: number,
  ) {
    const [x, y, z] = subtract(position, origin);
    const p = this.p.set(x, z, -y).divideScalar(distance).applyMatrix4(camera.matrixWorldInverse);
    if (p.z >= 0) return;
    p.applyMatrix4(camera.projectionMatrix);
    const px = (w * (p.x + 1)) / 2,
      py = (h * (1 - p.y)) / 2;
    if (px < 32 || px > w - 32 || py < 65 || py > h - 50) return;
    if ((py < 200 && px < 248) || (py < 155 && px > w - 244)) return;
    const offsets = [32, -34, 61, -63, 91, -93];
    const previous = this.tags.get(id);
    if (previous && !previous.button.hidden) offsets.unshift(previous.offset);
    const off = offsets.find(
      (d) =>
        py + d > 68 &&
        py + d < h - 42 &&
        this.occupied.every(([x, y]) => Math.abs(px - x) > 72 || Math.abs(py + d - y) > 26),
    );
    if (off === undefined) return;
    this.visible.add(id);
    this.occupied.push([px, py + off]);
    let tag = previous?.button;
    if (!tag) {
      tag = document.createElement('button');
      tag.type = 'button';
      tag.className = 'orbit-label';
      tag.addEventListener('pointerdown', (e) => e.stopPropagation());
      tag.addEventListener('click', () => this.pick(id));
      this.host.append(tag);
      this.tags.set(id, { button: tag, offset: off });
    }
    if (previous) previous.offset = off;
    if (tag.textContent !== name) {
      tag.textContent = name;
      tag.setAttribute('aria-label', (id > 0 ? 'Command ' : 'Lock ') + name);
    }
    tag.style.transform = 'translate(' + px + 'px,' + (py + off) + 'px) translate(-50%,-50%)';
    tag.style.setProperty('--vessel', tint);
    tag.toggleAttribute('data-selected', selected);
    tag.style.setProperty('--offset', off + 'px');
  }
}
