import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { ENGINES, GROUND_ELEVATION, QUIET_RANGE, tacticalReach } from '../lib/flight/ranges';
import { ADMIRAL_THEATER } from './admiral-zoom';
import { markSize, paintMark, type Mark } from './battle-art';
import type { Course } from './battle-course';
import { pathAt, salvo, type Path } from './battle-outlook';
import type { TrackLayers } from './battle-tracks';
import { batteryFor } from './battle-loadout';
import { flightSeconds, type Shell } from './battle-weapons';
import { gravity } from './aurora/flight-physics';
import { sitesOn } from './ground-sites';
import { labelSlots } from './label-slots';
import type { Ring } from './admiral-mark';
import type { localFrame } from './ship-local';
import type { MapHit } from './ship-rendezvous';
import { chartDepth } from './ship-solar';
import { rings } from './ship-tactical';
import { clock, facing, isRound, plotDistance, ratedG, type Unit, type VesselBattle } from './vessel-battle';
import type { BattleLayer } from './vessel-battle-view';

// A fight on the orbital chart, at the chart's own scale: where everybody is
// about the world, what the world hides, where the courses lead and when the
// rounds arrive. Nothing here is moved or enlarged to make it fit.
type Frame = ReturnType<typeof localFrame>;
type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;

const cyan = '#74eaff',
  red = '#ff897c',
  gold = '#ffd282',
  green = '#9df7b6';
const slots = labelSlots<number>();
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3) => a.map((x) => x / Math.max(1e-12, size(a))) as Vec3;
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The nearest a slug can be fired from at a ship of this length and thrust
 * before she has time to move half of herself out of the way, in km. */
export const dodgeRange = (length: number, g: number, speed = ENGINES.rail.speed) =>
  g > 0 ? (speed * Math.sqrt(length / (g * gravity))) : Infinity;

// The battle picks up Vigil before the voyage has published its first
// escort fix. Draw her hull, hit target and battery at that same live fix.
export function battleEscort(game: VesselBattle) {
  const escort = game.units.find(u => u.friendly && u.model === 'vigil' && u.name === 'Vigil');
  if (!escort || game.intercept) return;
  const { space, origin } = game;
  return {
    escortFix: space.state(escort, origin),
    escortHost: space.about(escort.position, origin).host ?? 'sun',
    escortDeltaV: escort.deltaV,
  };
}

export function fittedRings(battery = batteryFor('aurora'), ship?: Unit) {
  const { gun, tubes } = battery;
  const set: (Ring & { label: string; shell?: Shell })[] = [rings[0], rings[2]];
  const loaded = (shell: Shell) => !ship?.rack || ship.rack.ammo[shell] > 0;
  if (loaded('Missiles')) set.push({ ...rings[1], km: tacticalReach.missile, shell: 'Missiles' });
  if (tubes && loaded('Torpedoes')) set.push({
    short: 'Torpedoes', label: 'Torpedoes', km: tacticalReach.torpedo, color: '#ffc890', dash: [8, 4], shell: 'Torpedoes',
  });
  if (loaded('Drones')) set.push({
    short: 'Drones', label: 'Strike drones', km: tacticalReach.drone, color: '#e5acf9', dash: [3, 5], shell: 'Drones',
  });
  if (gun.km && ship?.rack?.guns !== 0) set.push({
    ...rings[3], label: gun.label, short: gun.label, km: gun.km, shell: 'Slugs',
  });
  if (ship?.rack?.guns !== 0) set.push(rings[4]);
  return set;
}

export function battleRings(game: VesselBattle): Ring[] {
  const ship = game.shooters[0] ?? game.flag;
  const battery = game.battery(ship);
  const target = game.get(game.lock);
  const known = target && !target.friendly && game.tracks.known(target) ? target : undefined;
  const line = dodgeRange(known?.length ?? 700, known ? ratedG(known) : 0.95, battery.gun.speed);
  const set: Ring[] = fittedRings(battery, ship).map(ring => {
    const { shell } = ring;
    const speed = shell === 'Slugs' ? 1000 * battery.gun.speed : undefined;
    const seconds = shell && flightSeconds(shell, [1000 * ring.km, 0, 0], [0, 0, 0], undefined, speed);
    return { ...ring, note: seconds ? clock(seconds) : undefined };
  });
  if (line < game.reach(ship, 'Slugs') / 1000) set.push({ short: 'No dodge', km: line, color: gold, dash: [2, 3] });
  return set;
}

/** Flagship-centred chart. Only measured tracks count, never the distance
 * back to the planet or a contact the sensors have yet to pick up. */
export function overviewReach(game: VesselBattle) {
  let km = 1.5 * ADMIRAL_THEATER;
  for (const unit of game.contacts) {
    if (!unit.hp || !game.tracks.holds(unit)) continue;
    const fix = unit.friendly ? unit : game.tracks.estimate(unit);
    km = Math.max(km, 1.28 * size(minus(fix.position, game.flag.position)) / 1000);
  }
  return stepped(km);
}

/** Km from the middle of the chart that take in every known ship, or nothing
 * while they are all close enough for the flight scene. `wide` says that the
 * chart is the view now, so that a pass along the limit does not flick. */
export function battleReach(game: VesselBattle, stations: number, wide = false) {
  const { space, origin, flag } = game;
  const ships = game.contacts.filter((u) => u.kind === 'Ship' && u.hp);
  // All from the flagship's own world, also a raider that another one holds.
  const { at: here } = space.about(flag.position, origin);
  const at = (u: Unit) => plus(here, space.thrustOut(minus((u.friendly ? u : game.tracks.estimate(u)).position, flag.position)));
  let near = 0;
  let out = size(here);
  for (const ship of ships) {
    const p = at(ship);
    near = Math.max(near, size(minus(p, here)));
    out = Math.max(out, size(p));
  }
  const foes = ships.some((u) => !u.friendly);
  if (foes && near <= ADMIRAL_THEATER * (wide ? 0.8 : 1)) return 0;
  // Until something has been found, the whole orbit is what there is to watch.
  if (!foes) return Math.max(stations, stepped(1.05 * out));
  // During a stern chase the camera follows the flagship between the
  // world and the pursuers. Leave both ends of that line in the frame.
  if (game.start === 'Pursuit') return stepped(Math.max(1.13 * size(here), 1.4 * near));
  if (near > stations / 3) return Math.max(stations, stepped(Math.max(1.1 * out, 1.32 * near)));
  return stepped(Math.max(2 * ADMIRAL_THEATER, 1.3 * near));
}
// In steps of a sixth, so that the stop holds still while the ships move.
const stepped = (span: number) => Math.exp(Math.ceil(Math.log(span) / 0.16) * 0.16);

/** Whether a chart is close enough to tell a raider from the flagship. The
 * stations of a small world run together long before a fight there does. */
export function tellsApart(frame: Pick<Frame, 'resolved' | 'radius' | 'reach'>, game: VesselBattle) {
  if (frame.resolved) return true;
  const { flag, targets, tracks } = game;
  const ranges = targets.map((u) => size(minus(tracks.estimate(u).position, flag.position)) / 1000);
  return (Math.max(0, ...ranges) * frame.radius) / frame.reach > 24;
}

/** The outline of what a world hides from a point, on the chart. */
export function shadowOutline(from: Vec3, radius: number, far: number, project: (p: Vec3) => Point): Point[] {
  const d = size(from);
  if (d <= radius * 1.001) return [];
  const axis = from.map((x) => -x / d) as Vec3;
  const u = unit(cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(axis, u);
  // The line of sight just touches the globe on this circle, and then opens out.
  const along = (d * d - radius * radius) / d;
  const slope = radius / Math.sqrt(d * d - radius * radius);
  const points: Point[] = [];
  for (const s of [along, Math.max(along * 1.05, far)])
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40;
      const side = plus(u.map((x) => x * Math.cos(a)) as Vec3, v, Math.sin(a));
      points.push(project(plus(plus(from, axis, s), side, s * slope)));
    }
  return hull(points);
}
function hull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Km a site's radar cone is wide at this distance from the world's centre. */
export function coneAt(radius: number, distance: number) {
  const rise = (GROUND_ELEVATION * Math.PI) / 180;
  if (distance <= radius) return 0;
  return Math.acos((radius / distance) * Math.cos(rise)) - rise;
}

/** What is said of a contact beside its mark. */
export function plateText(game: VesselBattle, contact: Unit, units?: BattleLayer['units'], sources = true) {
  const { flag, tracks } = game;
  if (contact.recon) {
    const link = tracks.linkedEyes.has(contact.id) ? contact.posture === 'radar' ? 'Radar' : 'Passive' : 'Link lost';
    return [contact.name, contact.recon.order + ' · ' + link];
  }
  if (contact.friendly) return [contact.name];
  const fix = tracks.estimate(contact);
  const line = minus(fix.position, flag.position);
  const range = size(line);
  const drift = minus(fix.velocity, flag.velocity);
  const closing = -(line[0] * drift[0] + line[1] * drift[1] + line[2] * drift[2]) / Math.max(1, range);
  const track = tracks.of(contact)!;
  const held = tracks.stage(contact, range);
  const stage = fix.lost ? 'Lost ' + clock(fix.age) + ' ago' : held;
  // A direction alone says nothing of how fast she is coming.
  const rate = held === 'Bearing' || Math.abs(closing) < 50 ? '' : (closing > 0 ? ' · closing ' : ' · opening ') + (Math.abs(closing) / 1000).toFixed(1) + ' km/s';
  const by = typeof track.by === 'number' ? game.get(track.by)?.name : track.by;
  const source = sources && !fix.lost ? ' · ' + track.source + (by ? ' · ' + by : '') : '';
  return [contact.name, plotDistance(range, units) + rate, stage + source + (track.error > 5000 ? ' · ±' + plotDistance(fix.spread, units) : '')];
}

/** Where the marks of the ships will be, so that the name of a ring can keep off them. */
export function contactBoxes(frame: Frame, game: VesselBattle): Box[] {
  const { space, origin, flag } = game;
  const centre = space.world(frame.id, space.elapsed).position;
  return game.contacts
    .filter((u) => u.kind === 'Ship' && u.hp && u !== flag)
    .map((u) => {
      const { position } = u.friendly ? u : game.tracks.estimate(u);
      const at = minus(space.state({ position, velocity: flag.velocity }, origin).position, centre);
      return { ...frame.project(at), w: 30, h: 30 };
    });
}

export function drawBattleLayer(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  { game, focus, control, aside, highlight, units }: BattleLayer,
  tracks: TrackLayers,
  blocked: Box[] = [],
  /** Names of stations and the like. A contact would rather not cover them. */
  names: Box[] = [],
  /** Controls over the chart. A contact behind one is pointed to instead. */
  controls: Box[] = [],
): MapHit[] {
  const { space, origin, flag } = game;
  const hits: MapHit[] = [];
  const centre = space.world(frame.id, space.elapsed).position;
  const about = (position: Vec3) => minus(space.state({ position, velocity: flag.velocity }, origin).position, centre);
  const { project } = frame;
  const own = about(flag.position);
  const radius = space.sightRadius(frame.id);
  // A chart of some other world has no room for this fight.
  if (size(own) > 60 * Math.max(frame.ring.radius, radius)) return hits;
  const perKm = frame.radius / frame.reach;
  const here = project(own);
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const { centre: middle } = frame.view;
  const inside = (p: Point, w = 0, h = 0) =>
    p.x - middle.x > frame.clear.left + w / 2 &&
    p.x - middle.x < frame.clear.right - w / 2 &&
    p.y - middle.y > frame.clear.top + h / 2 &&
    p.y - middle.y < frame.clear.bottom - h / 2;
  const covered = (p: Point) =>
    controls.some((b) => Math.abs(b.x - p.x) < b.w / 2 + 10 && Math.abs(b.y - p.y) < b.h / 2 + 10);
  const near = (p: Point, gap: number) =>
    Math.abs(p.x - middle.x) < width / 2 + gap && Math.abs(p.y - middle.y) < height / 2 + gap;
  const opacity = ctx.globalAlpha;
  const marks: Box[] = [...blocked, { ...frame.ship, w: frame.size * 1.3, h: frame.size * 1.3 }];
  // The ships are marked last. Until then the labels keep off those places.
  const fleet = contactBoxes(frame, game).map((b) => ({ ...b, w: 18, h: 18 }));
  // The globe too, while it is small enough to go round.
  const globe = 1.7 * radius * perKm;
  if (globe < Math.min(width, height) / 3) fleet.push({ ...project([0, 0, 0]), w: globe, h: globe });
  const place = slots(ctx);
  const line = (points: Point[], ink: string, wide = 1.4, dash: number[] = []) => {
    if (points.length < 2) return;
    ctx.strokeStyle = ink;
    ctx.lineWidth = wide;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const write = (id: number, at: Point, text: string[], ink: string, gap: number, taken: Box[], icon?: Mark) => {
    ctx.font = '600 11px "Geist Mono Variable",ui-monospace,monospace';
    const inset = icon ? 24 : 0;
    const w = Math.max(...text.map((t, i) => ctx.measureText(t).width * (i ? 0.9 : 1) + (i ? 0 : inset))) + 14;
    const h = 6 + 13 * text.length;
    return place(id, [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6], (slot) => {
      const side = slot > 0 ? 1 : -1;
      const drop = [0, 0, -1, 1, -2, 2, -3][Math.abs(slot)];
      const p = { x: at.x + side * (w / 2 + gap), y: at.y + drop * (h * 0.75 + 6) };
      const box = { ...p, w, h };
      if (!inside(p, w, h)) return false;
      if (taken.some((b) => Math.abs(b.x - p.x) < (b.w + w) / 2 + 2 && Math.abs(b.y - p.y) < (b.h + h) / 2 + 2)) return false;
      marks.push(box);
      ctx.fillStyle = '#041120e6';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h / 2, w, h, 4);
      ctx.fill();
      ctx.textAlign = side > 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      // The ships of a formation can share one pixel at orbital scale.
      // Keep each silhouette on its own clickable plate as well.
      if (icon) {
        ctx.save();
        ctx.translate(p.x - side * (w / 2 - 16), p.y - h / 2 + 9.5);
        ctx.scale(side, 1);
        paintMark(ctx, icon, ink, 19);
        ctx.restore();
      }
      text.forEach((t, i) => {
        ctx.font = (i ? '500 10px' : '600 11px') + ' "Geist Mono Variable",ui-monospace,monospace';
        ctx.fillStyle = i ? '#c5d8e8' : ink;
        ctx.fillText(t, p.x - side * (w / 2 - 7 - (i ? 0 : inset)), p.y - h / 2 + 9.5 + 13 * i);
      });
      return box;
    });
  };
  // A label says less before it covers anything: first a ship not yet marked
  // or the globe, then a name on the chart below.
  const plate = (id: number, at: Point, text: string[], ink: string, gap = 10, less: string[][] = [], icon?: Mark) => {
    for (const taken of [[...names, ...fleet], names, []])
      for (const t of [text, ...less]) {
        const box = write(id, at, t, ink, gap, [...marks, ...taken], icon);
        if (box) return box;
      }
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const { host } = space.about(flag.position, origin);
  const local = host === frame.id && !aside;
  // The range for a frigate, projected in the same plane as the courses.
  // Clip each observer independently. An escort can see into our shadow.
  if (tracks.coverage && !aside) {
    const drawn: { p: Point; km: number }[] = [];
    for (const eye of game.units) {
      if (!eye.friendly || !eye.hp || (eye.kind !== 'Ship' && !eye.recon) || !game.tracks.linkedEyes.has(eye.id)) continue;
      const at = about(eye.position);
      const p = project(at);
      const { radar, passive } = game.tracks.coverage(eye);
      const km = radar || passive * QUIET_RANGE;
      if (km * perKm < 7 || drawn.some(d => d.km === km && Math.hypot(p.x - d.p.x, p.y - d.p.y) < 3)) continue;
      drawn.push({ p, km });
      const color = radar ? '#79f3bd' : '#74dfff';
      ctx.save();
      const mask = shadowOutline(at, radius, size(at) + 2.6 * frame.reach + km, project);
      if (mask.length) {
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        ctx.moveTo(mask[0].x, mask[0].y);
        for (const q of mask) ctx.lineTo(q.x, q.y);
        ctx.closePath();
        ctx.clip('evenodd');
      }
      const edge = Array.from({ length: 97 }, (_, i) =>
        project([at[0] + km * Math.cos(i * TAU / 96), at[1] + km * Math.sin(i * TAU / 96), at[2]]));
      line(edge, color + (eye.recon ? 'c0' : '78'), 1.2, [2, 5]);
      if (eye.recon || radar) {
        ctx.fillStyle = color + '0a';
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // ── What the world hides from the flagship ──
  if (local) {
    const outline = shadowOutline(own, radius, 2.6 * frame.reach + size(own), project);
    if (outline.length) {
      const fade = ctx.createRadialGradient(here.x, here.y, 0, here.x, here.y, 2.2 * frame.reach * perKm);
      fade.addColorStop(0, '#ff9f7a2e');
      fade.addColorStop(1, '#ff9f7a0a');
      ctx.beginPath();
      for (const p of outline) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fillStyle = fade;
      ctx.fill();
      ctx.strokeStyle = '#ffb59c4d';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      const text = 'FLAGSHIP SHADOW · ' + space.world(frame.id, space.elapsed).body.name.toUpperCase();
      ctx.font = '600 9px "Geist Mono Variable",ui-monospace,monospace';
      const w = ctx.measureText(text).width + 8;
      // Clear of the limb, however small the world is drawn.
      const out = radius + (w / 2 + 10) / perKm;
      const behind = project(own.map((x) => (-x / size(own)) * out) as Vec3);
      const box = { ...behind, w, h: 14 };
      if (radius * perKm > 14 && inside(behind, w, 14) && ![...marks, ...fleet, ...names].some((b) => Math.abs(b.x - box.x) < (b.w + w) / 2 && Math.abs(b.y - box.y) < (b.h + 14) / 2)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffc3ad9e';
        ctx.fillText(text, behind.x, behind.y);
        marks.push(box);
      }
    }
  }

  if (local && game.start === 'Pursuit') {
    const world = space.world(host, space.elapsed);
    const center = project([0, 0, 0]);
    const gap = radius * perKm + 7;
    if (inside(center, gap, gap)) {
      marks.push({ ...center, w: globe, h: globe });
      const v = minus(space.state(flag, origin).velocity, world.velocity);
      const closing = -unit(own).reduce((sum, axis, i) => sum + axis * v[i], 0);
      const rate = Math.abs(closing) < 0.01 ? '' :
        (closing > 0 ? ' · inbound ' : ' · outbound ') + Math.abs(closing).toFixed(2) + ' km/s';
      plate(-2000, center, [world.body.name, plotDistance(1000 * size(own), units) + rate], cyan, gap, [[world.body.name]]);
    }
  }

  // ── Radars on the ground ──
  if (local && sitesOn(host).length) {
    const away = chartDepth(frame.angle, frame.polar);
    const targets = game.targets;
    const target = game.get(game.lock);
    const events = game.outlook.events.filter((e) => e.kind === 'pass');
    const deep = size(target && !target.friendly && game.tracks.known(target) ? about(game.tracks.estimate(target).position) : own);
    for (const watch of game.tracks.ground) {
      const at = about(watch.position);
      const up = unit(at);
      const sees = targets.some((t) => game.tracks.of(t)?.sites?.includes(watch.id));
      const p = project(at);
      const back = away(at) > 0;
      ctx.globalAlpha = opacity * (back ? 0.4 : 1);
      if (radius * perKm > 9) {
        // The sky it sees, out to where the contact is.
        const reach = Math.min(deep, 45_000);
        const wide = coneAt(size(at), reach);
        const u = unit(cross(up, Math.abs(up[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
        const v = cross(up, u);
        const rim = Array.from({ length: 40 }, (_, i) => {
          const a = (i * TAU) / 40;
          const out = plus(u.map((x) => x * Math.cos(a)) as Vec3, v, Math.sin(a));
          return project(plus(up.map((x) => x * reach * Math.cos(wide)) as Vec3, out, reach * Math.sin(wide)));
        });
        ctx.beginPath();
        for (const q of hull([p, ...rim])) ctx.lineTo(q.x, q.y);
        ctx.closePath();
        ctx.fillStyle = sees ? '#9df7b61c' : '#9df7b60a';
        ctx.fill();
        ctx.strokeStyle = sees ? '#9df7b699' : '#9df7b633';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (!near(p, 8)) continue;
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 5);
      ctx.lineTo(p.x + 4.5, p.y + 3.5);
      ctx.lineTo(p.x - 4.5, p.y + 3.5);
      ctx.fill();
      if (radius * perKm < 26) continue;
      const next = events.find((e) => e.text.startsWith(watch.id + ' '));
      const text = sees
        ? 'Tracking' + (next ? ' · ' + clock(next.time - game.now) + ' left' : '')
        : next
          ? 'Sees her in ' + clock(next.time - game.now)
          : '';
      if (!back || sees) plate(-1000 - sitesOn(host).findIndex((s) => s.name === watch.id), p, text ? [watch.id, text] : [watch.id], green, 8);
    }
    ctx.globalAlpha = opacity;
  }

  // ── Where everybody goes from here ──
  const contacts = aside ? game.contacts.filter((u) => !u.friendly || isRound(u)) : game.contacts;
  const ships = contacts.filter((u) => (u.kind === 'Ship' || u.recon) && u.hp);
  const target = game.get(game.lock);
  const identity = (u: Unit): Mark => u.friendly || game.tracks.solves(u, 'rail') ? u.model : 'unknown';
  const mark = (p: Point, model: Mark, ink: string, pixels: number, angle: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    paintMark(ctx, model, ink, pixels);
    ctx.restore();
  };
  if (tracks.history)
    for (const ship of ships) {
      const log = game.tracks.of(ship)?.log ?? [];
      const past = log.filter((m) => m.host === frame.id).map((m) => project(m.at));
      line(past, ship.friendly ? '#74eaff59' : '#ff897c66', 1.2);
    }
  // The burns of a course in gold, and the place and time it ends.
  const route = (id: number, path: Path, course: Course, points: Point[], times: number[], text: string) => {
    for (const burn of course.burns) {
      const [from, to] = [burn.from / 60, burn.to / 60];
      line(
        points.filter((_, i) => times[i] >= from - 0.5 && times[i] <= to + 0.5),
        gold,
        2.6,
      );
    }
    const end = pathAt(path, course.arrive);
    if (!end || course.arrive <= game.now) return;
    const p = project(end);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, TAU);
    ctx.moveTo(p.x - 9, p.y);
    ctx.lineTo(p.x + 9, p.y);
    ctx.moveTo(p.x, p.y - 9);
    ctx.lineTo(p.x, p.y + 9);
    ctx.stroke();
    plate(id, p, [text, clock(course.arrive - game.now)], gold, 13);
  };
  // An order that has only been priced. It goes in place of the course in hand.
  const drafts = new Set<number>();
  for (const { id, name, course } of control?.draft ?? []) {
    const ship = game.get(id);
    if (!ship) continue;
    const path = game.outlook.draft(ship, course);
    if (path.host !== frame.id) continue;
    drafts.add(id);
    const ahead = path.points.filter((_, i) => path.times[i] <= course.arrive + 1).map(project);
    line(ahead, gold + 'b0', 1.4, [6, 4]);
    route(-ship.id, path, course, ahead, path.times, (name ?? ship.name) + ' would arrive');
  }
  if (tracks.forecast)
    for (const ship of ships) {
      if (!(ship === flag || ship === focus || ship === target || ship.course || !ship.friendly)) continue;
      const path = game.outlook.path(ship);
      if (path.host !== frame.id) continue;
      const ink = ship.friendly ? cyan : red;
      // One turn round the world is enough to see where it leads.
      const ahead: Point[] = [project(pathAt(path, game.now) ?? about(ship.position))];
      const times = [game.now];
      let swept = 0;
      let last: Vec3 | undefined;
      path.times.forEach((time, i) => {
        if (time <= game.now) return;
        const p = path.points[i];
        if (last) {
          const [a, b] = [unit(last), unit(p)];
          swept += Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
        }
        last = p;
        if (swept > 0.97 * TAU && !ship.course) return;
        ahead.push(project(p));
        times.push(time);
      });
      line(ahead, ink + (ship === target || ship === focus || ship === flag ? 'c8' : '80'), 1.4, [2, 5]);
      // An hour at a time, and the burns in gold.
      ctx.fillStyle = ink;
      for (let i = 1; i < ahead.length; i++)
        if (Math.floor(times[i] / 3600) !== Math.floor(times[i - 1] / 3600)) {
          ctx.beginPath();
          ctx.arc(ahead[i].x, ahead[i].y, 2, 0, TAU);
          ctx.fill();
        }
      const course = ship.friendly ? ship.course : undefined;
      if (course && !drafts.has(ship.id)) route(-ship.id, path, course, ahead, times, ship.name + ' arrives');
    }

  // ── Rounds in the air, a salvo at a time ──
  const pointer = (id: string, p: Point, ink: string) => {
    // Off the chart or behind the controls: which way, and how far.
    const way = Math.atan2(p.y - here.y, p.x - here.x);
    const { left, right, top, bottom } = frame.clear;
    const [dx, dy] = [Math.cos(way), Math.sin(way)];
    const from = { x: here.x - middle.x, y: here.y - middle.y };
    const steps = [dx > 0 ? (right - 16 - from.x) / dx : (left + 16 - from.x) / dx, dy > 0 ? (bottom - 16 - from.y) / dy : (top + 16 - from.y) / dy];
    let reach = Math.min(Math.hypot(p.x - here.x, p.y - here.y), ...steps.filter((n) => n > 0));
    if (!Number.isFinite(reach)) return;
    while (reach > 24 && covered({ x: here.x + dx * reach, y: here.y + dy * reach })) reach -= 4;
    const q = { x: here.x + dx * reach, y: here.y + dy * reach };
    ctx.fillStyle = ink;
    ctx.beginPath();
    for (const [r, a] of [[8, 0], [6, 2.4], [6, -2.4]]) ctx.lineTo(q.x + r * Math.cos(way + a), q.y + r * Math.sin(way + a));
    ctx.fill();
    hits.push({ id, ...q, w: 30, h: 30 });
    return q;
  };
  // Draw trajectories underneath hulls. Allocate the ships their names
  // before spending the remaining label space on ammunition.
  const labels: { round: Unit; at: Point; ink: string; label: string; to: string }[] = [];
  const flights = game.outlook.salvos(contacts);
  for (const { rounds, prey, due, lead: round } of flights) {
    const ink = round.friendly ? cyan : '#ffba68';
    const at = rounds.map((r) => project(about((r.friendly ? r : game.tracks.estimate(r)).position)));
    const lead = at[rounds.indexOf(round)];
    const path = Number.isFinite(due) && prey.kind === 'Ship' ? game.outlook.path(prey) : undefined;
    const end = path?.host === frame.id ? pathAt(path, due) : undefined;
    const goal = end ? project(end) : project(about((prey.friendly ? prey : game.tracks.estimate(prey)).position));
    line([lead, goal], ink + 'bd', 1.4, [3, 4]);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of [-1, 1]) {
      ctx.moveTo(goal.x - 4, goal.y - 4 * d);
      ctx.lineTo(goal.x + 4, goal.y + 4 * d);
    }
    ctx.stroke();
    const drawn: Point[] = [];
    at.forEach((p, i) => {
      const picked = focus === rounds[i] || highlight?.includes(rounds[i].id);
      hits.push({ id: 'battle/' + rounds[i].id, ...p, w: 20, h: 20 });
      if (!near(p, 0) || covered(p)) return;
      // At overview scale a tight stream shares a glyph. Zooming in
      // separates the marks naturally, and every round keeps its hit area.
      if (!picked && drawn.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 12)) return;
      drawn.push(p);
      const pixels = markSize(round.kind, frame.reach, picked);
      mark(p, identity(rounds[i]), ink, pixels, Math.atan2(goal.y - p.y, goal.x - p.x));
    });
    const guided = !round.friendly && round.kind !== 'Slug';
    const tracked = rounds.some(u => u === focus || highlight?.includes(u.id));
    if (round.kind === 'Slug' && flights.length > 3 && !tracked) continue;
    const visible = near(lead, 0) && !covered(lead);
    const anchor = visible ? lead : guided || tracked ? pointer('battle/' + round.id, lead, ink) : undefined;
    if (!anchor) continue;
    const label = salvo(round.kind, rounds.length) + (Number.isFinite(due) ? ' · ' + clock(due - game.now) : '');
    labels.push({ round, at: anchor, ink, label, to: '→ ' + prey.name });
  }

  // ── Who is where ──
  const crowd = new Set(frame.fleet.map((p) => p.ship.name));
  const guard = game.scenario?.openingTarget;
  const rank = (ship: Unit) => ship === target ? 0 : ship.name === guard ? 1 : ship.friendly ? 3 : 2;
  for (const contact of [...ships].sort((a, b) => rank(a) - rank(b))) {
    const fix = contact.friendly ? undefined : game.tracks.estimate(contact);
    const at = about((fix ?? contact).position);
    const p = project(at);
    const id = 'battle/' + contact.id;
    const away = plotDistance(size(minus((fix ?? contact).position, flag.position)), units);
    const selected = game.commands.selected.has(contact.id);
    if (selected) {
      const r = contact === flag ? Math.max(14, frame.size * 0.62) : 16;
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        const corner = { x: p.x + r * dx, y: p.y + r * dy };
        line([{ ...corner, x: corner.x - dx * 7 }, corner, { ...corner, y: corner.y - dy * 7 }], '#8affcb', 1.7);
      }
    }
    if (contact === flag) {
      hits.push({ id, ...p, w: 30, h: 30 });
      continue;
    }
    const protectedShip = contact.friendly && contact.name === guard;
    const ink = protectedShip ? '#ffdb84' : contact.recon ? '#8affcb' :
      contact.friendly ? cyan : fix?.lost ? '#92a7bb' : identity(contact) === 'unknown' ? gold : red;
    if (fix) {
      // How far out the plot may be. A direction gives a long thin shape, and
      // a radar gives next to none.
      const track = game.tracks.of(contact)!;
      const by = typeof track.by === 'number' ? game.get(track.by) : undefined;
      const watcher = by ? about(by.position) : own;
      const way = unit(minus(at, watcher));
      const spread = fix.spread / 1000;
      const [a, b] = [project(plus(at, way, -spread)), project(plus(at, way, spread))];
      const long = Math.hypot(b.x - a.x, b.y - a.y) / 2;
      const stage = game.tracks.stage(contact, size(minus(fix.position, flag.position)));
      if (stage === 'Bearing') line([project(watcher), b], '#ff897c70', 1.2, [6, 5]);
      if (long > 7) {
        ctx.globalAlpha = opacity * Math.min(1, 160 / long);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, long, fix.lost ? long : Math.max(5, long * 0.24), Math.atan2(b.y - a.y, b.x - a.x), 0, TAU);
        ctx.fillStyle = '#ff897c14';
        ctx.fill();
        ctx.strokeStyle = '#ff897ca0';
        ctx.lineWidth = 1;
        ctx.setLineDash(fix.lost ? [2, 5] : [4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = opacity;
      }
    }
    if (!near(p, 0) || covered(p)) {
      const q = pointer(id, p, ink);
      if (!q) continue;
      const box = plate(contact.id, q, [contact.name, away], ink, 12, [[contact.name + ' ' + away]], identity(contact));
      if (box) hits.push({ id, ...box });
      continue;
    }
    const alerted = !!highlight?.includes(contact.id);
    const picked = selected || alerted || contact === target || contact === focus;
    if (alerted) line([here, p], '#ff9a7db0', 1.4, [6, 5]);
    const model = identity(contact);
    const pixels = markSize(contact.kind, frame.reach, picked);
    const rim = Math.max(13, pixels / 2 + 4);
    ctx.lineWidth = picked ? 2 : 1.5;
    ctx.strokeStyle = ink;
    if (contact.friendly && crowd.has(contact.name)) {
      // Her 3D hull is on the chart already. A ring says she is in this fight.
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, TAU);
      ctx.stroke();
    } else {
      const bow = model === 'unknown' ? p : project(plus(at, space.thrustOut(facing(contact)), 1000));
      mark(p, model, fix?.lost ? '#92a7bb' : ink, pixels, Math.atan2(bow.y - p.y, bow.x - p.x));
    }
    if (picked) {
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, rim, i * (TAU / 4) + 0.35, i * (TAU / 4) + 1.22);
        ctx.stroke();
      }
    }
    const side = Math.max(18, pixels);
    marks.push({ ...p, w: side, h: side });
    hits.push({ id, ...p, w: Math.max(30, side), h: Math.max(30, side) });
    if (!protectedShip && contact.friendly && crowd.has(contact.name) && !(selected && size(minus(at, own)) * perKm < frame.size)) continue;
    // A small chart with its own ink on it has room for who and how far.
    const brief = !picked && !contact.recon && (aside || ships.length > 6) && Math.min(width, height) < 520;
    // Between salvos and rings there may be no room for all of that. A raider
    // still gets her name and range.
    const less = contact.friendly ? [] : [[contact.name, away], [contact.name + ' ' + away], [contact.name]];
    const text = protectedShip ? [contact.name, 'Protect · ' + Math.ceil(100 * contact.hp / contact.maxHp) + '%']
      : brief ? [contact.name, away] : plateText(game, contact, units, tracks.sources !== false);
    // A close escort can be underneath the magnified flagship. Place the
    // clickable label beyond her silhouette, with a leader to the true fix.
    const close = Math.hypot(p.x - here.x, p.y - here.y) < frame.size;
    const gap = close ? frame.size * 0.85 : picked ? rim + 4 : side / 2 + 2;
    const box = plate(contact.id, p, text, ink, gap, protectedShip ? [[contact.name]] : less, model);
    if (box && (close || protectedShip || Math.abs(box.y - p.y) > box.h / 2)) {
      line([p, { x: box.x + Math.sign(p.x - box.x) * box.w / 2, y: box.y }], ink + 'b0', 1, [2, 3]);
    }
    if (box) hits.push({ id, ...box });
  }
  for (const { round, at, ink, label, to } of labels.sort((a, b) => Number(a.round.friendly) - Number(b.round.friendly))) {
    const box = plate(100_000 + round.id, at, [label, to], ink, 10, [[label]]);
    if (box) hits.push({ id: 'battle/' + round.id, ...box });
  }
  // A flight shares a plate only while its members occupy the same
  // patch of sky. Each pilot keeps an individual hit target.
  const groups: { craft: Unit; p: Point; count: number; ink: string; side: number }[] = [];
  for (const craft of contacts) {
    if (craft.kind !== 'Fighter' && craft.kind !== 'Shuttle') continue;
    if (craft.deck?.mechanical) continue;
    const fix = craft.friendly ? craft : game.tracks.estimate(craft);
    const p = project(about(fix.position));
    if (!near(p, 0)) continue;
    const ink = craft.friendly ? cyan : red;
    const picked = craft === focus || highlight?.includes(craft.id);
    const pixels = markSize(craft.kind, frame.reach, picked);
    const aboard = craft.friendly && Math.hypot(p.x - here.x, p.y - here.y) < frame.size * 0.6;
    const side = Math.max(20, pixels);
    if (!aboard) hits.push({ id: 'battle/' + craft.id, ...p, w: side, h: side });
    const nearby = groups.find(g => craft.friendly === g.craft.friendly && craft.kind === g.craft.kind &&
      Math.hypot(g.p.x - p.x, g.p.y - p.y) < 30);
    if (nearby) {
      nearby.count++;
      if (picked) Object.assign(nearby, { p, craft, side });
    } else groups.push({ craft, p, count: 1, ink, side });
  }
  for (const { craft, p, count, ink, side } of groups) {
    const fix = craft.friendly ? craft : game.tracks.estimate(craft);
    if (!craft.friendly || Math.hypot(p.x - here.x, p.y - here.y) >= frame.size * 0.6) {
      const next = project(plus(about(fix.position), space.thrustOut(fix.velocity)));
      mark(p, identity(craft), ink, side, Math.atan2(next.y - p.y, next.x - p.x));
    }
    if (tracks.forecast && game.tracks.holds(craft)) {
      const drift = minus(fix.velocity, flag.velocity);
      const vector = project(about(plus(fix.position, drift, 30)));
      line([p, vector], ink + 'ba', 1.3, [3, 3]);
    }
    const label = count > 1 ? count + ' ' + craft.kind.toLowerCase() + 's' : craft.name;
    const gap = Math.hypot(p.x - here.x, p.y - here.y) < frame.size ? frame.size * 0.8 : side / 2 + 2;
    const box = plate(craft.id, p, [label], ink, gap, [], identity(craft));
    if (box) hits.push({ id: 'battle/' + craft.id, ...box });
  }
  ctx.restore();
  return hits;
}
