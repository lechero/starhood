/**
 * Distance and light time where the two part ways.
 *
 * Inside the Galaxy a place 1,000 light years off is seen as it was 1,000 years ago. Across the
 * universe that stops being so: space has stretched while the light was on its way, so what is
 * now 6 billion light years away sent its light 5 billion years ago, and the farthest light of
 * all, 13.8 billion years old, comes from what is now 45 billion light years away.
 *
 * The map places everything at its comoving distance: how far off it is today, by a tape measure
 * laid through space at this moment. The model is flat ΛCDM with the Planck 2018 parameters
 * (Planck Collaboration VI 2020, table 2, last column). Pure maths, no rendering.
 */
import { PC_LY } from './constants';

/** Planck 2018: TT,TE,EE + lowE + lensing + BAO. */
export const PLANCK = { h0: 67.66, matter: 0.3111 } as const;
/** Light and massless neutrinos: 4.18 × 10⁻⁵ / h², for a background at 2.7255 K. */
const RADIATION = 4.18e-5 / (PLANCK.h0 / 100) ** 2;
const DARK_ENERGY = 1 - PLANCK.matter - RADIATION;

const C_KM_S = 299_792.458;
/** Mpc in the time light takes to cross one, billion years. */
export const MPC_GLY = PC_LY / 1000;
export const MPC_LY = PC_LY * 1e6;
/** c / H₀: megaparsecs, and the same as light time, billion years. */
const HUBBLE_MPC = C_KM_S / PLANCK.h0;
const HUBBLE_GYR = HUBBLE_MPC * MPC_GLY;

/** Redshift of the cosmic microwave background, when the first atoms formed and light broke free. */
export const LAST_SCATTERING_Z = 1089.8;

/** Expansion rate at redshift `z`, in units of today's. */
const expansion = (z: number) =>
  Math.sqrt(RADIATION * (1 + z) ** 4 + PLANCK.matter * (1 + z) ** 3 + DARK_ENERGY);

// Everything is tabulated once in x = ln(1 + z), in which both integrands are smooth all the way
// back. The slopes are known exactly, so cubic pieces join the rows with errors below a millionth.
const STEP = 0.01;
const ROWS = 2100;
const distanceAt = new Float64Array(ROWS + 1);
const timeAt = new Float64Array(ROWS + 1);
const slope = (x: number): [distance: number, time: number] => {
  const rate = 1 / expansion(Math.expm1(x));
  return [HUBBLE_MPC * Math.exp(x) * rate, HUBBLE_GYR * rate];
};
for (let i = 1; i <= ROWS; i++) {
  const [a, m, b] = [slope((i - 1) * STEP), slope((i - 0.5) * STEP), slope(i * STEP)];
  distanceAt[i] = distanceAt[i - 1] + (STEP / 6) * (a[0] + 4 * m[0] + b[0]);
  timeAt[i] = timeAt[i - 1] + (STEP / 6) * (a[1] + 4 * m[1] + b[1]);
}

function interpolate(table: Float64Array, which: 0 | 1, x: number): number {
  const i = Math.min(ROWS - 1, Math.max(0, Math.floor(x / STEP)));
  const t = x / STEP - i;
  const from = slope(i * STEP)[which] * STEP;
  const to = slope((i + 1) * STEP)[which] * STEP;
  const [p, q] = [table[i], table[i + 1]];
  return p + t * (from + t * (3 * (q - p) - 2 * from - to + t * (2 * (p - q) + from + to)));
}

/** How far away something at redshift `z` is today, Mpc. */
export const comovingMpc = (z: number): number => interpolate(distanceAt, 0, Math.log1p(Math.max(0, z)));
/** How long ago its light set out, billion years. */
export const lookbackGyr = (z: number): number => interpolate(timeAt, 1, Math.log1p(Math.max(0, z)));

/** The x = ln(1 + z) at which a table reaches a value. */
function invert(table: Float64Array, which: 0 | 1, value: number): number {
  if (value <= 0) return 0;
  if (value >= table[ROWS]) return ROWS * STEP;
  let lo = 0;
  let hi = ROWS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid] <= value) lo = mid;
    else hi = mid;
  }
  let x = (lo + (value - table[lo]) / (table[hi] - table[lo])) * STEP;
  for (let k = 0; k < 6; k++) x -= (interpolate(table, which, x) - value) / slope(x)[which];
  return Math.min(hi * STEP, Math.max(lo * STEP, x));
}

/** Redshift of something that is `mpc` away today. */
export const redshiftAt = (mpc: number): number => Math.expm1(invert(distanceAt, 0, mpc));

/** Age of the universe, billion years. */
export const AGE_GYR = timeAt[ROWS];
/** How far the background light has come from: the farthest anything can be seen, Mpc. */
export const LAST_SCATTERING_MPC = comovingMpc(LAST_SCATTERING_Z);
/** Where light that set out at the very beginning would have come from: the edge of the observable universe, Mpc. */
export const HORIZON_MPC = distanceAt[ROWS];

/** Years ago that light now arriving set out from a place `ly` light years away today. */
export function lightYearsAgo(ly: number): number {
  // Nearer than this the stretching of space is less than a part in ten thousand.
  if (ly < 1e6) return ly;
  return timeAtDistance(ly / MPC_LY) * 1e9;
}
const timeAtDistance = (mpc: number) => interpolate(timeAt, 1, invert(distanceAt, 0, mpc));

/** How far away today, in light years, a place is whose light has travelled for `years`. */
export function distanceOfLight(years: number): number {
  if (years < 1e6) return years;
  return interpolate(distanceAt, 0, invert(timeAt, 1, years / 1e9)) * MPC_LY;
}

/**
 * A radial velocity seen from the Sun, km/s, as seen from the middle of the Local Group: with the
 * Sun's own motion in the Group taken off (Karachentsev & Makarov 1996). It is the better guide to
 * how far off a nearby galaxy is.
 */
export function localGroupVelocity(kmS: number, lDeg: number, bDeg: number): number {
  const rad = Math.PI / 180;
  const [l, b, l0, b0] = [lDeg * rad, bDeg * rad, 93 * rad, -4 * rad];
  return kmS + 316 * (Math.cos(b) * Math.cos(b0) * Math.cos(l - l0) + Math.sin(b) * Math.sin(b0));
}
