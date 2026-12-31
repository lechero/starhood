import { approachNames } from '../lib/flight/approach';
import { fleetKey, fleetPositions } from './capitals';
import { labelSlots } from './label-slots';
import { orbit } from './orbit-path';
import { facilityKey, facilityPositions, orbitQuarter } from './facilities';
import type { Exchange } from '../lib/flight/ship-economy';
import { localHub, rescued, trafficClock } from '../lib/flight/ship-traffic';
import {
  drawAssist,
  drawVelocity,
  orbitArc,
  transferDistances,
  transferMilestones,
  type TransferLayers,
} from './ship-transfer';
import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { PD_RANGE } from '../lib/flight/defense';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { subtract } from '../lib/flight/propagator';
import { weaponReach } from '../lib/flight/ranges';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { canPlotContact, rendezvousPath, type MapHit } from './ship-rendezvous';
import { orbitalPort, type DeckStatus } from './ship-ports';
import { berthTrail, flightLegs } from './ship-tracks';
import { screenDirection } from './ship-transit';
import type { ShipStatus } from './ship-session';

export const HULL_RANGE = 400;
export const TACTICAL_MAX = 4 * PULSE_RANGE;
export const rings = [
  { label: 'Sensor pulse', short: 'Pulse', km: PULSE_RANGE, color: '#b8a6ff', dash: [6, 4] },
  { label: 'Missiles', short: 'Missiles', km: MISSILE_RANGE, color: '#ffb46f', dash: [] },
  { label: 'Passive sensors', short: 'Passive', km: QUIET_RANGE, color: '#64ddff', dash: [] },
  { label: 'Quad railguns', short: 'Railguns', km: weaponReach.rail, color: '#ff8287', dash: [4, 4] },
  { label: 'Point defense', short: 'PD', km: PD_RANGE, color: '#74f6c6', dash: [] },
] as const;

export const smooth = (t: number) => t * t * (3 - 2 * t);
export const localWorld = (radiusRatio: number) => smooth(Math.min(1, Math.max(0, (radiusRatio - 0.02) / 0.025)));
export function toward(value: number, goal: number, step: number) {
  return value < goal ? Math.min(value + step, goal) : Math.max(value - step, goal);
}

// A bearing-preserving radial chart. Height above the ecliptic contributes to
// true slant range so the rings agree with sensors and weapons in 3D.
export function tacticalProjection(radius: number, reach: number, angle: number, linear: number, polar = 0) {
  const flatten = Math.cos(polar);
  const point = (bearing: number, r: number) => ({ x: r * Math.sin(bearing), y: -r * Math.cos(bearing) * flatten });
  // Keep the compass and ecliptic bearing fixed. Below the point-defense
  // ring, the same camera closes in until the hull fills most of the dial.
  const detail = smooth(Math.min(1, Math.max(0, Math.log(PD_RANGE / reach) / Math.log(PD_RANGE / HULL_RANGE))));
  const overview = PULSE_RANGE ** (1 - linear) * QUIET_RANGE ** linear;
  const proximity = Math.max(0, Math.min(1, Math.log(overview / reach) / Math.log(overview / PD_RANGE)));
  const marker = 0.24 - 0.08 * linear + (0.08 + 0.08 * linear) * proximity;
  const close = Math.max(0, Math.min(1, Math.log(HULL_RANGE / reach) / Math.log(HULL_RANGE / 8)));
  const wide = smooth(Math.min(1, Math.max(0, Math.log(reach / PULSE_RANGE) / Math.log(4))));
  const tactical = marker + (0.39 - marker) * detail + 0.055 * close - wide * (marker - 0.15);
  const shipSize = Math.max(24, radius * tactical);
  const inner = shipSize / 2 + radius * 0.012;
  const arrow = Math.min(radius * 0.93, inner + radius * 0.14);
  // Keep the near-field magnification through the crossing. As the pilot
  // pulls farther out, open up space for the planetary orbits gradually.
  const beyond = Math.max(0, Math.log(reach / TACTICAL_MAX));
  const base = 500 * Math.exp(beyond * smooth(Math.min(1, beyond / 3)));
  const scale = Math.log1p(reach / base);
  const toPixels = (km: number) => radius * (((1 - linear) * Math.log1p(km / base)) / scale + (linear * km) / reach);
  const project = ([x, y, z]: Vec3) => {
    const km = Math.hypot(x, y, z);
    const r = toPixels(km);
    const bearing = Math.atan2(x, y) + angle;
    const pos = point(bearing, r);
    return { ...pos, bearing, km, r };
  };
  return { radius, reach, angle, polar, flatten, point, toPixels, project, inner, arrow, shipSize };
}

export type Projection = ReturnType<typeof tacticalProjection>;

// Opacities are separate from the camera's blend between physical scales.
// Ship and Vessel keep their combined tactical instrument.
export type ScopeInk = { tactical: number; navigation: number; independent: boolean };
type Point = ReturnType<Projection['project']>;

// Fill the gap between the formation and point defence with actual range
// marks. Linear mode also needs a reference when the rings bunch at centre.
export function rangeGuides(dial: Projection) {
  const { radius, inner, toPixels, reach } = dial;
  const occupied = rings.map((ring) => toPixels(ring.km)).filter((d) => d > inner && d <= radius + 0.5);
  if (occupied.length >= 2 && occupied.some((d) => d > radius * 0.55)) return [];
  const unit = 10 ** Math.floor(Math.log10(reach));
  const result: number[] = [];
  for (const factor of [5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02]) {
    const km = Math.round(factor * unit);
    const d = toPixels(km);
    if (d < inner + 15 || d > radius - 14 || occupied.some((r) => Math.abs(r - d) < 0.17 * radius)) continue;
    result.push(km);
    occupied.push(d);
    if (result.length === 2) break;
  }
  return result;
}

export function dialRadius(width: number, height: number) {
  // Bearings take more space along the horizontal edges than the vertical ones.
  const compact = Math.min(199, width / 2 - 33, height / 2 - 25);
  return Math.max(40, compact, Math.min(width / 2 - 46, height / 2 - 36));
}

export function markerSize(bodyRadius: number, p: Point, radius: number) {
  return Math.min(radius * 0.105, Math.max(Math.min(radius * 0.05, 10), (bodyRadius * p.r) / Math.max(1, p.km)));
}

export function courseTrack(ctx: CanvasRenderingContext2D, status: DeckStatus, dial: Projection) {
  const c = status.course;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, dial.radius, dial.radius * Math.abs(dial.flatten), 0, 0, TAU);
  ctx.moveTo(dial.inner, 0);
  ctx.arc(0, 0, dial.inner, 0, TAU);
  ctx.clip('evenodd');
  ctx.strokeStyle = '#72fac5';
  ctx.lineWidth = 1.8;
  const trail = berthTrail(status);
  if (trail.length) {
    for (let i = 1; i < trail.length; i++) {
      const a = dial.project(subtract(trail[i - 1], trail[0]));
      const b = dial.project(subtract(trail[i], trail[0]));
      ctx.strokeStyle = 'rgba(114,250,197,' + (1 - i / trail.length) + ')';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  if (!c || status.state.elapsed >= c.arrival) {
    ctx.restore();
    return;
  }
  const path = rendezvousPath(status, c);
  ctx.strokeStyle = '#72fac5';
  ctx.beginPath();
  for (let i = 0; i < c.samples.length && c.samples[i].elapsed < status.state.elapsed; i++) {
    const p = dial.project(path.route(i));
    ctx.lineTo(p.x, p.y);
  }
  ctx.lineTo(0, 0);
  ctx.stroke();
  const body = status.bodies.find(({ body }) => body.id === c.target)!;
  const now = dial.project(subtract(body.position, status.state.position));
  ctx.beginPath();
  ctx.moveTo(now.x, now.y);
  for (let i = 0; i < c.samples.length; i++) {
    if (c.samples[i].elapsed <= status.state.elapsed) continue;
    const p = dial.project(path.target(i));
    ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = '#ffca80';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  // Even a long transfer whose first sample falls off the dial has a bearing.
  ctx.moveTo(0, 0);
  for (let i = 0; i < c.samples.length; i++) {
    const sample = c.samples[i];
    if (sample.elapsed <= status.state.elapsed) continue;
    const p = dial.project(path.route(i));
    ctx.lineTo(p.x, p.y);
    if (p.r > dial.radius * 1.1) break;
  }
  ctx.strokeStyle = '#a1edff';
  ctx.lineWidth = 1.6;
  ctx.shadowColor = '#36d1ff';
  ctx.shadowBlur = 6;
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  const berth = dial.project(path.berth);
  const future = dial.project(path.future);
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(future.x, future.y, dial.radius < 200 ? 10 : 14, 0, TAU);
  ctx.fillStyle = '#ffbf6330';
  ctx.fill();
  ctx.strokeStyle = '#ffce88';
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  if (berth.r < dial.radius && berth.r > dial.inner) {
    ctx.beginPath();
    ctx.arc(berth.x, berth.y, 4, 0, TAU);
    ctx.fillStyle = '#ffce88';
    ctx.fill();
    ctx.fillRect(berth.x - 9, berth.y - 2, 4, 4);
    ctx.fillRect(berth.x + 5, berth.y - 2, 4, 4);
  }
  ctx.restore();
  return future;
}

function drawDial(
  ctx: CanvasRenderingContext2D,
  dial: Projection,
  status: DeckStatus,
  guides: number[],
  layers: TransferLayers,
  transfer: number,
) {
  const { radius: r, angle } = dial;
  const { vectors } = layers;
  const small = r < 200;
  const compass: { x: number; y: number; w: number; h: number }[] = [];
  const polar = (a: number, d: number) => {
    const { x, y } = dial.point(a, d);
    return [x, y] as const;
  };
  const line = (a: number, start: number, end: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(...polar(a, start));
    ctx.lineTo(...polar(a, end));
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const arc = (d: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, d, d * Math.abs(dial.flatten), 0, 0, TAU);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = (small ? '10' : '12') + 'px "Geist Mono Variable",monospace';
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#1d91d400');
  wash.addColorStop(0.42, '#15578724');
  wash.addColorStop(0.96, '#23538c12');
  wash.addColorStop(1, '#558feb24');
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * Math.abs(dial.flatten), 0, 0, TAU);
  ctx.fillStyle = wash;
  ctx.fill();
  arc(r + 4, '#86c7ff40');
  for (let i = 0; i < 120; i++) {
    const a = angle + (i * TAU) / 120;
    const major = i % 15 === 0;
    line(a, r + 4, r + (major ? (small ? 8 : 12) : i % 5 === 0 ? 9 : 7), major ? '#b4ddff' : '#8fc5f075');
    if (!major) continue;
    line(a, dial.inner, r, '#88bfe434');
    if (r > 95 && (!small || i % 30 === 0)) {
      ctx.fillStyle = '#bad0e6';
      const d = r + (small ? 18 : 28);
      const b = String(i * 3).padStart(3, '0') + '°';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#06101d';
      const [x, y] = polar(a, d);
      compass.push({ x, y, w: ctx.measureText(b).width, h: small ? 10 : 12 });
      ctx.strokeText(b, x, y);
      ctx.fillText(b, x, y);
      ctx.lineWidth = 1;
    }
  }
  ctx.save();
  ctx.globalAlpha *= Math.abs(2 * transfer - 1);
  ctx.setLineDash([2, 5]);
  for (const km of guides) arc(dial.toPixels(km), '#9cdaf583');
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= 1 - transfer;
  for (const ring of status.watch?.fit.bands ?? (status.merchantFleet ? [] : rings)) {
    const d = dial.toPixels(ring.km);
    if (d > r + 0.5 || d < dial.inner) continue;
    ctx.setLineDash([...ring.dash]);
    ctx.lineWidth = 1.3;
    arc(d, ring.color + 'd4');
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) line(angle + (i * Math.PI) / 2, d - 3, d + 3, ring.color);
  }
  ctx.restore();

  const nose = screenDirection(status.heading, status.motion.pitch, angle, dial.polar);
  const heading = Math.atan2(nose.x, -nose.y);
  if (vectors || Math.hypot(nose.x, nose.y) < 0.04) return { heading, compass };
  ctx.save();
  ctx.rotate(heading);
  ctx.beginPath();
  ctx.moveTo(0, -dial.inner - r * 0.02);
  ctx.lineTo(0, -dial.arrow);
  ctx.strokeStyle = '#def7ffb0';
  ctx.stroke();
  ctx.translate(0, -dial.arrow);
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(0, -4);
  ctx.lineTo(4, 3);
  ctx.strokeStyle = '#def7ff';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
  return { heading, compass };
}

export function scopeContext(canvas: HTMLCanvasElement, ratio: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, (w * ratio) / 2, (h * ratio) / 2);
  ctx.clearRect(-w / 2, -h / 2, w, h);
  return ctx;
}

type Track = {
  body: { id: string; name: string; radiusKm: number; color: string };
  relative: Vec3;
  kind: 'body' | 'moon' | 'station' | 'ship' | 'signal' | 'freighter';
  inspect?: string;
};

type ScopeStatus = ShipStatus & Partial<Pick<DeckStatus, 'orbit' | 'local' | 'watch'>>;

export type ScopeTraffic = { exchange: Exchange; now: number; assigned: boolean };
// Local traffic runs on the exchange clock. The approach is a schematic
// spiral in the current station plane, terminating at the moving pier.
export function trafficTracks(s: DeckStatus, live: ScopeTraffic) {
  const ring = s.orbit;
  const hub = ring && localHub(ring.host.id);
  if (!ring || s.preview) return;
  const sites = facilityPositions(s, ring).filter((p) => (p.port.slot ?? 0) >= 8);
  const ship = subtract(s.state.position, ring.position);
  const tracks: Track[] = [];
  if (!hub) {
    for (const { port, offset } of sites) {
      const id = facilityKey(port);
      tracks.push({
        body: { id, name: port.name, radiusKm: 0, color: '#' + port.color.toString(16).padStart(6, '0') },
        relative: subtract(offset, ship),
        kind: 'station',
        inspect: id,
      });
    }
    return { tracks };
  }
  const rescue = sites.find((p) => p.port.slot === hub.slot)!;
  const pier = sites.find((p) => p.port.slot === hub.slot + 1)!;
  const clear = rescued(live.exchange, hub.port) && !live.assigned;
  const distress = clear ? facilityKey(rescue.port) : 'distress';
  tracks.push({
    body: {
      id: distress,
      name: clear ? hub.rescue : live.assigned ? 'Aid · ' + hub.rescue : 'SOS · ' + hub.rescue,
      radiusKm: 0,
      color: clear || live.assigned ? '#7bffd4' : '#ff9186',
    },
    relative: subtract(rescue.offset, ship),
    kind: clear ? 'station' : 'signal',
    inspect: distress,
  });
  tracks.push({
    body: { id: facilityKey(pier.port), name: hub.pier, radiusKm: 0, color: '#ffca80' },
    relative: subtract(pier.offset, ship),
    kind: 'station',
    inspect: facilityKey(pier.port),
  });
  const { progress } = trafficClock(live.exchange, live.now);
  const tangent = orbitQuarter(ring, pier.offset);
  const approach = (fraction: number) => {
    const remaining = 1 - fraction,
      angle = remaining * 2.35;
    const scale = 1 + 1.6 * remaining;
    const along = scale * Math.cos(angle),
      across = scale * Math.sin(angle);
    return pier.offset.map((n, i) => along * n - across * tangent[i] - ship[i]) as Vec3;
  };
  tracks.push({
    body: { id: 'freighter', name: hub.line, radiusKm: 0, color: '#ffcc7b' },
    relative: approach(progress),
    kind: 'freighter',
    inspect: 'freighter',
  });
  return { tracks, progress, approach };
}

// Keep the same two orbital neighbours when zooming between Tactical
// and Navigation. The occupied berth is tracked in the 3D scene itself.
export function nearestStations(s: ScopeStatus) {
  const ring = s.orbit;
  if (!ring) return [];
  const fromHost = subtract(s.state.position, ring.position);
  return ring.slots
    .map((offset, slot) => {
      const relative = subtract(offset, fromHost);
      return { slot, relative, range: Math.hypot(...relative) };
    })
    .filter((st) => st.slot !== s.local?.port.slot && st.range > 0.001)
    .sort((a, b) => a.range - b.range)
    .slice(0, 2)
    .map((st) => ({ ...st, port: orbitalPort(ring.host.id, st.slot) }));
}

function nearbyTracks(s: ScopeStatus) {
  const tracks: Track[] = s.bodies.map(({ body, position }) => ({
    body,
    relative: subtract(position, s.state.position),
    kind: 'body',
  }));
  const ring = s.orbit;
  if (!ring) return tracks;
  const fromHost = subtract(s.state.position, ring.position);
  for (const moon of ring.moons) {
    // Earth's Moon already has a flight solution and a full-size mesh.
    if (moon.body.id === 'moon') continue;
    tracks.push({ body: moon.body, relative: subtract(moon.relative, fromHost), kind: 'moon' });
  }
  for (const { ship, offset } of fleetPositions(s, ring)) {
    if (s.watch && !s.watch.tracks.has(fleetKey(ship))) continue;
    tracks.push({
      body: { id: fleetKey(ship), name: ship.name, radiusKm: 0, color: '#91ccff' },
      relative: subtract(offset, fromHost),
      kind: 'ship',
      inspect: fleetKey(ship),
    });
  }
  for (const { slot, relative, port } of nearestStations(s)) {
    tracks.push({
      body: { id: 'station-' + slot, name: port.name, radiusKm: 0, color: '#85f2cb' },
      relative,
      kind: 'station',
      inspect: facilityKey(port),
    });
  }
  return tracks;
}

// Visibility is independent of permission to plot. Keep the true slant
// range even when the marker is pinned to the rim or clear of the hull.
export function tacticalContacts(dial: Projection, s: ScopeStatus, distantPorts = false, traffic: Track[] = []) {
  const contacts = nearbyTracks(s)
    .concat(traffic)
    .map(({ body, relative, kind, inspect }) => {
      const p = dial.project(relative);
      const selectable = canPlotContact(s, body.id);
      const id = kind === 'body' && selectable ? body.id : inspect;
      const locked =
        body.id === s.target && ((s.planning && !s.preview) || (!!s.course && s.state.elapsed < s.course.arrival));
      const host = body.id === (s.local?.port.id ?? s.reference);
      const size =
        kind === 'signal'
          ? 10
          : kind === 'freighter'
            ? 8
            : kind === 'station' || kind === 'ship'
              ? 6
              : kind === 'moon'
                ? 5
                : markerSize(body.radiusKm, p, dial.radius);
      const outside = p.km > dial.reach * (1 + 1e-9);
      const visible = !outside && Math.hypot(p.x, p.y) >= dial.inner + size * 0.5;
      const priority = locked
        ? 0
        : kind === 'signal'
          ? 0.5
          : host
            ? 1
            : kind === 'freighter'
              ? 1.5
              : kind === 'body'
                ? 2
                : 3;
      return { body, kind, p, size, id, locked, host, visible, outside, priority };
    })
    .sort((a, b) => a.priority - b.priority || a.p.km - b.p.km);
  let distant = 0;
  return contacts.map((c) => {
    const { p, locked, host, outside, visible } = c;
    const nearby = p.km <= PULSE_RANGE || locked || host;
    const prominent = nearby || (outside && distant++ < (dial.radius < 200 ? 2 : 4));
    const edge = outside && (prominent || distantPorts) ? dial.point(p.bearing, dial.radius) : undefined;
    const inner = !outside && !visible;
    const length = Math.hypot(p.x, p.y);
    const gap = dial.inner + 10;
    const mark =
      edge ?? (inner ? (length > 1e-6 ? { x: (p.x * gap) / length, y: (p.y * gap) / length } : { x: 0, y: -gap }) : p);
    return { ...c, edge, inner, mark, nearby, prominent };
  });
}

// Keep the same bearing, projection and clock as the live ship and course.
// Only the overlays change at the handoff, even on an immediate reversal.
function orbitalGuides(ctx: CanvasRenderingContext2D, dial: Projection, s: DeckStatus) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, dial.radius, dial.radius * Math.abs(dial.flatten), 0, 0, TAU);
  ctx.clip();
  const earth = s.bodies.find((site) => site.body.id === 'earth');
  for (const site of s.bodies) {
    const fix = dial.project(subtract(site.position, s.state.position));
    if (fix.km > dial.reach || fix.r < dial.inner) continue;
    // At lunar range show the full orbit around the moving Earth. The
    // orbital elements are geocentric, so translate before projecting.
    const lunar = site.body.id === 'moon' && earth;
    const offset = lunar && subtract(s.state.position, lunar.position);
    const path = offset ? orbit(site.body, s.jd) : orbitArc(site, s);
    ctx.beginPath();
    for (const v of path) {
      const p = dial.project(offset ? subtract(v, offset) : v);
      ctx.lineTo(p.x, p.y);
    }
    ctx.setLineDash(lunar ? [4, 5] : []);
    ctx.strokeStyle = lunar ? '#93a9d795' : site.body.id === s.target ? '#ffca80ad' : site.body.color + '85';
    ctx.stroke();
  }
  ctx.restore();
}

const contactSlots = labelSlots<[number, number]>();
const rimOffsets = labelSlots<[number, number]>();

function* contactChoices(side: number): Generator<[number, number]> {
  yield [0, 1];
  yield [0, -1];
  for (const dx of [side, -side]) yield [dx, 0];
  for (const dx of [side, -side]) {
    yield [dx, -1];
    yield [dx, 1];
  }
  for (const row of [2, 3]) {
    for (const dx of [0, side, -side]) {
      yield [dx, row];
      yield [dx, -row];
    }
  }
}

export function drawRangeScope(
  ctx: CanvasRenderingContext2D,
  dial: Projection,
  s: DeckStatus,
  overlays: Omit<MapHit, 'id'>[],
  distantPorts: boolean,
  layers: TransferLayers & ScopeInk,
  transfer: number,
  live?: ScopeTraffic,
  followed?: string,
) {
  const { tracks, assist } = layers;
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = (dial.radius < 200 ? '10' : '12') + 'px "Geist Mono Variable",monospace';
  const guides =
    transfer < 0.5
      ? rangeGuides(dial)
      : transferDistances.filter((km) => {
          const d = dial.toPixels(km);
          return d > dial.inner + 16 && d < dial.radius - 14;
        });
  const opacity = ctx.globalAlpha;
  const tactical = opacity * layers.tactical;
  const navigation = opacity * layers.navigation;
  ctx.globalAlpha = tactical;
  const instrument = tactical ? drawDial(ctx, dial, s, guides, layers, transfer) : undefined;
  ctx.globalAlpha = navigation;
  const compass = instrument?.compass ?? [];
  if (tracks && !layers.vectors)
    compass.push(...drawVelocity(ctx, dial, s, { x: 0, y: 0 }, dial.inner, layers.reference));
  if (transfer && tracks) {
    ctx.save();
    ctx.globalAlpha *= transfer;
    orbitalGuides(ctx, dial, s);
    ctx.restore();
  }
  const future = tracks ? courseTrack(ctx, s, dial) : undefined;
  const milestones =
    tracks && s.course && s.state.elapsed < s.course.arrival
      ? transferMilestones(
          ctx,
          (v) => {
            const p = dial.project(v);
            return p.r > dial.radius || Math.hypot(p.x, p.y) < dial.inner + 6 ? null : p;
          },
          s,
          rendezvousPath(s, s.course).route,
        )
      : [];

  const hits: MapHit[] = [];
  const r = dial.radius;
  const small = r < 200;
  const height = small ? 16 : 20;
  const obstacles = [...overlays, ...compass, { x: 0, y: 0, w: 2 * dial.inner, h: 2 * dial.inner }];
  if (instrument)
    obstacles.push({
      x: Math.sin(instrument.heading) * dial.arrow,
      y: -Math.cos(instrument.heading) * dial.arrow,
      w: 10,
      h: 10,
    });
  const badge = (text: string, x: number, y: number, color: string, id?: string, leader?: { x: number; y: number }) => {
    const width = ctx.measureText(text).width + 12;
    if (Math.abs(x) + width / 2 > w / 2 - 2 || Math.abs(y) > h / 2 - 12) return false;
    if (obstacles.some((o) => Math.abs(o.x - x) < (o.w + width) / 2 + 4 && Math.abs(o.y - y) < (o.h + height) / 2 + 2))
      return false;
    obstacles.push({ x, y, w: width, h: height });
    if (id) hits.push({ id, x, y, w: width, h: height });
    if (leader) {
      ctx.beginPath();
      ctx.moveTo(leader.x, leader.y);
      ctx.lineTo(x, y);
      ctx.strokeStyle = '#8edaff70';
      ctx.stroke();
    }
    ctx.fillStyle = id ? '#0a1c2efa' : '#07111ef0';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - height / 2, width, height, 5);
    ctx.fill();
    if (id) {
      ctx.strokeStyle = '#8edaff50';
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    return true;
  };
  ctx.globalAlpha = tactical;
  const lane = tactical && live && transfer < 0.5 ? trafficTracks(s, live) : undefined;
  if (lane?.approach) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * Math.abs(dial.flatten), 0, 0, TAU);
    ctx.moveTo(dial.inner, 0);
    ctx.arc(0, 0, dial.inner, 0, TAU);
    ctx.clip('evenodd');
    ctx.lineWidth = 1.5;
    for (const past of [true, false]) {
      ctx.beginPath();
      const start = past ? Math.max(0, lane.progress - 0.18) : lane.progress;
      const end = past ? lane.progress : 1;
      for (let i = 0; i <= 36; i++) {
        const p = dial.project(lane.approach(start + ((end - start) * i) / 36));
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = past ? '#ffbf6da6' : '#ffcb775c';
      ctx.setLineDash(past ? [] : [3, 5]);
      ctx.stroke();
    }
    ctx.restore();
  }
  // A station or a world belongs to navigation. Ships and live signals
  // stay on Tactical, even with no course selected.
  const contactAlpha = (kind: Track['kind']) =>
    !layers.independent ? opacity : kind === 'body' || kind === 'moon' || kind === 'station' ? navigation : tactical;
  const contacts = tacticalContacts(dial, s, distantPorts, lane?.tracks).filter(
    (c) =>
      (!followed || c.id !== followed) &&
      contactAlpha(c.kind) > 0 &&
      (navigation > 0 || !c.locked) &&
      (transfer < 1 || (c.kind !== 'ship' && c.kind !== 'station')),
  );
  for (const { mark, size, visible, edge, inner } of contacts) {
    if (edge || inner) obstacles.push({ ...mark, w: 16, h: 16 });
    if (visible) obstacles.push({ ...mark, w: 2 * size, h: 2 * size });
  }

  const placeContact = contactSlots(ctx);
  const placeRim = rimOffsets(ctx);
  function labelAt(text: string, p: { x: number; y: number }, offset: number, color: string, id?: string, key = text) {
    const gap = ctx.measureText(text).width / 2 + offset;
    return placeContact(key, contactChoices(p.x > 0 ? -1 : 1), ([side, row]) => {
      const extra = Math.max(0, Math.abs(row) - 1) * (height + 4);
      const y = p.y + Math.sign(row) * (offset + extra);
      // Displaced rows need a leader back to the correct marker at conjunction.
      return badge(text, p.x + side * gap, y, color, id, extra ? p : undefined);
    });
  }
  ctx.globalAlpha = navigation;
  if (future && future.r <= r && future.r > dial.inner) {
    obstacles.push({ x: future.x, y: future.y, w: 24, h: 24 });
    // A passage to a ship ends at no berth: on her, or on a turn on the way.
    const c = s.course;
    const stop = c?.approach ? approachNames[c.approach.kind] : c?.intercept && c.passage ? (c !== flightLegs(s).at(-1) ? 'Turn' : c.passage.name) : undefined;
    const port = c && !stop ? orbitalPort(c.target, c.slot) : undefined;
    const title = stop ?? (port ? (small ? port.name : 'Arrival · ' + port.name) : 'Arrival');
    if (!labelAt(title, future, small ? 23 : 28, '#ffce88')) labelAt('Arrival', future, 23, '#ffce88');
  }
  // Paint markers back to front so a farther object cannot cover the target.
  for (const c of [...contacts].reverse()) {
    const { body, kind, p, mark, size, edge, inner, visible, id, locked, prominent } = c;
    if (!edge && !inner && !visible) continue;
    ctx.globalAlpha = contactAlpha(kind);
    const { x, y } = mark;
    const color = locked ? '#ffc584' : kind !== 'body' && kind !== 'moon' ? body.color : id ? '#89e9ff' : '#b0c5d8';
    const radius = inner || edge ? 7 : size;
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'ship' || kind === 'station') ctx.globalAlpha *= 1 - transfer;
    ctx.lineWidth = 1.5;
    if (edge) {
      ctx.rotate(Math.atan2(x, -y));
      const d = prominent ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(-d, d);
      ctx.lineTo(0, d * 0.6);
      ctx.lineTo(d, d);
      ctx.closePath();
      ctx.strokeStyle = '#041120';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = prominent ? color : '#7a9db7';
      ctx.fill();
    } else if (kind === 'signal') {
      ctx.strokeStyle = color;
      ctx.fillStyle = '#140f19';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(-1.3, -5, 2.6, 6);
      ctx.fillRect(-1.3, 3, 2.6, 2.5);
      for (const a of [0, Math.PI]) {
        ctx.beginPath();
        ctx.arc(0, 0, 13, a - 0.62, a + 0.62);
        ctx.stroke();
      }
    } else if (kind === 'freighter' && lane?.approach) {
      const ahead = dial.project(lane.approach(lane.progress + 0.002));
      ctx.rotate(Math.atan2(ahead.y - p.y, ahead.x - p.x));
      ctx.fillStyle = '#1f180c';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(3, -5);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-7, 5);
      ctx.lineTo(3, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      for (const dx of [-5, -1]) ctx.fillRect(dx, -3, 2.4, 6);
      ctx.fillStyle = '#74eaff';
      ctx.fillRect(-10, -3, 1.8, 6);
    } else if (kind === 'ship') {
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.fillStyle = '#061320';
      ctx.fill();
      ctx.stroke();
    } else if (kind === 'station') {
      ctx.fillStyle = '#061320';
      ctx.strokeStyle = color;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.strokeRect(-3, -3, 6, 6);
      ctx.fillStyle = color;
      for (const side of [-1, 1]) ctx.fillRect(side * 6 - 1.5, -2, 3, 4);
    } else if (inner || kind === 'moon' || p.r >= r * 0.96 || localWorld(body.radiusKm / p.km) > 0) {
      if (!inner && kind === 'body')
        ctx.globalAlpha *= Math.max(
          localWorld(body.radiusKm / p.km),
          smooth(Math.max(0, Math.min(1, (p.r / r - 0.96) / 0.04))),
        );
      if (inner) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(p.x - x, p.y - y);
        ctx.strokeStyle = '#9ec5de80';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, kind === 'moon' ? 5 : 8, 0, TAU);
      ctx.fillStyle = '#061320';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, kind === 'moon' ? 3 : 4.5, 0, TAU);
      ctx.fillStyle = body.color;
      ctx.fill();
    }
    ctx.restore();
    if (locked) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, TAU);
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    if (assist?.body === body.id && visible) drawAssist(ctx, dial, s, assist, mark, radius);
  }
  for (const c of contacts) {
    const { body, kind, p, mark, size, id, locked, visible, edge, inner, nearby, prominent } = c;
    if (!visible && !inner && !edge) continue;
    ctx.globalAlpha = contactAlpha(kind);
    if (transfer >= 0.5 && (kind === 'ship' || kind === 'station')) continue;
    const { x, y } = mark;
    if (id) hits.push({ id, x, y, w: visible ? size * 2 : 16, h: visible ? size * 2 : 16 });
    const color = locked ? '#ffc584' : kind !== 'body' && kind !== 'moon' ? body.color : id ? '#9aeaff' : '#c1d0df';
    if (lane && small && kind === 'ship') continue;
    const name =
      locked && s.destination && (edge || !future || future.r <= dial.inner || future.r > r)
        ? s.destination.port.name
        : small && kind === 'signal'
          ? live?.assigned
            ? 'Aid'
            : 'SOS'
          : body.name;
    const range = formatDistance(p.km / AU_KM);
    if (!edge) {
      const offset = inner ? 23 : size + 17;
      const full = name + '  ' + range;
      if ((!small || inner) && labelAt(full, mark, offset, color, id, body.id)) continue;
      labelAt(name, mark, offset, color, id, body.id);
      continue;
    }
    if (r < 82) continue;
    // The tactical rim carries bearings. Keep long-range transit distances
    // on Navigation unless the pilot requests the full list of ports.
    const distance = nearby || ((distantPorts || transfer >= 0.5) && prominent && !small) ? range : '';
    // Prefer free space outside the compass, then try the inside of the
    // ring. Keep leaders anchored on the real bearing at every camera tilt.
    const stride = height + 10;
    function* rimChoices(half: number): Generator<[number, number]> {
      const limit = w / 2 - half - 4;
      if (limit < 0) return;
      for (const shift of [0, 1, -1, 2, -2, 3, -3]) {
        const a = p.bearing + (shift * stride) / r;
        for (const d of [r + 38, r + 64, r - 22 - half * Math.abs(Math.sin(a)), r + 87]) {
          const pos = dial.point(a, d);
          const lx = Math.max(-limit, Math.min(limit, pos.x));
          const ly = pos.y + (Math.abs(dial.flatten) < 0.35 ? Math.sign(y || 1) * shift * stride : 0);
          yield [lx - x, ly - y];
        }
      }
    }
    // Keep the screen offset when the projected rim collapses through zero.
    const place = (caption: string) =>
      placeRim(body.id, rimChoices(ctx.measureText(caption).width / 2 + 8), ([dx, dy]) =>
        badge(caption, x + dx, y + dy, color, id, edge),
      );
    if (distance && place(name + '  ' + distance)) continue;
    if (!place(name)) labelAt(name, mark, 22, color, id, body.id);
  }
  ctx.globalAlpha = navigation;
  for (const mark of milestones) {
    if (!small || mark.text === 'Flip') labelAt(mark.text, mark, 16, '#9bdeef');
  }
  // Stagger the labels and try alternate bearings as the planets cross them.
  ctx.globalAlpha = tactical;
  if (!tactical || r < 91) return hits;
  const bearings = [-30, 57, -125, 135, 180];
  ctx.save();
  ctx.globalAlpha *= 1 - transfer;
  for (const [i, ring] of (s.watch?.fit.bands ?? (s.merchantFleet ? [] : rings)).entries()) {
    if (transfer === 1) break;
    const d = dial.toPixels(ring.km);
    if (d > r + 0.5 || d < dial.inner) continue;
    // Keep the label clear of the hull on compact displays. Try the short
    // name alone when a nearby world or the heading occupies the full width.
    const distance = Math.max(d, dial.inner + height / 2 + 3);
    const place = (text: string) =>
      [0, 45, -45, 90, -90, 180, 15, -15].some((offset) => {
        const a = ((bearings[i % bearings.length] + offset) * TAU) / 360;
        const pos = dial.point(a, distance);
        return badge(text, pos.x, pos.y, ring.color);
      });
    if (r < 180 || dial.reach > PULSE_RANGE || !place(ring.short + '  ' + ring.km.toLocaleString('en-US') + ' km'))
      place(ring.short);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= Math.abs(2 * transfer - 1);
  for (const km of guides) {
    for (const a of [-0.7, 2.45, 0.7, -2.45]) {
      const pos = dial.point(a, dial.toPixels(km));
      if (badge(formatDistance(km / AU_KM), pos.x, pos.y, '#accce4')) break;
    }
  }
  ctx.restore();
  return hits;
}
