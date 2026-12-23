import { Group, Mesh, type PerspectiveCamera } from 'three';
import { HullBuilder, auroraMaterial } from './aurora/mesh';
import { TAU } from '../lib/astro/constants';
import type { localFrame } from './ship-local';
import { isCanon, type Hull } from './capitals';
import { canonFleet, type Station } from './canon-fleet';
import { isJungShip, jungFleet } from './jung-fleet';

// One diamond section of a hull symbol, from the beam, crown and keel there.
const ring = ([half, crown, keel]: Station, i: number) => {
  const x = 20 - i * 4;
  return [
    [x, -half * 0.04, 0],
    [x, 0, crown * 0.04],
    [x, half * 0.04, 0],
    [x, 0, keel * 0.04],
  ] as [number, number, number][];
};

// The orbital chart exaggerates the ships to a few dozen pixels. Keep the
// hull silhouettes but drop the individual windows, gun barrels and rails.
function symbol(hull: Hull) {
  const b = new HullBuilder();
  if (hull === 'karuzara') {
    b.lathe(
      0,
      0,
      0,
      [
        [10, -8],
        [17, -3],
        [20, 3],
        [15, 9],
        [7, 11],
        [0, 11],
      ],
      0x947c69,
      0,
      'z',
      9,
    );
    b.box(0, -14, 8, 18, 6, 6, 0x29354a);
    for (const s of [-1, 1]) b.box(s * 6, -15, 11, 5, 3, 2, 0xffac49, 2);
  } else if (hull === 'vigil' || hull === 'wayfarer') {
    const color = hull === 'vigil' ? 0x55ffc5 : 0xff9f42;
    b.box(0, 0, 0, 38, 7, 5, 0xd1ecff);
    for (const s of [-1, 1]) {
      b.box(-14, 5 * s, 0, 11, 6, 4, color);
      b.box(-20, 5 * s, 0, 2, 5, 5, 0x70edff, 2);
      if (hull === 'wayfarer') for (const x of [-4, 3, 10]) b.box(x, s * 6, 1, 6, 5, 5, color);
      else if (s === 1) b.box(0, 0, 5, 4, 22, 4, color, 1);
    }
  } else if (isCanon(hull)) {
    // Trace the measured outline at every fourth station.
    const { stations } = canonFleet[hull];
    const rings = stations.filter((_, i) => i % 4 === 0).map(ring);
    b.loft(rings, hull === 'intrepid' ? 0xb9c3d3 : 0xe6eef9);
    if (hull === 'cruiser') for (const x of [5, -12]) b.box(x, 0, 0, x > 0 ? 5 : 3, 13.6, 5.4, 0x2c5cc4, 0.5);
    if (hull === 'avendahl') for (const x of [13.8, -16.3]) b.box(x, 0, 0, x > 0 ? 7.4 : 2.6, 14, 4.6, 0x2c5cc4, 0.5);
    // Blue faces on the four gun wings.
    if (hull === 'battleship')
      for (const x of [11.7, -15.1]) for (const s of [-1, 1]) b.box(x, s * 7.6, 0, 7.4, 1.8, 2.6, 0x2c5cc4, 0.5);
    if (hull === 'scout') for (const x of [-3, -7.4, -11.8, -16]) b.box(x, 0, 5.4, 3, 3, 1, 0x79edff, 1);
    for (const s of [-1, 1]) b.box(-20, s * 3, 0.6, 1.6, 3.6, 2.6, 0x68eaff, 2);
  } else if (isJungShip(hull)) {
    // Gunmetal with a crimson band and orange drives.
    const { outline, hoop } = jungFleet[hull];
    b.loft(outline.map(ring), 0x9aa0a8);
    if (hoop) {
      // An open octagon round the hull, outer face first.
      const x = 20 - hoop[0] * 0.04;
      const octagon = (at: number, r: number) =>
        Array.from({ length: 9 }, (_, i): [number, number, number] => {
          const a = ((i + 0.5) * Math.PI) / 4;
          return [at, r * 0.04 * Math.cos(a), r * 0.04 * Math.sin(a)];
        });
      const [outer, inner] = [hoop[1], hoop[1] * 0.8];
      b.patch(
        [
          octagon(x + 0.7, outer),
          octagon(x - 0.7, outer),
          octagon(x - 0.7, inner),
          octagon(x + 0.7, inner),
          octagon(x + 0.7, outer),
        ],
        0x9aa0a8,
      );
    }
    const [half, crown] = outline[6];
    b.box(-4, 0, crown * 0.02, 3, half * 0.084, crown * 0.044, 0xb83a22, 0.5);
    for (const s of [-1, 1]) b.box(-20, s * 3, 0.6, 1.6, 3.6, 2.6, 0xff6a2a, 2);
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
