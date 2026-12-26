/**
 * The Milky Way as a model: where the Sun sits in it, where its spiral arms
 * run, and a disc of light to draw around them. Pure maths, no rendering.
 *
 * Three frames are used, all right-handed unless noted:
 * - Ecliptic (J2000), the frame every star system is drawn in.
 * - Heliocentric galactic: +X toward the Galactic Centre (l = 0°), +Y toward
 *   l = 90° (the way the Sun is carried round), +Z toward the north Galactic
 *   pole. Parsecs.
 * - Galactocentric disc coordinates, as arm fits are published: radius R and
 *   azimuth β, with β = 0 on the line from the centre to the Sun and growing
 *   the way the disc turns. As a plane, x = R·cos β points at the Sun and
 *   y = R·sin β the way it moves. Kiloparsecs. (This one is left-handed with
 *   +Z north: seen from the north pole the disc turns clockwise.)
 *
 * What is measured and what is not: the arm segments marked `measured` are
 * fits to maser parallaxes (see data/galaxy-arms.ts). Everything that joins them
 * up, the far side of the disc, and every particle of the star field are a
 * model. See docs/galaxy.md.
 */
import { DEG, TAU } from './constants';
import { equatorialToEcliptic } from './frames';
import type { Vec3 } from './kepler';

/**
 * IAU galactic axes at J2000 as equatorial unit vectors: the rows of the
 * equatorial-to-galactic rotation (Hipparcos and Tycho Catalogues, vol. 1,
 * eq. 1.5.11).
 */
const GALACTIC_AXES_EQUATORIAL: Vec3[] = [
  [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.746982244497219],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];

/** The galactic X, Y and Z axes as ecliptic unit vectors. */
export const GALACTIC_AXES: Vec3[] = GALACTIC_AXES_EQUATORIAL.map(equatorialToEcliptic);

/** Heliocentric galactic vector to the ecliptic frame. */
export function galacticToEcliptic(v: ArrayLike<number>): Vec3 {
  const [x, y, z] = GALACTIC_AXES;
  return [
    v[0] * x[0] + v[1] * y[0] + v[2] * z[0],
    v[0] * x[1] + v[1] * y[1] + v[2] * z[1],
    v[0] * x[2] + v[1] * y[2] + v[2] * z[2],
  ];
}

/** Ecliptic vector to the heliocentric galactic frame. */
export function eclipticToGalactic(v: ArrayLike<number>): Vec3 {
  const [x, y, z] = GALACTIC_AXES;
  return [
    v[0] * x[0] + v[1] * x[1] + v[2] * x[2],
    v[0] * y[0] + v[1] * y[1] + v[2] * y[2],
    v[0] * z[0] + v[1] * z[1] + v[2] * z[2],
  ];
}

/** Heliocentric galactic vector for a galactic longitude and latitude (degrees) and a distance. */
export function galacticLonLat(lDeg: number, bDeg: number, distance = 1): Vec3 {
  const l = lDeg * DEG;
  const b = bDeg * DEG;
  const c = Math.cos(b) * distance;
  return [c * Math.cos(l), c * Math.sin(l), Math.sin(b) * distance];
}

/** Galactic longitude and latitude (degrees) and distance of a heliocentric galactic vector. */
export function toLonLat(v: ArrayLike<number>): { l: number; b: number; distance: number } {
  const distance = Math.hypot(v[0], v[1], v[2]);
  const l = (Math.atan2(v[1], v[0]) / DEG + 360) % 360;
  return { l, b: distance > 0 ? Math.asin(v[2] / distance) / DEG : 0, distance };
}

/** The numbers the model is built on. Sources and alternatives are in docs/galaxy.md. */
export interface GalaxyFrame {
  /** Sun to Galactic Centre, kpc. The arm fits assume this value. */
  r0Kpc: number;
  /** Height of the Sun above the disc's midplane, pc. */
  sunHeightPc: number;
  /** Angle of the bar's long axis from the Sun–centre line, degrees, near end ahead of the Sun. */
  barAngleDeg: number;
  /** Half-length of the long bar, kpc. */
  barHalfLengthKpc: number;
  /**
   * Where the centre is seen from the Sun, galactic degrees. The galactic
   * frame was drawn in 1958 with the Sun in its plane and the centre a
   * little off where it has since been found; given this, the disc is turned
   * the tenth of a degree it takes to put its centre there with the Sun at
   * its height above the midplane. Left out, the disc lies parallel to the
   * galactic plane with its centre at l = 0.
   */
  centre?: { l: number; b: number };
}

const turns = new WeakMap<GalaxyFrame, [sinTilt: number, cosTilt: number, sinLon: number, cosLon: number]>();

/** The small turn from the disc's own axes to the galactic ones: a tilt about the y axis, then a twist about the pole. */
function frameTurn(frame: GalaxyFrame) {
  let turn = turns.get(frame);
  if (!turn) {
    // Seen from the Sun the centre lies below the line parallel to the disc, by the Sun's height over its distance.
    const tilt = frame.centre ? frame.centre.b * DEG + Math.asin(frame.sunHeightPc / (frame.r0Kpc * 1000)) : 0;
    const lon = frame.centre ? frame.centre.l * DEG : 0;
    turn = [Math.sin(tilt), Math.cos(tilt), Math.sin(lon), Math.cos(lon)];
    turns.set(frame, turn);
  }
  return turn;
}

/** Where a point of the disc is, seen from the Sun: heliocentric galactic parsecs. */
export function fromDisc(frame: GalaxyFrame, rKpc: number, betaDeg: number, zPc = 0): Vec3 {
  const beta = betaDeg * DEG;
  const x = (frame.r0Kpc - rKpc * Math.cos(beta)) * 1000;
  const y = rKpc * Math.sin(beta) * 1000;
  const z = zPc - frame.sunHeightPc;
  const [sinTilt, cosTilt, sinLon, cosLon] = frameTurn(frame);
  const forward = x * cosTilt - z * sinTilt;
  return [forward * cosLon - y * sinLon, forward * sinLon + y * cosLon, x * sinTilt + z * cosTilt];
}

/** Disc coordinates of a heliocentric galactic point (parsecs): R in kpc, β in degrees, height above the midplane in pc. */
export function toDisc(frame: GalaxyFrame, v: ArrayLike<number>): { r: number; beta: number; z: number } {
  const [sinTilt, cosTilt, sinLon, cosLon] = frameTurn(frame);
  const forward = v[0] * cosLon + v[1] * sinLon;
  const x = frame.r0Kpc - (forward * cosTilt + v[2] * sinTilt) / 1000;
  const y = (v[1] * cosLon - v[0] * sinLon) / 1000;
  return {
    r: Math.hypot(x, y),
    beta: Math.atan2(y, x) / DEG,
    z: v[2] * cosTilt - forward * sinTilt + frame.sunHeightPc,
  };
}

// ── Spiral arms ───────────────────────────────────────────────────────────

export interface ArmNode {
  /** Galactocentric azimuth, degrees, unwrapped: an arm that winds more than once keeps counting. */
  beta: number;
  /** Galactocentric radius, kpc. */
  r: number;
  /** The stretch from this node to the next is a fit to measured parallaxes. */
  measured: boolean;
}

/**
 * One arm as a chain of logarithmic spirals: between two nodes ln R is linear
 * in β, which is a spiral of constant pitch. Nodes run from the inner end
 * outward, so β falls along the list (the arms trail).
 */
export interface SpiralArm {
  id: string;
  name: string;
  nodes: ArmNode[];
  /** One-sigma width across the arm where it was fitted, kpc. Null for a stretch nobody has fitted. */
  widthKpc: number | null;
  /** One of the two arms that old stars trace as well as gas and young stars. */
  major: boolean;
  /** How strongly the arm shows in young stars, relative to the others. */
  strength: number;
  color: string;
  /** Names along the arm: a long arm is called different things in different parts of the sky. */
  labels: { text: string; beta: number }[];
}

/**
 * A kinked logarithmic spiral as published: ln(R/R_kink) = −(β − β_kink)·tan ψ,
 * with one pitch angle below the kink azimuth and another above it. Returns
 * the measured nodes, inner end first.
 */
export function kinkedSpiral(fit: {
  betaKink: number;
  rKink: number;
  /** Pitch angle for β below the kink, degrees. */
  pitchBelow: number;
  /** Pitch angle for β above the kink, degrees. */
  pitchAbove: number;
  betaMin: number;
  betaMax: number;
}): ArmNode[] {
  const at = (beta: number) =>
    fit.rKink *
    Math.exp(-(beta - fit.betaKink) * DEG * Math.tan((beta < fit.betaKink ? fit.pitchBelow : fit.pitchAbove) * DEG));
  const nodes: ArmNode[] = [{ beta: fit.betaMax, r: at(fit.betaMax), measured: true }];
  if (fit.betaKink < fit.betaMax && fit.betaKink > fit.betaMin) {
    nodes.push({ beta: fit.betaKink, r: fit.rKink, measured: true });
  }
  nodes.push({ beta: fit.betaMin, r: at(fit.betaMin), measured: false });
  return nodes;
}

/** Radius of an arm at an unwrapped azimuth, kpc, or null beyond its ends. */
export function armRadius(arm: SpiralArm, beta: number): number | null {
  const { nodes } = arm;
  if (beta > nodes[0].beta || beta < nodes[nodes.length - 1].beta) return null;
  for (let k = 1; k < nodes.length; k++) {
    const a = nodes[k - 1];
    const b = nodes[k];
    if (beta >= b.beta) {
      const t = a.beta === b.beta ? 0 : (a.beta - beta) / (a.beta - b.beta);
      return a.r * Math.pow(b.r / a.r, t);
    }
  }
  return nodes[nodes.length - 1].r;
}

/** Pitch angle of an arm at an unwrapped azimuth, degrees. Positive for a trailing arm. */
export function armPitch(arm: SpiralArm, beta: number): number {
  const { nodes } = arm;
  for (let k = 1; k < nodes.length; k++) {
    const a = nodes[k - 1];
    const b = nodes[k];
    if (beta >= b.beta || k === nodes.length - 1) {
      return Math.atan(Math.log(b.r / a.r) / ((a.beta - b.beta) * DEG)) / DEG;
    }
  }
  return 0;
}

/** Whether the arm is a fit to parallaxes at this azimuth, rather than a join or a continuation. */
export function armMeasured(arm: SpiralArm, beta: number): boolean {
  const { nodes } = arm;
  for (let k = 1; k < nodes.length; k++) {
    if (beta <= nodes[k - 1].beta && beta >= nodes[k].beta) return nodes[k - 1].measured;
  }
  return false;
}

/**
 * One-sigma width across an arm at a galactocentric radius, kpc: arms broaden
 * outward. The relation fitted to the maser arms, 336 pc at 8.15 kpc and
 * 36 pc more for each kpc farther out.
 */
export function armWidth(rKpc: number): number {
  return Math.max(0.15, 0.336 + 0.036 * (rKpc - 8.15));
}

export interface ArmPath {
  /** Heliocentric galactic parsecs, x, y, z per point, inner end first. */
  points: Float32Array;
  /** Unwrapped azimuth of each point, degrees. */
  beta: Float32Array;
  /** Width across the arm at each point, parsecs. */
  width: Float32Array;
  /** Whether the stretch that starts at each point is measured. */
  measured: Uint8Array;
}

/** An arm's centreline in the midplane, sampled every `stepDeg` of azimuth and at every node. */
export function armPath(arm: SpiralArm, frame: GalaxyFrame, stepDeg = 1): ArmPath {
  const first = arm.nodes[0].beta;
  const last = arm.nodes[arm.nodes.length - 1].beta;
  const betas = new Set<number>(arm.nodes.map((n) => n.beta));
  for (let beta = Math.floor(first / stepDeg) * stepDeg; beta > last; beta -= stepDeg) betas.add(beta);
  const sorted = [...betas].sort((a, b) => b - a);
  const points = new Float32Array(sorted.length * 3);
  const width = new Float32Array(sorted.length);
  const measured = new Uint8Array(sorted.length);
  sorted.forEach((beta, k) => {
    const r = armRadius(arm, beta)!;
    points.set(fromDisc(frame, r, beta), k * 3);
    width[k] = armWidth(r) * 1000;
    // A point on a node belongs to the stretch that leaves it.
    measured[k] = armMeasured(arm, beta - 1e-6) ? 1 : 0;
  });
  return { points, beta: Float32Array.from(sorted), width, measured };
}

/**
 * The disc's warp: height of the midplane above the flat plane, kpc, at a
 * radius and azimuth. A power law beyond an onset radius, turning with
 * azimuth around a line of nodes (see data/galaxy.ts for the fit).
 */
export interface Warp {
  onsetKpc: number;
  amplitude: number;
  power: number;
  /** Azimuth β of the line of nodes, degrees: the warp rises on the side ahead of it. */
  nodeDeg: number;
}

export function warpHeight(warp: Warp, rKpc: number, betaDeg: number): number {
  if (rKpc <= warp.onsetKpc) return 0;
  return warp.amplitude * Math.pow(rKpc - warp.onsetKpc, warp.power) * Math.sin((betaDeg - warp.nodeDeg) * DEG);
}

// ── A disc of light ───────────────────────────────────────────────────────

/** Small repeatable PRNG, so the galaxy looks the same on every visit. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Value noise in [0, 1]. */
function noise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  let fx = x - x0;
  let fy = y - y0;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = lattice(x0, y0, seed);
  const b = lattice(x0 + 1, y0, seed);
  const c = lattice(x0, y0 + 1, seed);
  const d = lattice(x0 + 1, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal noise in [0, 1], centred on one half. */
function fbm(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x, y, seed + o * 1013);
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.4;
  }
  return sum / norm;
}

const smoothstep = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** What the disc holds at one point of the plane. Relative surface densities, not physical units. */
export interface DiscLight {
  /** Old stars: the smooth disc, the bar and the bulge. */
  old: number;
  /** Young blue stars, gathered along the arms. */
  young: number;
  /** Glowing hydrogen around the youngest of them. */
  nebulae: number;
  /** Dust, as an optical depth. */
  dust: number;
  /** How much of the old light here comes from the bar and bulge, 0 to 1. */
  core: number;
}

const ARM_STEP = 0.5;

/**
 * The bar and the bulge seen from above, as light per unit of the plane.
 * `long`, `wide` and `fall` are kiloparsecs along and across the bar.
 * Painted by eye; the shader that draws the disc as a volume reads the same numbers.
 */
export const CORE = {
  bar: { light: 0.62, long: 2.9, wide: 0.62, endFrom: 0.78, endTo: 1.04 },
  bulge: { light: 2.4, long: 1.25, wide: 0.82, fall: 0.5 },
} as const;

/** Light of the bar and bulge at a place given along (`u`) and across (`v`) the bar, kpc. */
export function coreLight(u: number, v: number, barHalfLengthKpc: number): number {
  const { bar, bulge } = CORE;
  const au = Math.abs(u);
  const end = 1 - smoothstep(barHalfLengthKpc * bar.endFrom, barHalfLengthKpc * bar.endTo, au);
  return (
    bar.light * Math.exp(-((au / bar.long) ** 2) - (v / bar.wide) ** 2) * end +
    bulge.light * Math.exp(-Math.hypot(u / bulge.long, v / bulge.wide) / bulge.fall)
  );
}

/**
 * How far each part of the Galaxy stands off its midplane: the scale `h` of
 * a sech²(z / h) profile, kpc. Far from the plane that falls off as
 * exp(−2z / h), so `h` is twice the exponential scale height.
 *
 * Thin and thick discs: 300 pc and 900 pc, the thick one holding 12% of the
 * stars over any spot (Jurić et al. 2008; Bland-Hawthorn & Gerhard 2016).
 * The bulge: an exponential scale of 180 pc (Wegg & Gerhard 2013), standing
 * taller in two lobes along the bar, which is what makes it a peanut from
 * the side. The long bar beyond it is as thin as the disc (Wegg et al. 2015).
 * Young stars and dust keep to the gas they formed in.
 */
export const HEIGHTS = {
  thin: 0.3,
  thick: 0.9,
  thickShare: 0.12,
  young: 0.075,
  nebulae: 0.05,
  dust: 0.06,
  /** Outer discs flare: scales grow by this fraction between the two radii, kpc. */
  flare: { by: 0.5, from: 9, to: 18 },
  /** The bulge at its centre, in its lobes, and the bar beyond them; with the distances along the bar where each takes over. */
  core: { centre: 0.3, lobe: 0.52, bar: 0.2, lobeFrom: 0.15, lobeTo: 1.1, barFrom: 1.6, barTo: 3 },
} as const;

/** Vertical scale of the bar and bulge at a distance along the bar, kpc. */
export function coreHeight(alongKpc: number): number {
  const c = HEIGHTS.core;
  const au = Math.abs(alongKpc);
  const lobes = c.centre + (c.lobe - c.centre) * smoothstep(c.lobeFrom, c.lobeTo, au);
  return lobes + (c.bar - lobes) * smoothstep(c.barFrom, c.barTo, au);
}

/** The stellar halo: density falling as r⁻³ between two radii, kpc, and squashed along the pole. */
export const HALO = { fromKpc: 0.8, toKpc: 60, flattening: 0.65 } as const;

/** How much taller the disc stands at a radius than at the Sun's: 1 inside the flare. */
export function flareAt(rKpc: number): number {
  const f = HEIGHTS.flare;
  return 1 + f.by * smoothstep(f.from, f.to, rKpc);
}

interface ArmTable {
  arm: SpiralArm;
  lo: number;
  hi: number;
  /** ln R every `ARM_STEP` degrees from `lo` up. */
  lnR: Float32Array;
  /** Fades the arm in at its inner end and out at its outer. */
  taper: Float32Array;
  seed: number;
}

/**
 * The disc as a function of place: an exponential disc of old stars, a bar,
 * and arms of young stars, glowing gas and dust along the arm lines.
 *
 * The arm lines are data; the profile around them and the texture within
 * them are a painting. Constants here were chosen by eye against the usual
 * face-on picture of a barred spiral, not fitted to anything.
 */
export class DiscModel {
  private readonly tables: ArmTable[];
  private readonly barCos: number;
  private readonly barSin: number;

  constructor(
    readonly frame: GalaxyFrame,
    readonly arms: SpiralArm[],
    /** Scale length of the old disc, kpc. */
    readonly scaleKpc: number,
  ) {
    this.barCos = Math.cos(frame.barAngleDeg * DEG);
    this.barSin = Math.sin(frame.barAngleDeg * DEG);
    this.tables = arms.map((arm, index) => {
      const hi = arm.nodes[0].beta;
      const lo = arm.nodes[arm.nodes.length - 1].beta;
      const n = Math.ceil((hi - lo) / ARM_STEP) + 2;
      const lnR = new Float32Array(n);
      const taper = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const beta = Math.min(hi, lo + k * ARM_STEP);
        lnR[k] = Math.log(armRadius(arm, beta)!);
        // 25° to fade out at the outer end, 12° to fade in at the inner.
        taper[k] = smoothstep(0, 25, beta - lo) * smoothstep(0, 12, hi - beta);
      }
      return { arm, lo, hi, lnR, taper, seed: 7919 * (index + 1) };
    });
  }

  /** Disc light at a point of the plane: galactocentric kpc, +x toward the Sun, +y the way the disc turns. */
  sample(x: number, y: number, out: DiscLight): DiscLight {
    const { r0Kpc, barHalfLengthKpc } = this.frame;
    const R = Math.hypot(x, y);
    const width = armWidth(R);
    const lnR = Math.log(Math.max(R, 1e-3));
    const theta = Math.atan2(y, x) / DEG;

    let young = 0;
    let lane = 0;
    let ridge = 0;
    for (const table of this.tables) {
      const { arm, lo, hi } = table;
      for (let beta = theta + 360 * Math.ceil((lo - theta) / 360); beta <= hi; beta += 360) {
        const t = (beta - lo) / ARM_STEP;
        const i = t | 0;
        const lnArm = table.lnR[i] + (table.lnR[i + 1] - table.lnR[i]) * (t - i);
        // Across the arm, kpc: positive on the outside. Pitch angles are small enough to leave out their cosine.
        const d = R * (lnR - lnArm);
        if (Math.abs(d) > 4.5 * width) continue;
        const taper = table.taper[i] * arm.strength;
        // Along the arm, kpc of arc at the Sun's radius: the texture runs with the arm.
        const along = beta * DEG * r0Kpc;
        const clump = fbm(along * 0.55, d * 1.3 + 31.7, table.seed, 4);
        const g = Math.exp(-0.5 * (d / width) ** 2);
        young += taper * g * (0.18 + 3.2 * clump * clump);
        // Gas piles up and darkens on the inside edge, where it runs into the arm.
        const inside = (d + 0.75 * width) / (0.6 * width);
        const thread = fbm(along * 0.9 + 5.3, d * 3.4, table.seed + 77, 4);
        lane += taper * Math.exp(-0.5 * inside * inside) * (0.25 + 2.6 * thread * thread);
        if (arm.major) ridge += table.taper[i] * Math.exp(-0.5 * (d / (2.2 * width)) ** 2);
      }
    }

    // The bar: u along it, v across.
    const u = x * this.barCos + y * this.barSin;
    const v = -x * this.barSin + y * this.barCos;
    const au = Math.abs(u);
    const core = coreLight(u, v, barHalfLengthKpc);

    const edge = 1 - smoothstep(13.5, 19, R);
    // Inside the bar's reach the disc thins out: the bar swept it up.
    const hollow = 0.42 + 0.58 * smoothstep(1.6, 4.4, R);
    const mottle = 0.8 + 0.4 * fbm(x * 0.7, y * 0.7, 4441, 3);
    const disc = Math.exp(-R / this.scaleKpc) * hollow * edge * mottle * (1 + 0.5 * ridge);

    // Stars form in a ring at the bar's end and along the arms beyond it; hardly at all inside.
    const gas = Math.exp(-Math.abs(R - 4.6) / 4.2) * smoothstep(2.6, 4.3, R) * (1 - smoothstep(15, 20, R));
    const sparks = fbm(x * 2.6 + 11, y * 2.6 - 7, 9173, 3);
    out.young = young * gas * 0.55;
    out.nebulae = out.young * Math.max(0, sparks - 0.52) ** 2 * 30;
    out.old = disc + core;
    out.core = core / (out.old + 1e-9);

    const wisps = fbm(x * 1.4 - 3, y * 1.4 + 8, 2203, 4);
    // Two dark lanes run down the bar's leading edges, toward the centre.
    const barLane =
      Math.exp(-(((v - Math.sign(u) * 0.24) / 0.13) ** 2)) * smoothstep(0.5, 1.2, au) * (1 - smoothstep(3.2, 4.4, au));
    out.dust =
      (lane * 1.5 + 0.5 * wisps * wisps) * Math.exp(-Math.abs(R - 5) / 5.5) * smoothstep(2.4, 4.2, R) * edge +
      barLane * 0.9;
    return out;
  }
}

/** A square grid of the disc, row by row from −half to +half in y, each row from −half to +half in x. */
export interface DiscGrid {
  size: number;
  /** Half the grid's side, kpc. */
  halfKpc: number;
  /** Centre of the grid in the galactocentric plane, kpc. */
  centre: [number, number];
  old: Float32Array;
  young: Float32Array;
  nebulae: Float32Array;
  dust: Float32Array;
  core: Float32Array;
}

export function rasterise(
  model: DiscModel,
  size: number,
  halfKpc: number,
  centre: [number, number] = [0, 0],
): DiscGrid {
  const n = size * size;
  const grid: DiscGrid = {
    size,
    halfKpc,
    centre,
    old: new Float32Array(n),
    young: new Float32Array(n),
    nebulae: new Float32Array(n),
    dust: new Float32Array(n),
    core: new Float32Array(n),
  };
  const light: DiscLight = { old: 0, young: 0, nebulae: 0, dust: 0, core: 0 };
  const cell = (2 * halfKpc) / size;
  for (let j = 0, k = 0; j < size; j++) {
    const y = centre[1] - halfKpc + (j + 0.5) * cell;
    for (let i = 0; i < size; i++, k++) {
      model.sample(centre[0] - halfKpc + (i + 0.5) * cell, y, light);
      grid.old[k] = light.old;
      grid.young[k] = light.young;
      grid.nebulae[k] = light.nebulae;
      grid.dust[k] = light.dust;
      grid.core[k] = light.core;
    }
  }
  return grid;
}

/** Linear-light colours of the populations. */
export const TINT = {
  core: [1.0, 0.72, 0.42],
  old: [1.0, 0.86, 0.68],
  young: [0.36, 0.56, 1.0],
  nebulae: [1.0, 0.22, 0.4],
} as const;
/** How brightly each population is drawn. */
export const GAIN = { old: 1.5, young: 2.4, nebulae: 2 } as const;
/** Dust takes more of the blue light than of the red. */
export const REDDENING = [0.85, 1.05, 1.4] as const;

export interface DiscMap {
  /**
   * Four bytes a cell: old stars of the disc, young stars, nebulae and dust.
   * Each is the square root of its share of `scale`, which keeps faint light apart in eight bits.
   */
  data: Uint8Array;
  /** What a full byte stands for in each of the four. */
  scale: [number, number, number, number];
}

/**
 * The grid as a map for drawing the disc as a volume. The bar and bulge are
 * left out of it: they are smooth, so whoever draws them works them out from
 * {@link coreLight}, and they keep a sharp centre at any size of map.
 */
export function packDisc(grid: DiscGrid): DiscMap {
  const n = grid.size * grid.size;
  const channels = [grid.old, grid.young, grid.nebulae, grid.dust];
  const value = (c: number, k: number) => (c === 0 ? grid.old[k] * (1 - grid.core[k]) : channels[c][k]);
  const scale: DiscMap['scale'] = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    let top = 1e-9;
    for (let k = 0; k < n; k++) top = Math.max(top, value(c, k));
    scale[c] = top;
  }
  const data = new Uint8Array(n * 4);
  for (let k = 0; k < n; k++) {
    for (let c = 0; c < 4; c++) data[k * 4 + c] = Math.round(255 * Math.sqrt(Math.max(0, value(c, k)) / scale[c]));
  }
  return { data, scale };
}

export interface StarCloud {
  count: number;
  /** Heliocentric galactic parsecs. */
  positions: Float32Array;
  /** Linear RGB, already scaled by each star's brightness. */
  colors: Float32Array;
  /** Drawn diameter, CSS pixels, before any zoom scaling. */
  sizes: Float32Array;
}

export interface ScatterOptions {
  old: number;
  young: number;
  nebulae: number;
  /** Stars of the halo, which the grid knows nothing of: a round, thin swarm far above and below the disc. */
  halo?: number;
  seed: number;
  warp?: Warp;
  /** Keep only stars within this distance of the Sun in the plane, kpc, thinning out over the last third. */
  withinKpc?: number;
}

/**
 * Stars drawn at random from a grid: each population in proportion to its
 * light, thinned where dust would hide it, and given a height above the plane.
 *
 * These are stand-ins, a few hundred thousand for a few hundred billion.
 * None is a catalogued star.
 */
export function scatterStars(grid: DiscGrid, frame: GalaxyFrame, options: ScatterOptions): StarCloud {
  const rand = mulberry32(options.seed);
  const { size, halfKpc, centre } = grid;
  const n = size * size;
  const cell = (2 * halfKpc) / size;
  const halo = options.halo ?? 0;
  const total = options.old + options.young + options.nebulae + halo;
  const cloud: StarCloud = {
    count: 0,
    positions: new Float32Array(total * 3),
    colors: new Float32Array(total * 3),
    sizes: new Float32Array(total),
  };
  const within = options.withinKpc ?? Infinity;

  const cumulative = new Float64Array(n);
  const draw = (weight: (k: number) => number, count: number, place: (x: number, y: number, k: number) => void) => {
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const x = centre[0] - halfKpc + ((k % size) + 0.5) * cell - frame.r0Kpc;
      const y = centre[1] - halfKpc + (((k / size) | 0) + 0.5) * cell;
      // A soft edge, so a neighbourhood of stars does not end on a visible circle.
      sum += weight(k) * (Number.isFinite(within) ? 1 - smoothstep(0.7 * within, within, Math.hypot(x, y)) : 1);
      cumulative[k] = sum;
    }
    if (sum <= 0) return;
    for (let s = 0; s < count; s++) {
      const want = rand() * sum;
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumulative[mid] < want) lo = mid + 1;
        else hi = mid;
      }
      place(
        centre[0] - halfKpc + ((lo % size) + rand()) * cell,
        centre[1] - halfKpc + (((lo / size) | 0) + rand()) * cell,
        lo,
      );
    }
  };
  /** A height drawn from sech², the profile of a disc held up by its own gravity. */
  const height = (scale: number) => scale * Math.atanh(Math.min(0.999, Math.max(-0.999, 2 * rand() - 1)));
  const put = (x: number, y: number, z: number, r: number, g: number, b: number, bright: number, px: number) => {
    const k = cloud.count++;
    const R = Math.hypot(x, y);
    const beta = Math.atan2(y, x) / DEG;
    const lift = options.warp ? warpHeight(options.warp, R, beta) : 0;
    cloud.positions.set(fromDisc(frame, R, beta, (z + lift) * 1000), k * 3);
    cloud.colors[k * 3] = r * bright;
    cloud.colors[k * 3 + 1] = g * bright;
    cloud.colors[k * 3 + 2] = b * bright;
    cloud.sizes[k] = px;
  };

  // Old stars: a thin disc that flares outward, a thick one, and a bulge that stands up from the plane.
  const barCos = Math.cos(frame.barAngleDeg * DEG);
  const barSin = Math.sin(frame.barAngleDeg * DEG);
  draw(
    (k) => grid.old[k] * Math.exp(-0.7 * grid.dust[k]),
    options.old,
    (x, y, k) => {
      const core = grid.core[k];
      const inCore = rand() < core;
      const disc = (rand() < HEIGHTS.thickShare ? HEIGHTS.thick : HEIGHTS.thin) * flareAt(Math.hypot(x, y));
      const scale = inCore ? coreHeight(x * barCos + y * barSin) : disc;
      const giant = rand() < 0.06;
      const warm = 0.25 + 0.75 * core + (rand() - 0.5) * 0.3;
      const bright = 0.28 + 0.9 * rand() ** 3;
      if (giant) put(x, y, height(scale), 1, 0.62, 0.36, bright * 1.15, 1.7 + rand());
      else put(x, y, height(scale), 1, 0.93 - 0.17 * warm, 0.84 - 0.36 * warm, bright, 1.1 + 1.1 * rand() ** 2);
    },
  );
  // Young stars keep to the thin layer of gas they formed in.
  draw(
    (k) => grid.young[k] * Math.exp(-0.5 * grid.dust[k]),
    options.young,
    (x, y) => {
      const hot = rand();
      const bright = 0.34 + 1.1 * rand() ** 3;
      put(x, y, height(HEIGHTS.young), 0.56 + 0.3 * hot, 0.72 + 0.2 * hot, 1, bright, 1.2 + 1.5 * rand() ** 2);
    },
  );
  draw(
    (k) => grid.nebulae[k],
    options.nebulae,
    (x, y) =>
      put(
        x,
        y,
        height(HEIGHTS.nebulae),
        1,
        0.3 + 0.16 * rand(),
        0.46 + 0.14 * rand(),
        0.5 + 0.5 * rand(),
        3 + 3.5 * rand(),
      ),
  );
  // The halo: old stars on tilted, stretched orbits, thinning as the cube of the distance from the centre
  // and flattened to about two thirds (Jurić et al. 2008). They hold about one star in a hundred.
  for (let s = 0; s < halo; s++) {
    const r = HALO.fromKpc * Math.pow(HALO.toKpc / HALO.fromKpc, rand());
    const cosPolar = 2 * rand() - 1;
    const sinPolar = Math.sqrt(1 - cosPolar * cosPolar);
    const turn = TAU * rand();
    const x = r * sinPolar * Math.cos(turn);
    const y = r * sinPolar * Math.sin(turn);
    const z = r * cosPolar * HALO.flattening;
    if (Number.isFinite(within) && Math.hypot(x - frame.r0Kpc, y) > within) continue;
    const k = cloud.count++;
    cloud.positions.set(fromDisc(frame, Math.hypot(x, y), Math.atan2(y, x) / DEG, z * 1000), k * 3);
    const bright = 0.3 + 0.8 * rand() ** 3;
    cloud.colors[k * 3] = bright;
    cloud.colors[k * 3 + 1] = 0.9 * bright;
    cloud.colors[k * 3 + 2] = 0.8 * bright;
    cloud.sizes[k] = 1.1 + rand();
  }
  return cloud;
}
