// The 1,477 m Explorer in the flight renderer's 236-unit keel frame.
// Stations run stern to bow. Each gives half beam, crown, chine and keel.
export const metresPerUnit = 1477 / 236;
export const stations = [
  [-115.6, 24, 7, 0, -8],
  [-112, 28.5, 10, 0, -11],
  [-109, 33.5, 13, 0, -14.5],
  [-99, 37, 16, 0, -16.5],
  [-84, 39.4, 17.4, 0, -17.4],
  [-66, 250 / metresPerUnit, 17.4, 0, -17.6],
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
