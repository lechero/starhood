// The working traffic on the charts: a glyph for each ship, the run she has
// left to fly, a short wake, and a name that says what she is doing.
import { type Report, sensorTag } from '../lib/flight/orbit-sensors';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { stageSaid, type CraftKind, type Sighting, type Stage } from '../lib/vessel/traffic';
import { kindForce, kindInk, stageRank, type Harbour } from './harbour';

type Point = { x: number; y: number };

// What the orbital chart lends: its projection and its label plates.
export interface HarbourTools {
  report?(ship: Sighting, offset: Vec3): Report | undefined;
  host: string;
  project(v: Vec3): Point;
  /** Whether the chart's world is in front of a place. What lies there is drawn thin. */
  behind?(v: Vec3): boolean;
  onChart(p: Point, gap: number): boolean;
  reserve?(p: Point): boolean;
  path(points: Vec3[], color: string, weight?: number, dash?: number[]): void;
  // True when the name found room.
  label(
    p: Point,
    text: string,
    color: string,
    gap: number,
    key: string,
    tag?: { text: string; color: string },
  ): boolean;
  // The ring is drawn, with its stations. Otherwise only deep-space runs show.
  resolved: boolean;
  // Close enough to name every ship, the ones alongside too.
  close: boolean;
  ringKm: number;
  // The ships of the fleet this chart draws from their hulls' own models, by
  // runner: the marker's size and the ship's colour. One of them gets no
  // glyph, a track in her colour and a name clear of her marker, and a ship
  // of the fleet that is not among them is not drawn at all.
  // `own` marks the ship the chart follows: her run is drawn, and the chart
  // names her itself.
  hulls?: Map<string, { size: number; color: string; own?: boolean }>;
}

const stageInk: Record<Stage, string> = {
  docking: '#70ffcb',
  'lining-up': '#70ffcb',
  undocking: '#ffc078',
  departing: '#ffc078',
  approaching: '#dad6cf',
  'en-route': '#cccbc6',
  patrol: '#7dffcf',
  escorting: '#7dffcf',
  holding: '#7dffcf',
  working: '#ffe27a',
  berthed: '#a0a2a7',
};
// A wake is this long on any chart, however long the run.
const wakePixels = 46;
// How much of its ink a craft keeps with the world in front of it.
const BEHIND = 0.45;
// A cutter on her beat and a raider on the prowl.
const watched = (kind: Sighting['kind']) => !!kindForce[kind];

// The last of a track before the ship, newest point last, cut to a wake's length.
function wake(ctx: CanvasRenderingContext2D, points: Point[], color: string) {
  ctx.beginPath();
  let left = wakePixels;
  for (let i = points.length - 1; i >= 0 && left > 0; i--) {
    const p = points[i];
    const before = points[i - 1];
    if (i === points.length - 1) ctx.moveTo(p.x, p.y);
    if (!before) break;
    const step = Math.hypot(before.x - p.x, before.y - p.y);
    const share = Math.min(1, left / (step || 1));
    ctx.lineTo(p.x + (before.x - p.x) * share, p.y + (before.y - p.y) * share);
    left -= step;
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = color + 'c8';
  ctx.stroke();
  ctx.lineWidth = 1;
}

// One ship, nose along +x. A pair flies as two chevrons.
function hull(ctx: CanvasRenderingContext2D, kind: CraftKind, count: number) {
  ctx.beginPath();
  if (kind === 'freighter') {
    ctx.moveTo(8, 0);
    ctx.lineTo(4, -3.6);
    ctx.lineTo(-7, -3.6);
    ctx.lineTo(-7, 3.6);
    ctx.lineTo(4, 3.6);
  } else if (kind === 'courier') {
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -3);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 3);
  } else if (kind === 'tug') {
    ctx.rect(-3, -3, 6, 6);
  } else if (kind === 'shuttle') {
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -3.6);
    ctx.lineTo(-2.4, 0);
    ctx.lineTo(-4, 3.6);
  } else if (kind === 'police') {
    // A cutter: a sharp bow on a square stern, with a notch for her boat bay.
    ctx.moveTo(8, 0);
    ctx.lineTo(1, -3.4);
    ctx.lineTo(-6, -3.4);
    ctx.lineTo(-6, -1.2);
    ctx.lineTo(-3.5, -1.2);
    ctx.lineTo(-3.5, 1.2);
    ctx.lineTo(-6, 1.2);
    ctx.lineTo(-6, 3.4);
    ctx.lineTo(1, 3.4);
  } else if (kind === 'capital') {
    // A ship of the fleet, where a chart has no room for her model: a long hull.
    ctx.moveTo(10, 0);
    ctx.lineTo(4, -3);
    ctx.lineTo(-8, -3);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-8, 3);
    ctx.lineTo(4, 3);
  } else if (kind === 'pirate') {
    // A raider: a barbed head, swept wider than any honest ship.
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5.2);
    ctx.lineTo(-1.5, -1.4);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-1.5, 1.4);
    ctx.lineTo(-6, 5.2);
  } else {
    for (let i = 0; i < Math.max(1, count); i++) {
      const y = (i - (count - 1) / 2) * 7,
        x = -Math.abs(i - (count - 1) / 2) * 3;
      ctx.moveTo(x + 5, y);
      ctx.lineTo(x - 4, y - 3);
      ctx.lineTo(x - 2, y);
      ctx.lineTo(x - 4, y + 3);
      ctx.closePath();
    }
  }
  ctx.closePath();
}

export function drawCraft(
  ctx: CanvasRenderingContext2D,
  seen: Pick<Sighting, 'kind' | 'count' | 'stage'>,
  p: Point,
  heading: number,
  scale = 1,
) {
  const color = kindInk[seen.kind];
  ctx.save();
  ctx.translate(p.x, p.y);
  if (seen.stage === 'berthed' && seen.kind !== 'capital') {
    // Alongside she is a pip on the station's rim.
    ctx.beginPath();
    ctx.arc(0, 0, 2.3 * scale, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  hull(ctx, seen.kind, seen.count);
  ctx.fillStyle = '#101216';
  ctx.fill();
  ctx.lineWidth = 3 / scale;
  ctx.strokeStyle = '#101216';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

interface Contact {
  report?: Report;
  seen: Sighting;
  p: Point;
  heading: number;
  legs?: ReturnType<Harbour['legs']>;
  deep: boolean;
  // The world of the chart is in front of her.
  behind: boolean;
  // Her marker, when the chart draws her from her hull's model.
  hulled?: { size: number; color: string; own?: boolean };
}

// Where a chart of one world puts every ship it can see: where she is. A call
// is fought out within a few km of the berth, so she stands on her station's
// own mark there and her name says what she is doing.
function contacts(harbour: Harbour, tools: HarbourTools): Contact[] {
  const { host, project } = tools;
  const list: Contact[] = [];
  for (const seen of harbour.sightings) {
    if (seen.host !== host && !seen.between?.includes(host)) continue;
    const hulled = tools.hulls?.get(seen.id);
    if (tools.hulls && seen.hull && !hulled) continue;
    const offset = harbour.from(seen, host);
    const report = tools.report?.(seen, offset);
    if (tools.report && !report) continue;
    const deep = Math.hypot(...offset) > 2.4 * tools.ringKm;
    if (!hulled && !tools.resolved && !deep) continue;
    const p = project(offset);
    let heading = 0;
    const legs = harbour.legs(seen, host);
    if (legs) {
      const [a, b] = legs.heading.map(project);
      heading = Math.atan2(b.y - a.y, b.x - a.x);
    } else if (seen.kind === 'capital') {
      // On station she keeps her orbit, and heads along it.
      const [a, b] = harbour.making(seen, host).map(project);
      heading = Math.atan2(b.y - a.y, b.x - a.x);
    } else if (seen.host === host) {
      // On a call she heads for the berth, or away from it.
      const berth = project(seen.anchor.offset);
      const inward = Math.atan2(berth.y - p.y, berth.x - p.x);
      heading =
        seen.stage === 'departing'
          ? inward + Math.PI
          : seen.stage === 'holding' || seen.stage === 'working'
            ? inward + Math.PI / 2
            : inward;
    }
    list.push({ seen, report, p, heading, legs, deep, behind: !!tools.behind?.(offset), hulled });
  }
  return list;
}

// Draws the traffic of one world's chart in two passes: the ships and their
// tracks first, then, once the chart's own names are down, theirs.
export function chartHarbour(ctx: CanvasRenderingContext2D, harbour: Harbour, tools: HarbourTools) {
  const seenHere = contacts(harbour, tools).filter(
    ({ p, hulled }) => hulled || !tools.reserve || !tools.onChart(p, 10) || tools.reserve(p),
  );
  return {
    marks() {
      const ink = ctx.globalAlpha;
      for (const { seen, legs, p, behind, hulled } of seenHere) {
        if (!legs || seen.kind === 'escort') continue;
        const color = hulled?.color ?? kindInk[seen.kind];
        if (tools.onChart(p, 400) || seen.between) tools.path(legs.ahead, color + '5c', 1, [2, 5]);
        ctx.globalAlpha = behind ? ink * BEHIND : ink;
        if (tools.onChart(p, wakePixels)) wake(ctx, [...legs.astern.slice(0, -1).map(tools.project), p], color);
        ctx.globalAlpha = ink;
      }
      for (const { seen, p, heading, behind, hulled } of seenHere) {
        if (hulled || !tools.onChart(p, 10)) continue;
        ctx.globalAlpha = behind ? ink * BEHIND : ink;
        drawCraft(ctx, seen, p, heading);
      }
      ctx.globalAlpha = ink;
    },
    names() {
      const shown = seenHere
        .filter(({ seen, p, deep, hulled }) => {
          if (hulled?.own || !tools.onChart(p, -4)) return false;
          if (tools.close || hulled) return true;
          // Further out only the calls in hand and the long runs are named,
          // and whoever keeps the peace or breaks it: a captain wants to know.
          return (
            seen.stage !== 'berthed' &&
            (deep || !!seen.between || watched(seen.kind) || stageRank(seen.stage) <= stageRank('departing'))
          );
        })
        .sort((a, b) => stageRank(a.seen.stage) - stageRank(b.seen.stage));
      let named = 0;
      for (const { seen, report, p, hulled } of shown) {
        // A crowded ring keeps room for its own names. A ship of the fleet is always named.
        if (!tools.close && !hulled && named >= 7) continue;
        const color = stageInk[seen.stage];
        // Say where she is bound if there is room, and at least what she is doing.
        const says: ({ text: string; color: string } | undefined)[] = [
          seen.label,
          stageSaid(seen.kind, seen.stage),
        ].map((text) => ({ text: text.toUpperCase(), color }));
        // A hull drawn on the chart is not left without a name: on a small chart her name alone will do.
        if (report) says.unshift(sensorTag(report));
        if (hulled) says.push(undefined);
        const ink = hulled?.color ?? kindInk[seen.kind];
        const gap = hulled ? hulled.size * 0.61 + 6 : 9;
        if (says.some((tag) => tools.label(p, seen.name, ink, gap, 'traffic/' + seen.id, tag)) && !hulled) named++;
      }
    },
  };
}

// The runs between worlds on the chart of the whole system.
export function solarHarbour(
  ctx: CanvasRenderingContext2D,
  harbour: Harbour,
  project: (v: Vec3) => Point,
  onChart: (p: Point) => boolean,
  reserve?: (p: Point) => boolean,
) {
  const runs = harbour.sightings
    .filter((seen) => seen.between && seen.kind !== 'escort')
    .map((seen) => ({ seen, p: project(harbour.solar(seen)), track: harbour.solarTrack(seen) }))
    // A run to the Moon never leaves Earth's own disc at this scale.
    .filter(({ track }) => {
      if (!track) return false;
      const a = project(track.points[0]),
        b = project(track.points.at(-1)!);
      return Math.hypot(a.x - b.x, a.y - b.y) > 24;
    })
    .filter(({ p }) => !reserve || !onChart(p) || reserve(p));
  ctx.save();
  for (const { seen, p, track } of runs) {
    const color = kindInk[seen.kind];
    const points = track!.points.map(project);
    const at = ((harbour.time - track!.from) / (track!.until - track!.from)) * (points.length - 1);
    const next = Math.min(points.length - 1, Math.floor(at) + 1);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = color + '66';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    for (const q of points.slice(next)) ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (onChart(p)) wake(ctx, [...points.slice(0, next), p], color);
    const a = points[Math.max(0, next - 1)],
      b = points[next];
    if (onChart(p)) drawCraft(ctx, seen, p, Math.atan2(b.y - a.y, b.x - a.x));
  }
  ctx.restore();
  return runs.filter(({ p }) => onChart(p)).map(({ seen, p }) => ({ seen, p, color: kindInk[seen.kind] }));
}

// The same ships on the range dial about the flagship: a call at her own
// station is the whole of this picture, from the gate in to the berth.
export function dialHarbour(
  ctx: CanvasRenderingContext2D,
  harbour: Harbour,
  dial: { project(v: Vec3): Point & { km: number; r: number }; reach: number; radius: number; inner: number },
  s: { state: { position: Vec3 }; bodies: { body: { id: string }; position: Vec3 }[] },
  blocked: { x: number; y: number; w: number; h: number }[],
) {
  const centres = new Map(s.bodies.map(({ body, position }) => [body.id, position]));
  const from = (host: string, offset: Vec3) => {
    const centre = centres.get(host)!;
    return dial.project(offset.map((x, i) => x + centre[i] - s.state.position[i]) as Vec3);
  };
  // A world the deck does not track has no place on its dial.
  const tracked = harbour.sightings.filter((seen) => centres.has(seen.host));
  const taken = [...blocked];
  ctx.save();
  ctx.font = '11px ui-monospace,monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const shown = tracked
    .map((seen) => ({ seen, fix: from(seen.host, seen.offset) }))
    .filter(({ fix }) => fix.km < dial.reach && fix.r > dial.inner + 5 && fix.r < dial.radius - 4)
    .sort((a, b) => stageRank(a.seen.stage) - stageRank(b.seen.stage));
  for (const { seen, fix } of shown) {
    const legs = harbour.legs(seen, seen.host);
    let heading: number;
    if (legs) {
      const [a, b] = legs.heading.map((v) => from(seen.host, v));
      heading = Math.atan2(b.y - a.y, b.x - a.x);
    } else if (seen.kind === 'capital') {
      // On station she keeps her orbit, and heads along it.
      const [a, b] = harbour.making(seen, seen.host).map((v) => from(seen.host, v));
      heading = Math.atan2(b.y - a.y, b.x - a.x);
    } else {
      // On a call she heads for the berth, or away from it.
      const berth = from(seen.host, seen.anchor.offset);
      const inward = Math.atan2(berth.y - fix.y, berth.x - fix.x);
      heading =
        seen.stage === 'departing' ? inward + Math.PI : seen.stage === 'holding' ? inward + Math.PI / 2 : inward;
    }
    drawCraft(ctx, seen, fix, heading, 1.15);
    const text = seen.name;
    const tag = seen.label.toUpperCase();
    const w = Math.max(ctx.measureText(text).width, ctx.measureText(tag).width * 0.82) + 12,
      h = 30;
    const spot = [1, -1]
      .map((side) => ({ x: fix.x + side * (13 + w / 2), y: fix.y, w, h }))
      .find((p) => !taken.some((o) => Math.abs(p.x - o.x) < (p.w + o.w) / 2 && Math.abs(p.y - o.y) < (p.h + o.h) / 2));
    if (!spot) continue;
    taken.push(spot);
    ctx.fillStyle = '#0d0f13e0';
    ctx.beginPath();
    ctx.roundRect(spot.x - w / 2, spot.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.fillStyle = kindInk[seen.kind];
    ctx.fillText(text, spot.x - w / 2 + 6, spot.y - 6.5);
    ctx.font = '600 9px ui-monospace,monospace';
    ctx.fillStyle = stageInk[seen.stage];
    ctx.fillText(tag, spot.x - w / 2 + 6, spot.y + 7);
    ctx.font = '11px ui-monospace,monospace';
  }
  ctx.restore();
}
