import type { Vec3 } from '../../lib/astro/kepler';
import { PD_RANGE } from '../../lib/flight/ranges';
import { subtract } from '../../lib/flight/propagator';
import { craftDrive } from '../aurora/flight-physics';
import { bearing } from '../battle-bearing';
import { salvo } from '../battle-outlook';
import { spareOf, threatClass } from '../fighter-command';
import { facing, isRound, type Unit, type VesselBattle } from '../vessel-battle';
import { moduleOf, runsOut, shoots } from './stores';
import type { AirFlight, AirGroup, AirPicture, AirSalvo, AirShot, AirStore, AirTrack } from './types';

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const unitOf = (v: Vec3): Vec3 | undefined => {
  const n = length(v);
  return n > 1e-6 ? [v[0] / n, v[1] / n, v[2] / n] : undefined;
};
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
    target: (u.friendly || isRound(u)) && u.target ? u.target : undefined,
    flight: flies ? flightOf(u).id : undefined,
    fuel: flies ? Math.min(1, u.deltaV / craftDrive[deck?.craft ?? 'eagles'].deltaV) : undefined,
    spare: flies ? (deck ? u.deltaV - game.deck!.bingo(u) : spareOf(u)) : undefined,
    action: flies ? doing(game, u) : undefined,
    returning: flies ? !!game.deck?.returning(u) : undefined,
    held: deck?.mechanical,
    stores: u.friendly ? u.stores : undefined,
    shot:
      u.friendly && u.shot
        ? {
            by: game.get(u.launcher)?.name ?? '',
            chance: u.shot.odds,
            due: dueOf(game, u),
            count: u.shot.count,
            lured: !!u.shot.lured,
          }
        : undefined,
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

// Seconds a round of ours has to go. It was worked out when it left, and once
// it is close how fast it comes nearer says it better.
function dueOf(game: VesselBattle, round: Unit) {
  const target = game.get(round.target);
  const planned = Math.max(0, (round.due ?? game.now) - game.now);
  if (!target || planned > 8) return planned;
  return Math.min(planned + 4, game.air.left(round, target));
}

/** What is in the bays of these craft, one entry for each kind of module. */
function storesOf(game: VesselBattle, units: Unit[]): AirStore[] {
  const list: AirStore[] = [];
  for (const unit of units)
    for (const { module, left, ready } of unit.stores ?? []) {
      const m = moduleOf(module);
      if (!m) continue;
      let entry = list.find((s) => s.module === module);
      if (!entry) {
        entry = { module, name: m.name, left: 0, holds: 0, endless: !runsOut(m), shoots: shoots(m), wait: Infinity };
        list.push(entry);
      }
      entry.left += left;
      entry.holds += m.holds;
      if (left) entry.wait = Math.min(entry.wait, Math.max(0, ready - game.now));
    }
  return list;
}

/** The best shot these craft have at a contact with a module. */
export function airShot(game: VesselBattle, ids: readonly number[], target: number, module: string): AirShot {
  const prey = game.get(target);
  if (!prey?.hp || prey.friendly || !game.tracks.known(prey))
    return { seconds: 0, chance: 0, darts: 0, why: 'No contact' };
  const { by, aim } = game.air.best(ids, prey, module);
  const m = moduleOf(module);
  return { ...aim, by: by?.name, darts: m?.work === 'dart' ? m.each : 0 };
}

/** Our rounds on the way, by what they were sent after, the soonest first. */
export function outbound(air: AirPicture): AirSalvo[] {
  const list = new Map<number, AirSalvo & { miss: number }>();
  for (const { shot, target } of air.tracks) {
    if (!shot || shot.lured || target === undefined) continue;
    const entry = list.get(target) ?? {
      target,
      name: air.tracks.find((t) => t.id === target)?.name ?? '',
      missiles: 0,
      darts: 0,
      hits: 0,
      chance: 0,
      due: Infinity,
      miss: 1,
    };
    if (shot.count > 1) {
      entry.darts += shot.count;
      entry.hits += shot.count * shot.chance;
    } else entry.missiles++;
    entry.miss *= (1 - shot.chance) ** shot.count;
    entry.chance = 1 - entry.miss;
    entry.due = Math.min(entry.due, shot.due);
    list.set(target, entry);
  }
  return [...list.values()].sort((a, b) => a.due - b.due);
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
    const order =
      task?.kind === 'Attack' || task?.kind === 'Patrol' || task?.kind === 'Defend'
        ? { kind: task.kind, target: task.target }
        : task?.kind === 'Move'
          ? { kind: task.kind }
          : undefined;
    return {
      id,
      name: call ? call + ' ' + flight : flight ? lead.name.replace(/ \d+$/, '') + ' pair ' + flight : lead.name,
      squadron,
      members: list,
      lead,
      fuel: Math.min(...list.map((t) => t.fuel ?? 1)),
      spare: Math.min(...list.map((t) => t.spare ?? Infinity)),
      status: lead.returning ? 'Returning' : pilot(lead).deck?.launching ? 'Launching' : order ? 'Ordered' : 'Free',
      berth: !!pilot(lead).deck,
      action: lead.action ?? '',
      order,
      stores: storesOf(game, list.map(pilot)),
      release: game.air.ruleOf(pilot(lead)),
      apart: !!pilot(lead).leash?.rule,
      keep: game.air.keeps(pilot(lead)),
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
    screen: 1000 * PD_RANGE,
    release: game.air.rule,
    keep: game.air.keep,
  };
}
