import type { Vec3 } from '../../lib/astro/kepler';
import { PD_RANGE } from '../../lib/flight/ranges';
import { subtract } from '../../lib/flight/propagator';
import { homeCost } from '../admiral-deck';
import { craftDrive } from '../aurora/flight-physics';
import { bearing } from '../battle-bearing';
import { salvo } from '../battle-outlook';
import { spareOf, threatClass } from '../fighter-command';
import { facing, isRound, type Unit, type VesselBattle } from '../vessel-battle';
import type { AirFlight, AirGroup, AirPicture, AirTrack } from './types';

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const unitOf = (v: Vec3): Vec3 | undefined => {
  const n = length(v);
  return n > 1e-6 ? [v[0] / n, v[1] / n, v[2] / n] : undefined;
};
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
// From the end of the catapult until the bow is clear and the pilot has her.
const clearing = 2.5;
/** Seconds from the order to launch until a flight is free of an idle deck, and for each flight that is before her. */
const scramble = 8;
const perFlight = 5;
const craft = (u: Unit) => u.kind === 'Fighter' || u.kind === 'Shuttle' || u.kind === 'Scout' || u.kind === 'Sensor';

/** The flight a craft of ours belongs to. Those off the deck keep the seats
 * they launched from, and pickets fly two by two. */
function flightOf(u: Unit) {
  const seat = u.deck?.seat;
  if (seat) return { id: 'S' + seat.squadron + '-' + seat.flight, squadron: seat.squadron, flight: seat.flight + 1 };
  if (u.kind === 'Fighter' && u.wingNumber) {
    const pair = Math.floor((u.wingNumber - 1) / 2) + 1;
    return { id: 'P' + pair, flight: pair };
  }
  return { id: 'U' + u.id, flight: 0 };
}

/** What she is doing, in the words of the bridge. */
function doing(game: VesselBattle, u: Unit) {
  if (game.deck?.returning(u)) return u.deck?.outbound ? 'Recall queued' : u.deck!.stage;
  if (u.recon) return u.recon.order;
  const task = game.commands.tasks.get(u.id);
  if (task) return task.kind + ('target' in task ? ' ' + (game.get(task.target)?.name ?? 'a lost contact') : '');
  const stage = u.deck?.stage;
  if (stage && stage !== 'Under orders') return stage;
  const prey = game.get(u.target);
  return prey?.hp && !prey.friendly ? 'After ' + prey.name : 'Free to engage';
}

function trackOf(game: VesselBattle, u: Unit): AirTrack {
  const { tracks, flag } = game;
  const fix = tracks.estimate(u);
  const seen = bearing(flag, fix);
  const held = tracks.of(u);
  const stage = u.friendly ? 'Solution' : tracks.stage(u, seen.range);
  const told = stage === 'Solution';
  const velocity = subtract(fix.velocity, flag.velocity);
  const nose = u.kind === 'Ship' && told ? facing(u) : (unitOf(velocity) ?? (u.friendly ? [1, 0, 0] : [-1, 0, 0]));
  const flies = u.friendly && craft(u);
  const deck = flies ? u.deck : undefined;
  return {
    id: u.id,
    name: u.name,
    model: told ? u.model : 'unknown',
    kind: u.kind,
    friendly: u.friendly,
    at: subtract(fix.position, flag.position),
    velocity,
    nose,
    range: seen.range,
    closing: seen.closure,
    error: fix.spread,
    stage,
    source: u.friendly ? 'Link' : (held?.source ?? 'Unseen'),
    lost: fix.lost,
    masked: game.space.occluded(flag.position, fix.position, game.origin),
    hull: isRound(u) || !told ? undefined : Math.ceil((100 * u.hp) / u.maxHp),
    strength: isRound(u) || !told ? undefined : u.hp,
    target: (u.friendly || isRound(u)) && u.target ? u.target : undefined,
    flight: flies ? flightOf(u).id : undefined,
    fuel: flies ? Math.min(1, u.deltaV / craftDrive[deck?.craft ?? 'eagles'].deltaV) : undefined,
    spare: flies ? (deck ? u.deltaV - game.deck!.bingo(u) : spareOf(u)) : undefined,
    deltaV: flies ? u.deltaV : undefined,
    wait: deck?.launching ? Math.max(0, u.ignition - u.age) + clearing : undefined,
    action: flies ? doing(game, u) : undefined,
    returning: flies ? !!game.deck?.returning(u) : undefined,
    held: deck?.mechanical,
    trail(most = 24) {
      const { points } = tracks.history(u);
      const path = points.length || !u.friendly ? points : u.trail;
      const step = Math.max(1, Math.ceil(path.length / most));
      // Count back from the newest point, so that the path does not jump as it grows.
      const kept: Vec3[] = [];
      for (let i = path.length - 1; i >= 0; i -= step) kept.push(subtract(path[i], flag.position));
      return kept.reverse();
    },
  };
}

function flightsOf(game: VesselBattle, tracks: AirTrack[]): AirFlight[] {
  const members = new Map<string, AirTrack[]>();
  for (const t of tracks) {
    if (!t.flight) continue;
    const list = members.get(t.flight);
    if (list) list.push(t);
    else members.set(t.flight, [t]);
  }
  return [...members].map(([id, list]) => {
    const pilot = (t: AirTrack) => game.get(t.id)!;
    const lead = list.find((t) => !t.held && !t.returning) ?? list[0];
    const { squadron, flight } = flightOf(pilot(lead));
    const task = game.commands.tasks.get(lead.id);
    const call = squadron === undefined ? undefined : game.deck?.plan.squadrons[squadron].call;
    const anchor = task && 'target' in task ? game.get(task.target) : undefined;
    const order: AirFlight['order'] =
      task?.kind === 'Attack'
        ? { kind: task.kind, target: task.target, among: task.among }
        : task?.kind === 'Patrol' || task?.kind === 'Defend'
          ? {
              kind: task.kind,
              target: task.target,
              priority: task.priority,
              at: task.post && anchor && plus(subtract(anchor.position, game.flag.position), task.post),
            }
          : task?.kind === 'Move'
            ? { kind: task.kind }
            : undefined;
    const roster = game.deck?.plan.seats.filter((s) => s.squadron === squadron && s.flight === flight - 1);
    return {
      id,
      name: call ? call + ' ' + flight : flight ? lead.name.replace(/ \d+$/, '') + ' pair ' + flight : lead.name,
      squadron,
      members: list,
      seats: Math.max(list.length, squadron === undefined ? (flight ? 2 : 1) : (roster?.length ?? 0)),
      lead,
      fuel: Math.min(...list.map((t) => t.fuel ?? 1)),
      spare: Math.min(...list.map((t) => t.spare ?? Infinity)),
      status: lead.returning ? 'Returning' : pilot(lead).deck?.launching ? 'Launching' : order ? 'Ordered' : 'Free',
      berth: !!pilot(lead).deck,
      action: lead.action ?? '',
      order,
    };
  });
}

const sizes = ['Lead group', 'Second group', 'Third group', 'Fourth group', 'Fifth group'];
function summed(id: string, name: string, kind: AirGroup['kind'], members: AirTrack[]): AirGroup {
  const middle = (key: 'at' | 'velocity') =>
    [0, 1, 2].map((i) => members.reduce((sum, t) => sum + t[key][i], 0) / members.length) as Vec3;
  const at = middle('at'),
    velocity = middle('velocity');
  const seen = bearing({ position: [0, 0, 0], velocity: [0, 0, 0] }, { position: at, velocity });
  return {
    id,
    name,
    kind,
    members,
    at,
    velocity,
    spread: Math.max(...members.map((t) => length(subtract(t.at, at)))),
    range: seen.range,
    closing: seen.closure,
  };
}
/** Who flies with whom. Two contacts belong together when they are near one
 * another for how far off they are, so a raid at the edge of the plot is one
 * group and comes apart into several on the way in. */
function groupsOf(game: VesselBattle, tracks: AirTrack[]): AirGroup[] {
  const groups: AirGroup[] = [];
  const salvos = new Map<string, AirTrack[]>();
  for (const t of tracks) {
    if (t.friendly || !isRound(t)) continue;
    const key = [t.kind, t.target, game.get(t.id)!.launcher].join();
    const list = salvos.get(key);
    if (list) list.push(t);
    else salvos.set(key, [t]);
  }
  for (const list of salvos.values()) {
    const { id, kind } = list[0];
    groups.push(summed('R' + id, salvo(kind, list.length), 'Ordnance', list));
  }
  for (const kind of ['Craft', 'Ships'] as const) {
    const left = tracks.filter(
      (t) => !t.friendly && !isRound(t) && (threatClass(t) === 'Ships') === (kind === 'Ships'),
    );
    const found: AirTrack[][] = [];
    while (left.length) {
      const members = [left.pop()!];
      for (let i = 0; i < members.length; i++) {
        const link = Math.max(60_000, 0.06 * members[i].range);
        for (let k = left.length - 1; k >= 0; k--)
          if (length(subtract(left[k].at, members[i].at)) < link) members.push(...left.splice(k, 1));
      }
      found.push(members.sort((a, b) => a.range - b.range));
    }
    found
      .sort((a, b) => a[0].range - b[0].range)
      .forEach((members, i) => {
        const id = (kind === 'Craft' ? 'C' : 'V') + Math.min(...members.map((t) => t.id));
        const alone = kind === 'Ships' && members.length === 1;
        const name = alone ? members[0].name : kind === 'Ships' ? members.length + ' ships' : (sizes[i] ?? 'Far group');
        groups.push(summed(id, name, kind, members));
      });
  }
  for (const group of groups) for (const t of group.members) t.group = group.id;
  return groups;
}

/** How a body that coasts near the carrier falls away from her, in the pull of the world they circle. */
function tide(game: VesselBattle): AirPicture['pull'] {
  const world = game.space.primaryFor(game.flag.position, game.origin);
  if (!world) return () => [0, 0, 0];
  const here = plus(world.position, subtract(game.flag.position, game.origin));
  const fall = (r: Vec3) => -world.mu / length(r) ** 3;
  const own = fall(here);
  return (at) => {
    const there = plus(here, at);
    const k = fall(there);
    return [there[0] * k - here[0] * own, there[1] * k - here[1] * own, there[2] * k - here[2] * own];
  };
}

/** When each squadron could have its next flight out, and on what is left in the tanks. */
function nextFlights({ deck }: VesselBattle, tracks: AirTrack[]): AirPicture['next'] {
  const fit = deck?.available('eagles') ?? [];
  // A flight waits until those before her are off the catapults.
  const busy = Math.max(0, ...tracks.map((t) => (t.kind === 'Fighter' && t.wait) || 0));
  const wait = busy ? Math.max(scramble, busy + perFlight) : scramble;
  return (deck?.plan.squadrons ?? []).map(({ index }) => {
    const ready = fit.filter((s) => s.seat?.squadron === index);
    const flight = ready.filter((s) => s.seat!.flight === ready[0].seat!.flight);
    return { wait, deltaV: Math.min(craftDrive.eagles.deltaV, ...flight.map((s) => s.fuel)) };
  });
}

/** The battle as combat air control may know it, about the ship that carries the wing. */
export function airPicture(game: VesselBattle): AirPicture {
  const { flag } = game;
  const tracks = game.contacts.filter((u) => u !== flag && u.hp > 0).map((u) => trackOf(game, u));
  return {
    time: game.now,
    fighting: game.fighting,
    result: game.result,
    carrier: {
      id: flag.id,
      name: flag.name,
      model: flag.model,
      length: flag.length,
      hull: Math.ceil((100 * flag.hp) / flag.maxHp),
      nose: facing(flag),
    },
    tracks,
    flights: flightsOf(game, tracks),
    groups: groupsOf(game, tracks),
    squadrons: game.deck?.squadrons ?? [],
    next: nextFlights(game, tracks),
    screen: 1000 * PD_RANGE,
    pull: tide(game),
    home: (at, speed) => homeCost('eagles', length(at), speed),
  };
}
