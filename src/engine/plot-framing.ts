// The range the Fleet view opens at. One press has to give the tactical picture,
// so the rim is put round what there is about her: at a berth and in orbit the
// world and the nearest ships, under way the ends of the crossing that are on
// the plot, and with nothing near her the reach of her own sensors.

import { subtract } from '../lib/flight/propagator';
import type { DeckStatus } from './ship-ports';
import { flightLegs, hostPath } from './ship-tracks';

export interface Around {
  /** The ships her sensors or the watch hold, in km from her. In any order. */
  ships: readonly number[];
  /** To the middle of the world she is at. Nothing in open space. */
  world?: number;
  /** To the next station, the one she lies at left out. */
  station?: number;
  /** To the ends of the crossing she flies. */
  ends?: readonly number[];
  /** How far her own sensors reach in the widest band. */
  sensors?: number;
  /** The widest range of the plot. */
  edge: number;
}

/** So many of the nearest ships are on the plot it opens with. */
export const FRAMED_SHIPS = 3;
/** The rim stands this much farther out than the last thing it takes in. */
const ROOM = 1.08;
// At its widest the plot is where the next chart takes over. It opens short of that.
const SHORT_OF_EDGE = 0.85;
/** No closer than this, or the hulls and the station beside her would still be in the way. */
export const LEAST_PLOT_KM = 60;
const STEPS = [1, 1.5, 2, 3, 5, 7.5];

const tidy = (km: number, up: boolean) => {
  const decade = 10 ** Math.floor(Math.log10(km) + 1e-9);
  const all = [...STEPS, 10].map((step) => step * decade);
  return up ? all.find((step) => step >= km * (1 - 1e-9))! : all.findLast((step) => step <= km * (1 + 1e-9))!;
};

/**
 * The range, on a step that reads well. `last` is what it was: it stays until
 * something leaves the plot or the plot is far too wide, so the stop on the rail
 * does not move to and fro while the ships go round.
 */
export function plotFrame({ ships, world, station, ends = [], sensors, edge }: Around, last?: number) {
  const widest = Math.max(tidy(edge * SHORT_OF_EDGE, false), Math.min(edge, LEAST_PLOT_KM));
  const near = ships.filter((km) => km <= edge / ROOM).sort((a, b) => a - b);
  const wanted = [near[Math.min(near.length, FRAMED_SHIPS) - 1], world, station].filter((km) => km !== undefined);
  // Both ends of a crossing where both are on the plot, and else the nearer one.
  const reached = ends.filter((km) => km <= edge / ROOM).sort((a, b) => a - b);
  wanted.push(...reached);
  if (!wanted.length && sensors) wanted.push(Math.min(sensors, widest));
  const need = Math.min(widest, Math.max(LEAST_PLOT_KM, ROOM * Math.max(0, ...wanted)));
  const fit = Math.min(widest, tidy(need, true));
  return last !== undefined && last <= widest && last >= need && last <= fit * 2.01 ? last : fit;
}

/** What there is about her, by what she holds of it herself. `world` is the one she is at, if she is at one. */
export function aroundHer(s: DeckStatus, world: string | undefined, berth?: string): Omit<Around, 'edge'> {
  const tracks = [...(s.watch?.tracks.values() ?? [])];
  const away = (id: string) => Math.hypot(...subtract(s.orbitFor(id).position, s.state.position));
  const leg = flightLegs(s).find(({ arrival }) => s.state.elapsed < arrival);
  const near = tracks.filter((p) => p.kind === 'station' && p.key !== berth).map((p) => p.range);
  return {
    ships: tracks.filter((p) => p.kind === 'ship').map((p) => p.range),
    world: world === undefined ? undefined : away(world),
    station: world !== undefined && near.length ? Math.min(...near) : undefined,
    ends: leg ? [leg.origin, leg.target].filter((id) => hostPath(leg, id)).map(away) : [],
    sensors: Math.max(0, ...(s.watch?.fit.bands ?? []).map((band) => band.km)) || undefined,
  };
}
