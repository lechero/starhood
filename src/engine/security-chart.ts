// The watch kept over the system, on the chart of the whole of it: a ring
// where each zone gives way to the next, and a mark round every world a
// captain should think twice about. lib/vessel/security.ts keeps the rules.
import { AU_KM, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import {
  frontiers,
  standing,
  standingLine,
  standings,
  zones,
  type Muster,
  type Standing,
} from '../lib/vessel/security';

type Point = { x: number; y: number };
// The chart's own name plate: truthy when the name found room.
export type SecurityLabel = (p: Point, gap: number, name: string, color: string) => unknown;
export interface WatchedWorld {
  id: string;
  p: Point;
  // The radius of her disc on the chart, in pixels.
  size: number;
  muster: Muster;
}

export const standingInk: Record<Standing, string> = {
  secure: zones.core.ink,
  watched: zones.core.ink,
  unwatched: '#8fa5ba',
  contested: zones.frontier.ink,
  lawless: zones.reaches.ink,
  hostile: zones.deep.ink,
};
const steps = 180;
// A ring shorter on the chart than this says nothing worth a name.
const namedPixels = 60;

// Draws the rings and the marks now, under the worlds and every name, and
// hands back what to write under a marked world's name and a second pass
// that names the rings once the chart's own names are down.
export function drawSecurity(
  ctx: CanvasRenderingContext2D,
  project: (v: Vec3) => Point,
  onChart: (p: Point) => boolean,
  worlds: WatchedWorld[],
) {
  ctx.save();
  ctx.lineWidth = 1;
  const rings = frontiers.map((edge) => {
    const km = edge.au * AU_KM;
    let top: Point | undefined;
    let drawn = 0;
    let before: Point | undefined;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const turn = (TAU * i) / steps;
      const p = project([km * Math.cos(turn), km * Math.sin(turn), 0]);
      if (!onChart(p)) {
        before = undefined;
        continue;
      }
      if (before) {
        ctx.lineTo(p.x, p.y);
        drawn += Math.hypot(p.x - before.x, p.y - before.y);
      } else ctx.moveTo(p.x, p.y);
      // The name goes where the ring stands highest on the chart.
      if (!top || p.y < top.y) top = p;
      before = p;
    }
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = edge.ink + '6b';
    ctx.stroke();
    return { edge, top: drawn > namedPixels ? top : undefined };
  });
  const lines = new Map<string, { text: string; color: string }>();
  for (const world of worlds) {
    const state = standing(world.muster);
    if (standings[state].threat < 2) continue;
    const color = standingInk[state];
    lines.set(world.id, { text: standingLine(world.muster), color });
    if (!onChart(world.p)) continue;
    // A broken ring, clear of the world's own target ring.
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = color + 'd0';
    ctx.beginPath();
    ctx.arc(world.p.x, world.p.y, world.size + 9, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  return {
    lines,
    names(label: SecurityLabel) {
      for (const { edge, top } of rings) if (top) label(top, 2, edge.name, edge.ink);
    },
  };
}
