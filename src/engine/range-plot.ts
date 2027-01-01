// The Fleet view as a tactical plot: her own ship in the middle and all that
// lies about her where it is, on its true bearing and at its true height over
// or under her level. Every straight line from her stays straight, so what is
// in the way of another thing there is in the way of it here. Only the distance
// is drawn in, by the logarithm of the range: `plot-ruler.ts` has the scale.
import { TAU } from '../lib/astro/constants';
import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import type { Vec3 } from '../lib/astro/kepler';
import { isLagrange } from '../lib/flight/lagrange';
import { blocker, horizon, type Mask } from '../lib/flight/orbit-sensors';
import { subtract } from '../lib/flight/propagator';
import type { Ring } from './admiral-mark';
import { ramp } from './aurora/flight-physics';
import { facilityKey, facilityPositions, orbitQuarter } from './facilities';
import { labelSlots } from './label-slots';
import { plotRuler } from './plot-ruler';
import { bearing, bearingDial, type ProximityMark } from './ship-navigation';
import type { DeckStatus } from './ship-ports';
import { canPlotContact, type MapHit } from './ship-rendezvous';
import { chartDepth, solarProjection } from './ship-solar';

// Between these ranges the plot lets go of the perspective of the hulls about
// her and lies flat, as the orbital chart does that it hands over to.
export const FLAT_FROM = 8;
export const FLAT_AT = 20;
/** From here on every contact stands at its height. Closer in, those far outside go round the rim. */
const DOME_FROM = 12;
const DOME_AT = 48;
// And over these the sky about her makes way for the plot, which has a place for every world.
const SKY_FROM = 20;
const SKY_AT = 60;

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;
const size = ([x, y, z]: Vec3) => Math.hypot(x, y, z);
const times = (v: Vec3, n: number): Vec3 => [v[0] * n, v[1] * n, v[2] * n];
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const along = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The plot as it lies on the view, `reach` km from her to its rim. Every place is given in km from her. */
export function rangePlot(
  reach: number,
  width: number,
  height: number,
  angle: number,
  polar: number,
  /** Where the camera of the hulls puts a place, in km of their scene. */
  scene?: (v: Vec3) => Point,
) {
  const ruler = plotRuler(reach);
  const { radius } = bearingDial(width, height, angle, polar);
  const plane = solarProjection(radius, 1, angle, polar);
  const flat = scene ? ramp(reach, FLAT_FROM, FLAT_AT) : 1;
  // Just outside the rim is as far as anything is put, however far it is.
  const outer = Math.max(1.04, Math.min(1.2, (Math.min(width, height) / 2 - 26) / radius));
  const held = (share: number) => (share > 1 ? 1 + (outer - 1) * (1 - Math.exp(4 - 4 * share)) : share);
  /** A place given in shares of the way from her to the rim. */
  const put = (v: Vec3): Point => {
    const p = plane(v);
    if (flat === 1) return p;
    const q = scene!(times(v, ruler.sceneKm));
    return { x: q.x + (p.x - q.x) * flat, y: q.y + (p.y - q.y) * flat };
  };
  const at = (v: Vec3): Point => {
    const km = size(v);
    return put(km > 1e-6 ? times(v, held(ruler.share(km)) / km) : [0, 0, 0]);
  };
  const toward = (km: number, turn: number) => at([km * Math.cos(turn), km * Math.sin(turn), 0]);
  return {
    ruler,
    reach,
    radius,
    angle,
    polar,
    width,
    height,
    flat,
    /** How much contacts stand at their height, however far out they are. */
    dome: ramp(reach, DOME_FROM, DOME_AT),
    /** How much the worlds have left the sky for their marks on the plot. */
    clear: ramp(reach, SKY_FROM, SKY_AT),
    at,
    /** The place in her own level that a thing stands over or under, at the range it has along that level. */
    foot(v: Vec3): Point {
      const level = Math.hypot(v[0], v[1]);
      const share = ruler.share(size(v));
      if (level < 1e-6 || share < 1e-9) return put([0, 0, 0]);
      const out = (held(share) * ruler.share(level)) / share / level;
      return put([v[0] * out, v[1] * out, 0]);
    },
    /** A place in her own level, that far off on that bearing. */
    toward,
    /** The same, in turns from the right of the view towards the eye. */
    around: (km: number, turn: number) => toward(km, angle - turn * TAU),
    /** Positive beyond her, as the view is turned. */
    depth: chartDepth(angle, polar),
    /** The place in her own level under a point of the view. */
    levelAt(p: Point): Vec3 | undefined {
      const tilt = Math.cos(polar);
      if (flat < 1 || Math.abs(tilt) < 0.08) return;
      const [u, v] = [p.x / radius, -p.y / (radius * tilt)];
      const share = Math.hypot(u, v);
      if (share > 1) return;
      const turn = angle + Math.atan2(v, u);
      const km = ruler.km(share);
      return [km * Math.cos(turn), km * Math.sin(turn), 0];
    },
  };
}
export type RangePlot = ReturnType<typeof rangePlot>;

export type PlotPlace = {
  /** What it is picked by, and what it is known by once picked. */
  id: string;
  key: string;
  kind: 'station' | 'world' | 'star' | 'own';
  name: string;
  color: string;
  /** From her, in km, and how fast that changes, in km/s. */
  at: Vec3;
  velocity?: Vec3;
  /** Of a world: its surface is that much nearer. */
  radius: number;
  shown: number;
  /** It has no room of its own beside a larger world, and counts as part of it. */
  merged?: boolean;
};

/** The pixels across half the globe that marks a world. */
export const plotGlobe = (radiusKm: number) => 6 + 8 * ramp(Math.log10(Math.max(1, radiusKm)), 1.5, 3.8);

/** A ship or a station closer than this to the mark of its world, in pixels, is one with it. */
export const CROWDED = 24;
/** And closer than this from open space, where all that is about a far world is the one place. */
export const CROWDED_FAR = 44;

// The ink of a world is the colour of its globe, light enough to read on black.
const inkOf = (color: string) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(color.slice(i, i + 2), 16) * 0.55 + 255 * 0.45)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** How much is left of a thing at the rim of the plot, by where it lies between her and there. */
export const rimShare = (share: number) => 1 - ramp(share, 0.99, 1.005);

/**
 * The worlds and stations within the rim. `host` is the world her own orbit is
 * reckoned from, `berth` the station she lies at, which needs no mark.
 */
export function plotPlaces(
  s: DeckStatus,
  host: string,
  plot: RangePlot,
  { berth, picked }: { berth?: string; picked?: string } = {},
): PlotPlace[] {
  const { ruler } = plot;
  const inside = (km: number) => rimShare(ruler.share(km));
  const places: PlotPlace[] = [];
  const own = s.state;
  for (const { body, position, velocity } of s.bodies) {
    const at = subtract(position, own.position);
    // A way station at a balance point goes by the name of the point, and is no globe.
    if (isLagrange(body)) {
      const shown = inside(size(at));
      if (shown)
        places.push({
          id: canPlotContact(s, body.id) ? body.id : 'host/' + body.id,
          key: body.id,
          kind: 'station',
          name: body.name,
          color: inkOf(body.color),
          at,
          velocity: velocity && subtract(velocity, own.velocity),
          radius: 0,
          shown,
        });
      continue;
    }
    // The world she is at is never lost from sight: it waits outside the rim on its bearing.
    const shown = Math.max(inside(Math.max(0, size(at) - body.radiusKm)), body.id === host ? plot.clear : 0);
    if (!shown) continue;
    places.push({
      id: canPlotContact(s, body.id) ? body.id : 'host/' + body.id,
      key: body.id,
      kind: 'world',
      name: body.name,
      color: body.color,
      at,
      velocity: velocity && subtract(velocity, own.velocity),
      radius: body.radiusKm,
      shown,
    });
  }
  const sun = times(own.position, -1);
  if (inside(size(sun)))
    places.push({
      id: 'host/sun',
      key: 'sun',
      kind: 'star',
      name: 'Sun',
      color: '#ffc76e',
      at: sun,
      velocity: times(own.velocity, -1),
      radius: 695_700,
      shown: inside(size(sun)),
    });
  const ring = s.orbitFor(host);
  const from = subtract(ring.position, own.position);
  const middle = plot.at(from);
  for (const { port, offset } of facilityPositions(s, ring)) {
    const key = facilityKey(port);
    const at = plus(from, offset);
    const shown = inside(size(at));
    if (key === berth || !shown) continue;
    const p = plot.at(at);
    if (size(from) > ring.radius * 2 && key !== picked && Math.hypot(p.x - middle.x, p.y - middle.y) < CROWDED_FAR) continue;
    // Every station goes round in the plane of the ring, the outer ones more slowly.
    const pace = (TAU / ring.period) * (ring.radius / size(offset)) ** 1.5;
    const velocity =
      port.slot === null
        ? undefined
        : subtract(plus(ring.velocity, times(orbitQuarter(ring, offset), pace)), own.velocity);
    places.push({ id: key, key, kind: 'station', name: port.name, color: '#7affcc', at, velocity, radius: 0, shown });
  }
  // Seen from another world the Moon and the way stations are all at the Earth.
  const worlds = places.filter((p) => p.kind === 'world' && p.shown > 0.5 && size(p.at) > 12 * p.radius);
  return places.map((place) => {
    if (place.kind === 'star' || place.key === picked) return place;
    const p = plot.at(place.at);
    const gap = Math.min(
      ...worlds
        .filter((world) => world.radius > place.radius)
        .map((world) => plot.at(world.at))
        .map((q) => Math.hypot(p.x - q.x, p.y - q.y)),
    );
    const apart = ramp(gap, CROWDED * 0.75, CROWDED * 1.1);
    return apart < 1 ? { ...place, shown: place.shown * apart, merged: true } : place;
  });
}

/** Whether the plot has that bearing of the rim within it, by the names the bearings go by. */
export function plotShows(places: readonly PlotPlace[]) {
  const keys = new Set(places.filter((p) => p.merged || p.shown > 0.5).map((p) => p.key));
  const slots = new Set([...keys].filter((key) => key.startsWith('station/')).map((key) => key.split('/')[2]));
  return (id: string) => (id.startsWith('station-') ? slots.has(id.slice(8)) : keys.has(id));
}

/** A place as the compass marks it. */
export function placeMark(plot: RangePlot, p: PlotPlace, picked?: string, units?: DistanceUnit, quiet = false): ProximityMark {
  const point = plot.at(p.at);
  const km = Math.max(0, size(p.at) - p.radius);
  return {
    ...point,
    id: p.id,
    name: p.name,
    station: false,
    distance: quiet ? '' : admiralRange(km, units),
    orbital: {
      glyph: p.kind,
      // The orbital chart writes the stations in silver too. Their sign is what is green.
      ink: p.kind === 'station' ? '#dad6cf' : undefined,
      opacity: p.shown,
      picked: picked === p.key,
      size: p.kind === 'world' ? (plotGlobe(p.radius) + 2.5) / 0.58 : 17,
      color: p.kind === 'world' ? inkOf(p.color) : p.color,
      fix: plot.foot(p.at),
      below: p.at[2] < 0,
    },
  };
}

const ringSlots = labelSlots<number>();
const bandSlots = labelSlots<number>();
// Where round a ring its figure may go: the distances read out along the near
// right of her and the weapons and sensors along the near left.
const RANGE_TURNS = [1, 2, 0, 3, 4, 7, 5, 6].map((eighth) => eighth / 8);
const BAND_TURNS = [3, 2.5, 3.5, 2, 4, 1.5, 4.5, 1, 5, 0.5, 5.5, 0, 6, 7, 6.5, 7.5].map((eighth) => eighth / 8);
const NOTE_TURNS = [5, 6, 5.5, 4.5, 6.5, 3, 2.5, 1, 7].map((eighth) => eighth / 8);
const RANGE_FONT = '500 10px ui-monospace,monospace';
const BAND_FONT = '600 10px ui-monospace,monospace';
// Two rings closer than this read as one line.
const RING_GAP = 21;

const overlaps = (a: Box, b: Box, gap = 2) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/** The round ranges the plot has room for: every decade, then the 2 and 5 between them. */
export function plotRanges(plot: RangePlot, near: number) {
  const { ruler, radius, reach } = plot;
  const kept: { km: number; r: number; major: boolean }[] = [{ km: reach, r: radius, major: true }];
  const last = Math.ceil(Math.log10(reach));
  for (const steps of [[1], [2, 5]])
    for (let decade = last; decade >= -1; decade--)
      for (const step of steps) {
        const km = step * 10 ** decade;
        const r = ruler.share(km) * radius;
        if (km >= reach || r < near || kept.some((other) => Math.abs(other.r - r) < RING_GAP)) continue;
        kept.push({ km, r, major: step === 1 });
      }
  return kept.sort((a, b) => a.km - b.km);
}

/**
 * The rings about her, each with its range, and the reach of her weapons and
 * sensors. All of them lie in her own level. Returns the room their figures take
 * and the way to write them, over the compass.
 */
export function drawPlotRings(
  ctx: CanvasRenderingContext2D,
  plot: RangePlot,
  {
    near,
    bands,
    centre = [0, 0, 0],
    masks,
    blocked,
    units,
    note,
  }: {
    /** The pixels about the middle that her own hull takes. */
    near: number;
    bands: readonly Ring[];
    /** Whose weapons and sensors they are, from the middle: another ship may be the one followed. */
    centre?: Vec3;
    masks?: Mask[];
    blocked: Box[];
    units?: DistanceUnit;
    /** What the lines of the plot stand for, written by its rim. */
    note?: string;
  },
) {
  const { around, width, height, ruler } = plot;
  const taken: Box[] = [];
  const figures: { box: Box; text: string; color: string; bold: boolean }[] = [];
  const opacity = ctx.globalAlpha;
  const trace = (points: Point[]) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  };
  // The far side of a ring keeps less of its ink, so that it is seen to lie down.
  const ring = (km: number) => Array.from({ length: 97 }, (_, i) => around(km, i / 96));
  const halves = (points: Point[], alpha: number) => {
    ctx.globalAlpha = opacity * alpha;
    trace(points.slice(0, 49));
    ctx.stroke();
    ctx.globalAlpha = opacity * alpha * 0.55;
    trace(points.slice(48));
    ctx.stroke();
  };
  const figure = (
    text: string,
    color: string,
    at: (turn: number) => Point | undefined,
    turns: number[],
    place: ReturnType<typeof ringSlots>,
    key: string,
    bold = false,
  ) => {
    const w = ctx.measureText(text).width + 9,
      h = 15;
    place(key, turns, (turn) => {
      const p = at(turn);
      if (!p) return false;
      const box = { x: p.x, y: p.y, w, h };
      if (Math.abs(p.x) + w / 2 > width / 2 - 4 || Math.abs(p.y) + h / 2 > height / 2 - 4) return false;
      if ([...blocked, ...taken].some((other) => overlaps(box, other))) return false;
      taken.push(box);
      figures.push({ box, text, color, bold });
      return true;
    });
  };
  ctx.save();
  ctx.font = RANGE_FONT;
  const ranges = plotRanges(plot, near);
  for (const { km, major } of ranges) {
    if (km === plot.reach) continue;
    ctx.lineWidth = major ? 1.2 : 1;
    ctx.strokeStyle = '#a4d6ff';
    ctx.setLineDash(major ? [] : [1.5, 4]);
    halves(ring(km), major ? 0.42 : 0.72);
  }
  ctx.setLineDash([]);
  // The outermost figures first: they say how far the plot goes.
  const placeRange = ringSlots(ctx);
  for (const { km } of ranges.toReversed())
    figure(admiralRange(km, units), '#b4d6f2', (turn) => around(km, turn), RANGE_TURNS, placeRange, String(km));
  if (note) figure(note, '#dad6cf', (turn) => around(plot.reach, turn), NOTE_TURNS, placeRange, 'note');
  const placeBand = bandSlots(ctx);
  ctx.font = BAND_FONT;
  for (const band of bands) {
    if (ruler.share(band.km) * plot.radius < near) continue;
    const reach = (km: number, turn: number) => plus(centre, [km * Math.cos(turn), km * Math.sin(turn), 0]);
    const inside = (v: Vec3) => ruler.share(size(v)) < 1.0001;
    // A world in the way ends the reach there.
    const edge = masks?.length
      ? horizon(masks, band.km).map(({ distance, angle }) => reach(distance, angle))
      : Array.from({ length: 97 }, (_, i) => reach(band.km, plot.angle - (i / 96) * TAU));
    if (!edge.some(inside)) continue;
    ctx.strokeStyle = band.color.slice(0, 7);
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = opacity * 0.8;
    ctx.setLineDash(band.dash.length ? band.dash : [5, 4]);
    ctx.beginPath();
    let pen = false;
    for (const v of edge) {
      const on = inside(v);
      const p = plot.at(v);
      if (on && pen) ctx.lineTo(p.x, p.y);
      else if (on) ctx.moveTo(p.x, p.y);
      pen = on;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    figure(
      band.short + ' ' + admiralRange(band.km, units) + (band.note ? ' · ' + band.note : ''),
      band.color.slice(0, 7),
      (turn) => {
        const angle = plot.angle - turn * TAU;
        const end: Vec3 = [band.km * Math.cos(angle), band.km * Math.sin(angle), 0];
        const v = plus(centre, end);
        return (masks && blocker(masks, [0, 0, 0], end)) || !inside(v) ? undefined : plot.at(v);
      },
      BAND_TURNS,
      placeBand,
      band.short,
      true,
    );
  }
  ctx.restore();
  return {
    taken,
    write() {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const { box, text, color, bold } of figures) {
        ctx.fillStyle = '#0b0d11f0';
        ctx.beginPath();
        ctx.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 3);
        ctx.fill();
        ctx.font = bold ? BAND_FONT : RANGE_FONT;
        ctx.fillStyle = color;
        ctx.fillText(text, box.x, box.y + 0.5);
      }
      ctx.restore();
    },
  };
}

/**
 * The way the stations of a world go round it, which is hers too at a berth.
 * It runs almost straight by her and bends round the far side of the world.
 */
export function drawPlotOrbit(
  ctx: CanvasRenderingContext2D,
  plot: RangePlot,
  ring: { position: Vec3; radius: number; slots: Vec3[] },
  own: Vec3,
) {
  const from = subtract(ring.position, own);
  const [u, v] = [ring.slots[0], ring.slots[2]];
  const hers = times(from, -1);
  const turn = Math.atan2(along(hers, v), along(hers, u));
  // Close steps beside her, where a little way on is a long way on the plot.
  const turns = Array.from({ length: 121 }, (_, i) => {
    const t = i / 60 - 1;
    return turn + Math.PI * Math.sign(t) * Math.abs(t) ** 4;
  });
  ctx.save();
  ctx.strokeStyle = '#dfdbd2';
  ctx.globalAlpha *= 0.42;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  let pen = false;
  for (const t of turns) {
    const at = plus(from, plus(times(u, Math.cos(t)), times(v, Math.sin(t))));
    const on = plot.ruler.share(size(at)) <= 1;
    const p = plot.at(at);
    if (on && pen) ctx.lineTo(p.x, p.y);
    else if (on) ctx.moveTo(p.x, p.y);
    pen = on;
  }
  ctx.stroke();
  ctx.restore();
}

/** The course ahead of her, in the broken pale line it has on the orbital chart, as far as the rim. */
export function drawPlotCourse(ctx: CanvasRenderingContext2D, plot: RangePlot, course: readonly Vec3[]) {
  if (course.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#f4f1ea';
  ctx.globalAlpha *= 0.85;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  let pen = false;
  course.forEach((to, i) => {
    const from = course[Math.max(0, i - 1)];
    // A long step is a bend on the plot, and it is cut off at the rim and not before.
    const steps = i ? Math.max(1, Math.min(24, Math.ceil(Math.abs(plot.ruler.share(size(to)) - plot.ruler.share(size(from))) * 24))) : 1;
    for (let n = i ? 1 : 0; n <= (i ? steps : 0); n++) {
      const at = plus(from, times(subtract(to, from), n / steps));
      const on = plot.ruler.share(size(at)) <= 1;
      const p = plot.at(at);
      if (on && pen) ctx.lineTo(p.x, p.y);
      else if (on) ctx.moveTo(p.x, p.y);
      pen = on;
    }
  });
  ctx.stroke();
  ctx.restore();
}

// The facets a globe is drawn from, from the point under her to the far side.
const ROWS = 14;
const TURNS = 30;

/** A world as the plot bends it: its near side wide before her, the far side drawn in behind it. */
export function drawPlotGlobe(ctx: CanvasRenderingContext2D, plot: RangePlot, { at, radius, color, shown }: PlotPlace) {
  const km = size(at);
  if (km <= radius || plot.ruler.share(km + radius) > 1.25) return;
  const axis = times(at, 1 / km);
  // Two directions square to the line that joins them.
  const aside: Vec3 = Math.abs(axis[2]) < 0.9 ? [axis[1], -axis[0], 0] : [0, axis[2], -axis[1]];
  const e = times(aside, 1 / size(aside));
  const f: Vec3 = [axis[1] * e[2] - axis[2] * e[1], axis[2] * e[0] - axis[0] * e[2], axis[0] * e[1] - axis[1] * e[0]];
  const grid: (Point & { depth: number })[][] = [];
  for (let i = 0; i <= ROWS; i++) {
    const polar = (Math.PI * i) / ROWS;
    const row = [];
    for (let j = 0; j <= TURNS; j++) {
      const turn = (TAU * j) / TURNS;
      const [c, d] = [Math.sin(polar) * Math.cos(turn), Math.sin(polar) * Math.sin(turn)];
      const v = axis.map((x, n) => at[n] + radius * (-x * Math.cos(polar) + e[n] * c + f[n] * d)) as Vec3;
      // How far it lies beyond her on the plot itself.
      row.push({ ...plot.at(v), depth: (plot.depth(v) * plot.ruler.share(size(v))) / size(v) });
    }
    grid.push(row);
  }
  const middle = grid[0][0];
  if (Math.max(...grid.flat().map((p) => Math.hypot(p.x - middle.x, p.y - middle.y))) < 12) return;
  // Every facet turns one way or the other on the view. Those that face the eye are the nearer ones.
  const turned = (i: number, j: number) => {
    const [a, b, c, d] = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]];
    return (c.x - a.x) * (d.y - b.y) - (c.y - a.y) * (d.x - b.x) > 0;
  };
  const sides = Array.from({ length: ROWS }, (_, i) => Array.from({ length: TURNS }, (_, j) => turned(i, j)));
  const depth = [0, 0],
    count = [0, 0];
  sides.forEach((row, i) =>
    row.forEach((side, j) => {
      depth[Number(side)] += grid[i][j].depth;
      count[Number(side)]++;
    }),
  );
  const front = !count[0] || (!!count[1] && depth[1] / count[1] < depth[0] / count[0]);
  const opacity = ctx.globalAlpha * shown;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j < TURNS; j++) {
      if (sides[i][j] !== front) continue;
      const corners = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]];
      corners.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
    }
  ctx.fillStyle = color;
  ctx.globalAlpha = opacity * 0.13;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  const lines = (alpha: number, pick: (near: boolean, other: boolean) => boolean, step: number) => {
    ctx.beginPath();
    for (let i = 0; i < ROWS; i++)
      for (let j = 0; j < TURNS; j++) {
        const near = sides[i][j] === front;
        // The edge to the next row, and the edge to the next turn.
        if (i + 1 < ROWS && !((i + 1) % step) && pick(near, sides[i + 1][j] === front)) {
          ctx.moveTo(grid[i + 1][j].x, grid[i + 1][j].y);
          ctx.lineTo(grid[i + 1][j + 1].x, grid[i + 1][j + 1].y);
        }
        if (!((j + 1) % step) && pick(near, sides[i][(j + 1) % TURNS] === front)) {
          ctx.moveTo(grid[i][j + 1].x, grid[i][j + 1].y);
          ctx.lineTo(grid[i + 1][j + 1].x, grid[i + 1][j + 1].y);
        }
      }
    ctx.globalAlpha = opacity * alpha;
    ctx.stroke();
  };
  lines(0.26, (near, other) => near && other, 2);
  lines(0.75, (near, other) => near !== other, 1);
  ctx.restore();
}

type Sighted = { id: string; name: string; at: Vec3; velocity?: Vec3; x: number; y: number; fix: Point };
export type PlotTarget = {
  name: string;
  at: Vec3;
  velocity?: Vec3;
  mark: Point;
  foot: Point;
  /** Of a world, in km. */ radius?: number;
};

/** The thing picked, wherever it is: a ship with a mark of her own, a station, a world, or one close at her side. */
export function plotTarget(
  picked: string,
  plot: RangePlot,
  places: readonly PlotPlace[],
  ships: readonly Sighted[],
  beside: readonly { id: string; name: string; at: Vec3 }[],
): PlotTarget | undefined {
  const ship = ships.find((p) => p.id === picked);
  // She may still be on her way in from the rim, so the triangle ends where her mark is.
  if (ship) return { name: ship.name, at: ship.at, velocity: ship.velocity, mark: ship, foot: ship.fix };
  const place = places.find((p) => p.key === picked);
  const near = place ?? beside.find((p) => p.id === picked);
  if (!near) return;
  const { name, at } = near;
  return {
    name,
    at,
    mark: plot.at(at),
    foot: plot.foot(at),
    velocity: place?.velocity,
    radius: place?.radius || undefined,
  };
}

/** What lies between her and a thing picked on the plot. */
export function sightline(at: Vec3, velocity?: Vec3, masks: Mask[] = []) {
  const slant = size(at);
  const level = Math.hypot(at[0], at[1]);
  const closing = velocity && slant > 1e-6 ? -along(at, velocity) / slant : undefined;
  return {
    slant,
    level,
    height: at[2],
    elevation: Math.atan2(at[2], level),
    yaw: Math.atan2(at[1], at[0]),
    closing,
    /** The world that hides it from her. */
    hidden: slant > 1e-6 ? blocker(masks, [0, 0, 0], at)?.name : undefined,
  };
}

const sideSlots = labelSlots<[along: number, off: number]>();
// Where a length may go: beside its side and outside the triangle, which stays
// open to the eye, then farther out, then on the line, then within.
const SIDE_CHOICES = [5, 16, 30, 48, 0, -5, -20, -40].flatMap((off) =>
  [0.5, 0.62, 0.38, 0.75, 0.25, 0.9].map((t): [number, number] => [t, off]),
);
const pace = (n: number) => (Math.abs(n) < 10 ? Math.abs(n).toFixed(2) : Math.abs(n).toFixed(1)) + ' km/s';

/**
 * The triangle between her and a thing picked: along her own level to the
 * place it stands over or under, up or down to it, and straight back to her,
 * each side with its length. Returns the room the figures take and the way to
 * write them, for the last, over all else.
 */
export function drawTriangle(
  ctx: CanvasRenderingContext2D,
  plot: RangePlot,
  target: Omit<PlotTarget, 'name'>,
  { masks, blocked, units, near }: { masks?: Mask[]; blocked: Box[]; units?: DistanceUnit; near: number },
) {
  const line = sightline(target.at, target.velocity, masks);
  const own = plot.at([0, 0, 0]);
  const { mark, foot } = target;
  const taken: Box[] = [];
  const figures: { box: Box; rows: string[]; color: string }[] = [];
  const span = Math.hypot(mark.x - own.x, mark.y - own.y);
  if (span < near * 0.8) return { line, taken, write() {} };
  const opacity = ctx.globalAlpha;
  const stroke = (a: Point, b: Point, color: string, width: number, dash: number[] = []) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
  };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(own.x, own.y);
  ctx.lineTo(foot.x, foot.y);
  ctx.lineTo(mark.x, mark.y);
  ctx.closePath();
  ctx.fillStyle = '#ffc584';
  ctx.globalAlpha = opacity * 0.1;
  ctx.fill();
  ctx.globalAlpha = opacity;
  stroke(own, foot, '#e9e4d8', 1.3, [6, 4]);
  stroke(foot, mark, '#e9e4d8', 1.3);
  // Hidden from her, the straight way is broken: no beam and no shot goes along it.
  stroke(own, mark, '#ffc584', 1.9, line.hidden ? [3, 5] : []);
  // The square corner under the thing, as it lies on the view.
  const corner = (to: Point) => {
    const d = Math.hypot(to.x - foot.x, to.y - foot.y);
    return d > 26 ? { x: ((to.x - foot.x) * 9) / d, y: ((to.y - foot.y) * 9) / d } : undefined;
  };
  const [u, v] = [corner(own), corner(mark)];
  if (u && v) {
    ctx.beginPath();
    ctx.moveTo(foot.x + u.x, foot.y + u.y);
    ctx.lineTo(foot.x + u.x + v.x, foot.y + u.y + v.y);
    ctx.lineTo(foot.x + v.x, foot.y + v.y);
    ctx.strokeStyle = '#e9e4d8';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(foot.x, foot.y, 2.4, 0, TAU);
  ctx.fillStyle = '#e9e4d8';
  ctx.fill();

  ctx.font = '600 11px ui-monospace,monospace';
  const place = sideSlots(ctx);
  const figure = (key: string, a: Point, b: Point, rest: Point, rows: string[], color: string) => {
    const w = Math.max(...rows.map((row) => ctx.measureText(row).width)) + 14,
      h = 7 + 13 * rows.length;
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const across = { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
    const inward = across.x * (rest.x - a.x) + across.y * (rest.y - a.y) > 0;
    if (inward) Object.assign(across, { x: -across.x, y: -across.y });
    place(key, SIDE_CHOICES, ([t, off]) => {
      const reach = off && off + Math.sign(off) * (Math.abs(across.x) * w + Math.abs(across.y) * h) * 0.5;
      const box = { x: a.x + (b.x - a.x) * t + across.x * reach, y: a.y + (b.y - a.y) * t + across.y * reach, w, h };
      if (Math.abs(box.x) + w / 2 > plot.width / 2 - 4 || Math.abs(box.y) + h / 2 > plot.height / 2 - 4) return false;
      if ([...blocked, ...taken].some((other) => overlaps(box, other))) return false;
      taken.push(box);
      figures.push({ box, rows, color });
      return true;
    });
  };
  const up = Math.round((line.elevation * 180) / Math.PI);
  const rate = line.hidden
    ? line.hidden + ' in the way'
    : line.closing === undefined
      ? undefined
      : Math.abs(line.closing) < 0.005
        ? 'Keeping station'
        : (line.closing > 0 ? 'Closing ' : 'Opening ') + pace(line.closing);
  const { radius = 0 } = target;
  const straight = radius
    ? [
        admiralRange(line.slant, units) + ' to its center',
        admiralRange(Math.max(0, line.slant - radius), units) + ' to the surface',
      ]
    : [admiralRange(line.slant, units)];
  figure('slant', own, mark, foot, [...straight, ...(rate ? [rate] : [])], line.hidden ? '#ffb0a0' : '#ffc584');
  const tall = Math.hypot(mark.x - foot.x, mark.y - foot.y);
  if (tall > 9 || Math.abs(up) >= 1)
    figure(
      'height',
      foot,
      mark,
      own,
      [admiralRange(Math.abs(line.height), units) + (line.height < 0 ? ' below' : ' above')],
      '#f1efe9',
    );
  if (Math.hypot(foot.x - own.x, foot.y - own.y) > near)
    figure('level', own, foot, mark, ['Level ' + admiralRange(line.level, units)], '#f1efe9');
  ctx.restore();
  return {
    line,
    taken,
    write() {
      ctx.save();
      ctx.font = '600 11px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const { box, rows, color } of figures) {
        ctx.fillStyle = '#0e1014f2';
        ctx.beginPath();
        ctx.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 5);
        ctx.fill();
        ctx.strokeStyle = color + '66';
        ctx.lineWidth = 1;
        ctx.stroke();
        rows.forEach((row, i) => {
          ctx.fillStyle = i ? '#d6d2c8' : color;
          ctx.fillText(row, box.x, box.y + 13 * (i - (rows.length - 1) / 2) + 0.5);
        });
      }
      ctx.restore();
    },
  };
}

/**
 * What the pointer is on: a line to it, its range and its bearing. On a contact
 * they are the contact's own. Over open space the point is taken in her level.
 */
export function plotProbe(
  ctx: CanvasRenderingContext2D,
  plot: RangePlot,
  pointer: Point,
  contacts: readonly (Point & { name: string; at: Vec3; size: number })[],
  near: number,
  units?: DistanceUnit,
) {
  const from = (p: Point) => Math.hypot(p.x - pointer.x, p.y - pointer.y);
  const [on] = contacts.filter((p) => from(p) < Math.max(12, p.size * 0.6)).sort((a, b) => from(a) - from(b));
  const place = on?.at ?? plot.levelAt(pointer);
  const own = plot.at([0, 0, 0]);
  const to: Point = on ?? pointer;
  if (!place || Math.hypot(to.x - own.x, to.y - own.y) < near) return;
  const km = size(place);
  const text = (on ? on.name + '  ' : '') + admiralRange(km, units) + '  ' + bearing(Math.atan2(place[1], place[0]));
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#f3f1ebb8';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(own.x, own.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '600 11px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 14,
    h = 20;
  // Below and right of the pointer, and back inside the view at its edges.
  const clamp = (n: number, half: number) => Math.max(-half, Math.min(half, n));
  const x = clamp(pointer.x + 16 + w / 2, plot.width / 2 - w / 2 - 4);
  const y = clamp(pointer.y + 22, plot.height / 2 - h / 2 - 4);
  ctx.fillStyle = '#0b0d11f2';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
  ctx.fill();
  ctx.strokeStyle = '#f3f1eb66';
  ctx.stroke();
  ctx.fillStyle = '#f3f1eb';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
  return { km, text, target: on?.name };
}
