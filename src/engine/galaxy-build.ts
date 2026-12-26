/**
 * Everything about the Milky Way that takes real time to work out: a million
 * evaluations of the disc model and a few hundred thousand draws from it.
 * Run in a worker (see galaxy.worker.ts); it has no dependencies but the model.
 */
import { ARMS, DISC_SCALE_KPC, MILKY_WAY, WARP } from '../data/galaxy-arms';
import {
  type DiscGrid,
  type DiscMap,
  DiscModel,
  type StarCloud,
  packDisc,
  rasterise,
  scatterStars,
} from '../lib/astro/galaxy';

/** A square map of the disc's light and dust, for drawing it as a volume. */
export interface DiscPicture extends DiscMap {
  /** Side of the square map, cells. */
  size: number;
  /** Half the side of the square it covers, kpc. */
  halfKpc: number;
  /** Its centre in the galactocentric plane, kpc: +x toward the Sun. */
  centre: [number, number];
}

export interface GalaxyBuild {
  /** The whole disc. */
  disc: DiscPicture;
  /** The few kiloparsecs around the Sun again, finer. */
  near: DiscPicture;
  /** Stars of the whole disc. */
  stars: StarCloud;
  /** A denser sample around the Sun, for close views. */
  local: StarCloud;
  /** A third, closer sample for the gap between the catalogue and the Orion Arm. */
  bubble: StarCloud;
}

/** Radius of the finer picture and the denser stars around the Sun, kpc. */
export const LOCAL_KPC = 4.4;

/** `detail` scales the number of stars: 1 for a desktop, less for a phone. */
export function buildGalaxy(detail: number): GalaxyBuild {
  const scale = Math.min(1, Math.max(0.25, detail));
  const model = new DiscModel(MILKY_WAY, ARMS, DISC_SCALE_KPC);
  const grid = rasterise(model, 1024, 21);
  const stars = scatterStars(grid, MILKY_WAY, {
    old: Math.round(120_000 * scale),
    young: Math.round(78_000 * scale),
    nebulae: Math.round(2_600 * scale),
    // One star in a hundred belongs to the halo.
    halo: Math.round(2_000 * scale),
    seed: 20261226,
    warp: WARP,
  });
  const centre: [number, number] = [MILKY_WAY.r0Kpc, 0];
  const nearGrid = rasterise(model, 640, LOCAL_KPC + 0.1, centre);
  const local = scatterStars(nearGrid, MILKY_WAY, {
    old: Math.round(26_000 * scale),
    young: Math.round(24_000 * scale),
    nebulae: Math.round(700 * scale),
    seed: 4242,
    warp: WARP,
    withinKpc: LOCAL_KPC,
  });
  const bubble = scatterStars(nearGrid, MILKY_WAY, {
    old: Math.round(3600 * scale),
    young: Math.round(2900 * scale),
    nebulae: 0,
    seed: 1307,
    warp: WARP,
    withinKpc: 0.48,
  });
  return {
    disc: picture(grid),
    near: picture(nearGrid),
    stars,
    local,
    bubble,
  };
}

function picture(grid: DiscGrid): DiscPicture {
  return { size: grid.size, halfKpc: grid.halfKpc, centre: grid.centre, ...packDisc(grid) };
}

/** The buffers of a build, to hand across threads without copying. */
export function buildBuffers(build: GalaxyBuild): ArrayBuffer[] {
  const arrays: ArrayBufferView[] = [build.disc.data, build.near.data];
  for (const cloud of [build.stars, build.local, build.bubble]) arrays.push(cloud.positions, cloud.colors, cloud.sizes);
  return arrays.map((array) => array.buffer as ArrayBuffer);
}
