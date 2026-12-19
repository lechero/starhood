import observations from '../../data/solar-history.json';
import { AU_KM, DEG, SECONDS_PER_DAY, SOLAR_WIND_KM_S } from './constants';

export const firstSolarJd = observations.tilt[0][0];
export const lastSolarJd = observations.tilt.at(-1)![0];

/** Interpolate between adjacent rotation centres only. Never bridge missing rotations. */
function interpolate(rows: number[][], jd: number): number | null {
  let lo = 0;
  let hi = rows.length - 1;
  if (jd < rows[lo][0] || jd > rows[hi][0]) return null;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] <= jd) lo = mid;
    else hi = mid;
  }
  const [a, x] = rows[lo];
  const [b, y] = rows[hi];
  if (jd === a) return x;
  if (jd === b) return y;
  if (b - a > 35) return null;
  return x + (y - x) * ((jd - a) / (b - a));
}

export function solarConditions(jd: number) {
  const tilt = interpolate(observations.tilt, jd);
  const wind = interpolate(observations.wind, jd);
  if (tilt === null || wind === null) return null;
  // WSO treats high-latitude excursions beyond the model grid as lower limits.
  return { tilt: Math.min(70, tilt), limited: tilt > 70, wind };
}

/**
 * Each radius samples older conditions. March backwards in time along
 * the radial wind, accumulating age so faster streams cannot invert rings.
 * One RGBA texel per radius stores lag, slope, visibility and padding.
 */
export function fillSheetProfile(
  profile: Float32Array,
  radii: Float64Array,
  omega: number,
  jd: number | null,
  manualTilt: number,
) {
  const historical = jd !== null && solarConditions(jd) !== null;
  let age = 0;
  for (let i = 0; i < radii.length; i++) {
    const sample = historical ? solarConditions(jd - age) : null;
    // At an archive boundary the earlier wind is unknown. End the
    // reconstruction there instead of silently resuming beyond a gap.
    if (historical && !sample) {
      profile.fill(0, i * 4);
      // Fade to zero along the last known direction, without bending
      // the last strip of triangles back to the equator.
      profile.copyWithin(i * 4, (i - 1) * 4, (i - 1) * 4 + 2);
      break;
    }
    profile[4 * i] = omega * age;
    profile[4 * i + 1] = Math.tan((sample?.tilt ?? manualTilt) * DEG);
    profile[4 * i + 2] = 1;
    if (i + 1 < radii.length) {
      age += ((radii[i + 1] - radii[i]) * AU_KM) / ((sample?.wind ?? SOLAR_WIND_KM_S) * SECONDS_PER_DAY);
    }
  }
}
