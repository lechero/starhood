/**
 * How the large nearby galaxies are turned toward us, so each can be drawn as a disc in space that
 * holds its shape from every side. See docs/universe.md.
 *
 * Inclination is 0° face-on and 90° edge-on. The position angle is that of the long axis, from north
 * through east. Where THINGS observed the galaxy they are from there (Walter et al. 2008, AJ 136,
 * 2563, table 1). The rest are rounded from the literature and good to a few degrees.
 *
 * Neither says which edge of a disc is the nearer. That is known for Andromeda, whose north-west side
 * is; for the others it is a guess. The arms are drawn to look like the kind of galaxy it is, and are
 * not a picture of its own.
 */
export interface Portrait {
  name: string;
  /** Galactic longitude and latitude, degrees, and distance, Mpc, as in the nearby galaxy catalogue. */
  l: number;
  b: number;
  mpc: number;
  /** Across, kpc. */
  kpc: number;
  incl: number;
  pa: number;
  /** Arms to draw; 0 for a galaxy without them. */
  arms: number;
  /** How much of its light is in the bulge, 0 to 1. */
  bulge: number;
  /** How blue its disc is, 0 to 1. */
  young: number;
}

const row = (
  name: string, l: number, b: number, mpc: number, kpc: number,
  incl: number, pa: number, arms: number, bulge: number, young: number,
): Portrait => ({ name, l, b, mpc, kpc, incl, pa, arms, bulge, young });

export const PORTRAITS: Portrait[] = [
  row('M31', 121.1749, -21.5729, 0.77, 43.45, 77, 38, 2, 0.45, 0.45),
  row('M33', 133.6098, -31.3306, 0.85, 17.38, 56, 23, 2, 0.05, 0.9),
  row('M81', 142.09, 40.8997, 3.63, 31.35, 59, 330, 2, 0.5, 0.5),
  row('M82', 141.4048, 40.5671, 3.53, 13.16, 80, 65, 0, 0.4, 0.4),
  row('NGC 2403', 150.5726, 29.1857, 3.18, 26.46, 63, 124, 3, 0.05, 0.9),
  row('IC 342', 138.1732, 10.58, 3.28, 34.25, 31, 39, 3, 0.1, 0.8),
  row('NGC 253', 97.435, -87.9695, 3.94, 40.83, 78, 52, 2, 0.25, 0.6),
  row('NGC 4945', 305.2681, 13.3371, 3.8, 34.38, 78, 43, 2, 0.2, 0.6),
  row('M83', 314.5797, 31.9713, 4.92, 28.19, 24, 225, 2, 0.2, 0.8),
  row('M94', 123.3574, 76.0084, 4.66, 20.68, 41, 296, 2, 0.5, 0.5),
  row('M64', 315.7061, 84.4246, 4.37, 17.75, 65, 121, 2, 0.45, 0.35),
  row('M101', 102.0381, 59.7696, 7.38, 65.2, 18, 39, 4, 0.08, 0.95),
  row('M51', 104.8951, 68.5249, 8.4, 39.25, 42, 172, 2, 0.2, 0.75),
  row('M106', 138.3204, 68.8421, 7.83, 41.49, 72, 150, 2, 0.3, 0.6),
  row('M63', 105.9972, 74.2877, 8.99, 42.22, 59, 102, 4, 0.25, 0.6),
  row('M104', 298.4584, 51.1492, 9.3, 32.46, 84, 90, 0, 0.9, 0.05),
  row('M66', 241.9611, 64.4185, 10.28, 30.58, 62, 173, 2, 0.3, 0.6),
  row('M74', 138.6132, -45.7028, 7.31, 25.4, 7, 20, 2, 0.12, 0.85),
  row('NGC 6946', 95.7177, 11.6751, 5.89, 34.68, 33, 243, 4, 0.1, 0.9),
  row('NGC 891', 140.3825, -17.4169, 9.77, 37.89, 88, 22, 2, 0.35, 0.4),
];
