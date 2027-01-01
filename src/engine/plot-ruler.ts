// The scale of the Fleet view. Close to her it is even, as the hulls there are.
// Farther out it goes by the logarithm of the range, so a wing a few kilometres
// off and a ship on the other side of the world are on one view.
import { AU_KM } from '../lib/astro/constants';
import { FORMATION_RADIUS } from '../lib/flight/ranges';

/** The widest range of the plot while she is at a world. What is farther off waits outside its rim. */
export const PLOT_LIMIT_KM = 25_000;
/** In open space there is no chart of a world to hand over to, and far more room between things. */
export const PLOT_OPEN_KM = AU_KM;
// How strongly the plot is bent at its limit: the range at the rim, in lengths
// of the even stretch about her.
const BEND = 150;

/** The scale of the plot while its rim lies at `reach` km. */
export function plotRuler(reach: number) {
  // Up to the formation it is even. From there every doubling bends it a little more.
  const wide = Math.log(reach / FORMATION_RADIUS) / Math.log(PLOT_LIMIT_KM / FORMATION_RADIUS);
  const bend = wide > 1e-4 ? (BEND + 1) ** wide - 1 : 0;
  const knee = bend ? reach / bend : Infinity;
  /** How far from her a thing is drawn, in the kilometres of the hulls beside her. */
  const warp = (km: number) => (bend ? knee * Math.log1p(km / knee) : km);
  const sceneKm = warp(reach);
  return {
    reach,
    /** What the camera of the hulls has to take in for the rim to be on view. */
    sceneKm,
    /** What is left of the distance to a thing that far away. */
    bend: (km: number) => (bend && km > 1e-6 ? warp(km) / km : 1),
    /** Where a range lies between her and the rim, which is at 1. */
    share: (km: number) => warp(km) / sceneKm,
    /** The range at such a place. */
    km: (share: number) => (bend ? knee * Math.expm1((share * sceneKm) / knee) : share * sceneKm),
  };
}
export type PlotRuler = ReturnType<typeof plotRuler>;
