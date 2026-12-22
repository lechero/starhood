import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Vector3 } from 'three';
import type { DeckStatus } from './ship-ports';
import { motionAt } from './ship-speed';

// A tangent at hull scale. Depth testing hides the centre of the line
// behind Aurora and the yard. The wide charts draw the sampled trajectory.
export function vesselTrack() {
  const vertices: number[] = [],
    colors: number[] = [];
  function point(x: number, y: number, alpha: number) {
    vertices.push(x, y, 0);
    colors.push(0.23, 0.82, 1, alpha);
  }
  for (let i = 0; i < 36; i++) {
    const x = i * 0.085;
    const alpha = 0.86 * (1 - i / 36);
    point(x, 0, alpha);
    point(x + 0.085, 0, alpha);
    point(-x, 0, alpha * 0.67);
    point(-x - 0.04, 0, alpha * 0.67);
    if (i === 6 || i === 13 || i === 20) {
      for (const side of [-1, 1]) {
        point(x, 0, 1);
        point(x - 0.05, side * 0.022, alpha);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  const line = new LineSegments(
    geometry,
    new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  const direction = new Vector3(),
    across = new Vector3(),
    normal = new Vector3();
  line.matrixAutoUpdate = false;
  line.visible = false;
  return {
    line,
    update(s: DeckStatus, amount: number, eye: Vector3) {
      line.visible = false;
      if (amount <= 0) return;
      direction.fromArray(motionAt(s, s.motion.trackFrame).velocity);
      if (direction.lengthSq() < 1e-12) return;
      direction.normalize();
      across.crossVectors(eye, direction).normalize();
      normal.crossVectors(direction, across);
      line.matrix.makeBasis(direction, across, normal);
      line.matrixWorldNeedsUpdate = true;
      line.material.opacity = amount;
      line.visible = true;
    },
    dispose() {
      geometry.dispose();
      line.material.dispose();
    },
  };
}
