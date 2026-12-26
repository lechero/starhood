import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineDashedMaterial,
  LineLoop,
  MathUtils,
  Quaternion,
  Vector3,
} from 'three';
import type { Camera } from 'three';

import { TAU } from '../lib/astro/constants';
import { formatBig, formatDistance } from '../lib/astro/format';
import { distanceMarks, ringStrength } from './explorer-scale';
import type { LabelLayer } from './labels';

interface RingView {
  enabled: boolean;
  light: boolean;
  radius: (au: number) => number;
  camera: Camera;
  target: number[];
  distance: number;
  tilt: number;
  /** How far the plane has turned on from the first pole to the second. */
  turn?: number;
  azimuth: number;
  width: number;
  height: number;
  halfView: number;
  bodyPx: number;
}

/** One set of circles from the innermost moon to the edge of the observable universe. */
export class ExplorerRings {
  readonly group = new Group();
  private readonly axis = new Vector3();
  private readonly point = new Vector3();
  private readonly pole: Quaternion;
  private readonly outerPole: Quaternion;
  private readonly marks;

  constructor(
    circle: BufferGeometry,
    normal: number[],
    private readonly labels: Pick<LabelLayer, 'add' | 'place'>,
    outerNormal = normal,
  ) {
    const toward = (axis: number[]) =>
      new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...axis));
    this.pole = toward(normal);
    this.outerPole = toward(outerNormal);
    const n = circle.getAttribute('position').count;
    circle.setAttribute(
      'lineDistance',
      new BufferAttribute(
        Float32Array.from({ length: n }, (_, i) => (TAU * i) / n),
        1,
      ),
    );
    this.marks = [false, true].flatMap((light) =>
      distanceMarks(light).map((mark) => {
        const line = new LineLoop(
          circle,
          new LineDashedMaterial({
            color: '#81d9ff',
            transparent: true,
            depthWrite: false,
            dashSize: 6,
            gapSize: 5,
          }),
        );
        line.frustumCulled = false;
        line.renderOrder = 5;
        this.group.add(line);
        return { ...mark, light, line };
      }),
    );
    this.base = labels.add(
      this.marks.map(({ au, light, years }) => ({
        id: 'scale-' + au,
        text: years ? formatBig(years) + ' years ago' : formatDistance(au, light),
        kind: 'range',
        priority: 3.5,
        interactive: false,
      })),
    );
  }

  private readonly base: number;

  update(view: RingView) {
    const { enabled, light, radius, camera, target, distance, tilt, azimuth, width, height, halfView, bodyPx } = view;
    const group = this.group;
    if (!enabled && !group.visible) return;
    group.visible = enabled;
    // Rotate with the camera's pole so the plane never flips at the catalogue boundary.
    group.quaternion.identity().slerp(this.pole, tilt).slerp(this.outerPole, view.turn ?? 0);
    const a = -azimuth - 2.32;
    this.axis.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(group.quaternion);
    // Along the galactic plane the circles would collapse onto the dust lane.
    // The camera's up axis follows the same pole as the rings.
    const open = 1 - tilt * (1 - MathUtils.smoothstep(Math.abs(camera.position.dot(camera.up)), 0.03, 0.12));
    const pxPerUnit = Math.min(width, height) / (2 * halfView);
    let previous = 0;
    for (let i = 0; i < this.marks.length; i++) {
      const mark = this.marks[i];
      const { line } = mark;
      if (!enabled || mark.light !== light) {
        if (line.visible) this.labels.place(this.base + i, 0, 0, 0, false);
        line.visible = false;
        continue;
      }
      const r = radius(mark.au);
      const strength =
        r * pxPerUnit > bodyPx ? open * ringStrength(r / halfView, (r - previous) / halfView, mark.major) : 0;
      previous = r;
      const visible = strength > 0.02;
      if (!visible && !line.visible) continue;
      line.visible = visible;
      line.scale.setScalar(r);
      line.material.scale = pxPerUnit * r;
      line.material.opacity = strength * 0.42;
      const p = this.point.copy(this.axis).multiplyScalar(r).add(group.position);
      p.set(p.x - target[0], p.z - target[2], target[1] - p.y)
        .divideScalar(distance)
        .project(camera);
      const x = ((1 + p.x) * width) / 2;
      const y = ((1 - p.y) * height) / 2;
      const clear = Math.hypot(x - width / 2, y - height / 2) > bodyPx + 26;
      this.labels.place(
        this.base + i,
        x,
        y,
        0,
        clear && strength > 0.35 && Math.abs(p.z) < 1 && y > 68 && y < height - 20,
      );
    }
  }

  dispose() {
    for (const { line } of this.marks) line.material.dispose();
    this.group.removeFromParent();
  }
}
