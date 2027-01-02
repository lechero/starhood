import type { Vec3 } from '../../lib/astro/kepler';
import { PD_RANGE } from '../../lib/flight/ranges';
import { subtract } from '../../lib/flight/propagator';
import { craftDrive } from '../aurora/flight-physics';
import { bearing } from '../battle-bearing';
import { salvo } from '../battle-outlook';
import { spareOf, threatClass } from '../fighter-command';
import { OrbitField } from '../orbit-field';
import { facing, isRound, ratedG, type BattleEffect, type Unit, type VesselBattle } from '../vessel-battle';
import type { AirFilm, AirFlight, AirGroup, AirPicture, AirTrack, FilmBody, FilmSky } from './types';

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
  };
}

// ── For the flight camera ─────────────────────────────────────────────────

const struck = new WeakMap<BattleEffect, number>();
let strikes = 0;
/** The same hit keeps one number for as long as the battle remembers it. */
function numberOf(hit: BattleEffect) {
  let key = struck.get(hit);
  if (key === undefined) struck.set(hit, (key = ++strikes));
  return key;
}

/** How large somebody is taken to be whom nobody has made out yet. */
const guessed = ({ kind }: Unit) => (kind === 'Ship' ? 200 : 20);

function filmBody(game: VesselBattle, u: Unit): FilmBody {
  const told = u.friendly || game.tracks.stage(u, length(subtract(u.position, game.flag.position))) === 'Solution';
  const coasts = isRound(u) && u.age < u.ignition;
  const push = !told || coasts ? 0 : Math.min(1, u.load / Math.max(0.1, ratedG(u)));
  const from = u.launcher ? game.get(u.launcher) : undefined;
  const pose = u.friendly ? u.deck?.pose : undefined;
  return {
    length: told ? u.length : guessed(u),
    push,
    way: push > 0.02 && u.acceleration ? unitOf(u.acceleration) : undefined,
    trigger: told && u.kind === 'Fighter' ? u.nextFire : 0,
    launcher: from && (from.friendly || game.tracks.known(from)) ? from.id : undefined,
    deck: pose && {
      stage: u.deck!.stage,
      phase: u.deck!.phase,
      yaw: pose.yaw,
      pitch: pose.pitch,
      bank: pose.bank,
      gear: pose.gear,
    },
  };
}

function skyOf({ space, flag, origin }: VesselBattle): FilmSky {
  const here = subtract(flag.position, origin);
  // A field without worlds has one Sun, over the shoulder.
  if (!(space instanceof OrbitField))
    return { sun: [-0.6, -0.7, 0.39], lit: true, worlds: [], axes: [0, 0, 0, 1], jd: 2_461_400 };
  const all = space.worlds(),
    star = all.find((w) => w.id === 'sun')?.position ?? [-1, 0, 0];
  return {
    sun: unitOf(subtract(star, here)) ?? [-1, 0, 0],
    lit: space.sunlit(flag.position, origin),
    worlds: all
      .filter((w) => w.id !== 'sun')
      .map(({ id, position, radius }) => ({
        id,
        at: subtract(position, here),
        radius,
        fromSun: subtract(position, star),
      })),
    axes: space.axes.toArray() as FilmSky['axes'],
    jd: space.epoch + space.elapsed / 86_400,
  };
}

/** What a camera needs on top of the picture, and no more than our sensors have. */
export function airFilm(game: VesselBattle): AirFilm {
  const { flag, tracks } = game;
  const seen = game.contacts.filter((u) => u !== flag && u.hp > 0);
  // A hit says where the shot came from. Whoever was there then has flown on since.
  const firedFrom = ({ from, friendly, time }: BattleEffect) => {
    if (!from) return undefined;
    let best: Unit | undefined,
      least = 3000;
    for (const u of game.contacts) {
      if (u.friendly !== friendly || isRound(u) || !(u.friendly || tracks.known(u))) continue;
      const back = u.position.map((x, i) => x - u.velocity[i] * (game.now - time) - from[i]) as Vec3;
      if (length(back) < least) [best, least] = [u, length(back)];
    }
    return best?.id;
  };
  return {
    bodies: new Map(seen.map((u) => [u.id, filmBody(game, u)])),
    hits: game.effects.map((hit) => ({
      key: numberOf(hit),
      by: firedFrom(hit),
      to: hit.struck,
      at: subtract(hit.position, flag.position),
      weapon: hit.weapon ?? 'Guns',
      kill: !!hit.kill,
      time: hit.time,
    })),
    wrecks: game.wrecks
      .filter(({ unit }) => unit.friendly || tracks.known(unit))
      .map(({ unit: u, time }) => ({
        u,
        time,
        told: u.friendly || tracks.stage(u, length(subtract(u.position, flag.position))) === 'Solution',
      }))
      .map(({ u, time, told }) => ({
        id: u.id,
        name: u.name,
        model: told ? u.model : 'unknown',
        kind: u.kind,
        friendly: u.friendly,
        length: told ? u.length : guessed(u),
        at: subtract(u.position, flag.position),
        velocity: subtract(u.velocity, flag.velocity),
        time,
      })),
    carrier: Math.min(1, flag.load / Math.max(0.1, ratedG(flag))),
    sky: skyOf(game),
  };
}
