import type { Vec3 } from '../../lib/astro/kepler';
import { black, bronze, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './mesh';

// The 1,477 m Explorer in the flight renderer's 236-unit keel frame.
// Stations run stern to bow. Each gives half beam, crown, chine and keel.
export const metresPerUnit = 1477 / 236;
const stations = [
  [-118, 24, 7, 0, -8],
  [-115, 28.5, 10, 0, -11],
  [-109, 33.5, 13, 0, -14.5],
  [-99, 37, 16, 0, -16.5],
  [-84, 39.4, 17.4, 0, -17.4],
  [-66, 40, 17.4, 0, -17.6],
  [-48, 38, 16.3, 0, -17.6],
  [-37, 33, 12.5, -0.4, -17.5],
  [-26, 26.8, 6.6, -1, -17.2],
  [-15, 23.5, 3.8, -1.7, -16.8],
  [-6, 22.3, 3.5, -1.8, -16.5],
  [12, 22, 3.5, -2, -16],
  [22, 23, 3.5, -2, -15.5],
  [30, 25.8, 3.5, -2, -15.1],
  [33, 27, 10.6, -2, -14.9],
  [37, 28.6, 11.8, -2, -14.8],
  [49, 30, 12.7, -2, -14.3],
  [65, 29.8, 12.7, -2, -13.6],
  [77, 28, 12, -2.5, -12.5],
  [88, 24.8, 10.3, -3, -11],
  [101, 19.5, 6.7, -4, -9.6],
  [111, 12.3, 1.9, -4.8, -8],
  [116, 6, -2.2, -5.1, -6.8],
  [118, 0.3, -5, -5.4, -5.6],
];

// Interpolate the longitudinal splines without overshooting flat decks.
export function section(x: number) {
  const i = stations.findIndex((s, j) => j > 0 && s[0] >= x);
  const a = stations[i - 1],
    b = stations[i];
  const t = (x - a[0]) / (b[0] - a[0]);
  const slope = (j: number, k: number) => {
    const l = stations[j - 1],
      m = stations[j],
      r = stations[j + 1];
    if (!l || !r) return b[k] - a[k];
    const left = (m[k] - l[k]) / (m[0] - l[0]),
      right = (r[k] - m[k]) / (r[0] - m[0]);
    return left * right > 0 ? ((2 * left * right) / (left + right)) * (b[0] - a[0]) : 0;
  };
  const at = (k: number) =>
    a[k] + (b[k] - a[k]) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * slope(i - 1, k) - t * slope(i, k));
  return { x, w: at(1), top: at(2), belt: at(3), bottom: at(4) };
}

// Fraction of beam and height. Paired lips surround the recessed glazing.
// The underside rounds off gradually into a broad aerobraking surface.
const profile = [
  [
    [0, 1],
    [0.34, 1],
  ],
  [
    [0.34, 1],
    [0.49, 0.994],
    [0.61, 0.97],
    [0.69, 0.933],
    [0.74, 0.88],
  ],
  [
    [0.74, 0.88],
    [0.77, 0.835],
    [0.8, 0.74],
    [0.81, 0.69],
  ],
  [
    [0.81, 0.69],
    [0.81, 0.645],
  ],
  [
    [0.81, 0.645],
    [0.8, 0.61],
    [0.81, 0.525],
    [0.838, 0.49],
  ],
  [
    [0.838, 0.49],
    [0.879, 0.46],
    [0.92, 0.403],
    [0.96, 0.29],
    [0.985, 0.175],
  ],
  [
    [0.985, 0.175],
    [0.993, 0.117],
  ],
  [
    [0.993, 0.117],
    [1, 0.035],
    [1, -0.04],
  ],
  [
    [1, -0.04],
    [0.997, -0.095],
  ],
  [
    [0.997, -0.095],
    [0.986, -0.21],
    [0.962, -0.32],
    [0.935, -0.4],
  ],
  [
    [0.935, -0.4],
    [0.88, -0.535],
    [0.79, -0.67],
    [0.68, -0.775],
    [0.55, -0.86],
  ],
  [
    [0.55, -0.86],
    [0.53, -0.87],
  ],
  [
    [0.53, -0.87],
    [0.42, -0.924],
    [0.26, -0.973],
    [0.14, -0.994],
    [0, -1],
  ],
];
// Intersect the actual armor profile with a horizontal cut. Above the
// waist, the fore and aft islands have no connecting floor.
export function halfBeam(x: number, z: number) {
  const f = section(x);
  if (z > f.top || z < f.bottom) return 0;
  const v = (z - f.belt) / (z > f.belt ? f.top - f.belt : f.belt - f.bottom);
  for (const band of profile) {
    for (let i = 1; i < band.length; i++) {
      const [a, h] = band[i - 1],
        [b, k] = band[i];
      if (h !== k && v <= h && v >= k) return f.w * (a + ((b - a) * (h - v)) / (h - k));
    }
  }
  return 0;
}

const tones = [pearl, pearl, silver, slate, black, silver, steel, navy, bronze, steel, slate, navy, steel];
export const sides = [-1, 1];
export { launchTubes } from './sortie';
export const driveOffsets = [-16.5, -5.5, 5.5, 16.5];

export function skin(b: HullBuilder, symbol = false) {
  const frames = stations.flatMap(([x], i) => {
    if (!i) return [section(x)];
    const start = stations[i - 1][0],
      n = symbol ? 1 : Math.ceil((x - start) / 1.8);
    return Array.from({ length: n }, (_, k) => section(start + ((x - start) * (k + 1)) / n));
  });
  for (const s of sides) {
    const point = ({ x, w, top, belt, bottom }: ReturnType<typeof section>, [u, v]: number[]): Vec3 => [
      x,
      s * w * u,
      belt + v * (v > 0 ? top - belt : belt - bottom),
    ];
    for (const [j, band] of profile.entries()) {
      const path = symbol ? [band[0], band.at(-1)!] : band;
      const strips = frames.map((f) => path.map((uv) => point(f, uv)));
      // Omit shell panels above both fighter alleys and behind the main
      // hangar. The inner walls extend down to the actual landing surface.
      const hole = j === 1 ? [37, 77, 1.8] : j === 0 ? [30, 33, 3.5] : null;
      if (hole) {
        const [start, end, z] = hole,
          lo = frames.findIndex((f) => f.x === start),
          hi = frames.findIndex((f) => f.x === end);
        b.patch(strips.slice(0, lo + 1), tones[j]);
        b.patch(strips.slice(hi), tones[j]);
        const floor = ([x, y]: Vec3): Vec3 => [x, y, z];
        const wall = (edge: Vec3[]) =>
          b.patch(
            edge.map((p) => [p, floor(p)]),
            slate,
          );
        const opening = strips.slice(lo, hi + 1);
        if (j === 1) {
          wall(opening[0]);
          wall(opening.map((row) => row[0]));
        }
        wall(opening.at(-1)!);
        wall(opening.map((row) => row.at(-1)!));
        b.patch(
          opening.map((row) => [floor(row[0]), floor(row.at(-1)!)]),
          black,
        );
      } else b.patch(strips, tones[j]);
      for (const f of [frames[0], frames.at(-1)!]) {
        b.patch(
          path.map((p) => [point(f, p), [f.x, 0, f.belt]]),
          slate,
        );
      }
    }
    if (symbol) continue;
    // Continuous swept hull markings, interrupted by segmented windows.
    function stripe(start: number, end: number, u: number, v: number, du: number, dv: number, paint: number, glow = 0) {
      const n = Math.ceil((end - start) / 1.5);
      b.patch(
        Array.from({ length: n + 1 }, (_, i) => {
          const f = section(start + ((end - start) * i) / n);
          return [point(f, [u, v]), point(f, [u + du, v + dv])];
        }),
        paint,
        glow,
      );
    }
    for (const [a, c] of [
      [-111, -42],
      [36, 109],
    ]) {
      stripe(a, c, 0.816, 0.67, 0.003, -0.024, ice, 1.25);
      stripe(a, c, 0.92, 0.418, 0.028, -0.076, pearl);
      stripe(a, c, 0.968, 0.277, 0.01, -0.047, bronze);
      for (let x = a + 2, k = 0; x < c - 2; x += 2.25, k++) {
        if (k % 7 === 0) continue;
        stripe(
          x,
          x + 1.35,
          0.819,
          0.605,
          0.006,
          -0.047,
          k % 5 === 1 ? gold : k % 4 === 0 ? steel : ice,
          k % 4 === 0 ? 0 : 1.55,
        );
        if (k % 6 !== 0) stripe(x, x + 1.12, 1.004, 0.084, 0, -0.041, k % 3 ? white : ice, 0.85);
      }
    }
    for (const x of [-92, -46, 40, 73]) {
      stripe(x, x + 3.1, 0.842, 0.505, 0.039, -0.031, bronze);
      stripe(x, x + 3.1, 0.881, 0.474, 0.045, -0.065, gold);
      stripe(x, x + 3.1, 0.926, 0.409, 0.04, -0.114, gold);
    }
    // Raised rails along the central missile magazine and bow.
    stripe(35, 91, 0.262, 1.009, 0.05, 0, slate);
    stripe(37, 89, 0.28, 1.012, 0.012, 0, gold, 0.32);
    stripe(89, 106, 0.2, 1.014, 0.12, 0, steel);
    stripe(90, 104, 0.224, 1.021, 0.03, 0, ice, 1.1);
    // Recessed radiator channels down the curved drive housing.
    for (const u of [0.405, 0.635]) {
      stripe(-101, -35, u, u < 0.5 ? 1.006 : 0.973, 0.034, u < 0.5 ? 0 : -0.013, slate);
      stripe(-99, -36, u + 0.009, u < 0.5 ? 1.01 : 0.974, 0.009, 0, bronze);
    }
  }
}
