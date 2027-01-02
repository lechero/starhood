// Aurora's own industry on the chart of the whole system: the fields of the
// belt, each marked by what is known of it, and the scouts and harvesters
// she has out among them. Drawn the way harbour-chart draws the traffic.
import { AU_KM, TAU } from '../lib/astro/constants';
import { FIELD_MARK } from '../lib/flight/chart-field';
import type { ChartComet } from '../lib/flight/comets';
import type { Vec3 } from '../lib/astro/kepler';
import { fieldKinds, type Craft, type FieldStatus, type ProspectPicture } from '../lib/flight/ship-industry';
import type { MapHit } from './ship-rendezvous';
import { activity } from './comet-light';

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
// The chart's own name plate: truthy when the name found room. A plate
// with an id is a pick target as well.
export type ProspectLabel = (p: Point, gap: number, name: string, color: string, detail: string, id: string) => unknown;

// Her craft fly in her own ink, so they are not taken for the working traffic.
const craftInk = '#dcd9d1';
// A field with nothing to tell, or nothing left.
const quiet = '#a0a2a7';
const shade = '#101216';
// How far each mark's ink reaches from its centre, in pixels at full size.
const reach: Record<FieldStatus, number> = { unknown: 5, scouting: 9, barren: 4, found: 9, working: 12.5, spent: 5 };
// The fields in hand, in the order their names claim room.
const inHand: FieldStatus[] = ['working', 'scouting', 'found'];
const ringPixels = 8.5;
// A pick target takes in the rings of the busiest mark.
const pickPixels = 26;
// A leg shorter than this is lost under its own marks.
const legPixels = 24;
// Nearer a neighbour than this, an idle field's name could be either's.
const crowdPixels = 28;

function line(ctx: CanvasRenderingContext2D, a: Point, b: Point) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function ring(ctx: CanvasRenderingContext2D, p: Point, r: number, color: string, weight = 1.2) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// One field: a diamond in its class colour. Hollow until a scout has found
// ore there, ringed while it is in hand, a grey cross once it is known barren.
function fieldMark(ctx: CanvasRenderingContext2D, p: Point, color: string, status: FieldStatus, scale: number) {
  if (status === 'barren') {
    const d = 3 * scale;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(p.x - d, p.y - d * side);
      ctx.lineTo(p.x + d, p.y + d * side);
    }
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = quiet + '99';
    ctx.stroke();
    return;
  }
  const rich = status === 'found' || status === 'working';
  const d = 4.5 * scale;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - d);
  ctx.lineTo(p.x + d, p.y);
  ctx.lineTo(p.x, p.y + d);
  ctx.lineTo(p.x - d, p.y);
  ctx.closePath();
  if (rich) {
    // A dark edge lifts the mark off the dust, as it does a ship's hull.
    ctx.lineWidth = 3;
    ctx.strokeStyle = shade;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.fillStyle = shade + 'b8';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = status === 'spent' ? quiet + '66' : status === 'unknown' ? color + '99' : color;
    ctx.stroke();
  }
  if (status === 'scouting') {
    ctx.setLineDash([2, 3]);
    ring(ctx, p, ringPixels * scale, color + 'c8');
    ctx.setLineDash([]);
  }
  if (rich) ring(ctx, p, ringPixels * scale, color);
  if (status === 'working') ring(ctx, p, 12 * scale, color + '99', 1);
}

// One craft, nose along +x: a scout is a dart and a harvester a blunt hull.
// Without a heading she is on station, a pip on her field's ring.
function craftMark(ctx: CanvasRenderingContext2D, craft: Craft, p: Point, heading: number | undefined, scale: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.beginPath();
  if (heading === undefined) ctx.arc(0, 0, Math.max(1.6, 2.3 * scale), 0, TAU);
  else {
    ctx.rotate(heading);
    if (craft === 'harvester') {
      ctx.moveTo(6, 0);
      ctx.lineTo(3, -3.2);
      ctx.lineTo(-5, -3.2);
      ctx.lineTo(-5, 3.2);
      ctx.lineTo(3, 3.2);
    } else {
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -2.8);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 2.8);
    }
    ctx.closePath();
  }
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = shade;
  ctx.stroke();
  ctx.fillStyle = craftInk;
  ctx.fill();
  ctx.restore();
}

// A comet: its head, the straight blue tail of gas and the wide one of dust
// that falls behind. Both point away from the Sun, as the real ones do, and
// both are as long as the chart needs to show them.
function cometMark(ctx: CanvasRenderingContext2D, comet: ChartComet, p: Point, sun: Point, behind: Point, scale: number) {
  const au = Math.hypot(...comet.position) / AU_KM, act = activity(au, comet.fresh);
  const out = Math.hypot(p.x - sun.x, p.y - sun.y) || 1, ux = (p.x - sun.x) / out, uy = (p.y - sun.y) / out;
  const long = (act > 0.1 ? 22 + 26 * Math.min(1, act) : 9) * scale;
  // The dust keeps to the way it came by.
  const bx = behind.x - p.x, by = behind.y - p.y, back = Math.hypot(bx, by) || 1;
  const tail = (length: number, wide: number, bend: number, color: string, strength: number) => {
    const ex = p.x + ux * length + (bx / back) * bend, ey = p.y + uy * length + (by / back) * bend, mx = p.x + ux * length * 0.55, my = p.y + uy * length * 0.55;
    const ink = ctx.createLinearGradient(p.x, p.y, ex, ey);
    ink.addColorStop(0, color + Math.round(255 * strength).toString(16).padStart(2, '0'));
    ink.addColorStop(1, color + '00');
    ctx.beginPath();
    ctx.moveTo(p.x - uy * 1.2, p.y + ux * 1.2);
    ctx.quadraticCurveTo(mx - uy * wide * 0.5, my + ux * wide * 0.5, ex - uy * wide, ey + ux * wide);
    ctx.lineTo(ex + uy * wide, ey - ux * wide);
    ctx.quadraticCurveTo(mx + uy * wide * 0.5, my - ux * wide * 0.5, p.x + uy * 1.2, p.y - ux * 1.2);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  tail(long * 0.72, 7 * scale, long * 0.34, '#ffe2b4', 0.5 * Math.min(1, 0.3 + act));
  tail(long, 2.4 * scale, 0, '#6fb7ff', 0.9 * Math.min(1, 0.35 + act));
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 8 * scale);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.3, comet.color + 'd0');
  glow.addColorStop(1, comet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8 * scale, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Draws the marks now, under the worlds and every name, and hands back a
// pick target for each field on the chart and a second pass for the names,
// to run once the chart's own are down. The craft cannot be picked.
export function drawProspects(
  ctx: CanvasRenderingContext2D,
  picture: ProspectPicture,
  project: (v: Vec3) => Point,
  onChart: (p: Point) => boolean,
  // Under one, the fields' marks draw smaller, for a chart wide enough to crowd them.
  scale = 1,
) {
  const fields = picture.fields
    .map((field) => ({ ...field, p: project(field.position), color: fieldKinds[field.kind].color }))
    .filter(({ p }) => onChart(p));
  // What the craft on station at a field are doing, by the field's id.
  const crews = new Map<string | undefined, string[]>();
  const craft: {
    craft: Craft;
    label: string;
    p: Point;
    on: boolean;
    heading?: number;
    leg?: { from: Point; to: Point };
    named: boolean;
  }[] = [];
  for (const c of picture.craft) {
    const at = project(c.position);
    const on = onChart(at);
    if (c.phase === 'working') {
      // She keeps the field's own place. Step her out to its ring, each of a
      // crew a quarter turn on, and let the field's plate say what she does.
      const field = fields.find(({ p }) => Math.hypot(p.x - at.x, p.y - at.y) < 1);
      const crew = crews.get(field?.id) ?? [];
      crews.set(field?.id, [...crew, c.label]);
      const turn = -Math.PI / 4 - (crew.length * Math.PI) / 2;
      const rim = ringPixels * scale;
      const p = { x: at.x + rim * Math.cos(turn), y: at.y + rim * Math.sin(turn) };
      craft.push({ craft: c.craft, label: c.label, p, on, named: !field });
      continue;
    }
    const from = project(c.from),
      to = project(c.to);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    craft.push({
      craft: c.craft,
      label: c.label,
      p: at,
      on,
      heading: length > 1e-6 ? Math.atan2(to.y - from.y, to.x - from.x) : 0,
      leg: length > legPixels ? { from, to } : undefined,
      named: true,
    });
  }

  const falling = (picture.comets ?? []).map((comet) => ({ comet, p: project(comet.position) })).filter(({ p }) => onChart(p));
  for (const { comet, p } of falling)
    cometMark(ctx, comet, p, project([0, 0, 0]), project([0, 1, 2].map((i) => comet.position[i] - comet.going[i] * 20) as Vec3), Math.max(1, scale));

  ctx.save();
  for (const { leg, p, on } of craft) {
    if (!leg) continue;
    // The run ahead is dashed as the traffic's is. The leg flown is fainter.
    // Both carry more ink than the traffic's: a run crosses the orbits
    // and the Sun's glare, and has to be followed through them.
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = craftInk + 'b8';
    line(ctx, p, leg.to);
    ctx.setLineDash([]);
    if (!on) continue;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = craftInk + '5c';
    line(ctx, p, leg.from);
  }
  ctx.setLineDash([]);
  for (const { p, color, status } of fields) fieldMark(ctx, p, color, status, scale);
  for (const c of craft) if (c.on) craftMark(ctx, c.craft, c.p, c.heading, scale);
  ctx.restore();

  const hits: MapHit[] = [...fields.map(({ id, p }) => ({ id, p })), ...falling.map(({ comet, p }) => ({ id: FIELD_MARK + comet.id, p }))].map(({ id, p }) => ({ id, x: p.x, y: p.y, w: pickPixels, h: pickPixels }));
  return {
    hits,
    // `blocked` is the chart's list of taken room, which its plates add to.
    // A brief chart has no room for a second line.
    names(label: ProspectLabel, blocked: Box[], brief = false) {
      const keep = (p: Point, size: number) => blocked.push({ x: p.x, y: p.y, w: size, h: size });
      const edge = (status: FieldStatus) => reach[status] * scale;
      const first = fields
        .filter(({ status }) => inHand.includes(status))
        .sort((a, b) => inHand.indexOf(a.status) - inHand.indexOf(b.status));
      const rest = fields.filter(({ status }) => !inHand.includes(status));
      const named = craft.filter((c) => c.on && c.named);
      // Every name keeps off the fields in hand and the craft. Only an idle
      // field's own name has to keep off the idle fields as well.
      for (const { p, status } of first) keep(p, 2 * edge(status));
      for (const { p } of named) keep(p, 16);
      for (const { p } of falling) keep(p, 14);
      for (const { comet, p } of falling) label(p, 9, comet.name, comet.color, '', FIELD_MARK + comet.id);
      for (const { id, name, color, status, p } of first) {
        const says = brief ? undefined : crews.get(id)?.[0];
        // What her craft is doing there if there is room, and at least the name.
        if (!(says && label(p, edge(status) + 3, name, color, says, id)))
          label(p, edge(status) + 3, name, color, '', id);
      }
      for (const c of named) label(c.p, 8, c.label, craftInk, '', '');
      for (const { p, status } of rest) keep(p, 2 * edge(status));
      for (const field of rest) {
        const { p } = field;
        if (fields.some((other) => other !== field && Math.hypot(other.p.x - p.x, other.p.y - p.y) < crowdPixels))
          continue;
        label(p, edge(field.status) + 3, field.name, quiet, '', field.id);
      }
    },
  };
}
