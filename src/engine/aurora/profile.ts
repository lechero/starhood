// The 1,477 m Explorer in the flight renderer's 236-unit keel frame.
// Stations run stern to bow. Each gives half beam, crown, chine and keel,
// fitted to the mould line traced from the drawings: see canon.ts. The
// chine is where the section is widest, read off the bow view.
export const metresPerUnit = 1477 / 236;
// The four thrust ports of the aft view, starboard to port across the stern.
export const driveOffsets = [-20.6, -6.95, 6.95, 20.6];
const beam = 250 / metresPerUnit;
export const stations = [
  [-118, 4.32, 5.79, 4.6, 4.14],
  [-116, 11.16, 7.92, 3.5, -1.47],
  [-114.5, 17.26, 9.82, 2.6, -6.47],
  [-111.3, 22.41, 12.21, 0.6, -8.69],
  [-106.5, 27.59, 13.49, -0.4, -11.64],
  [-101.8, 31.56, 14.57, -1.2, -14.16],
  [-95.4, 34.87, 15.32, -2, -16.38],
  [-86, 37.4, 15.87, -2.6, -18.01],
  [-76, 38.68, 16.23, -2.9, -18.6],
  [-66, 39.55, 16.97, -2.9, -18.99],
  [-54, beam, 16.78, -2.9, -19.49],
  [-44, 39.48, 16.03, -2.9, -19.7],
  [-35, 38.34, 15.69, -2.9, -19.86],
  [-25.3, 33.58, 14.58, -2.95, -20.04],
  [-19, 29.63, 13.13, -3, -19.86],
  [-12.6, 26.41, 10.75, -3.1, -19.86],
  [-6.2, 24.47, 7.43, -3.2, -19.68],
  [0.2, 23.51, 3.75, -3.3, -19.49],
  [4.2, 23.13, 1.63, -3.35, -19.31],
  [7, 22.92, 0.24, -3.4, -19.28],
  [12, 22.66, -0.07, -3.5, -19],
  [19, 22.41, -0.07, -3.6, -18.59],
  [25.6, 22.24, -0.07, -3.7, -18.4],
  [28.8, 22.55, 1.38, -3.75, -18.21],
  [30, 22.85, 1.39, -3.78, -18.15],
  [33, 23.76, 1.51, -3.8, -17.97],
  [37, 25.45, 2.59, -3.85, -17.74],
  [41.6, 27.53, 5.07, -3.9, -17.48],
  [46.3, 28.95, 7.06, -3.95, -17.21],
  [51, 29.58, 8.15, -4, -16.94],
  [60.7, 29.82, 8.54, -4, -16.2],
  [70, 29.37, 8.18, -4, -15.49],
  [77, 28.23, 7.58, -4.05, -14.87],
  [83, 26.86, 6.7, -4.1, -13.99],
  [89.3, 24.65, 5.25, -4.2, -13.09],
  [98.9, 20.15, 2.31, -4.45, -11.61],
  [105.3, 16.61, 0.28, -4.75, -10.51],
  [111.6, 12.18, -2.08, -5.1, -9.24],
  [114.8, 8.81, -3.55, -5.47, -8.14],
  [117.2, 2.93, -5.06, -5.87, -6.9],
  [118, 0.96, -5.57, -6, -6.49],
];

// Interpolate the longitudinal splines without overshooting flat decks.
// Another table in the same columns goes through the same curve.
export function section(x: number, table = stations) {
  const i = table.findIndex((s, j) => j > 0 && s[0] >= x);
  const a = table[i - 1],
    b = table[i];
  const t = (x - a[0]) / (b[0] - a[0]);
  const slope = (j: number, k: number) => {
    const l = table[j - 1],
      m = table[j],
      r = table[j + 1];
    if (!l || !r) return b[k] - a[k];
    const left = (m[k] - l[k]) / (m[0] - l[0]),
      right = (r[k] - m[k]) / (r[0] - m[0]);
    return left * right > 0 ? ((2 * left * right) / (left + right)) * (b[0] - a[0]) : 0;
  };
  const at = (k: number) =>
    a[k] + (b[k] - a[k]) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * slope(i - 1, k) - t * slope(i, k));
  return { x, w: at(1), top: at(2), belt: at(3), bottom: at(4) };
}

// Two transverse sections, crown to keel, as fractions of the half beam and
// of the height above or below the chine. Each band is a separate plate, so
// the band ends are the creases of the armor. The forebody is a shallow
// tent over a hard knuckle and a near-vertical flank. The aft body is a
// flat-topped deckhouse on a broad ledge, over a deep hull with a flat
// floor.
const fore = [
  [
    [0, 1],
    [0.08, 0.988],
    [0.16, 0.954],
    [0.32, 0.848],
    [0.44, 0.735],
    [0.56, 0.605],
  ],
  [
    [0.56, 0.605],
    [0.72, 0.513],
    [0.86, 0.452],
    [0.957, 0.361],
  ],
  [
    [0.957, 0.361],
    [0.968, 0.32],
    [0.978, 0.27],
    [0.988, 0.2],
    [0.996, 0.1],
    [1, 0],
  ],
  [
    [1, 0],
    [0.997, -0.12],
    [0.986, -0.27],
    [0.972, -0.36],
    [0.957, -0.443],
  ],
  [
    [0.957, -0.443],
    [0.876, -0.615],
    [0.796, -0.695],
    [0.716, -0.735],
  ],
  [
    [0.716, -0.735],
    [0.557, -0.815],
    [0.398, -0.908],
    [0.2, -0.975],
    [0, -1],
  ],
];
const aft = [
  [
    [0, 1],
    [0.11, 1],
    [0.22, 1],
    [0.34, 1],
    [0.408, 0.967],
    [0.488, 0.886],
  ],
  [
    [0.488, 0.886],
    [0.56, 0.813],
    [0.585, 0.74],
    [0.636, 0.667],
  ],
  [
    [0.636, 0.667],
    [0.73, 0.593],
    [0.824, 0.521],
    [0.909, 0.445],
    [0.972, 0.31],
    [1, 0],
  ],
  [
    [1, 0],
    [0.98, -0.182],
    [0.955, -0.31],
    [0.932, -0.451],
    [0.88, -0.586],
  ],
  [
    [0.88, -0.586],
    [0.8, -0.67],
    [0.652, -0.759],
    [0.468, -0.846],
  ],
  [
    [0.468, -0.846],
    [0.36, -0.9],
    [0.24, -0.95],
    [0.12, -0.985],
    [0, -1],
  ],
];
// The forebody section holds as far aft as the apron and the aft one starts
// at the foot of the aft ramp. They blend along the waist between.
const waist = [8, 24];
export function bands(x: number) {
  const t = Math.min(1, Math.max(0, (waist[1] - x) / (waist[1] - waist[0]))),
    k = t * t * (3 - 2 * t);
  return fore.map((band, j) => band.map(([u, v], i) => [u + (aft[j][i][0] - u) * k, v + (aft[j][i][1] - v) * k]));
}

// Intersect the actual armor profile with a horizontal cut.
export function halfBeam(x: number, z: number) {
  if (x < stations[0][0] || x > stations.at(-1)![0]) return 0;
  const f = section(x);
  if (z > f.top || z < f.bottom) return 0;
  const v = (z - f.belt) / (z > f.belt ? f.top - f.belt : f.belt - f.bottom);
  for (const band of bands(x)) {
    for (let i = 1; i < band.length; i++) {
      const [a, h] = band[i - 1],
        [b, k] = band[i];
      if (h !== k && v <= h && v >= k) return f.w * (a + ((b - a) * (h - v)) / (h - k));
    }
  }
  return 0;
}

// Height of the armor over a point of the plan: the upper skin, or the
// underside. Outboard of the hull both give the chine.
export function surface(x: number, y: number, under = false) {
  const f = section(x),
    u = Math.abs(y) / f.w;
  const path = bands(x)
    .slice(under ? 3 : 0, under ? 6 : 3)
    .flat();
  for (let i = 1; i < path.length; i++) {
    const [a, h] = path[i - 1],
      [b, k] = path[i];
    if (a !== b && u >= Math.min(a, b) && u <= Math.max(a, b)) {
      const v = h + ((k - h) * (u - a)) / (b - a);
      return f.belt + v * (under ? f.belt - f.bottom : f.top - f.belt);
    }
  }
  return f.belt;
}
