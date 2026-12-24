import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { facilityKey, facilityPositions, orbitQuarter, supportRadius } from './facilities';
import { localHub } from '../lib/flight/ship-traffic';
import { fleetKey, fleetPositions } from './capitals';
import { relativeOrbit } from './orbit-track';
import { berthTrail, bodyTrack, circularTrack } from './ship-tracks';
import { trafficTracks, type ScopeTraffic } from './ship-tactical';
import type { DeckStatus } from './ship-ports';

export type Blip = {
  id: string;
  name: string;
  role: string;
  kind: 'flag' | 'ship' | 'station' | 'freight' | 'rescue' | 'enemy' | 'outgoing' | 'incoming';
  position: Vec3;
  velocity?: Vec3;
  past: Vec3[];
  future: Vec3[];
  inspect?: string;
  hull?: number;
  number?: number;
};
export type BattlePicture = {
  host: string;
  radius: number;
  extent: number;
  contacts: Blip[];
  impacts?: { position: Vec3; beam?: Vec3; age: number }[];
};

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
export const origin: Vec3 = [0, 0, 0];

export function relativeFix(contact: Blip, flag: Blip) {
  const offset = subtract(contact.position, flag.position);
  const range = norm(offset);
  const dv = contact.velocity && flag.velocity && subtract(contact.velocity, flag.velocity);
  const closing = dv && range > 1e-6 ? -dv.reduce((sum, n, i) => sum + n * offset[i], 0) / range : undefined;
  return { offset, range, closing, speed: dv && norm(dv) };
}

// All paths use the same translating, non-rotating frame. The Z component
// is signed height above the host's ecliptic plane, not surface altitude.
export function localPicture(s: DeckStatus, traffic: ScopeTraffic): BattlePicture {
  const ring = s.orbit ?? s.orbitFor(s.reference);
  const position = subtract(s.state.position, ring.position);
  const velocity = subtract(s.state.velocity, ring.velocity);
  const berth = berthTrail(s);
  const track = s.freeFlight && !s.planning ? relativeOrbit(ring, position, velocity) : undefined;
  const route = berth.length ? undefined : bodyTrack(s, ring.host.id);
  const contacts: Blip[] = [
    {
      id: 'aurora',
      name: 'Aurora',
      role: 'Flagship',
      kind: 'flag',
      position,
      velocity,
      past: berth.length ? berth.reverse() : (route?.past ?? []),
      future: track
        ? track.points.slice(0, 25)
        : berth.length
          ? circularTrack(position, scale(velocity, ring.period / TAU), 0.18)
          : (route?.future ?? []),
    },
  ];
  for (const { ship, period, offset, tangent, live, orbit } of fleetPositions(s, ring)) {
    const id = fleetKey(ship);
    contacts.push({
      id,
      inspect: id,
      name: ship.name,
      role: ship.kind,
      kind: 'ship',
      position: offset,
      velocity: scale(tangent, TAU / period),
      past: live ? [] : circularTrack(offset, tangent, -0.13).reverse(),
      future: live ? (orbit?.points.slice(0, 25) ?? []) : circularTrack(offset, tangent, 0.12),
    });
  }
  const lane = trafficTracks(s, traffic);
  const alert = lane?.tracks.some((t) => t.kind === 'signal') ? localHub(ring.host.id)?.slot : undefined;
  for (const { port, offset } of facilityPositions(s, ring)) {
    if (s.local?.range === 0 && port.slot === s.local.port.slot) continue;
    const id = facilityKey(port);
    const rescue = alert === port.slot;
    const external = (port.slot ?? 0) >= 8;
    const period = ring.period * (external ? supportRadius ** 1.5 : 1);
    const tangent: Vec3 = port.slot === null ? [-offset[1], offset[0], 0] : orbitQuarter(ring, offset);
    contacts.push({
      id,
      inspect: rescue ? 'distress' : id,
      name: port.name,
      role: rescue ? (traffic.assigned ? 'Rescue assigned' : 'Distress call') : external ? 'Support orbit' : 'Station',
      kind: rescue ? 'rescue' : 'station',
      position: offset,
      velocity: scale(tangent, TAU / period),
      past: [],
      future: circularTrack(offset, tangent, 0.15),
    });
  }
  if (lane?.approach) {
    const at = (f: number) => add(position, lane.approach(f));
    const path = (a: number, b: number) => Array.from({ length: 40 }, (_, i) => at(a + ((b - a) * i) / 39));
    contacts.push({
      id: 'freighter',
      inspect: 'freighter',
      name: lane.tracks.find((t) => t.kind === 'freighter')!.body.name,
      kind: 'freight',
      role: 'Freight approach',
      position: at(lane.progress),
      past: path(Math.max(0, lane.progress - 0.18), lane.progress),
      future: path(lane.progress, 1),
    });
  }
  return {
    host: ring.host.name,
    radius: ring.host.radiusKm,
    extent: Math.max(ring.radius * 1.9, norm(position) * 1.12),
    contacts,
  };
}

export type ViewAngle = { yaw: number; pitch: number; zoom: number };
export const initialView: ViewAngle = { yaw: 0.94, pitch: 0.91, zoom: 1 };
export function battleProjection(w: number, h: number, extent: number, view: ViewAngle, center: Vec3 = origin) {
  const { yaw, pitch, zoom } = view;
  const pixels = (Math.max(1, Math.min(w * 0.43, h * 0.48)) / extent) * zoom;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const project = ([x, y, z]: Vec3) => {
    const a = x - center[0],
      b = y - center[1],
      c = z - center[2],
      north = sy * a + cy * b;
    return {
      x: w / 2 + (cy * a - sy * b) * pixels,
      y: h / 2 - (north * sp + c * cp) * pixels,
      depth: c * sp - north * cp,
    };
  };
  // Keep a useful density as the admiral moves between formation and system scales.
  const unit = 10 ** Math.floor(Math.log10(48 / pixels));
  const step = unit * ([1, 2, 5, 10].find((n) => n * unit * pixels >= 40) ?? 10);
  return { project, pixels, step, center };
}
