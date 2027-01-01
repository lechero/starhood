import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { subtract } from '../lib/flight/propagator';
import { pickedMark } from './chart-layout';
import { labelSlots } from './label-slots';
import type { DeckStatus } from './ship-ports';
import { canPlotContact, type MapHit } from './ship-rendezvous';
import { nearestStations, type ScopeInk } from './ship-tactical';
import { compassDegrees, motionAt } from './ship-speed';
import { screenDirection } from './ship-transit';

export const bearing = (yaw: number) => String(compassDegrees(yaw)).padStart(3, '0') + '°';

// The dial axes are the XY ecliptic as seen
// from the free orbit camera. Only the labels fan out when bearings coincide.
export function bearingDial(w: number, h: number, azimuth: number, polar: number) {
  const radius = Math.max(52, Math.min(w * 0.395, h * 0.43));
  const flatten = Math.cos(polar);
  function point(yaw: number, r = radius) {
    return { x: r * Math.cos(yaw - azimuth), y: -r * Math.sin(yaw - azimuth) * flatten };
  }
  return { point, radius };
}

export function navigationContacts(s: DeckStatus) {
  const open = s.planning && !s.preview;
  const bodies = s.bodies.map(({ body, position }) => ({
    id: body.id,
    name: body.name,
    color: body.color,
    planet: body.kind === 'planet',
    position,
  }));
  bodies.push({ id: 'sun', name: 'Sun', color: '#ffc76e', planet: false, position: [0, 0, 0] });
  return bodies
    .map((b) => {
      const target = b.id === s.target && !!s.course && (open || (s.preview || s.phase) !== 'arrived');
      const lock = target ? s.destination : null;
      const [x, y, z] = subtract(lock?.position ?? b.position, s.state.position);
      const selectable = canPlotContact(s, b.id);
      return {
        ...b,
        selectable,
        target,
        yaw: Math.atan2(y, x),
        elevation: Math.atan2(z, Math.hypot(x, y)),
        range: Math.hypot(x, y, z),
        priority: target ? 0 : b.id === (s.local?.port.id ?? s.reference) ? 1 : b.id === 'sun' ? 2 : 3,
      };
    })
    .sort((a, b) => a.priority - b.priority || a.range - b.range);
}

// Keep distant destinations on the Navigation scope. The close instrument
// carries the plotted course, worlds within missile range and two neighbouring stations.
export function proximityContacts(s: DeckStatus, includeReference = false) {
  const worlds = navigationContacts(s).filter(
    (b) => b.target || (includeReference && b.priority === 1) || (b.id !== 'sun' && b.range <= MISSILE_RANGE),
  );
  const ports = nearestStations(s).map(({ port, relative, range }) => ({
    id: 'station-' + port.slot,
    name: port.name,
    color: '#7affcc',
    target: false,
    selectable: false,
    yaw: Math.atan2(relative[1], relative[0]),
    range,
  }));
  return [...ports, ...worlds];
}

// Two marks closer than this on the dial would share one place on it.
const APART = TAU / 45;
const between = (a: number, b: number) => Math.abs(a - b - TAU * Math.round((a - b) / TAU));

// In open space no fleet is near enough to take a bearing on, so the worlds
// have the dial: both ends of the voyage, the Sun, any world within missile
// range, and as many of the nearest planets as there is room for. A planet
// that would sit on another mark is left out. `flag` is Aurora's own status
// while another ship is followed. She is marked then, and never on her own dial.
export function openContacts(s: DeckStatus, planets: number, flag?: DeckStatus) {
  const all = navigationContacts(s);
  const { course } = flag ?? s;
  const ends = [course?.target, course?.origin];
  const kept = all
    .filter((b) => b.priority < 3 || ends.includes(b.id) || b.range <= MISSILE_RANGE)
    .map((b) => ({ ...b, minor: false }));
  let room = planets;
  for (const b of all) {
    if (!room) break;
    if (!b.planet || kept.some((other) => other.id === b.id || between(b.yaw, other.yaw) < APART)) continue;
    kept.push({ ...b, minor: true });
    room--;
  }
  if (!flag) return kept;
  const [x, y, z] = subtract(flag.state.position, s.state.position);
  const aurora = { id: 'flagship', name: s.shipName ?? 'Aurora', color: flagGold, target: false, selectable: true, minor: false };
  return [{ ...aurora, yaw: Math.atan2(y, x), range: Math.hypot(x, y, z) }, ...kept];
}

export type ProximityMark = {
  id?: string;
  x: number;
  y: number;
  name: string;
  distance: string;
  station: boolean;
  orbital?: {
    opacity: number;
    picked: boolean;
    size: number;
    color: string;
    fix: Point;
    /** Marked by a sign of its own, where no hull is drawn. */
    glyph?: 'station' | 'world' | 'star' | 'own';
    /** She lies under the level of the plot: the line up to it is broken. */
    below?: boolean;
  };
};

type Point = { x: number; y: number };
const silver = '#dbd7d0',
  gold = '#ffc584',
  mint = '#7affcc',
  flagGold = '#ffdb91';

type TrackSlot = [angle: number, extra: number];
const trackSlots = labelSlots<TrackSlot>();
type BearingSlot = [scale: number, row: number, turn?: number];
const bearingSlots = labelSlots<BearingSlot>();

function* trackChoices(angle: number, last?: TrackSlot): Generator<TrackSlot> {
  // When a marker moves under a label, first try a small step around it.
  if (last)
    for (const step of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) yield [last[0] + (step * Math.PI) / 36, last[1]];
  // Longer leaders can clear a panel or another callsign at the screen edge.
  for (const extra of [0, 40, 80])
    for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) yield [angle + (step * Math.PI) / 6, extra];
}

// Outside the dial, near its mark or farther out.
function* bearingChoices(side: number): Generator<BearingSlot> {
  for (const row of [0, 1, -1, 2, -2, 3, -3])
    for (const scale of [1.19, 1.36, 1.52, 1.75, 2]) yield [scale, side * row];
}

// In open space there are many worlds to name, so the room inside the dial is
// used too. One that has to be named can go round the dial, clear of whatever
// covers its mark. A `minor` one goes without a name sooner than on a long leader.
function* openChoices(side: number, minor: boolean): Generator<BearingSlot> {
  for (const row of [0, 1, -1]) for (const scale of [1.19, 1.36, 1.52]) yield [scale, side * row];
  for (const row of [0, 1, -1, 2, -2]) for (const scale of [0.78, 0.62]) yield [scale, side * row];
  for (const row of [2, -2]) for (const scale of [1.19, 1.36, 1.52]) yield [scale, side * row];
  if (minor) return;
  for (let step = 1; step <= 6; step++)
    for (const turn of [step, -step])
      for (const row of [0, 1, -1, 2, -2])
        for (const scale of [1.19, 1.36, 0.78]) yield [scale, side * row, (turn * TAU) / 24];
}

/** What stands for a thing that has no hull of its own on the plot. */
function drawGlyph(ctx: CanvasRenderingContext2D, glyph: 'station' | 'world' | 'star' | 'own', { x, y }: Point, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (glyph === 'station') {
    // A hub between two wings, as the stations are marked on the rim.
    ctx.rect(-3.5, -3.5, 7, 7);
    for (const side of [-1, 1]) ctx.rect(side * 7 - 2, -2.5, 4, 5);
    ctx.fill();
  } else if (glyph === 'world' || glyph === 'star') {
    // A world has its own globe in there, in the scene under the ink.
    if (glyph === 'star') {
      ctx.arc(0, 0, size * 0.6, 0, TAU);
      ctx.fill();
      ctx.beginPath();
    }
    ctx.arc(0, 0, size, 0, TAU);
    ctx.stroke();
  } else {
    for (const [dx, dy] of [[0, -size * 0.85], [size * 0.75, size * 0.7], [0, size * 0.3], [-size * 0.75, size * 0.7]])
      ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawProximity(
  ctx: CanvasRenderingContext2D,
  s: DeckStatus,
  azimuth: number,
  polar: number,
  overlays: Omit<MapHit, 'id'>[],
  labels: boolean,
  tracks: ProximityMark[],
  vectors: boolean,
  // `open` in open space: the ink of the worlds, and Aurora while another ship is followed.
  // `plot` while the contacts stand where they are, within the rim: the room her own hull takes in the
  // middle, and what the plot marks itself and so has no bearing on the rim.
  layers: ScopeInk & {
    tracks: boolean;
    open?: { ink: number; flag?: DeckStatus };
    plot?: { core: number; shows: (id: string) => boolean };
  },
  hullRadius = 0,
  reserved?: Omit<MapHit, 'id'>[],
) {
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  const { point, radius: r } = bearingDial(w, h, azimuth, polar);
  const compact = w < 620 || h < 400;
  const line = (from: Point, to: Point, color: string, width = 1) => {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const dot = (at: Point, size: number, color: string) => {
    ctx.beginPath();
    ctx.arc(at.x, at.y, size, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const text = (value: string, p: Point, color: string, size = 11) => {
    ctx.font = '500 ' + size + 'px "Geist Mono Variable",monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, p.x, p.y);
  };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#07080b';
  ctx.shadowBlur = 4;
  const opacity = ctx.globalAlpha;
  const tactical = opacity * layers.tactical;
  const navigation = opacity * layers.navigation;
  // The unlayered flight decks retain the original combined instrument.
  const combined = !layers.independent;
  const bearingAlpha = combined ? opacity : navigation;
  if (tactical) {
    // Split front and rear arcs so depth remains legible even near edge-on.
    for (const [offset, color, weight] of [
      [-7, '#ccc9c242', 1],
      [0, '#d2cfc8ad', 1.4],
      [6, '#dedbd336', 1],
    ] as const) {
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        for (let j = 0; j <= 96; j++) {
          const p = point(azimuth + Math.PI * (i + j / 96), r + offset);
          ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.globalAlpha = tactical * (i ? 0.98 : 0.56);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = tactical;
    ctx.shadowBlur = 0;
    for (let i = 0; i < 120; i++) {
      const angle = (i * TAU) / 120;
      const major = i % 15 === 0;
      line(
        point(angle, r - 6),
        point(angle, r + (major ? 10 : i % 5 === 0 ? 5 : 0)),
        major ? '#f1f0eb' : '#d1cec780',
        major ? 1.5 : 1,
      );
      if (major) line(point(angle, r * 0.68), point(angle, r - 10), '#d3d0c844');
    }
    if (!vectors) {
      const nose = screenDirection(s.heading, s.motion.pitch, azimuth, polar);
      const bow = { x: r * nose.x, y: r * nose.y };
      line({ x: bow.x * 0.28, y: bow.y * 0.28 }, bow, silver, 1.8);
      const a = Math.atan2(bow.y, bow.x);
      for (const sign of [-1, 1])
        line(bow, { x: bow.x - 10 * Math.cos(a + 0.48 * sign), y: bow.y - 10 * Math.sin(a + 0.48 * sign) }, silver, 2);
    }
  }
  ctx.globalAlpha = bearingAlpha;
  if (!vectors && bearingAlpha && (combined || layers.tracks)) {
    const v = motionAt(s, s.motion.trackFrame).velocity;
    if (Math.hypot(...v) >= 1e-6) {
      const track = screenDirection(Math.atan2(v[1], v[0]), Math.atan2(v[2], Math.hypot(v[0], v[1])), azimuth, polar);
      const along = (f: number) => ({ x: track.x * r * f, y: track.y * r * f });
      ctx.setLineDash([4, 4]);
      line(along(0.19), along(0.93), mint);
      ctx.setLineDash([]);
      dot(along(0.93), 4, mint);
    }
  }
  const hits: MapHit[] = [];
  const { open, plot } = layers;
  const contactAlpha = open ? opacity * open.ink : bearingAlpha;
  const bearings = open
    ? contactAlpha
      ? openContacts(s, compact ? 2 : 5, open.flag)
      : []
    : navigation
      ? proximityContacts(s, !combined)
      : combined
        ? proximityContacts(s).filter((c) => !c.target)
        : [];
  const contacts = plot ? bearings.filter((c) => !plot.shows(c.id)) : bearings;
  ctx.globalAlpha = tactical;
  const busy: Omit<MapHit, 'id'>[] = [
    ...overlays,
    ...tracks.map((t) => {
      const d = t.orbital ? t.orbital.size * 1.2 + 4 : 18;
      return { x: t.x, y: t.y, w: d, h: d };
    }),
    plot ? { x: 0, y: 0, w: plot.core, h: plot.core * 0.7 } : { x: 0, y: 0, w: r * 0.77, h: r * 0.59 },
    ...contacts.map((c) => ({ ...point(c.yaw), w: c.target ? 21 : 10, h: c.target ? 21 : 10 })),
  ];
  const legal = (b: MapHit) =>
    Math.abs(b.x) + b.w / 2 < w / 2 - 5 &&
    Math.abs(b.y) + b.h / 2 < h / 2 - 6 &&
    !busy.some((p) => Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 5 && Math.abs(p.y - b.y) < (p.h + b.h) / 2 + 5);
  // The anchors are the projected 3D meshes, including the station arm.
  // Place the leader ends in free space around the moving formation.
  const placeTrack = trackSlots(ctx);
  const fleetFont = '550 ' + (compact ? 11 : 12) + 'px "Geist Variable",sans-serif';
  const callouts: { box: MapHit; title: string; distance: string; color: string; alpha: number; fleet: boolean }[] = [];
  for (const mark of tracks) {
    const { x, y, name, distance, station, orbital } = mark;
    if (Math.abs(x) > w / 2 || Math.abs(y) > h / 2) continue;
    const alpha = orbital?.opacity ?? 1;
    ctx.globalAlpha = tactical * alpha;
    const hit = orbital ? Math.max(36, orbital.size + 6) : 14;
    if (mark.id && alpha > 0.5) hits.push({ id: mark.id, x, y, w: hit, h: hit });
    const color = orbital?.color ?? (station ? mint : silver);
    const radial = Math.hypot(x, y);
    const covered = radial < hullRadius;
    const size = orbital ? orbital.size * 0.58 : covered ? hullRadius - radial : station ? 10 : 6;
    if (orbital) {
      const dx = orbital.fix.x - x,
        dy = orbital.fix.y - y;
      const gap = Math.hypot(dx, dy);
      if (gap > size + 3) {
        if (orbital.below) ctx.setLineDash([3, 3]);
        line(orbital.fix, { x: x + (dx * size) / gap, y: y + (dy * size) / gap }, color + '85');
        ctx.setLineDash([]);
        dot(orbital.fix, 1.6, color);
      }
      // Clear any dial ticks behind the model on the WebGL canvas.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, size - 1, 0, TAU);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
      if (orbital.glyph) drawGlyph(ctx, orbital.glyph, mark, size, color);
      else {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TAU);
        ctx.strokeStyle = '#07080baa';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      if (orbital.picked) pickedMark(ctx, mark, size + 5);
    } else if (!covered)
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          const corner = { x: x + size * dx, y: y + size * dy };
          line(corner, { x: x + size * dx * 0.42, y: corner.y }, color, 1.3);
          line(corner, { x: corner.x, y: y + size * dy * 0.42 }, color, 1.3);
        }
    if (!labels) continue;
    const title = compact ? name.replace('Eagle Alpha ', 'Eagle A').replace('Eagle Bravo ', 'Eagle B') : name;
    if (orbital) ctx.font = fleetFont;
    const nameWidth = orbital ? Math.ceil(ctx.measureText(title).width) : title.length * 7;
    // At the camera pivot even subpixel noise can reverse atan2. Start
    // above-right there, then keep the leader direction relative to the mesh.
    const angle = radial < 12 ? -Math.PI / 4 : Math.atan2(y, x);
    const choices = (last?: TrackSlot) => trackChoices(angle, last);
    // Keep a short, pickable name when two lines won't clear the dock.
    const place = (range: string) => {
      const width = Math.max(nameWidth, range.length * (orbital ? 6.2 : 7)) + 12;
      const height = range ? 32 : 20;
      const xLimit = w / 2 - width / 2 - 7;
      return placeTrack(mark.id ?? name, choices, ([a, extra]) => {
        const d = orbital
          ? size + 8 + (Math.abs(Math.cos(a)) * width) / 2 + (Math.abs(Math.sin(a)) * height) / 2 + extra
          : Math.max(74, r * 0.63 + 32 - radial) + extra;
        const box = {
          id: name,
          x: Math.max(-xLimit, Math.min(xLimit, x + Math.cos(a) * d)),
          y: y + Math.sin(a) * d,
          w: width,
          h: height,
        };
        if (!legal(box)) return false;
        if (mark.id && alpha > 0.5) hits.push({ ...box, id: mark.id });
        busy.push(box);
        const dir = Math.atan2(box.y - y, box.x - x);
        line({ x: x + Math.cos(dir) * size, y: y + Math.sin(dir) * size }, box, color + '93');
        callouts.push({ box, title, distance: range, color, alpha, fleet: !!orbital });
        return true;
      });
    };
    if (!place(distance) && orbital) place('');
  }
  const placeBearing = bearingSlots(ctx);
  function place(id: string, yaw: number, width: number, height: number, minor: boolean) {
    // At the horizon the ring collapses into a line. Keep the true
    // anchors on it and use leader lines to separate the text.
    const mark = point(yaw);
    const limit = w / 2 - 9 - width / 2;
    const side = mark.y < 0 ? -1 : 1;
    return placeBearing(id, open ? openChoices(side, minor) : bearingChoices(side), ([scale, row, turn = 0]) => {
      const at = point(yaw + turn);
      const x = Math.max(-limit, Math.min(limit, at.x * scale));
      const y = at.y * scale + row * (height + 8);
      const box = { id, x, y, w: width, h: height };
      if (!legal(box)) return;
      busy.push(box);
      return box;
    });
  }
  const captions: { label: MapHit; name: string; tint: string; details: boolean; target: boolean; range: number }[] =
    [];
  ctx.globalAlpha = contactAlpha;
  // Paint the marks back to front, so the first of two on one bearing is on top.
  for (const { id, color, target, yaw } of contacts.toReversed()) {
    const mark = point(yaw);
    dot(mark, target ? 11 : 7, '#0f1015ec');
    if (id.startsWith('station-')) {
      ctx.fillStyle = mint;
      ctx.fillRect(mark.x - 3, mark.y - 3, 6, 6);
      for (const sign of [-1, 1]) ctx.fillRect(mark.x + sign * 6 - 1.5, mark.y - 2, 3, 4);
    } else dot(mark, target ? 7 : 4.5, color);
    if (target) {
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, 10, 0, TAU);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      line(point(yaw, 0.38 * r), point(yaw, r - 12), gold);
    }
  }
  for (const { id, name, color, target, selectable, yaw, range, ...contact } of contacts) {
    const mark = point(yaw);
    const station = id.startsWith('station-');
    const tint = station ? mint : target ? gold : id === 'flagship' ? color : selectable ? silver : '#babcbf';
    if (selectable) hits.push({ id, ...mark, w: 18, h: 18 });
    if (!labels) continue;
    const minor = 'minor' in contact && contact.minor === true;
    const roomy = ((target || station || open) && h > 290) || (!compact && r > 240);
    const full = roomy ? place(id, yaw, 94, 37, minor) : undefined;
    const label = full ?? place(id, yaw, Math.max(46, name.length * 7 + 14), 23, minor);
    if (!label) continue;
    line(mark, label, tint + '99');
    captions.push({ label, name, tint, details: !!full, target, range });
    if (selectable) hits.push(label);
  }
  // Draw all leader lines first, so crowded bearings cannot cross the text.
  for (const { box, title, distance, color, alpha, fleet } of callouts) {
    ctx.globalAlpha = tactical * alpha;
    ctx.beginPath();
    ctx.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 5);
    ctx.fillStyle = '#0e1014fa';
    ctx.fill();
    if (fleet) {
      ctx.font = fleetFont;
      ctx.fillStyle = color;
      ctx.fillText(title, box.x, box.y - (distance ? 6 : 0));
    } else text(title, { x: box.x, y: box.y - 6 }, color, compact ? 10 : 11);
    if (distance) text(distance, { x: box.x, y: box.y + 7 }, '#ceccc7', 10);
  }
  ctx.globalAlpha = contactAlpha;
  for (const { label, name, tint, details, target, range } of captions) {
    ctx.beginPath();
    ctx.roundRect(label.x - label.w / 2, label.y - label.h / 2, label.w, label.h, 6);
    ctx.fillStyle = target ? '#271f16f5' : '#0e0f13e8';
    ctx.fill();
    ctx.strokeStyle = tint + (target ? 'cc' : '46');
    ctx.lineWidth = 1;
    ctx.stroke();
    text(name, { x: label.x, y: label.y - (details ? 7 : 0) }, tint, compact ? 11 : 12);
    if (details) text(formatDistance(range / AU_KM), { x: label.x, y: label.y + 8 }, '#dcdbd8', 10);
  }
  if (reserved) reserved.push(...busy);
  if (!tactical) {
    ctx.restore();
    return hits;
  }
  ctx.shadowColor = '#050608';
  ctx.shadowBlur = 5;
  ctx.globalAlpha = tactical;
  for (let i = 0; i < 8; i++) {
    const yaw = (i * TAU) / 8;
    const p = { id: 'tick', ...point(yaw, r + 22), w: 34, h: 12 };
    if (legal(p)) text(bearing(yaw), p, '#dbd9d4', 10);
  }
  ctx.restore();
  return hits;
}
