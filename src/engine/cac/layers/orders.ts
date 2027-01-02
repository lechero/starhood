import type { Vec3 } from '../../../lib/astro/kepler';
import { clock } from '../../vessel-battle';
import { flyerOf, intercept, preyOf, type Intercept } from '../intercept';
import { arcOf, coverOf } from '../tasking';
import { font, ink } from '../theme';
import type { AirFlight, AirPlan, PlotLayer, PlotScene } from '../types';

// Who was sent where, and what the order that waits to be sent would come to:
// the course, the place where the two meet and the minute of it, or the
// station with all that guns on it can reach.

type Stroke = { color: string; width?: number; dash?: number[]; flow?: boolean };
function stroke({ ctx, now, still }: PlotScene, { color, width = 1.25, dash = [], flow }: Stroke) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineDashOffset = flow && !still ? -now * 18 : 0;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}
function course(scene: PlotScene, points: readonly Vec3[], look: Stroke) {
  const { ctx, frame } = scene;
  ctx.beginPath();
  points.forEach((point, i) => {
    const p = frame.project(point);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  stroke(scene, look);
}
/** A few words on a plate, unless something is there already. */
function label(scene: PlotScene, x: number, y: number, text: string, color: string) {
  const { ctx, taken, width } = scene;
  ctx.font = font(12, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 12;
  const at = Math.max(w / 2 + 4, Math.min(width - w / 2 - 4, x));
  const free = [y, y + 20, y - 44].find(
    (top) => !taken.some((b) => at - w / 2 < b.x + b.w && at + w / 2 > b.x && top - 9 < b.y + b.h && top + 9 > b.y),
  );
  const top = free ?? y;
  ctx.fillStyle = ink.plate;
  ctx.beginPath();
  ctx.roundRect(at - w / 2, top - 9, w, 18, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, at, top + 0.5);
  taken.push({ x: at - w / 2, y: top - 9, w, h: 18 });
}
/** Where the guns first bear: a cross for ours and a line to where the contact is then. */
function meeting(scene: PlotScene, { meet, foe, seconds }: Intercept, color: string, named = true) {
  if (!meet || !foe || seconds === undefined || seconds < 1) return;
  const { ctx, frame } = scene;
  const a = frame.project(meet);
  const b = frame.project(foe);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  stroke(scene, { color: ink.theirs + '90', width: 1, dash: [2, 4] });
  ctx.beginPath();
  for (const [x, y] of [
    [-5, -5],
    [5, -5],
  ]) {
    ctx.moveTo(a.x + x, a.y + y);
    ctx.lineTo(a.x - x, a.y - y);
  }
  stroke(scene, { color, width: 2 });
  ctx.beginPath();
  ctx.arc(b.x, b.y, 4, 0, 2 * Math.PI);
  stroke(scene, { color: ink.theirs, width: 1.5 });
  if (named) label(scene, a.x, a.y + 18, 'Guns ' + clock(seconds), color);
}

/** The place a flight holds, with the part of the sky that her guns cover. */
function station(scene: PlotScene, at: Vec3, color: string, { handle = false, text = '' } = {}) {
  const { ctx, frame } = scene;
  const { half, far } = arcOf(at);
  const middle = Math.atan2(at[1], at[0]);
  const guns = far - Math.hypot(...at);
  // The edge of her guns out beyond what they reach from the carrier herself.
  const rim = Array.from({ length: 41 }, (_, i): Vec3 => {
    const turn = middle - half + (2 * half * i) / 40;
    const along = Math.hypot(at[0], at[1]) * Math.cos(turn - middle);
    const level = Math.hypot(at[0], at[1]);
    const out = along + Math.sqrt(Math.max(0, along * along - level * level + guns * guns));
    return [out * Math.cos(turn), out * Math.sin(turn), at[2]];
  });
  const home = frame.project([0, 0, 0]);
  ctx.beginPath();
  ctx.moveTo(home.x, home.y);
  for (const point of rim) {
    const p = frame.project(point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = color + (handle ? '1c' : '0d');
  ctx.fill();
  stroke(scene, { color: color + (handle ? 'b0' : '50'), width: 1, dash: [5, 5] });
  const p = frame.project(at);
  const foot = frame.project([at[0], at[1], 0]);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(foot.x, foot.y);
  stroke(scene, { color: color + '80', width: 1 });
  const size = handle ? 13 : 7;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const turn = (i * Math.PI) / 3;
    ctx.lineTo(p.x + size * Math.cos(turn), p.y + size * Math.sin(turn));
  }
  ctx.closePath();
  ctx.fillStyle = ink.plate;
  ctx.fill();
  stroke(scene, { color, width: handle ? 2.5 : 1.5 });
  if (text) label(scene, p.x, p.y + size + 15, text, color);
  if (handle) scene.hits.push({ x: p.x, y: p.y, radius: 34, handle: 'station' });
}

// The course of a flight that is under way is flown ahead a few times a
// second and not for every picture.
let known: { key: string; time: number; way: Intercept } | undefined;
function wayOf(flight: AirFlight, { air }: PlotScene) {
  const prey = air.tracks.find((t) => t.id === (flight.lead.target ?? flight.order?.target));
  if (!prey || prey.friendly) return;
  const key = flight.id + '/' + prey.id;
  if (known?.key !== key || Math.abs(air.time - known.time) > 0.3)
    known = { key, time: air.time, way: intercept(flyerOf(flight, air), preyOf(prey), air) };
  return known.way;
}

export const orders: PlotLayer = {
  name: 'orders',
  paint(scene) {
    const { ctx, frame, air, chosen, plan, hand = [] } = scene;
    const place = (id?: number): Vec3 | undefined =>
      id === air.carrier.id ? [0, 0, 0] : air.tracks.find((t) => t.id === id)?.at;
    const plans = plan ? [plan, ...(plan.also ?? [])] : [];

    // What nobody is on stands in an amber bracket.
    for (const [id, { open }] of coverOf(air)) {
      const group = air.groups.find((g) => g.id === id)!;
      if (!open || group.members.every((t) => t.lost)) continue;
      const p = frame.project(group.members[0].at);
      const size = 19;
      ctx.beginPath();
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        ctx.moveTo(p.x + x * size, p.y + y * (size - 7));
        ctx.lineTo(p.x + x * size, p.y + y * size);
        ctx.lineTo(p.x + x * (size - 7), p.y + y * size);
      }
      stroke(scene, { color: ink.round, width: 1.75 });
    }

    for (const flight of air.flights) {
      const { order, lead } = flight;
      if (!order || flight.status === 'Returning' || plans.some((p) => p.flight === flight.id)) continue;
      const mine = hand.includes(flight.id) || flight === chosen;
      if (order.at) {
        station(scene, order.at, ink.ours);
        course(scene, [lead.at, order.at], { color: ink.ours + (mine ? 'd0' : '55'), dash: [7, 6], flow: true });
        continue;
      }
      const attack = order.kind === 'Attack';
      const color = attack ? ink.theirs : ink.ours;
      const way = attack && flight === chosen ? wayOf(flight, scene) : undefined;
      if (way?.seconds !== undefined) {
        course(scene, way.path, { color: color + 'd0', width: 1.75, dash: [7, 6], flow: true });
        meeting(scene, way, color);
        continue;
      }
      const to = place(attack ? (lead.target ?? order.target) : order.target);
      if (to) course(scene, [lead.at, to], { color: color + (mine ? 'd0' : '55'), dash: [7, 6], flow: true });
    }

    // Two flights that leave together meet her at the same place. One label is enough.
    const apart = (way: Intercept) => {
      const a = way.meet && frame.project(way.meet);
      const b = plan?.intercept?.meet && frame.project(plan.intercept.meet);
      return !a || !b || Math.hypot(a.x - b.x, a.y - b.y) > 60;
    };
    const draw = (one: AirPlan, first: boolean) => {
      const flight = air.flights.find((f) => f.id === one.flight);
      const to = one.at ?? place(one.target);
      if (!flight || !to) return;
      const color = one.blocked ? ink.lost : one.warning ? ink.round : ink.plan;
      const look = { color, width: first ? 2.5 : 1.75, dash: [10, 7], flow: true };
      const { intercept: way } = one;
      if (one.at) {
        const text = one.seconds === undefined ? '' : 'Station ' + clock(one.seconds);
        station(scene, one.at, color, { handle: first, text });
        course(scene, [flight.lead.at, one.at], look);
      } else if (way && !one.blocked) {
        if (first) course(scene, way.foePath, { color: ink.theirs + '90', width: 1.25, dash: [3, 4] });
        course(scene, way.path, look);
        meeting(scene, way, color, first || apart(way));
      } else course(scene, [flight.lead.at, to], look);
    };
    for (const one of plans.toReversed()) draw(one, one === plan);
  },
};
