/**
 * Approximate colour of a star from its effective temperature: the blackbody
 * hue, lifted toward white because the eye (and a screen) sees stars as
 * pale tints rather than saturated colours.
 */
export function starColor(tempK: number | null | undefined): string {
  const t = Math.min(40_000, Math.max(1_000, tempK ?? 5_800)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const lift = (c: number) => {
    const v = Math.min(255, Math.max(0, c));
    return Math.round(v + (255 - v) * 0.35);
  };
  return `#${[r, g, b].map((c) => lift(c).toString(16).padStart(2, '0')).join('')}`;
}
