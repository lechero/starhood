/**
 * How the map files in public/universe are laid out. Written by scripts/universe-data.ts and read
 * by the engine, so both take the numbers from here.
 *
 * Places are heliocentric galactic, like the rest of the Galaxy's data: +X toward the Galactic
 * Centre, +Z toward the north Galactic pole.
 */

/** One step of the 16-bit places of surveyed galaxies, quasars and drift lines, Mpc. */
export const GALAXY_UNIT_MPC = 0.02;
export const QUASAR_UNIT_MPC = 0.3;
export const FLOW_UNIT_MPC = 0.01;
/** Points along each drift line. */
export const FLOW_STEPS = 72;

/** How sizes, brightnesses and redshifts are squeezed into a byte each. */
export const LOOK = {
  /** Diameter in kpc, as steps of its base-2 logarithm. */
  kpcSteps: 24,
  kpcZero: 80,
  /** Near-infrared absolute magnitude, brighter upward. */
  magSteps: 16,
  magZero: -12,
  redshiftSteps: 32,
  /** Temperature that the background map's white stands for, and its black below zero, mK. */
  backgroundMk: 0.3,
} as const;

export interface GalaxyCloud {
  count: number;
  /** Heliocentric galactic Mpc. */
  positions: Float32Array;
  /**
   * Four bytes a galaxy: diameter, axis ratio, kind and brightness (see {@link LOOK}). The kinds are
   * elliptical, lenticular, early spiral, late spiral, irregular and unknown, from 0. The
   * engine adds 8 for those that have a portrait.
   */
  looks: Uint8Array;
}

/** Nearby galaxies keep their places in full, since views of the Local Group come close to them. */
export function readNear(buffer: ArrayBuffer): GalaxyCloud {
  const count = Math.floor(buffer.byteLength / 16);
  return { count, positions: new Float32Array(buffer, 0, count * 3), looks: new Uint8Array(buffer, count * 12, count * 4) };
}

export function readGalaxies(buffer: ArrayBuffer): GalaxyCloud {
  const count = Math.floor(buffer.byteLength / 10);
  return { count, positions: places(buffer, count, GALAXY_UNIT_MPC), looks: new Uint8Array(buffer, count * 6, count * 4) };
}

export function readQuasars(buffer: ArrayBuffer): { count: number; positions: Float32Array; redshifts: Float32Array } {
  const count = Math.floor(buffer.byteLength / 7);
  return {
    count,
    positions: places(buffer, count, QUASAR_UNIT_MPC),
    redshifts: Float32Array.from(new Uint8Array(buffer, count * 6, count), (code) => code / LOOK.redshiftSteps),
  };
}

/** Drift lines, {@link FLOW_STEPS} points each. The first is the one that starts here. */
export function readFlows(buffer: ArrayBuffer): { count: number; positions: Float32Array } {
  const count = Math.floor(buffer.byteLength / (6 * FLOW_STEPS));
  return { count, positions: places(buffer, count * FLOW_STEPS, FLOW_UNIT_MPC) };
}

function places(buffer: ArrayBuffer, count: number, unit: number): Float32Array {
  return Float32Array.from(new Int16Array(buffer, 0, count * 3), (step) => step * unit);
}
