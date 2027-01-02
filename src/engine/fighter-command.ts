import type { Vec3 } from '../lib/astro/kepler';
import { FIGHTER_RANGE, FLIGHT_RADIUS, FORMATION_RADIUS, SORTIE_RANGE } from '../lib/flight/ranges';
import { subtract } from '../lib/flight/propagator';
import { craftDrive, gravity } from './aurora/flight-physics';
import type { Unit, VesselBattle } from './vessel-battle';

/** How far off the hull each mission keeps, in metres. A patrol stays inside
 * the reach of its own guns, so that it still covers the ship it circles. */
export const stationDistance = { Patrol: 100_000, Defend: 850 };
// Once round in two hours. Thrust pays for every turn in free fall, and a
// quicker lap would use up a fighter's Δv.
const lap = (2 * Math.PI) / 7200;
// Radius in km. Leave a quarter of the plot outside the gun ring.
// The sortie overview belongs to the scope, beyond the local 3D scene.
export const fighterViews = [
  { name: 'Close', km: FORMATION_RADIUS },
  { name: 'Flight', km: FLIGHT_RADIUS },
  { name: 'Guns', km: (4 * FIGHTER_RANGE) / 3 },
] as const;
export const sortieView = { name: 'Sortie', km: SORTIE_RANGE * 1.25 };
export const priorities = ['Any', 'Fighters', 'Ordnance', 'Ships'] as const;
export type Priority = (typeof priorities)[number];
// A patrol with a `post` holds one place, in metres from whom it guards, and
// fights from there. Without one it flies its ring and goes out to meet a threat.
export type Guard = { kind: 'Patrol' | 'Defend'; target: number; priority: Priority; post?: Vec3 };
export type Station = Guard & { phase: number };
/** Metres from a post to each craft that holds it. */
export const postRing = 6000;
/** What the guns of a fighter do: seconds between two bursts, the share of
 * them that hits, and the hit points each takes off another craft or a ship.
 * The battle has the same figures (`resolve` in vessel-battle.ts), and a test
 * holds the two together. */
export const fighterGuns = { cycle: 2.8, odds: 0.5, craft: 4, ship: 2, hull: 24 };
/** Δv nobody spends on a fight, in m/s: ours keep the way home, theirs the landing. */
const kept = { ours: 1800, theirs: 200 };
type Fix = { position: Vec3; velocity: Vec3 };

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (from: Vec3, line: Vec3, size: number): Vec3 => {
  const n = size / Math.max(1e-9, Math.hypot(...line));
  return [from[0] + line[0] * n, from[1] + line[1] * n, from[2] + line[2] * n];
};

/** Places on a ring for `count` more craft, as angles. They go in the widest
 * gaps, so a flight already on station is not moved to make room. */
export function stationPhases(occupied: number[], count: number) {
  const turn = 2 * Math.PI;
  if (!occupied.length) return Array.from({ length: count }, (_, i) => (i * turn) / count);
  const taken = [...occupied].sort((a, b) => a - b);
  return Array.from({ length: count }, () => {
    let widest = 0;
    let after = 0;
    taken.forEach((phase, i) => {
      const gap = (taken[i + 1] ?? taken[0] + turn) - phase;
      if (gap <= widest) return;
      widest = gap;
      after = i;
    });
    const phase = (taken[after] + widest / 2) % turn;
    taken.push(phase);
    taken.sort((a, b) => a - b);
    return phase;
  });
}

// Use the original seat numbers even after casualties. Each flight launches
// an inner and an outer pair. Story pickets have their own numbered roster.
export function fighterGroups(game: VesselBattle, id: number) {
  const pilot = game.get(id);
  const ready = (u: Unit) => u.friendly && u.kind === 'Fighter' && u.hp > 0 && !game.deck?.returning(u);
  if (!pilot || !ready(pilot)) return;
  // Selection order survives a checkpoint. Put the chosen lead first for
  // every group size without renumbering seats or changing the roster.
  const others = game.units.filter(
    (u) => u !== pilot && ready(u) && u.deck?.seat?.squadron === pilot.deck?.seat?.squadron,
  );
  const pair = (u: Unit) => Math.floor(((u.deck?.seat?.number ?? u.wingNumber ?? 0) - 1) / 2);
  const mate = others.find((u) => pair(u) === pair(pilot) && pair(u) >= 0);
  return { solo: [pilot], pair: mate ? [pilot, mate] : [], squadron: [pilot, ...others] };
}

// Size alone is ambiguous. A box can span two unrelated seats or include
// a returning craft. Never turn either selection into an entire squadron.
export function flightSize(group: NonNullable<ReturnType<typeof fighterGroups>>, selected: ReadonlySet<number>) {
  return (['solo', 'pair', 'squadron'] as const).find((key) => {
    const members = group[key];
    return members.length > 0 && members.length === selected.size && members.every((u) => selected.has(u.id));
  });
}

/** The flight and shared guard order that the bridge can pick up from the plot. */
export function selectedFlight(game: VesselBattle) {
  const { selected, tasks } = game.commands;
  const id = selected.values().next().value;
  if (id === undefined) return;
  const group = fighterGroups(game, id);
  if (!group) return;
  const size = flightSize(group, selected);
  if (!size) return;
  const task = tasks.get(id);
  const shared = task && 'priority' in task && group[size].every((u) => {
    const other = tasks.get(u.id);
    return other?.kind === task.kind && other.target === task.target && other.priority === task.priority;
  });
  return { lead: group.solo[0], size, guard: shared ? task : undefined };
}

export function threatClass(u: Pick<Unit, 'kind'>) {
  return u.kind === 'Fighter' || u.kind === 'Scout' || u.kind === 'Sensor' ? 'Fighters' : u.kind === 'Ship' || u.kind === 'Shuttle' ? 'Ships' : 'Ordnance';
}

/** What a flight can be sent after or told to protect, and which of it is
 * marked. A chosen ally stays chosen as the flight grows. If she joins it
 * herself nobody is marked, rather than quietly guarding the flagship. */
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
      ? !t.friendly && t.kind !== 'Slug' && (priority === 'Any' || threatClass(t) === priority)
      : t.friendly && threatClass(t) !== 'Ordnance' && !members.includes(t.id),
  );
  const find = (id?: number) => options.find((t) => t.id === id);
  const fallback = attack || chosen === undefined ? (find(suggested) ?? options[0]) : undefined;
  return { options, marked: find(chosen) ?? fallback };
}

/** Δv a fighter may spend and still get home, in m/s. */
export const spareOf = (u: Pick<Unit, 'deltaV' | 'friendly'>) => u.deltaV - (u.friendly ? kept.ours : kept.theirs);

/** Hostiles of a group that are fought at the same time. Sent at all of them at
 * once, every pair needs so long for its own that the others shoot unhindered. */
const atOnce = 2;
/** Who goes after whom when fighters are sent at a group. Wingmen stay together,
 * and each pair takes the hostile that the fewest others are after, the nearest
 * first. `taken` counts those who are after one already. */
export function shareOut<T extends { id: number; position: Vec3 }>(
  members: readonly { position: Vec3 }[],
  hostiles: readonly T[],
  taken: ReadonlyMap<number, number> = new Map(),
): T[] {
  const load = new Map(hostiles.map((h) => [h.id, taken.get(h.id) ?? 0]));
  let pair: T;
  return members.map((u, i) => {
    if (i % 2 === 0) {
      const off = (h: T) => Math.hypot(...subtract(h.position, u.position));
      const busy = hostiles.filter((h) => load.get(h.id));
      pair = (busy.length < atOnce ? hostiles : busy).reduce((best, h) => {
        const less = load.get(h.id)! - load.get(best.id)!;
        return less < 0 || (!less && off(h) < off(best)) ? h : best;
      });
    }
    load.set(pair.id, load.get(pair.id)! + 1);
    return pair;
  });
}

/** Where a contact passes a fighter that only coasts: in how many seconds,
 * and how far off, as a line from the fighter. */
export function crossing(u: Fix, contact: Fix) {
  const offset = subtract(contact.position, u.position);
  const drift = subtract(contact.velocity, u.velocity);
  const seconds = Math.max(0, -dot(offset, drift) / Math.max(1e-9, dot(drift, drift)));
  const miss = offset.map((x, i) => x + drift[i] * seconds) as Vec3;
  return { offset, drift, seconds, miss };
}

// They stand off a little and circle, inside the reach of their guns.
const standoff = 60_000;
/** The speed at which a fighter closes on a contact that she can match. */
const brisk = (spare: number, range: number) =>
  Math.min(spare / 3, Math.sqrt(1.2 * craftDrive.eagles.g * gravity * Math.abs(range - standoff)));

// Fighters have little Δv. They match what is slow, and get in line with what
// goes by too fast to follow, such as a round.
export function pursue(u: Fix & Pick<Unit, 'deltaV' | 'friendly'>, contact: Fix): [Vec3, number] {
  const { g } = craftDrive.eagles;
  const spare = spareOf(u);
  if (spare <= 0) return [u.velocity, 0];
  const { offset, drift, seconds, miss } = crossing(u, contact);
  const range = Math.max(1, Math.hypot(...offset));
  if (Math.hypot(...drift) > spare / 2) {
    const wide = Math.hypot(...miss);
    if (seconds <= 1 || wide < 80_000) return [u.velocity, 0];
    return [along(u.velocity, miss, Math.min(spare / 3, (wide - 50_000) / seconds)), g];
  }
  return [along(contact.velocity, offset, Math.sign(range - standoff) * brisk(spare, range)), g];
}

/** The deck a fighter has to get back to, and the Δv she needs for it from so far off. */
export interface Berth extends Fix {
  cost(distance: number): number;
}
/** Nobody sets out more slowly than this, in m/s. */
const dawdle = 150;
/** The fastest she can close, up to `asked`, and still pay for the way home from
 * where the contact is. Undefined if she cannot go there and back at all. */
function affordable(u: Fix & Pick<Unit, 'deltaV'>, contact: Fix, offset: Vec3, asked: number, home: Berth) {
  const off = Math.hypot(...subtract(contact.position, home.position));
  const purse = u.deltaV - home.cost(Math.max(0, off - 500 * FIGHTER_RANGE)) - 200;
  const pays = (speed: number) => {
    const fly = along(contact.velocity, offset, speed);
    return Math.hypot(...subtract(fly, u.velocity)) + Math.hypot(...subtract(fly, home.velocity)) <= purse;
  };
  if (pays(asked)) return asked;
  let low = Math.min(asked, dawdle),
    high = asked;
  if (!pays(low)) return;
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    if (pays(mid)) low = mid;
    else high = mid;
  }
  return low;
}

/** The stick of a fighter with orders to attack. She closes like any other, but
 * burns nothing while the contact comes to her guns by itself, or stays under
 * them. To slow such a one down she would have to race it backwards, and that
 * empties her tank in under a minute. With a deck to go `home` to, she flies no
 * faster than she can pay for: far out, one in a hurry has to turn back at once. */
export function press(u: Fix & Pick<Unit, 'deltaV' | 'friendly'>, contact: Fix, home?: Berth): [Vec3, number] {
  const { offset, drift, miss, seconds } = crossing(u, contact);
  const guns = 1000 * FIGHTER_RANGE;
  const range = Math.hypot(...offset);
  const speed = Math.hypot(...drift);
  const nears = -dot(offset, drift);
  const spare = spareOf(u);
  const asked = brisk(spare, range);
  const pace = home && spare > 0 ? affordable(u, contact, offset, asked, home) : asked;
  if (range < guns) {
    // When she would leave the ring if nobody burned.
    const leaves = (Math.sqrt(nears * nears + speed * speed * (guns * guns - range * range)) + nears) / speed ** 2;
    if (!(leaves <= 30) || pace === undefined) return [u.velocity, 0];
  } else {
    // Short of fuel but on her way, she lets it run. A burn now would only send her home.
    const enough = pace === undefined ? dawdle : 0.98 * pace;
    if (Math.hypot(...miss) < 0.6 * guns && nears / range >= enough) return [u.velocity, 0];
  }
  // And if she drifts off the line, a nudge aside is all she pays for.
  if (pace === undefined && range > guns && nears / range >= dawdle)
    return [along(u.velocity, miss, (Math.hypot(...miss) - 0.3 * guns) / Math.max(1, seconds)), craftDrive.eagles.g];
  if (pace === undefined || pace === asked || speed > spare / 2) return pursue(u, contact);
  return [along(contact.velocity, offset, Math.sign(range - standoff) * pace), craftDrive.eagles.g];
}

// A screen stays close to the hull it protects and fires at what its guns
// reach. A patrol sweeps a wider circle and flies out to meet a threat.
export function stationOrders(game: VesselBattle, u: Unit, anchor: Unit, task: Station) {
  const patrol = task.kind === 'Patrol';
  const guns = 1000 * FIGHTER_RANGE;
  const { post } = task;
  const sweeps = patrol && !post;
  const radius = post ? postRing : anchor.length / 2 + stationDistance[task.kind];
  const angle = task.phase + (sweeps ? game.time * lap : 0);
  const offset: Vec3 = [radius * Math.cos(angle), radius * Math.sin(angle), 0.06 * radius * Math.sin(angle)];
  if (post) for (let i = 0; i < 3; i++) offset[i] += post[i];
  let pick: Unit | undefined;
  let best = Infinity;
  for (const other of game.units) {
    // Nothing stops a slug.
    if (other.friendly || !other.hp || other.kind === 'Slug' || other.deck?.mechanical) continue;
    if (!game.tracks.held(other)) continue;
    const type = threatClass(other);
    if (task.priority !== 'Any' && type !== task.priority) continue;
    const range = Math.hypot(...subtract(other.position, anchor.position));
    if (range > 1000 * SORTIE_RANGE) continue;
    const distance = Math.hypot(...subtract(other.position, u.position));
    // Screens stay on station. A distant inbound missile must not
    // distract a defender from one already crossing its gun envelope.
    if ((!sweeps || type === 'Ordnance') && !game.gunSolution(u, other, distance)) continue;
    const inbound = type === 'Ordnance' && other.target === anchor.id;
    const score = distance + range * 0.4 - guns * (inbound ? 2.5 : other.target === anchor.id ? 0.75 : 0);
    if (score < best) {
      best = score;
      pick = other;
    }
  }
  u.target = pick?.id ?? 0;
  const drift: Vec3 = [...anchor.velocity];
  if (sweeps) {
    drift[0] -= offset[1] * lap;
    drift[1] += offset[0] * lap;
  }
  const point: Vec3 = [anchor.position[0] + offset[0], anchor.position[1] + offset[1], anchor.position[2] + offset[2]];
  // Defenders keep their station while firing, leaving no hole in the screen.
  const chase = sweeps && pick && threatClass(pick) !== 'Ordnance' ? game.tracks.estimate(pick) : undefined;
  return { point, drift, chase };
}
