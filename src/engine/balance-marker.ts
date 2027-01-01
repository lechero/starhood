import {
  Color,
  Group,
  LineBasicMaterial,
  LineLoop,
  BufferGeometry,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { TAU } from '../lib/astro/constants';
import type { Body } from '../lib/astro/types';

// A balance point has no globe. What the charts and the flight show in its
// place is the buoy that keeps it: a lit core in three gimbal rings, turning
// slowly. It answers to the same calls as a planet of ship-worlds.ts.

const turns = [
  [0, 0, 0],
  [Math.PI / 2, 0, 0],
  [0, Math.PI / 2, 0],
];

export function balanceMarker(body: Body) {
  const color = new Color(body.color);
  const pole = new Group();
  const gimbal = new Group();
  // A buoy must not pass for a world, so it stands a good deal smaller than a globe.
  gimbal.scale.setScalar(0.6);
  pole.add(gimbal);
  const core = new Mesh(
    new OctahedronGeometry(0.36),
    new MeshLambertMaterial({
      color: color.clone().lerp(new Color(0xffffff), 0.5),
      emissive: color,
      emissiveIntensity: 0.55,
      flatShading: true,
    }),
  );
  const metal = new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.5 });
  const ring = new TorusGeometry(0.93, 0.042, 8, 64);
  const rings = turns.map(([x, y, z]) => {
    const mesh = new Mesh(ring, metal);
    mesh.rotation.set(x, y, z);
    gimbal.add(mesh);
    return mesh;
  });
  // A hairline keeps the outline when the marker is a few pixels across.
  const outline = new BufferGeometry().setFromPoints(
    Array.from({ length: 48 }, (_, i) => new Vector3(Math.cos((TAU * i) / 48), 0, Math.sin((TAU * i) / 48))),
  );
  const line = new LineBasicMaterial({ color, transparent: true, opacity: 0.6 });
  gimbal.add(core, new LineLoop(outline, line));
  return {
    pole,
    hide() {
      pole.visible = false;
    },
    // A few pixels across, it looks the same flat as in perspective.
    lay(_share: number) {},
    rotate(jd: number) {
      // Once round in two hours of the voyage, which is the pace of a slow clock beside the ring.
      const turn = TAU * ((jd * 12) % 1);
      gimbal.rotation.set(0.5, turn, 0.3);
      core.rotation.y = -2 * turn;
      rings[1].rotation.z = turn;
    },
    dispose() {
      core.geometry.dispose();
      core.material.dispose();
      ring.dispose();
      metal.dispose();
      outline.dispose();
      line.dispose();
    },
  };
}
