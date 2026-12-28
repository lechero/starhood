import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  amber,
  carbon,
  green,
  ice,
  lamp,
  navy,
  pearl,
  pit,
  plasma,
  quality,
  red,
  sides,
  silver,
  slate,
  steel,
  tube,
  white,
  type Ctx,
} from '../classes/kit';
import { merchantPlans, type MerchantId } from './merchant-plans';

// Use the same sections for the chart and the flight mesh. Small symbols keep
// the working silhouette, dropping bevels, pipework, windows and running lamps.
type Station = [x: number, beam: number, rise: number, z?: number, y?: number];
export function yard(id: MerchantId, symbol: boolean) {
  const b = new HullBuilder();
  const { paint, trim, drives } = merchantPlans[id];
  const c: Ctx = { b, ...quality(symbol ? 'symbol' : 'display'), paint, racks: 0 };
  const { fine } = c;
  const box = b.box.bind(b);
  function hull(color: number, ...stations: Station[]) {
    const corners = fine
      ? [
          [1, 0.52],
          [0.7, 1],
          [-0.7, 1],
          [-1, 0.52],
          [-1, -0.52],
          [-0.7, -1],
          [0.7, -1],
          [1, -0.52],
        ]
      : [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ];
    b.loft(
      stations.map(([x, w, h, z = 0, y = 0]) => corners.map(([u, v]): Vec3 => [x, y + w * u, z + h * v])),
      color,
    );
  }
  function rod(a: Vec3, end: Vec3, r: number, color: number, r2 = r, glow = 0, seg = 8) {
    tube(c, a, end, r, color, { r2, glow, seg: fine ? seg : 5 });
  }
  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    width: number,
    depth: number,
    color: number,
    axis: 'x' | 'z' = 'x',
    glow = 0,
  ) {
    const d = depth / 2;
    b.lathe(
      x,
      y,
      z,
      [
        [r, -d],
        [r, d],
        [r - width, d],
        [r - width, -d],
        [r, -d],
      ],
      color,
      glow,
      axis,
      fine ? 24 : 8,
    );
  }
  function capsule(x: number, y: number, z: number, half: number, r: number, color: number) {
    const n = fine ? 10 : 4;
    b.lathe(
      x,
      y,
      z,
      Array.from({ length: n + 1 }, (_, i) => {
        const t = (i / n - 0.5) * Math.PI;
        return [Math.cos(t) * r, Math.sin(t) * half];
      }),
      color,
      0,
      'x',
      fine ? 16 : 6,
    );
  }
  function bridge(x: number, y: number, z: number, w = 22) {
    hull(pearl, [x - 26, w * 0.76, 9, z + 5, y], [x + 10, w, 10, z + 6, y], [x + 26, w * 0.65, 5, z + 2, y]);
    if (!fine) return;
    hull(navy, [x - 19, w * 0.92, 4, z + 14, y], [x + 13, w + 1, 4, z + 14, y], [x + 22, w * 0.64, 2, z + 11, y]);
    hull(white, [x - 22, w * 0.83, 2, z + 19, y], [x + 13, w, 2, z + 19, y], [x + 23, w * 0.64, 1, z + 16, y]);
    box(x - 6, y, z + 22, 20, w, 3, paint);
    for (const s of sides) {
      for (let i = 0; i < 5; i++)
        box(x - 11 + i * 5.7, y + s * (w * (0.94 + i * 0.011) + 0.6), z + 14, 4, 2, 3, ice, 0.87);
      box(x + 22, y + s * w * 0.32, z + 11, 1, w * 0.52, 2.4, ice, 0.96);
      box(x - 4, y + s * w, z + 20, 4, 3, 2, s === 1 ? red : green, 1);
    }
    rod([x - 13, y, z + 21], [x - 13, y, z + 39], 1.6, silver, 0.6);
    box(x - 13, y, z + 34, 2, 15, 2, slate);
    box(x - 13, y, z + 39, 2, 2, 2, red, 1);
  }
  // A set of replaceable ribs and an insulated service trunk along a side wall.
  function rail(start: number, end: number, y: number, z: number, height: number, count: number, color = trim) {
    if (!fine) return;
    const dx = (end - start) / count;
    box((start + end) / 2, y, z, end - start, 4, height, navy);
    for (let i = 0; i < count; i++) {
      const x = start + (i + 0.5) * dx;
      box(x, y, z, dx - 2, 6, height - 2, i % 4 === 0 ? paint : steel);
      box(x, y, z + height * 0.27, dx * 0.66, 7, 2, i % 4 === 0 ? lamp : color, i % 4 === 0 ? 0.7 : 0);
      box(x - dx * 0.32, y, z - height * 0.22, dx * 0.11, 7, height * 0.22, carbon);
    }
    rod([start, y, z + height * 0.5], [end, y, z + height * 0.5], 1.6, color);
  }

  // Every stern leaves a central approach lane. Its hard stop and the glow
  // sprites in makeCapital are in the same frame as the ship's saved span.
  const beam = Math.max(...drives.map(([y, , r]) => y + r));
  hull(slate, [-170, beam * 0.72, 12], [-154, beam, 17], [-120, beam * 0.72, 15], [-102, 16, 10]);
  if (symbol) {
    box(-185, 0, 0, 30, 22, 18, silver);
    for (const [dy, z, r] of drives) for (const s of sides) box(-167, s * dy, z, 54, r * 2, r * 2, paint);
  } else {
    for (const [dy, z, r] of drives)
      for (const s of sides) {
        const y = s * dy;
        rod([-188, y, z], [-134, y, z], r * 0.84, carbon, r, 0, 16);
        rod([-175, y, z], [-149, y, z], r, paint, r * 1.1, 0, 16);
        rod([-149, y, z], [-110, y, z], r * 1.1, pearl, r * 0.64, 0, 16);
        for (const x of [-178, -169, -145])
          ring(x, y, z, r * (x === -178 ? 1 : 1.13), r * 0.22, 3, x === -169 ? trim : silver);
        b.lathe(
          -194,
          y,
          z,
          [
            [r * 0.52, 10],
            [r * 0.89, 0],
            [r, 0],
            [r * 0.81, 11],
          ],
          steel,
          0,
          'x',
        );
        rod([-190, y, z], [-187, y, z], r * 0.72, plasma, r * 0.64, 1, 16);
        ring(-193, y, z, r * 0.89, r * 0.09, 2, ice, 'x', 1);
        for (const dz of [-0.6, 0, 0.6])
          rod([-168, y + s * r * 0.82, z + dz * r], [-133, y + s * r * 0.82, z + dz * r], r * 0.12, slate);
        box(-156, y, z + r * 1.12, 12, 4, 2, ice, 0.85);
      }
    rod([-199, 0, 0], [-150, 0, 0], 10, carbon, 14, 0, 20);
    for (const x of [-198, -190, -183, -173]) ring(x, 0, 0, 12.5, 4, 4, x === -190 ? paint : pearl);
    ring(-199, 0, 0, 9, 1.3, 2, id === 'thawline' ? 0xff8041 : amber, 'x', 1);
    box(-199, 0, 0, 1, 10, 12, steel);
    box(-199.6, 0, 0, 0.6, 1, 12, pit);
    for (const s of sides) box(-197, 0, s * 12, 4, 6, 2, green, 1);
    for (let i = -2; i <= 2; i++) box(-150 + i * 5, 0, 17, 3, 24, 3, carbon);
  }
  return { b, box, hull, rod, ring, capsule, bridge, rail, fine, paint, trim };
}
export type Yard = ReturnType<typeof yard>;
