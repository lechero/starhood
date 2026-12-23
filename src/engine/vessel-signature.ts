import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { openFleetBook } from '../lib/vessel/fleet-book';
import type { SensorLayer } from '../lib/vessel/sensor-layers';
import {
  cold,
  coolIn,
  emission,
  heatAt,
  heatReach,
  radarReach,
  signalReach,
  track,
  type Emitter,
  type Posture,
  type Source,
} from '../lib/vessel/signature';
import { fleetPositions } from './capitals';
import { commandable, rosterFor, type Authority, type Vessel } from './vessel-roster';

type Sky = Parameters<typeof fleetPositions>[0];
type Ring = Parameters<typeof fleetPositions>[1];

// Standard gravity in m/s².
const gravity = 9.80665;
// Seconds a drive of `g` burns to change her speed by `deltaV` km/s.
export const burnSeconds = (deltaV: number, g: number) => (deltaV * 1000) / (g * gravity);
// What a hull sends when no order says otherwise. The fleet and its allies
// keep the link up. A raider lies quiet.
export const habits: Record<Authority, Posture> = {
  flagship: 'link',
  command: 'link',
  allied: 'link',
  hostile: 'silent',
};
export type Side = 'ours' | 'theirs';
// A hull on the sensor picture. `cool` is seconds until she is cold again.
export type Sighted = Emitter & { vessel: Vessel; side: Side; ordered: boolean; cool: number };
export type Held = ReturnType<typeof track>;

// Every hull that circles this world, as a sensor sees her. The flagship has
// her own instruments and is left out.
export function emitters(s: Sky, ring: Ring): Sighted[] {
  const book = openFleetBook();
  const { elapsed } = s.state;
  const epoch = s.jd === undefined ? undefined : s.jd - elapsed / SECONDS_PER_DAY;
  const places = new Map(fleetPositions(s, ring).map((p) => [p.ship.hull as string, p.offset]));
  return rosterFor(ring.host.id).flatMap((vessel) => {
    const at = places.get(vessel.id);
    if (!at) return [];
    const { drive } = vessel;
    const burns = drive
      ? book.burnsOf(vessel.id, epoch).map((burn) => ({ at: burn.at, seconds: burnSeconds(burn.deltaV, drive.g) }))
      : [];
    const ordered = commandable(vessel) ? book.posture(vessel.id, epoch) : undefined;
    return [
      {
        id: vessel.id,
        at,
        metres: vessel.metres,
        heat: heatAt(burns, elapsed),
        posture: ordered ?? habits[vessel.authority],
        vessel,
        side: vessel.authority === 'hostile' ? 'theirs' : 'ours',
        ordered: ordered !== undefined,
        cool: coolIn(burns, elapsed),
      },
    ];
  });
}

// Who holds whom: the best track the other side has on every hull.
export function sensorPicture(s: Sky, ring: Ring) {
  const all = emitters(s, ring);
  const radius = ring.host.radiusKm;
  const sides: Record<Side, Sighted[]> = {
    ours: all.filter((hull) => hull.side === 'ours'),
    theirs: all.filter((hull) => hull.side === 'theirs'),
  };
  const held = new Map<string, Held>(
    all.map((hull) => [hull.id, track(sides[hull.side === 'ours' ? 'theirs' : 'ours'], hull, radius)]),
  );
  return { all, held, radius };
}
export type SensorPicture = ReturnType<typeof sensorPicture>;

export const sourceTags: Record<Source, string> = { Radar: 'RADAR', Signals: 'SIG', Heat: 'IR' };
const inks = { heat: '#ff9d5c', signals: '#b8a6ff', threat: '#ff8287', lost: '#ffca80' };
const layerOf = (source: Source): SensorLayer => (source === 'Heat' ? 'heat' : 'signals');

// The tag the chart pins to a hull: one of yours the other side holds, or
// one of theirs and whether the fleet has her. An ally answers for herself.
export function sensorTag(picture: SensorPicture, hull: Sighted) {
  const track = picture.held.get(hull.id);
  if (hull.side === 'ours')
    return track && commandable(hull.vessel) ? { text: 'HELD · ' + sourceTags[track.source], color: inks.threat } : undefined;
  return track
    ? { text: sourceTags[track.source], color: track.source === 'Heat' ? inks.heat : inks.signals }
    : { text: 'NO TRACK', color: inks.lost };
}

type Point = { x: number; y: number };
// Where the chart drew a hull's marker, and how large.
export type SensorMark = Point & { size: number };
type Marks = Map<string, SensorMark>;
// Reaches are drawn for the hulls a captain decides about: her own ships and
// the other side's. An ally keeps her glow and no more.
const ringed = (hull: Sighted) => hull.side === 'theirs' || commandable(hull.vessel);
const hex = (alpha: number) =>
  Math.round(255 * Math.min(1, Math.max(0, alpha)))
    .toString(16)
    .padStart(2, '0');

// Heat and signals on a chart of the world's orbits, under the fleet's
// markers. `project` takes km from the centre of the world, and `basis` spans
// the plane the fleet circles in. `focus` is the hull in hand: her reaches
// are drawn in full and the others stand back.
export function drawSensors(
  ctx: CanvasRenderingContext2D,
  picture: SensorPicture,
  shown: Readonly<Record<SensorLayer, boolean>>,
  project: (offset: Vec3) => Point,
  basis: [Vec3, Vec3],
  marks: Marks,
  focus?: string,
) {
  if (!shown.heat && !shown.signals) return;
  const unit = (v: Vec3) => v.map((x) => x / Math.hypot(...v)) as Vec3;
  const [u, v] = [unit(basis[0]), unit(basis[1])];
  const steps = 72;
  // A circle of `km` around a hull, in the plane of the orbits.
  const around = (at: Vec3, km: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = (TAU * i) / steps;
      return project(at.map((x, n) => x + km * (u[n] * Math.cos(a) + v[n] * Math.sin(a))) as Vec3);
    });
  const trace = (points: Point[]) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
  };
  const markOf = (hull: Sighted): SensorMark => marks.get(hull.id) ?? { ...project(hull.at), size: 28 };
  // A reach wider than this is an arc from nowhere. The hull keeps her glow.
  const far = 1.5 * Math.max(ctx.canvas.clientWidth, ctx.canvas.clientHeight);
  ctx.save();
  for (const hull of picture.all) {
    const centre = project(hull.at);
    const mark = markOf(hull);
    const mine = hull.id === focus;
    const weight = mine ? 1 : focus ? 0.45 : 0.7;
    ctx.lineWidth = mine ? 1.5 : 1;
    if (shown.heat) {
      const warm = Math.min(1, hull.heat);
      const ring = around(hull.at, heatReach(hull.metres, hull.heat));
      const size = Math.hypot(ring[0].x - centre.x, ring[0].y - centre.y);
      if (ringed(hull) && size < far) {
        trace(ring);
        // Her footprint is filled when it is hers to watch: in hand, or hot.
        if (mine || warm > cold) {
          const glow = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, Math.max(1, size));
          glow.addColorStop(0, 'rgba(255,157,92,' + (weight * (0.05 + 0.16 * warm)).toFixed(3) + ')');
          glow.addColorStop(1, 'rgba(255,157,92,0)');
          ctx.fillStyle = glow;
          ctx.fill();
        }
        ctx.setLineDash(warm > cold ? [] : [2, 5]);
        ctx.strokeStyle = inks.heat + hex(weight * (warm > cold ? 0.85 : 0.6));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // The hull herself: a halo around her marker, wider with her size and
      // brighter with the drive lit.
      const inner = mark.size * 0.5;
      const outer = inner + 5 + 4 * Math.log10(1 + emission(hull.metres, hull.heat));
      const halo = ctx.createRadialGradient(mark.x, mark.y, inner, mark.x, mark.y, outer);
      halo.addColorStop(0, 'rgba(255,214,170,' + (0.3 + 0.6 * warm).toFixed(3) + ')');
      halo.addColorStop(0.45, 'rgba(255,157,92,' + (0.16 + 0.4 * warm).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(255,157,92,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, outer, 0, TAU);
      ctx.fill();
    }
    if (shown.signals && hull.posture !== 'silent' && ringed(hull)) {
      // A link is heard this far. A radar finds a frigate this far.
      const ring = around(hull.at, hull.posture === 'radar' ? radarReach(700) : signalReach.link);
      if (Math.hypot(ring[0].x - centre.x, ring[0].y - centre.y) < far) {
        trace(ring);
        if (hull.posture === 'radar') {
          ctx.fillStyle = inks.signals + hex(weight * 0.045);
          ctx.fill();
        }
        ctx.setLineDash(hull.posture === 'radar' ? [] : [6, 4]);
        ctx.strokeStyle = inks.signals + hex(weight * (hull.posture === 'radar' ? 0.85 : 0.6));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // A line from the ship that holds a contact to the contact she holds.
  for (const hull of picture.all) {
    const track = picture.held.get(hull.id);
    const by = track && picture.all.find((other) => other.id === track.by);
    if (!track || !by || !ringed(hull) || !shown[layerOf(track.source)]) continue;
    const from = markOf(by);
    const to = markOf(hull);
    const threat = hull.side === 'ours';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.setLineDash(threat ? [5, 4] : [1, 4]);
    ctx.strokeStyle = (threat ? inks.threat : track.source === 'Heat' ? inks.heat : inks.signals) + 'b0';
    ctx.lineWidth = threat ? 1.4 : 1;
    ctx.stroke();
  }
  ctx.restore();
}

// The tags, over the fleet's markers. Names go outward from the centre of
// the chart, so a tag sits on the inward edge of its hull's marker.
export function drawSensorTags(ctx: CanvasRenderingContext2D, picture: SensorPicture, marks: Marks) {
  ctx.save();
  ctx.font = '600 9px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const hull of picture.all) {
    const tag = sensorTag(picture, hull);
    const mark = marks.get(hull.id);
    if (!tag || !mark) continue;
    const inward = Math.hypot(mark.x, mark.y) < 1 ? Math.PI / 2 : Math.atan2(-mark.y, -mark.x);
    const w = ctx.measureText(tag.text).width + 8;
    const h = 13;
    const x = mark.x + Math.cos(inward) * mark.size * 0.52;
    const y = mark.y + Math.sin(inward) * mark.size * 0.52;
    ctx.fillStyle = '#041120f2';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = tag.color + '90';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = tag.color;
    ctx.fillText(tag.text, x, y + 0.5);
  }
  ctx.restore();
}
