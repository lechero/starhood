import type { Vec3 } from '../astro/kepler';
import { lines } from './hulls';
import { registry, type Class } from './registry';
import { fitMerchant, finishHull } from './ship-detail';
import type { Design } from './shipyard';

// Sensors identify a class, never unobserved weapons or countermeasures.
export type VisibleDesign = { hull: Class; load?: number } & Partial<Omit<Design, 'hull'>>;
export type Detail = 'symbol' | 'flight' | 'display';
export function racks(d: VisibleDesign) {
  const capacity = registry[d.hull].hold;
  return capacity ? Math.max(0, Math.min(8, Math.ceil((8 * (d.load ?? 0)) / capacity))) : 0;
}
export interface HullMesh {
  vertices: Float32Array;
  colors: Uint32Array;
  engines: number[];
  lights: Vec3[];
}
export const hullKey = (d: VisibleDesign, accent: string, detail: Detail = 'flight') =>
  [d.hull, d.battery, d.module, racks(d), accent, detail].join('/');

const ice = 0xe6f4ff,
  steel = 0x94aec5,
  slate = 0x506880,
  navy = 0x233349,
  carbon = 0x0b1626;
const amber = 0xffac55,
  glass = 0x257999,
  plasma = 0x7ef6ff;
const cache = new Map<string, HullMesh>();

// X runs aft to forward, Z up. Flat facet colors and baked bevel shading
// read identically under the solar camera and on the tactical display.
export function shipModel(design: VisibleDesign, accent = '#74e8ff', detail: Detail = 'flight'): HullMesh {
  const key = hullKey(design, accent, detail);
  const known = cache.get(key);
  if (known) return known;
  const { hull, battery, module } = design;
  const paint = parseInt(accent.slice(1), 16);
  const vertices: number[] = [],
    colors: number[] = [];
  const face = (tone: number, points: Vec3[]) => {
    for (let i = 2; i < points.length; i++) {
      for (const [x, y, z] of [points[0], points[i - 1], points[i]]) vertices.push(x - 120, y, z);
      colors.push(tone);
    }
  };
  const sleeve = (rings: Vec3[][], tones: number[], cap: number) => {
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j];
      for (let i = 0; i < a.length; i++) {
        const k = (i + 1) % a.length;
        face(tones[i % tones.length], [a[i], b[i], b[k], a[k]]);
      }
    }
    face(cap, rings[0]);
    face(cap, rings.at(-1)!);
  };
  const section = (x: number, y: number, z: number, r: number, h: number): Vec3[] => [
    [x, y - 0.68 * r, z + h],
    [x, y + 0.68 * r, z + h],
    [x, y + r, z + 0.38 * h],
    [x, y + r, z - 0.4 * h],
    [x, y + 0.7 * r, z - h],
    [x, y - 0.7 * r, z - h],
    [x, y - r, z - 0.4 * h],
    [x, y - r, z + 0.38 * h],
  ];
  const pod = (x: number, y: number, z: number, w: number, d: number, h: number, tone: number) => {
    // At icon scale a beveled fitting is subpixel. Keep the same mount
    // and extents with six faces, also for the smallest glazing and ribs.
    if (detail === 'symbol' || Math.min(w, d, h) <= 3) {
      const end = (a: number): Vec3[] => [
        [a, y - d / 2, z + h / 2],
        [a, y + d / 2, z + h / 2],
        [a, y + d / 2, z - h / 2],
        [a, y - d / 2, z - h / 2],
      ];
      sleeve([end(x - w / 2), end(x + w / 2)], [tone, tone, navy, tone], tone === paint ? paint : slate);
      return;
    }
    const bevel = Math.min(w * 0.24, d * 0.28, h * 0.5);
    sleeve(
      [
        section(x - w / 2, y, z, d * 0.4, h * 0.3),
        section(x - w / 2 + bevel, y, z, d / 2, h / 2),
        section(x + w / 2 - bevel, y, z, d / 2, h / 2),
        section(x + w / 2, y, z, d * 0.36, h * 0.26),
      ],
      [
        tone,
        tone === paint ? paint : steel,
        tone === paint ? paint : slate,
        navy,
        carbon,
        navy,
        tone === paint ? paint : slate,
        tone === carbon ? navy : tone === paint ? paint : ice,
      ],
      navy,
    );
  };
  const strip = (x: number, y: number, z: number, w: number, d: number, tone: number) => {
    face(tone, [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ]);
  };
  const ring = (x: number, y: number, r: number): Vec3[] =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = (Math.PI * i) / 6;
      return [x, y + r * Math.cos(angle), r * Math.sin(angle)];
    });
  const cruiser = hull === 'Cruiser',
    carrier = hull === 'Carrier',
    frigate = hull === 'Frigate';
  const height = cruiser ? 16 : carrier ? 13 : 11;
  const stations = lines[hull];
  const shell = stations.map(([x, r]) => section(x, 0, 0, r, height * Math.min(1, r / 13)));
  sleeve(shell, [slate, steel, navy, carbon, navy, carbon, slate, ice], navy);
  const engines =
    hull === 'Bulk freighter'
      ? [-31, -10, 10, 31]
      : hull === 'Courier'
        ? [-26, 26]
        : hull === 'Prospector'
          ? [-23, 23]
          : hull === 'Hauler' || hull === 'Liner' || hull === 'Tanker'
            ? [-22, 0, 22]
            : carrier
              ? [-38, -13, 13, 38]
              : cruiser
                ? [-25, 0, 25]
                : frigate
                  ? [-12, 12]
                  : [-17, 17];
  for (const y of engines) {
    const r = frigate ? 9 : 11;
    pod(27, y, 0, 44, r * 2.35, r * 2.32, steel);
    sleeve(
      [ring(3, y, r), ring(8, y, r * 1.1), ring(14, y, r * 0.84), ring(20, y, r * 1.14)],
      [slate, navy, steel, slate, navy, carbon],
      carbon,
    );
    for (const [x, size, tone] of [
      [2.9, 1, slate],
      [2.7, 0.86, carbon],
      [2.5, 0.71, paint],
      [2.3, 0.52, glass],
      [2.1, 0.37, plasma],
      [2, 0.19, ice],
    ]) {
      face(tone, ring(x, y, r * size));
    }
  }
  const kit = { pod, strip, section, sleeve, face, paint, detail };
  const merchant = fitMerchant(kit, hull, racks(design));
  if (!merchant) {
    for (const sign of [-1, 1]) {
      const y = (n: number) => n * sign;
      // Raised shoulders, docking rails and a contrasting recognition stripe.
      if (carrier) {
        pod(106, y(33), 11, 210, 39, 14, steel);
        strip(8, y(33) - 13, 18.1, 194, 26, carbon);
        for (const side of [-1, 1]) strip(12, y(33) + 10 * side - 1, 18.2, 185, 2, amber);
        for (let j = 0; j < 14; j++) strip(11 + j * 13, y(33) - 1, 18.3, 7, 2, paint);
        for (let j = 0; j < 3; j++) {
          const x = 45 + j * 42;
          face(steel, [
            [x, y(33) - 7, 18.5],
            [x + 19, y(33), 18.5],
            [x, y(33) + 7, 18.5],
            [x + 3, y(33), 18.5],
          ]);
          strip(x + 4, y(33) - 1.5, 18.6, 6, 3, plasma);
        }
        for (let j = 0; j < 5; j++) pod(35 + j * 35, y(52), 1, 27, 8, 11, j === 1 ? paint : steel);
      } else if (cruiser) {
        for (let j = 0; j < 4; j++) {
          pod(30 + j * 25, y(32), 6, 23, 26, 22, j === 1 ? paint : steel);
          strip(24 + j * 25, y(32) - 4, 17.1, 13, 8, slate);
        }
        pod(147, y(24), 9, 52, 19, 15, ice);
        pod(181, y(17), 7, 36, 14, 12, steel);
      } else if (frigate) {
        sleeve(
          [section(25, y(35), 1, 7, 6), section(43, y(35), 2, 11, 9), section(109, y(19), 2, 4, 4)],
          [ice, paint, navy, carbon, slate, navy, paint, steel],
          slate,
        );
        pod(49, y(27), 9, 43, 9, 7, paint);
        pod(127, y(17), 8, 78, 7, 6, ice);
      } else {
        pod(41, y(25), 7, 68, 18, 14, steel);
        pod(60, y(27), 13, 16, 10, 5, paint);
        pod(176, y(20), 6, 64, 14, 14, steel);
        pod(185, y(21), 13, 27, 6, 5, paint);
      }
      if (!carrier) {
        const offset = frigate ? 13 : 16;
        pod(48, y(offset), height, 55, 13, 8, navy);
        for (let i = 0; i < 7; i++) strip(24 + i * 7, y(offset) - 4, height + 4.1, 4, 8, i === 0 ? amber : steel);
      }
      if (battery === 'mac') {
        pod(161, y(6), height + 2, 112, 9, 6, navy);
        pod(186, y(6), height + 5, frigate ? 79 : 109, 6, 5, steel);
        strip(151, y(6) - 1.3, height + 7.7, 66, 2.6, paint);
        for (let j = 0; j < 5; j++) pod(117 + j * 6, y(6), height + 6, 3, 11, 5, ice);
      } else if (battery === 'torpedo') {
        pod(155, y(8), height + 2, 90, 15, 8, carbon);
        for (let j = 0; j < 4; j++) {
          const x = 124 + j * 20;
          pod(x, y(8), height + 7, 17, 13, 6, steel);
          strip(x - 5, y(8) - 4, height + 10.2, 6, 8, navy);
          strip(x - 5, y(8) - 4, height + 10.3, 2, 8, amber);
        }
      } else if (battery === 'drone') {
        pod(152, y(8), 15, 89, 12, 9, ice);
        strip(121, y(8) - 3, 19.7, 55, 6, navy);
        for (let i = 0; i < 4; i++) strip(123 + i * 13, y(8) - 2, 19.9, 7, 4, paint);
      }
      // The aft equipment bay changes with the fitted module.
      const z = height + 5;
      if (module === 'Plating') pod(53, y(8), z, 42, 16, 10, ice);
      if (module === 'Screen') {
        pod(61, y(10), z, 18, 12, 12, steel);
        for (const i of [-2, 2]) pod(72, y(10) + i, z + 5, 19, 2, 3, navy);
      }
      if (module === 'Magazine' || module === 'Decoys') {
        for (let i = 0; i < 4; i++) pod(35 + 9 * i, y(7), z, 6, 10, 8, module === 'Magazine' ? amber : paint);
      }
      if (module === 'Baffles') {
        pod(47, y(6), z, 44, 10, 6, navy);
        for (let i = 0; i < 7; i++) strip(29 + 5 * i, y(6) - 3, z + 3.1, 3, 6, slate);
      }
      pod(24, y(frigate ? 20 : 28), -2, 8, 6, 6, paint);
      pod(197, y(10), 3, 18, 4, 5, paint);
    }
    // Armored command island and inset wraparound bridge.
    const h = height;
    pod(92, 0, h + 3, 47, 30, 11, steel);
    pod(91, 0, h + 10, 34, 23, 9, navy);
    pod(96, 0, h + 15, 24, 20, 7, glass);
    pod(104, 0, h + 15, 11, 22, 4, plasma);
    pod(88, 0, h + 19, 23, 17, 4, ice);
    pod(85, 0, h + 23, 4, 5, 7, slate);
    pod(85, 0, h + 29, 2, 2, 10, ice);
    pod(85, 0, h + 33, 2, 14, 2, paint);
    pod(103, 0, -h, 53, 20, 8, slate);
    for (const y of [-7, 7]) pod(35, y, -h, 35, 7, 5, navy);
  }
  const lights = finishHull(kit, hull, engines, merchant);
  const mesh = { vertices: new Float32Array(vertices), colors: new Uint32Array(colors), engines, lights };
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(key, mesh);
  return mesh;
}
