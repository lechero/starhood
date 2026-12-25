import { subtract } from '../lib/flight/propagator';
import type { Vec3 } from '../lib/astro/kepler';
import type { Unit, VesselBattle } from './vessel-battle';

export const stationDistance = { Patrol: 2800, Defend: 850 };
export const priorities = ['Any', 'Fighters', 'Ordnance', 'Ships'] as const;
export type Priority = (typeof priorities)[number];
export type Guard = { kind: 'Patrol' | 'Defend'; target: number; priority: Priority };
export type Station = Guard & { phase: number };

// Fill gaps in an existing screen without moving a flight already on station.
export function stationPhases(occupied: number[], count: number) {
  const turn = 2 * Math.PI;
  if (!occupied.length) return Array.from({ length: count }, (_, i) => (i * turn) / count);
  const phases = [...occupied].sort((a, b) => a - b);
  return Array.from({ length: count }, () => {
    let gap = phases[0] + turn - phases[phases.length - 1];
    let end = phases.length;
    for (let i = 1; i < phases.length; i++) {
      const width = phases[i] - phases[i - 1];
      if (width > gap) {
        gap = width;
        end = i;
      }
    }
    const phase = (phases[end - 1] + gap / 2) % turn;
    phases.splice(phase < phases[0] ? 0 : end, 0, phase);
    return phase;
  });
}

// Use the original seat numbers even after casualties. Each flight launches
// an inner and an outer pair. Story pickets have their own numbered roster.
export function fighterGroups(game: VesselBattle, id: number) {
  const pilot = game.get(id);
  const ready = (u: Unit) => u.friendly && u.kind === 'Fighter' && u.hp > 0 && !game.deck?.returning(u);
  if (!pilot || !ready(pilot)) return;
  const squadron = game.units.filter((u) => ready(u) && u.deck?.seat?.squadron === pilot.deck?.seat?.squadron);
  const pair = (u: Unit) => Math.floor(((u.deck?.seat?.number ?? u.wingNumber ?? 0) - 1) / 2);
  const mate = squadron.find((u) => u !== pilot && pair(u) === pair(pilot) && pair(u) >= 0);
  return { solo: [pilot], pair: mate ? [pilot, mate] : [], squadron };
}

export function threatClass(u: Pick<Unit, 'kind'>) {
  return u.kind === 'Fighter' ? 'Fighters' : u.kind === 'Missile' || u.kind === 'Torpedo' ? 'Ordnance' : 'Ships';
}

// Keep an explicit anchor through roster edits. If that ally joins the
// flight, require a new choice rather than quietly guarding the flagship.
export function flightTargets<T extends Pick<Unit, 'id' | 'kind' | 'friendly'>>(
  tracks: T[],
  members: number[],
  mission: 'Attack' | Guard['kind'],
  priority: Priority,
  chosen: number | undefined,
  suggested: number | undefined,
) {
  const attack = mission === 'Attack';
  const options = tracks.filter((t) =>
    attack
      ? !t.friendly && (priority === 'Any' || threatClass(t) === priority)
      : t.friendly && threatClass(t) !== 'Ordnance' && !members.includes(t.id),
  );
  const selected = options.find((t) => t.id === chosen);
  const marked =
    !attack && chosen !== undefined ? selected : (selected ?? options.find((t) => t.id === suggested) ?? options[0]);
  return { options, marked };
}

// All steering is in the encounter frame. A screen stays close to the
// protected hull. Patrols sweep a wider circle and can pursue farther out.
export function stationOrders(game: VesselBattle, u: Unit, anchor: Unit, task: Station) {
  const patrol = task.kind === 'Patrol';
  const radius = anchor.length / 2 + stationDistance[task.kind];
  const angle = task.phase + (patrol ? game.time * 0.045 : 0);
  const offset: Vec3 = [radius * Math.cos(angle), radius * Math.sin(angle), 180 * Math.sin(angle)];
  let pick: Unit | undefined;
  let best = Infinity;
  for (const other of game.units) {
    if (other.friendly || !other.hp || other.deck?.mechanical || game.tracks.of(other)?.source === 'Lost') continue;
    const type = threatClass(other);
    if (task.priority !== 'Any' && type !== task.priority) continue;
    const range = Math.hypot(...subtract(other.position, anchor.position));
    if (range > radius + (patrol ? 4800 : 3000)) continue;
    const distance = Math.hypot(...subtract(other.position, u.position));
    // Screens stay on station. A distant inbound missile must not
    // distract a defender from one already crossing its gun envelope.
    if ((!patrol || type === 'Ordnance') && !game.gunSolution(u, other, distance)) continue;
    const inbound = type === 'Ordnance' && other.target === anchor.id;
    const score = distance + range * 0.4 - (inbound ? 4000 : other.target === anchor.id ? 1200 : 0);
    if (score < best) {
      best = score;
      pick = other;
    }
  }
  u.target = pick?.id ?? 0;
  // Defenders keep their station while firing, leaving no hole in the screen.
  if (patrol && pick && threatClass(pick) !== 'Ordnance') {
    const separation = Math.max(450, pick.length * 0.6) / radius;
    const point = pick.position.map((v, i) => v + offset[i] * separation) as Vec3;
    return { point, drift: pick.velocity };
  }
  const point: Vec3 = [anchor.position[0] + offset[0], anchor.position[1] + offset[1], anchor.position[2] + offset[2]];
  const drift: Vec3 = [...anchor.velocity];
  if (patrol) {
    drift[0] -= offset[1] * 0.045;
    drift[1] += offset[0] * 0.045;
  }
  return { point, drift };
}

// Cut across a missile's path instead of trying to match its speed.
export function interceptPoint(unit: Unit, round: Pick<Unit, 'position' | 'velocity'>): Vec3 {
  const dp = subtract(round.position, unit.position);
  const dv = subtract(round.velocity, unit.velocity);
  const dot = dp[0] * dv[0] + dp[1] * dv[1] + dp[2] * dv[2];
  const lead = Math.min(5, Math.max(0, -dot / Math.max(1, Math.hypot(...dv) ** 2)));
  return round.position.map((n, i) => n + round.velocity[i] * lead) as Vec3;
}
