import { Group, Mesh, type PerspectiveCamera } from 'three';
import { HullBuilder, auroraMaterial } from './aurora/mesh';
import { TAU } from '../lib/astro/constants';
import type { localFrame } from './ship-local';
import type { Hull } from './capitals';

// The orbital chart exaggerates the ships to a few dozen pixels. Keep the
// hull silhouettes but drop the individual windows, gun barrels and rails.
function symbol(hull: Hull) {
  const b = new HullBuilder();
  if (hull === 'avendahl') {
    const section = (x: number, w: number, h: number) =>
      [
        [x, -w, 0],
        [x, 0, h],
        [x, w, 0],
        [x, 0, -h],
      ] as [number, number, number][];
    b.loft([section(-19, 7, 3), section(-9, 9, 5), section(11, 5, 3), section(20, 0.8, 1)], 0xdfedff);
    for (const s of [-1, 1]) {
      b.box(-20, s * 5, 0, 3, 7, 5, 0x68eaff, 2);
      b.box(-7, s * 7, 2, 19, 3, 2, 0x257aac);
    }
    b.box(-2, 0, 4, 25, 2.4, 1.3, 0xffc364, 0.78);
  } else {
    b.lathe(
      0,
      0,
      0,
      [
        [10, 0],
        [10, 2],
        [6, 4],
        [0, 4],
      ],
      0xce4b3b,
    );
    b.lathe(
      0,
      0,
      5,
      [
        [5, -2],
        [3, 1],
        [0, 1],
      ],
      0xff8b46,
      2,
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const radial = (r: number, w: number, z: number): [number, number, number] => [
        r * Math.cos(a) - w * Math.sin(a),
        r * Math.sin(a) + w * Math.cos(a),
        z,
      ];
      b.quad(radial(7, -2, 2), radial(7, 2, 2), radial(19, 5, 1), radial(19, -5, 1), 0xd6adb0, 0.35);
      b.quad(radial(10, -1, 3), radial(10, 1, 3), radial(20, 1, 2), radial(20, -1, 2), 0xff6324, 1.5);
    }
  }
  return b.geometry();
}
export function capitalMarkers() {
  const root = new Group();
  const skin = auroraMaterial();
  const icons = new Map<string, Mesh>();
  return {
    root,
    update(local: ReturnType<typeof localFrame> | null, camera: PerspectiveCamera, focal: number, visibility: number) {
      root.visible = !!local && visibility > 0 && (local.radius * local.ring.radius) / local.reach > 45;
      if (!root.visible || !local) return;
      for (const icon of icons.values()) icon.visible = false;
      for (const p of local.fleet) {
        let icon = icons.get(p.ship.hull);
        if (!icon) {
          icon = new Mesh(symbol(p.ship.hull), skin);
          icons.set(p.ship.hull, icon);
          root.add(icon);
        }
        icon.visible = true;
        const depth = 12;
        icon.position
          .set((p.x - local.ship.x) / focal, (local.ship.y - p.y) / focal, -1)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(depth)
          .add(camera.position);
        icon.quaternion.copy(camera.quaternion);
        icon.rotateZ(p.bearing);
        icon.rotateX(0.25);
        icon.scale.setScalar((visibility * p.size * depth) / (40 * focal));
      }
    },
    dispose() {
      for (const m of icons.values()) m.geometry.dispose();
      skin.dispose();
    },
  };
}
