// Björn Ottosson's OKLab on linear light, for the scripts that give a painting other colours.
const linear = Float64Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));

/** How light (0 to 1), how strong, and the hue in degrees. */
export type Lch = readonly [light: number, chroma: number, hue: number];

export function toLch(r: number, g: number, b: number): Lch {
  const R = linear[r], G = linear[g], B = linear[b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B),
    s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, z), ((Math.atan2(z, a) * 180) / Math.PI + 360) % 360];
}
export function toRgb(L: number, C: number, h: number): number[] {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(byte);
}
/** 1 inside a range, 0 outside it, with a short slope at each end, so that no speckles are left at an edge. */
export function inside(value: number, [low, high]: readonly [number, number], slope: number) {
  return Math.min(1, Math.max(0, (value - low) / slope + 0.5)) * Math.min(1, Math.max(0, (high - value) / slope + 0.5));
}
/** The same for a hue. The range may pass 360. */
export function hueIn(hue: number, [low, high]: readonly [number, number], slope = 8) {
  const wide = (high - low + 360) % 360, at = (hue - low + 360) % 360;
  return inside(at > 360 - slope ? at - 360 : at, [0, wide], slope);
}
