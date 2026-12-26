import { Vector3, type PerspectiveCamera, type Object3D } from 'three';
import { markSize, paintMark } from './battle-art';
import { labelSlots } from './label-slots';
import type { MapHit } from './ship-rendezvous';
import type { Vec3 } from '../lib/astro/kepler';
import { facing, isRound, plotDistance, type Unit } from './vessel-battle';
import { FIGHTER_RANGE, GUN_RANGE, PD_RANGE, SORTIE_RANGE } from '../lib/flight/ranges';
import type { FleetPlot } from './fleet-plot';
import type { BattleLayer } from './vessel-battle-view';
import { callSigns } from './aurora/squadrons';
import {
  closestApproach,
  driveReach,
  forecastAt,
  forecastHorizon,
  forecastLabel,
  forecastMarks,
  type TrackLayers,
} from './battle-tracks';

type BattleHit = { id: number; x: number; y: number; w: number; h: number };
type Projected = { x: number; y: number; visible: boolean; behind?: boolean };
type Box = { left: number; top: number; right: number; bottom: number };
export interface PlotView {
  left: number;
  top: number;
  w: number;
  h: number;
  tracks: TrackLayers;
  overview: number;
  compact?: boolean;
  symbols?: boolean;
  // The picture is of the whole fleet and not of the followed ship.
  fleet?: boolean;
  flagshipPixels?: number;
  // Clear of the surrounding controls, in the same coordinates as the view.
  // Contacts beyond it are pointed to from its edge.
  safe?: Box;
  project: (position: Vec3) => Projected;
  size: (position: Vec3, length: number) => number;
}
const cyan = '#74eaff',
  red = '#ff897c',
  gold = '#ffd282';
const battleSlots = labelSlots<number>();
// A squadron reads as one contact. Her lowest number in sight carries the
// plate, with how many of her are out, and the rest fly as marks. The
// fighter being followed keeps her own name.
export function squadronPlates(units: readonly Unit[], shown: readonly Unit[], keep?: Unit) {
  const text = new Map<number, string>(),
    marks = new Set<number>();
  const wings = new Map<number, Unit[]>();
  for (const u of shown) {
    const seat = u.deck?.seat;
    if (seat) wings.set(seat.squadron, [...(wings.get(seat.squadron) ?? []), u]);
  }
  for (const [index, members] of wings) {
    const out = units.filter((u) => u.deck?.seat?.squadron === index).length;
    if (out < 2) continue;
    const lead = members.reduce((a, b) => (b.deck!.seat!.number < a.deck!.seat!.number ? b : a));
    if (lead !== keep) text.set(lead.id, callSigns[index] + ' × ' + out);
    for (const u of members) if (u !== lead && u !== keep) marks.add(u.id);
  }
  return { text, marks };
}
const insetSlots = labelSlots<number>();
const ramps = {
  ally: [116, 234, 255],
  enemy: [255, 137, 124],
  amber: [255, 176, 72],
  white: [255, 244, 214],
};
const levels = 6;
// A cold track keeps its side's colour. A burning drive runs through amber
// to white, the same order in which a plume brightens.
function heatInk(level: number, friendly: boolean) {
  const t = level / levels;
  const base = friendly ? ramps.ally : ramps.enemy;
  const [a, b, f] = t < 0.5 ? [base, ramps.amber, t / 0.5] : [ramps.amber, ramps.white, (t - 0.5) / 0.5];
  return 'rgb(' + a.map((n, i) => Math.round(n + (b[i] - n) * f)).join(',') + ')';
}
const heatLevel = (heat: number) => Math.round(Math.min(1, Math.max(0, heat)) * levels);

// One projection for meshes and instrument ink: metres in the frame of
// `root`, through the world camera, to scope pixels from its top-left.
export function sceneProjector(
  camera: PerspectiveCamera,
  viewport: HTMLCanvasElement,
  scope: HTMLCanvasElement,
  root: Object3D,
) {
  const box = scope.getBoundingClientRect();
  const base = viewport.getBoundingClientRect();
  const scale = root.getWorldScale(new Vector3()).x;
  const point = new Vector3();
  const project = (position: Vec3): Projected => {
    // The meshes end at the far plane. The ink does not: a raider is on the
    // plot tens of thousands of km away.
    point.fromArray(position).applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const behind = point.z >= 0;
    point.applyMatrix4(camera.projectionMatrix);
    // Behind the eye the projection is mirrored through the centre. Turned
    // back, it says which way to look.
    const flip = behind ? -1 : 1;
    return {
      x: ((1 + flip * point.x) * base.width) / 2 + base.left - box.left,
      y: ((1 - flip * point.y) * base.height) / 2 + base.top - box.top,
      visible: !behind && point.z > -1,
      behind,
    };
  };
  const focal = (base.height * camera.projectionMatrix.elements[5]) / 2;
  const size = (p: Vec3, m: number) =>
    (m * focal * scale) /
    Math.max(scale, camera.position.distanceTo(point.fromArray(p).applyMatrix4(root.matrixWorld)));
  return { box, w: scope.clientWidth, h: scope.clientHeight, project, size };
}

/** The part of the scene no panel covers. Panels are measured from its centre. */
export function clearWindow(panels: readonly { x: number; y: number; w: number; h: number }[], w: number, h: number): Box {
  const box = { left: 0, top: 0, right: w, bottom: h };
  for (const p of panels) {
    if (p.h > h / 2) {
      if (p.x < -w / 4) box.left = Math.max(box.left, w / 2 + p.x + p.w / 2);
      if (p.x > w / 4) box.right = Math.min(box.right, w / 2 + p.x - p.w / 2);
    } else if (Math.abs(p.x) < w / 3) {
      if (p.y < -h / 4) box.top = Math.max(box.top, h / 2 + p.y + p.h / 2);
      if (p.y > h / 4) box.bottom = Math.min(box.bottom, h / 2 + p.y - p.h / 2);
    }
  }
  return box;
}

// Project the data from the same world camera as the meshes. Marker centres
// and their decluttered labels are both pickable, even for subpixel fighters.
export function battleOverlay(
  ctx: CanvasRenderingContext2D,
  camera: PerspectiveCamera,
  viewport: HTMLCanvasElement,
  scope: HTMLCanvasElement,
  root: Object3D,
  battle: BattleLayer,
  tracks: TrackLayers,
  overview: number,
  orders?: FleetPlot,
  flagshipPixels?: number,
  safe?: Box,
): MapHit[] {
  const { box, w, h, project, size } = sceneProjector(camera, viewport, scope, root);
  const hits =
    ctx.globalAlpha > 0
      ? drawContacts(ctx, battle, {
          left: -w / 2,
          top: -h / 2,
          w,
          h,
          tracks,
          overview,
          project,
          size,
          safe,
          flagshipPixels,
        })
      : [];
  if (orders) {
    ctx.save();
    ctx.globalAlpha = 1;
    orders.draw(ctx, project, box, size);
    ctx.restore();
  }
  return hits;
}

function drawEffects(
  ctx: CanvasRenderingContext2D,
  game: BattleLayer['game'],
  view: Pick<PlotView, 'w' | 'project' | 'size' | 'compact'>,
) {
  const { w, project, size, compact } = view;
  const opacity = ctx.globalAlpha;
  for (const effect of game.effects) {
    const t = (game.time - effect.time) / 0.8;
    const p = project(effect.position);
    if (!p.visible) continue;
    ctx.globalAlpha = opacity * (1 - t);
    if (effect.from && t < 0.24) {
      ctx.strokeStyle = effect.friendly ? cyan : red;
      ctx.lineWidth = 1.6;
      const start = project(effect.from);
      if (start.visible) {
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
    const r =
      Math.min(w * 0.36, Math.max(compact ? 5 : 12, size(effect.position, effect.size))) * (0.55 + Math.sqrt(t));
    const flare = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    flare.addColorStop(0, '#fffada');
    flare.addColorStop(0.18, '#ffb451');
    flare.addColorStop(0.54, '#ff6e2b78');
    flare.addColorStop(1, '#ff682000');
    ctx.fillStyle = flare;
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    ctx.strokeStyle = '#ffce8b';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = opacity;
  }
}

// Project directly into the inspection canvas, independent of the command
// plot. Only these nameplates switch the camera. Hits still flash with
// labels off, even when the pilot has hidden the tactical layer.
export function drawSpectator(
  ctx: CanvasRenderingContext2D,
  game: BattleLayer['game'],
  watched: Unit,
  view: Pick<PlotView, 'w' | 'h' | 'project' | 'size'>,
  labels: boolean,
) {
  const { w, h, project, size } = view;
  const hits: MapHit[] = [];
  ctx.save();
  ctx.translate(-w / 2, -h / 2);
  drawEffects(ctx, game, view);
  if (labels) {
    ctx.font = '550 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const inView = (u: Unit) => {
      const p = project(u.position);
      return p.visible && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
    };
    const seen = game.contacts;
    const plates = squadronPlates(seen, seen.filter(inView), watched);
    for (const u of seen) {
      if (isRound(u) || plates.marks.has(u.id) || (u === watched && size(u.position, u.length) > 18)) continue;
      const p = project(u.position);
      if (!p.visible || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
      const name = plates.text.get(u.id) ?? u.name;
      const width = Math.ceil(ctx.measureText(name).width) + 18;
      const x = Math.max(width / 2 + 5, Math.min(w - width / 2 - 5, p.x));
      const gap = Math.min(60, 19 + size(u.position, u.length) * 0.3);
      let y = p.y < 96 ? p.y + gap : p.y - gap;
      while (hits.some((a) => Math.abs(x - a.x) < (width + a.w) / 2 + 3 && Math.abs(y - a.y) < 25))
        y += p.y < 96 ? 25 : -25;
      if (y < 14 || y > h - 14) continue;
      const color = u.friendly ? cyan : red;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#061222df';
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 11, width, 22, 6);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(name, x, y);
      hits.push({ id: String(u.id), x, y, w: width, h: 22 });
    }
  }
  ctx.restore();
  return hits;
}

/** What reaches how far, in metres, by the names every chart uses. */
export const fighterRings = [
  [1000 * FIGHTER_RANGE, 'FIGHTER GUNS', '#ffe29b'],
  [1000 * SORTIE_RANGE, 'SORTIE', '#84fadb'],
] as const;
const defenseRings = [
  [1000 * PD_RANGE, 'PD', '#84fadb'],
  [1000 * GUN_RANGE, 'PD GUNS', '#66dfff'],
  fighterRings[0],
] as const;

export function fittedEnvelopes(game: BattleLayer['game'], ship: Unit) {
  if (ship.kind !== 'Ship') return [];
  const gun = game.battery(ship).gun;
  const rows: (readonly [number, string, string])[] = ship.rack?.guns === 0 ? [] : [...defenseRings];
  if (gun.km && ship.rack?.guns !== 0) rows.unshift([gun.km * 1000, gun.label.toUpperCase(), '#ffad70']);
  for (const shell of ['Missiles', 'Torpedoes', 'Drones'] as const) {
    const metres = game.reach(ship, shell);
    if (metres && (ship.rack ?? game).ammo[shell]) rows.push([metres, shell.toUpperCase(), '#ffc890']);
  }
  return rows;
}

// A square grid in the keel plane and labelled range rings around the
// flagship. Both pick a round spacing for the current scale, from a hull
// length across the window out to the edge of the theater.
export function drawRanges(
  ctx: CanvasRenderingContext2D,
  view: Pick<PlotView, 'project' | 'size' | 'compact'>,
  // Where the free-fall frame began. Without one only the rings are drawn.
  origin: Vec3 | undefined,
  centre: Vec3,
  strength: number,
  units?: BattleLayer['units'],
) {
  const { project, size } = view;
  const opacity = ctx.globalAlpha;
  const metresPerPixel = 1 / Math.max(1e-9, size(centre, 1));
  const step = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000].find((s) => s >= 44 * metresPerPixel);
  if (!step) return;
  const line = (from: Vec3, to: Vec3) => {
    const a = project(from),
      b = project(to);
    if (!a.visible || !b.visible) return;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  };
  ctx.save();
  ctx.lineWidth = 1;
  const cells = step <= 2000 ? Math.round(40000 / step) : 12;
  const radius = cells * step;
  if (origin) {
    const [ox, oy, oz] = origin;
    for (const major of [false, true]) {
      ctx.globalAlpha = opacity * strength;
      ctx.strokeStyle = major ? 'rgba(125,205,240,.2)' : 'rgba(117,192,232,.12)';
      ctx.beginPath();
      for (let i = -cells; i <= cells; i++) {
        if ((i % 5 === 0) !== major) continue;
        line([ox + i * step, oy - radius, oz], [ox + i * step, oy + radius, oz]);
        line([ox - radius, oy + i * step, oz], [ox + radius, oy + i * step, oz]);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(125,215,255,.25)';
    const mark = project(origin);
    if (mark.visible) {
      ctx.beginPath();
      ctx.moveTo(mark.x - 5, mark.y);
      ctx.lineTo(mark.x + 5, mark.y);
      ctx.moveTo(mark.x, mark.y - 5);
      ctx.lineTo(mark.x, mark.y + 5);
      ctx.stroke();
    }
  }
  if (!view.compact) {
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // About a hundred pixels between rings, whatever the grid is doing.
    const spacing = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].find(
      (s) => s >= 96 * metresPerPixel,
    );
    for (let ring = 1; spacing && ring <= 4; ring++) {
      const r = ring * spacing;
      ctx.globalAlpha = opacity * strength * (ring === 1 ? 1 : 0.8);
      ctx.strokeStyle = 'rgba(150,226,255,.4)';
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 72; i++) {
        const a = (i * Math.PI) / 36;
        const p = project([centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a), centre[2]]);
        if (p.visible && pen) ctx.lineTo(p.x, p.y);
        else if (p.visible) ctx.moveTo(p.x, p.y);
        pen = p.visible;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const p = project([centre[0] + r * Math.SQRT1_2, centre[1] + r * Math.SQRT1_2, centre[2]]);
      if (p.visible) {
        ctx.fillStyle = 'rgba(178,226,248,.78)';
        ctx.fillText(plotDistance(r, units), p.x + 5, p.y - 6);
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = opacity;
}

// These are physical distances in the battle plane. Project every arc
// through the same camera as the hulls, including oblique and chase views.
function drawEnvelopes(ctx: CanvasRenderingContext2D, view: PlotView, game: BattleLayer['game'], focus: Unit, units?: BattleLayer['units']) {
  const { w, h, size, project } = view;
  const safe = view.safe ?? { left: 0, top: 0, right: w, bottom: h };
  const flight = focus.kind === 'Fighter' && focus.friendly;
  const ship = flight ? focus : game.shooters[0] ?? game.flag;
  const p = ship.position;
  const center = project(p);
  const primary = game.space.primaryFor(p, game.origin);
  const opacity = ctx.globalAlpha;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.font = '550 10px ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const labels: BattleHit[] = [];
  const hulls = game.contacts
    .filter((u) => u.kind === 'Ship')
    .map((u) => project((u.friendly ? u : game.tracks.estimate(u)).position));
  for (const [radius, name, color] of flight ? fighterRings : fittedEnvelopes(game, ship)) {
    const pixels = size(p, radius);
    if (pixels < 9 || pixels > 3 * Math.hypot(w, h)) continue;
    const point = (angle: number) => project([p[0] + radius * Math.cos(angle), p[1] + radius * Math.sin(angle), p[2]]);
    ctx.strokeStyle = color;
    ctx.globalAlpha = opacity * 0.62;
    ctx.lineWidth = 1;
    ctx.setLineDash(name === 'PD GUNS' ? [10, 5] : name === 'FIGHTER GUNS' ? [2, 4] : [5, 3]);
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 144; i++) {
      const q = point((i * Math.PI) / 72);
      if (q.visible && pen) ctx.lineTo(q.x, q.y);
      else if (q.visible) ctx.moveTo(q.x, q.y);
      pen = q.visible;
    }
    ctx.stroke();
    if (pixels < 52 || h < 180) continue;
    // Leave the inbound side for the opposing fleet and orders, and keep
    // clear of the panels.
    const label = name + ' ' + plotDistance(radius, units);
    const width = ctx.measureText(label).width + 10;
    for (const angle of [2.28, 3.92, 3.14, 1.76, 4.52, 1.23, 5.14, 0.5, 5.78]) {
      const q = point(angle);
      if (
        !q.visible ||
        q.x < safe.left + width / 2 + 5 ||
        q.x > safe.right - width / 2 - 5 ||
        q.y < safe.top + 16 ||
        q.y > safe.bottom - 24 ||
        q.y > h - (w > 950 ? 92 : 24) ||
        hulls.some((b) => b.visible && Math.abs(b.x - q.x) < width / 2 + 25 && Math.abs(b.y - q.y) < 32) ||
        labels.some((b) => Math.abs(b.x + b.w / 2 - q.x) < (width + b.w) / 2 && Math.abs(b.y + b.h / 2 - q.y) < 20)
      )
        continue;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = '#04111ef0';
      ctx.fillRect(q.x - width / 2, q.y - 8, width, 16);
      ctx.fillStyle = color;
      ctx.fillText(label, q.x, q.y);
      labels.push({ id: -1, x: q.x - width / 2, y: q.y - 9, w: width, h: 18 });
      break;
    }
  }
  if (primary && center.visible && h > 180 && w <= 950) {
    const body = primary.position.map((x, i) => game.origin[i] - x - p[i]);
    const length = Math.hypot(...body);
    const step = 36 / Math.max(1e-8, size(p, 1));
    const near = project(p.map((x, i) => x + (body[i] * step) / length) as Vec3);
    const altitude = Math.round((length - primary.radius) / 1000);
    ctx.globalAlpha = opacity * 0.9;
    ctx.fillStyle = '#a4c9ef';
    ctx.textAlign = 'left';
    ctx.fillText(primary.name + ' · ' + altitude.toLocaleString('en-US') + ' km alt', 24, h - 12);
    ctx.translate(12, h - 12);
    ctx.rotate(Math.atan2(near.y - center.y, near.x - center.x));
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 4);
    ctx.fill();
  }
  ctx.restore();
  return labels;
}

// Markers, selection, trails, forecasts and picking share the same
// projection, whether drawn over the hulls or magnified on an orbital chart.
export function drawContacts(ctx: CanvasRenderingContext2D, { game, focus, units }: BattleLayer, view: PlotView): MapHit[] {
  const { w, h, tracks: ink, overview, project, size, compact } = view;
  const opacity = ctx.globalAlpha;
  const hits: BattleHit[] = [];
  const line = (from: Vec3, to: Vec3) => {
    const a = project(from),
      b = project(to);
    if (!a.visible || !b.visible) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  // The plot shows what the sensors hold. A resolved hull is seen directly.
  const plot = new Map<Unit, ReturnType<typeof game.tracks.estimate>>();
  const contacts = game.contacts;
  for (const u of contacts) {
    const held = game.tracks.estimate(u);
    plot.set(
      u,
      held.lost && size(u.position, u.length) >= 24
        ? { position: u.position, velocity: u.velocity, age: 0, spread: 0, lost: false }
        : held,
    );
  }
  const at = (u: Unit) => plot.get(u)!;
  const viewMetres = Math.min(w, h) / Math.max(1e-9, size(game.flag.position, 1));
  const horizon = forecastHorizon(viewMetres);
  const marks = forecastMarks(horizon);
  ctx.save();
  ctx.translate(view.left, view.top);
  if (compact) {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
  }
  if (overview > 0)
    drawRanges(ctx, game.fleet ? { ...view, compact: true } : view, [0, 0, 0], game.flag.position, overview, units);
  const rangeLabels = !compact && game.fleet && ink.ranges ? drawEnvelopes(ctx, view, game, focus, units) : [];
  ctx.lineJoin = 'round';

  // Everything a drive could do before the horizon, around the coast.
  const coasts = new Map<Unit, ReturnType<typeof game.forecasts.get>>();
  const coast = (u: Unit) => {
    let path = coasts.get(u);
    if (!path) {
      path = game.forecasts.get(u.id, at(u), game.time, horizon);
      coasts.set(u, path);
    }
    return path;
  };
  if (ink.possible) {
    const lock = game.get(game.lock);
    for (const u of new Set([focus, lock])) {
      if (!u || isRound(u) || !contacts.includes(u)) continue;
      const rated = game.tracks.of(u)?.rated ?? 0;
      const state = at(u);
      const pixelsPerMetre = size(state.position, 1);
      const limit = (compact ? 0.42 : 0.3) * Math.min(w, h);
      let end = horizon;
      if (driveReach(end, rated, u.deltaV) * pixelsPerMetre > limit) {
        let low = 0;
        for (let i = 0; i < 14; i++) {
          const mid = (low + end) / 2;
          if (driveReach(mid, rated, u.deltaV) * pixelsPerMetre > limit) end = mid;
          else low = mid;
        }
      }
      if (end < 0.5 || !(rated > 0)) continue;
      const path = coast(u);
      const steps = 40;
      const points: { x: number; y: number; r: number }[] = [];
      let seen = true;
      for (let i = 1; i <= steps && seen; i++) {
        const t = (end * i) / steps;
        const position = forecastAt(path, t);
        const p = project(position);
        seen = p.visible;
        points.push({ x: p.x, y: p.y, r: driveReach(t, rated, u.deltaV) * size(position, 1) });
      }
      if (!seen) continue;
      const color = u.friendly ? cyan : red;
      // One sphere of reach for each instant along the coast. Filled as a
      // single path, their union is the whole volume the drive can enter.
      ctx.beginPath();
      for (const p of points) {
        if (p.r < 0.75) continue;
        ctx.moveTo(p.x + p.r, p.y);
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      }
      ctx.globalAlpha = opacity * (u === focus ? 0.1 : 0.075);
      ctx.fillStyle = color;
      ctx.fill();
      const last = points[steps - 1];
      ctx.globalAlpha = opacity * 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash([1, 4]);
      ctx.beginPath();
      ctx.arc(last.x, last.y, last.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Isochrones: every position reachable at that instant lies inside.
      ctx.font = '500 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const rings = forecastMarks(end);
      // Three rings read as a cone. Six read as a target.
      for (const t of rings.length > 3 ? rings.filter((_, i) => (rings.length - 1 - i) % 2 === 0) : rings) {
        const position = forecastAt(path, t);
        const p = project(position);
        const r = driveReach(t, rated, u.deltaV) * size(position, 1);
        if (!p.visible || r < 7) continue;
        ctx.globalAlpha = opacity * 0.26;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        if (!compact && u === focus && r > 20) {
          ctx.globalAlpha = opacity * 0.75;
          ctx.fillStyle = color;
          ctx.fillText(forecastLabel(t), p.x, p.y - r - 7);
        }
      }
      ctx.textAlign = 'left';
      ctx.globalAlpha = opacity;
    }
  }

  const metresPerPixel = 1 / Math.max(1e-9, size(game.flag.position, 1));
  for (const u of contacts) {
    const color = u.friendly ? cyan : red;
    const pixels = size(u.position, u.length);
    const shot = isRound(u);
    const track = game.tracks.of(u);
    const state = at(u);
    if (pixels >= 90) continue;
    if (ink.history) {
      // The plot only has the samples up to the last fix of a lost contact.
      const hidden = state.lost ? Math.ceil(state.age * 6) : 0;
      let points: Vec3[] = track ? track.recent : u.trail;
      let heats = track?.recentHeat ?? [];
      if (track && metresPerPixel >= 8 && !shot) {
        const older = Math.max(0, track.wake.length - 9);
        const from = u.kind === 'Fighter' ? Math.max(0, older - 36) : 0;
        points = [...track.wake.slice(from, older), ...points];
        heats = [...track.wakeHeat.slice(from, older), ...heats];
      }
      if (hidden) {
        points = points.slice(0, Math.max(1, points.length - hidden));
        heats = heats.slice(0, points.length);
        points = [...points, track!.fix.position];
        heats = [...heats, heats.at(-1) ?? 0];
      } else {
        points = [...points, u.position];
        heats = [...heats, track?.heat ?? 0];
      }
      const count = points.length;
      let level = -1;
      let pen = false;
      const style = (i: number) => {
        const age = 0.3 + (0.7 * i) / count;
        if (ink.heat) {
          ctx.strokeStyle = heatInk(level, u.friendly);
          ctx.lineWidth = (shot ? 1.5 : 1.1) + (1.7 * level) / levels;
          ctx.globalAlpha = opacity * age * (0.5 + (0.5 * level) / levels);
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = shot ? 1.6 : 1.15;
          ctx.globalAlpha = opacity * (shot ? 0.86 : 0.54) * (count > 60 ? age : 1);
        }
      };
      for (let i = 0; i < count; i++) {
        const p = project(points[i]);
        const next = ink.heat ? heatLevel(heats[i]) : 0;
        if (!p.visible) {
          if (pen) ctx.stroke();
          pen = false;
          continue;
        }
        if (pen && next === level) ctx.lineTo(p.x, p.y);
        else {
          if (pen) {
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
          level = next;
          style(i);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          pen = true;
        }
      }
      if (pen) ctx.stroke();
      if (state.lost) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = opacity * 0.5;
        ctx.setLineDash([1, 4]);
        line(track!.fix.position, state.position);
        ctx.setLineDash([]);
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    const target = shot ? game.get(u.target) : undefined;
    if (ink.forecast && shot && target && u.age >= u.ignition) {
      // A round is flown onto its target. Show where this coast would pass.
      const pass = closestApproach(state, at(target), Math.min(horizon, Math.max(0, 42 - u.age)));
      const p = project(pass.point);
      ctx.globalAlpha = opacity * (u.friendly ? 0.5 : 0.78);
      ctx.setLineDash([4, 4]);
      line(state.position, pass.point);
      ctx.setLineDash([]);
      if (p.visible && pass.time > 0.25) {
        ctx.beginPath();
        ctx.moveTo(p.x - 4, p.y - 4);
        ctx.lineTo(p.x + 4, p.y + 4);
        ctx.moveTo(p.x + 4, p.y - 4);
        ctx.lineTo(p.x - 4, p.y + 4);
        ctx.stroke();
        if (!compact && !u.friendly) {
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.fillStyle = color;
          ctx.fillText(pass.time.toFixed(1) + 's', p.x + 7, p.y - 7);
        }
      }
    } else if (ink.forecast && !shot) {
      const path = coast(u);
      // A fighter is always burning. Its coast is only good for seconds.
      const span = u.kind === 'Fighter' ? 0.25 : 1;
      const samples = Math.max(2, Math.round((path.path.length - 1) * span));
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = u === focus ? 1.4 : 1;
      // Fade the far half: the forecast is only as good as the coast holds.
      const half = Math.floor(samples / 2);
      for (const [from, to, alpha] of [
        [0, half, 0.62],
        [half, samples, 0.3],
      ]) {
        ctx.globalAlpha = opacity * alpha;
        ctx.beginPath();
        let pen = false;
        for (let i = from; i <= to; i++) {
          const p = project(path.path[i]);
          if (p.visible && pen) ctx.lineTo(p.x, p.y);
          else if (p.visible) ctx.moveTo(p.x, p.y);
          pen = p.visible;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '500 10px ui-monospace, monospace';
      for (const t of marks) {
        if (t > horizon * span + 1e-6) break;
        const p = project(forecastAt(path, t));
        if (!p.visible) continue;
        ctx.globalAlpha = opacity * 0.7;
        ctx.beginPath();
        ctx.arc(p.x, p.y, u === focus ? 2.2 : 1.6, 0, Math.PI * 2);
        ctx.fill();
        if (u === focus && !compact && !ink.possible) ctx.fillText(forecastLabel(t), p.x + 6, p.y - 7);
      }
    } else if (ink.history) {
      ctx.globalAlpha = opacity * 0.46;
      ctx.setLineDash([3, 5]);
      const lead = shot ? 1.6 : 5;
      line(state.position, state.position.map((n, i) => n + lead * state.velocity[i]) as Vec3);
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = opacity;
    ctx.lineWidth = 1;
  }
  drawEffects(ctx, game, view);
  if (ink.heat) {
    // The plume as an infrared sensor sees it: larger and whiter with thrust.
    ctx.globalCompositeOperation = 'lighter';
    for (const u of contacts) {
      const heat = Math.min(1.25, game.tracks.of(u)?.heat ?? 0);
      const state = at(u);
      if (heat < 0.04 || state.lost) continue;
      const pixels = size(u.position, u.length);
      if (pixels > 160) continue;
      // The plume leaves the stern. A capital holds its heading, small
      // craft point where they fly.
      const speed = Math.hypot(...state.velocity) || 1;
      const aft = u.kind === 'Ship' ? facing(u).map((x) => -0.5 * x) : state.velocity.map((v) => (-0.5 * v) / speed);
      const p = project(state.position.map((n, i) => n + aft[i] * u.length) as Vec3);
      if (!p.visible) continue;
      const r =
        ((u.kind === 'Ship' ? 17 : u.kind === 'Fighter' ? 10 : 8) * (0.55 + heat) + pixels * 0.16) *
        (compact ? 0.62 : 1);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      glow.addColorStop(0, 'rgba(255,246,222,' + (0.62 * Math.min(1, heat)).toFixed(3) + ')');
      glow.addColorStop(0.3, 'rgba(255,170,74,' + (0.34 * Math.min(1, heat)).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,96,32,0)');
      ctx.globalAlpha = opacity;
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const priority = (u: Unit) => (u === focus ? 0 : u.id === game.lock ? 1 : u.kind === 'Ship' ? 2 : isRound(u) ? 3 : 4);
  const ordered = [...contacts].sort((a, b) => priority(a) - priority(b));
  const labels: BattleHit[] = [];
  const place = (compact ? insetSlots : battleSlots)(ctx);
  const centers: BattleHit[] = [];
  const beyond: { unit: Unit; x: number; y: number; behind?: boolean }[] = [];
  const top = 6,
    bottom = h - 6;
  const safe = view.safe ?? { left: 0, top: 0, right: w, bottom: h };
  for (const unit of ordered) {
    const state = at(unit);
    const { x, y, visible, behind } = project(state.position);
    if (!visible || x < 6 || x > w - 6 || y < top - 12 || y > bottom + 14) {
      if (visible || behind) beyond.push({ unit, x, y, behind });
      continue;
    }
    // A visible flagship mesh already shows the heading. Keep the focus
    // ring and hit area around it, leaving the other sensor symbols alone.
    const pixels = unit === game.flag && view.flagshipPixels ? view.flagshipPixels : size(unit.position, unit.length);
    const active = unit === focus,
      locked = unit.id === game.lock;
    if (!view.symbols && active && pixels > 95 && overview < 0.52) continue;
    const color = locked ? gold : unit.friendly ? cyan : red;
    const id = unit.id;
    const source = game.tracks.of(unit)?.source;
    const resolved = unit.friendly || game.tracks.solves(unit, 'rail');
    const width = markSize(unit.kind, viewMetres / 2000, locked || active, compact);
    const symbol = view.symbols || compact || (!unit.deployment && pixels < 24);
    const r = symbol ? width / 2 : 10;
    const hitRadius = compact ? r + 2 : Math.max(14, r, Math.min(pixels / 2, 45));
    hits.push({ id, x: x - hitRadius, y: y - hitRadius, w: 2 * hitRadius, h: 2 * hitRadius });
    // Labels must clear the displayed flagship, even when her true size
    // is subpixel. Keep hit testing tied to the hull, not the label gap.
    const clearance =
      unit === game.flag && !compact && view.flagshipPixels ? Math.max(r + 3, Math.min(90, pixels * 0.57)) : r + 3;
    centers.push({ id, x: x - clearance, y: y - clearance, w: 2 * clearance, h: 2 * clearance });
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#030812';
    ctx.shadowBlur = 4;
    if (symbol) {
      if (state.lost && (!game.fleet || locked || active)) {
        // Somewhere inside this ring, if its drive has been lit unseen.
        const spread = Math.max(r + 5, Math.min(0.4 * Math.min(w, h), state.spread * size(state.position, 1)));
        ctx.setLineDash([3, 4]);
        ctx.globalAlpha = opacity * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, spread, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = opacity;
      } else if (source === 'Heat' && ink.heat) {
        ctx.save();
        ctx.strokeStyle = '#ffb048';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const nose = resolved && unit.kind === 'Ship' ? facing(unit) : state.velocity;
      const next = project(state.position.map((n, i) => n + nose[i]) as Vec3);
      ctx.rotate(Math.atan2(next.y - y, next.x - x));
      ctx.setLineDash([]);
      paintMark(ctx, resolved ? unit.model : 'unknown', state.lost ? '#96aabd' : color, width);
    }
    ctx.restore();
    if (locked || active) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      const radius = compact ? r + 4 : Math.max(r + 6, Math.min(overview >= 0.52 ? 86 : 42, pixels * 0.57));
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(x, y, radius, (i * Math.PI) / 2 + 0.24, (i * Math.PI) / 2 + 1.33);
        ctx.stroke();
      }
    }
  }
  function overlap(a: BattleHit, b: BattleHit) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  ctx.font = compact ? '600 10px ui-monospace, monospace' : '600 11px ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const plates = squadronPlates(
    game.contacts,
    centers.map((box) => game.get(box.id)!),
    focus,
  );
  for (const box of centers) {
    if (plates.marks.has(box.id)) continue;
    const unit = game.get(box.id)!;
    const locked = game.lock === unit.id;
    const color = locked ? gold : unit.friendly ? cyan : red;
    const state = at(unit);
    const source = game.tracks.of(unit)?.source;
    // Say how the track is held when it is not a firm return.
    const note = state.lost ? 'EST' : source === 'Heat' && ink.heat ? 'IR' : '';
    const text = plates.text.get(unit.id) ?? unit.name;
    const noteWidth = note ? Math.ceil(ctx.measureText(note).width) + 7 : 0;
    const width = Math.ceil(ctx.measureText(text).width) + (compact ? 8 : 14) + noteWidth;
    const gap = Math.max(box.w / 2 + 3, Math.min(size(unit.position, unit.length) / 2 + 4, overview >= 0.52 ? 90 : 56));
    const x = box.x + box.w / 2,
      y = box.y + box.h / 2;
    // Keep the side, but recalculate its clearance as the hull grows.
    const offsets = [
      [gap, -10],
      [-gap - width, -10],
      [-width / 2, -gap - 20],
      [-width / 2, gap],
      [gap, 10],
      [-gap - width, -30],
      ...(compact
        ? [
            [gap, -30],
            [-gap - width, 10],
            [-width / 2, gap + 20],
            [-width / 2, -gap - 40],
          ]
        : []),
    ];
    place(unit.id, offsets.keys(), (index) => {
      const [dx, dy] = offsets[index];
      const label = { id: box.id, x: Math.round(x + dx), y: Math.round(y + dy), w: width, h: 20 };
      if (
        label.x < 5 ||
        label.x + width > w - 5 ||
        label.y < top ||
        label.y + 20 > bottom ||
        rangeLabels.some((b) => overlap(label, b)) ||
        centers.some((b) => overlap(label, b)) ||
        labels.some((b) => overlap(label, b))
      )
        return false;
      labels.push(label);
      if (compact) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(label.x + width / 2, label.y + 10);
        ctx.strokeStyle = color + '80';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.fillStyle = '#031020de';
      ctx.beginPath();
      ctx.roundRect(label.x, label.y, width, 20, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(text, label.x + (compact ? 4 : 7), label.y + 10);
      if (note) {
        ctx.fillStyle = state.lost ? '#c9d6e4' : '#ffb048';
        ctx.fillText(note, label.x + width - noteWidth - (compact ? 1 : 4), label.y + 10);
      }
      if (!compact && !isRound(unit)) {
        ctx.fillStyle = color;
        ctx.fillRect(label.x + 4, label.y + 19, ((width - 8) * unit.hp) / unit.maxHp, 2);
      }
      return true;
    });
  }
  if (!compact) {
    // Point from the edge of the clear window to what matters beyond it.
    const cx = (safe.left + safe.right) / 2,
      cy = (safe.top + safe.bottom) / 2;
    const halfW = (safe.right - safe.left) / 2 - 18,
      halfH = (safe.bottom - safe.top) / 2 - 18;
    const placed: BattleHit[] = [];
    ctx.font = '600 10px ui-monospace, monospace';
    // Ranges are from the ship in the middle of the picture. On the grid, or
    // with that ship out of the picture herself, they are from the flagship.
    const from = view.fleet || beyond.some((b) => b.unit === focus) ? game.flag : focus;
    for (const { unit, x, y, behind } of beyond) {
      const threat = isRound(unit) && !unit.friendly && game.get(unit.target)?.kind === 'Ship';
      if (!(unit.kind === 'Ship' || unit === focus || unit.id === game.lock || threat)) continue;
      const dx = x - cx,
        dy = y - cy;
      const reach = Math.max(Math.abs(dx) / Math.max(1, halfW), Math.abs(dy) / Math.max(1, halfH));
      // Right behind the eye there is no way to point.
      if (reach <= (behind ? 0.01 : 1) || halfW < 40 || halfH < 40) continue;
      const ex = cx + dx / reach,
        ey = cy + dy / reach;
      const color = unit.id === game.lock ? gold : unit.friendly ? cyan : red;
      const away = Math.hypot(...at(unit).position.map((n, i) => n - at(from).position[i]));
      const text = unit === from ? unit.name : unit.name + ' ' + plotDistance(away, units);
      const width = Math.ceil(ctx.measureText(text).width) + 10;
      const angle = Math.atan2(dy, dx);
      // Step the name inwards by its own extent, clear of the arrowhead.
      const inward = 13 + Math.abs(Math.cos(angle)) * (width / 2) + Math.abs(Math.sin(angle)) * 9;
      const lx = Math.min(safe.right - width - 4, Math.max(safe.left + 4, ex - Math.cos(angle) * inward - width / 2));
      const ly = Math.min(safe.bottom - 22, Math.max(safe.top + 4, ey - Math.sin(angle) * inward - 9));
      const label = { id: unit.id, x: Math.round(lx), y: Math.round(ly), w: width, h: 18 };
      if (placed.some((b) => overlap(label, b)) || labels.some((b) => overlap(label, b))) continue;
      placed.push(label);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-2, 6);
      ctx.lineTo(1, 0);
      ctx.lineTo(-2, -6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#031020c8';
      ctx.beginPath();
      ctx.roundRect(label.x, label.y, width, 18, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(text, label.x + 5, label.y + 9);
    }
    labels.push(...placed);
  }
  ctx.restore();
  return [...labels, ...hits].map((hit) => ({
    ...hit,
    id: 'battle/' + hit.id,
    x: view.left + hit.x + hit.w / 2,
    y: view.top + hit.y + hit.h / 2,
  }));
}
