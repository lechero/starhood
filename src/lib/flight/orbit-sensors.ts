import { TAU } from '../astro/constants';
import { solveKepler, type Vec3 } from '../astro/kepler';
import { HELM_HORIZON_KM } from './nav-plot';
import { subtract } from './propagator';
import { LINK_RANGE, PULSE_RANGE, QUIET_RANGE, RADAR_HEARD, radarReach, reconCraft, silentRange } from './ranges';
import { shadowed } from './sight';

export interface RangeBand {
  label: string;
  short: string;
  km: number;
  color: string;
  dash: readonly number[];
}
export interface ProbeFlight {
  world: string;
  since: number;
  period: number;
  // Radius and prograde quarter-turn, in km from the launch world.
  u: Vec3;
  v: Vec3;
}
export interface Instruments {
  bands: RangeBand[];
  gain: number;
  radar: boolean;
  sweeping: boolean;
  probe?: ProbeFlight;
}
export interface Mask { name: string; at: Vec3; radius: number }
export interface Relay { name: string; network: string; at: Vec3 }
export type Origin = 'Infrared' | 'Radio' | 'Radar' | 'Pulse' | 'Drone' | 'IFF' | 'Chart';
export interface Report {
  source: Origin;
  blockedBy?: string;
  via?: string;
}
export const sourceInk: Record<Origin, string> = {
  Infrared: '#7deeff', Radio: '#7deeff', Radar: '#ffcb81', Pulse: '#ffcb81',
  Drone: '#90f4b4', IFF: '#c5adff', Chart: '#b0bfd0',
};
export const sensorTag = (r: Report) => ({
  text: r.source === 'Infrared' ? 'IR' : r.source.toUpperCase(),
  color: sourceInk[r.source],
});

// A phasing ellipse. Two revolutions take three berth periods, bringing the
// drone back to the launch station without teleporting it through the world.
export function probeOffset(p: ProbeFlight, now: number): Vec3 | undefined {
  const phase = (now - p.since) / p.period;
  if (phase < 0 || phase >= 3) return;
  const scale = 1.5 ** (2 / 3);
  const e = 1 - 1 / scale;
  const angle = solveKepler(TAU * phase / 1.5, e);
  return p.u.map((x, i) => scale * ((Math.cos(angle) - e) * x + Math.sqrt(1 - e * e) * Math.sin(angle) * p.v[i])) as Vec3;
}

const zero: Vec3 = [0, 0, 0];
export function blocker(masks: Mask[], from: Vec3, to: Vec3) {
  return masks.find(m => shadowed(subtract(from, m.at), subtract(to, m.at), m.radius));
}

// All vectors here are true displacements from the player, never camera
// coordinates. A station backbone joins sites around ONE world. A ship
// needs a clear short link to one site. Another can hear the transponder.
export function receiver(fit: Instruments, masks: Mask[], relays: Relay[], drone?: Vec3) {
  const link = relays.filter(r => Math.hypot(...r.at) <= LINK_RANGE && !blocker(masks, zero, r.at))
    .sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at))[0];
  const sites = link ? relays.filter(r => r.network === link.network) : [];
  const droneLinked = !!drone && Math.hypot(...drone) <= RADAR_HEARD && !blocker(masks, zero, drone);
  function read(at: Vec3, metres: number, silent = false): Report | undefined {
    const km = Math.hypot(...at);
    if (km > HELM_HORIZON_KM) return;
    const blockedBy = blocker(masks, zero, at)?.name;
    const via = !silent && sites.find(r => Math.hypot(...subtract(r.at, at)) <= HELM_HORIZON_KM &&
      !blocker(masks, r.at, at))?.name;
    const heat = silent ? Math.min(QUIET_RANGE, silentRange(metres)) : QUIET_RANGE;
    let source: Origin | undefined;
    if (!blockedBy) {
      // Report the most precise fix available. A radar return still has a
      // separate identification source when a station knows the transponder.
      if (fit.sweeping && km <= PULSE_RANGE) source = 'Pulse';
      else if (fit.radar && km <= radarReach(metres) * fit.gain) source = 'Radar';
      else if (!silent && km <= LINK_RANGE * fit.gain) source = 'Radio';
      else if (km <= heat * fit.gain) source = 'Infrared';
    }
    if (!source && drone && droneLinked && Math.hypot(...subtract(at, drone)) <= heat * reconCraft.Sensor.passive &&
        !blocker(masks, drone, at)) source = 'Drone';
    if (!source && via) source = 'IFF';
    if (source) return { source, blockedBy, via: via || undefined };
  }
  return { fit, masks, link, drone, droneLinked, read };
}

export interface TrafficTrack extends Report {
  name: string;
  key: string;
  range: number;
  kind: 'ship' | 'station';
}
export type OrbitWatch = ReturnType<typeof receiver> & { origin: Vec3; tracks: Map<string, TrafficTrack> };

// A horizontal slice of each sphere at ship height. Include both tangents
// explicitly so even a moon narrower than one sampling step cuts the arc.
export function horizon(masks: Mask[], km: number) {
  const angles = Array.from({ length: 129 }, (_, i) => TAU * i / 128);
  const discs = masks.flatMap(({ at: [x, y, z], radius, name }) => {
    const r2 = radius ** 2 - z ** 2;
    const d = Math.hypot(x, y);
    if (r2 <= 0 || d - Math.sqrt(r2) >= km) return [];
    const a = Math.atan2(y, x);
    const half = Math.asin(Math.min(1, Math.sqrt(r2) / d));
    for (const edge of [a - half, a + half]) {
      for (const delta of [-1e-7, 1e-7]) angles.push((edge + delta + TAU) % TAU);
    }
    return [{ x, y, name, c: d * d - r2 }];
  });
  return angles.sort((a, b) => a - b).map(angle => {
    const x = Math.cos(angle), y = Math.sin(angle);
    let distance = km, masked: string | undefined;
    for (const disc of discs) {
      const along = disc.x * x + disc.y * y;
      const delta = along * along - disc.c;
      if (delta < 0 || along < 0) continue;
      const near = Math.max(0, along - Math.sqrt(delta));
      if (near < distance) { distance = near; masked = disc.name; }
    }
    return { angle, distance, masked };
  });
}
