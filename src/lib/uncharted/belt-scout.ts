import { beltReach, beltReaches, inRing, type BeltReach, type ReachId } from '../flight/belt-reaches';
import { comets } from '../flight/comets';
import { farReaches } from '../flight/far-reaches';
import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { spotName, stopAt, wayStations } from './anchorages';
import type { ClusterId } from './clusters';
import { credit, heads, mateAt } from './crew';
import { burnOf, leg, longitude } from './legs';
import { note } from './money';
import { beltKey, clusterIds, regions, regionsOf, type Region } from './rocks';
import { dronesOut } from './soundings';
import { larderDays } from './larder';
import { dateOf, towns, USUAL_JD } from './towns';
import { did, no, roll, DAY, HOUR, lookKinds, type BeltLog, type Did, type Game, type LookKind } from './types';
import { spoken, tonnes } from './readings';

// Scouting the long belt. Ceres is the only place in it with a port that
// matters, and the belt goes on from her in two directions: ahead, the way she
// runs, and astern. What lies out there is dark, small and in the plane of the
// planets, where everything else is in front of it. So nobody at a port can say
// where a cluster is. She has to go there and look.
//
// Three ways of looking, and each is good at something else. What they bring
// adds up the way it does for a real astronomer: four nights of the same field
// see twice as deep as one. At half of what it takes she has a contact. At all
// of it she has a cluster on her chart, or she knows that it was dust.

export const lookIcons = { heat: 'heat', radar: 'radar', climb: 'lander' } as const satisfies Record<LookKind, string>;
export const looks: Record<LookKind, { name: string; hours: number; does: string; busy: string }> = {
  heat: {
    name: 'Infrared watch', hours: 24, busy: 'Infrared watch',
    does: 'Dark rock soaks up the Sun and glows with it. Finds wet and carbon rock, and nobody can hear you do it.',
  },
  radar: {
    name: 'Radar sweep', hours: 6, busy: 'Radar sweep',
    does: 'Metal shouts back. Quick, and everybody within a light minute knows we are here.',
  },
  climb: {
    name: 'Drones over the plane', hours: 72, busy: 'Drones over the plane',
    does: 'The drones climb out of the dust and look down on the belt. They see a little of everything, and into the next reach on both sides.',
  },
};
/** What a cluster has to add up to before it counts as something, and before it is settled. */
export const CONTACT = 0.5;
export const SETTLED = 1;
/** How much a climb sees of a reach below it, and of the ones beside that, next to a watch and a sweep together. */
const CLIMB = 0.5, CLIMB_BESIDE = 0.3;
/** What she notices of a reach she only flies through. */
const PASSING = 0.3;
/** Days of stores that must be over for the looking itself. */
export const SEARCH_DAYS = 4;

const nothing: BeltLog = { looks: {}, found: [], tips: [], sold: {}, tenders: {} };
export const beltLog = (game: Pick<Game, 'belt'>): BeltLog => game.belt ?? nothing;

/** Whether a cluster is there at all in this save. */
export const thereIs = (game: Pick<Game, 'seed'>, id: ClusterId) =>
  roll(beltKey(game), 'there', id) * 10 < regions[id].sign!.odds;
/** How well she looks: the survey suite and a prospector both help. */
export const eyes = (game: Pick<Game, 'equipment' | 'crew'>) => (game.equipment?.suite ? 1.35 : 1) * (mateAt(game, 'prospector') ? 1.15 : 1);

const beside = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/** The reaches one step away. Opposite Ceres the two ways meet. */
export const nextTo = (reach: BeltReach): readonly BeltReach[] => (inRing(reach) ? beltReaches.filter((r) => beside(r.turn, reach.turn) === 30) : []);

/** What her looks at a cluster add up to, from nought to one and over. */
export function signal(game: Game, id: ClusterId): number {
  const log = beltLog(game);
  const region = regions[id], sign = region.sign!, at = beltReach(region.near)!;
  const here = log.looks[at.id] ?? {};
  const both = sign.heat + sign.radar;
  const over = Math.max(0, ...nextTo(at).map((r) => log.looks[r.id]?.climb ?? 0));
  const seen =
    sign.heat * Math.sqrt(here.heat ?? 0) + sign.radar * Math.sqrt(here.radar ?? 0) + CLIMB * both * Math.sqrt(here.climb ?? 0) +
    CLIMB_BESIDE * both * Math.sqrt(over) + PASSING * Math.max(sign.heat, sign.radar) * Math.sqrt(here.pass ?? 0);
  return Math.max(seen * eyes(game), log.tips.includes(id) || sign.known === 'rumoured' ? CONTACT : 0);
}

/** `chart`: on it, and anybody can send a craft there. `dust`: it was nothing. */
export type ClusterState = 'chart' | 'contact' | 'dust' | 'unknown';
export function clusterState(game: Game, id: ClusterId): ClusterState {
  if (regions[id].sign!.known === 'charted') return 'chart';
  if (beltLog(game).found.includes(id)) return thereIs(game, id) ? 'chart' : 'dust';
  return signal(game, id) >= CONTACT ? 'contact' : 'unknown';
}
export interface ClusterRow {
  id: ClusterId;
  region: Region;
  state: ClusterState;
  /** How sure she is, from nought to one. */
  sure: number;
  /** She found it, and it was on nobody's chart. */
  own: boolean;
}
export function clustersAt(game: Game, reach: string): ClusterRow[] {
  return regionsOf(reach).map((region) => {
    const id = region.id as ClusterId, state = clusterState(game, id);
    return { id, region, state, sure: state === 'chart' || state === 'dust' ? 1 : Math.min(0.99, signal(game, id)), own: state === 'chart' && region.sign!.known !== 'charted' };
  });
}
/** Whether a region can be flown to: the ones by a port always, a cluster once it is on her chart. */
export const onChart = (game: Game, region: Region) => !region.sign || clusterState(game, region.id as ClusterId) === 'chart';

/** How far a reach has been looked at, from nought to one: what even the faintest thing in it would show by now. */
export function covered(game: Game, reach: string): number {
  const own = regionsOf(reach).filter((r) => r.sign!.known !== 'charted');
  return own.length ? own.reduce((sum, r) => sum + Math.min(1, beltLog(game).found.includes(r.id) ? 1 : signal(game, r.id as ClusterId)), 0) / own.length : 1;
}
/** What one contact looks like, before anybody knows what it is. */
export function contactWord(region: Region) {
  const { heat, radar } = region.sign!;
  return (heat > radar * 1.6 ? 'Warm and dark' : radar > heat * 1.6 ? 'Bright on the radar' : 'Some of each') + ', bearing ' + region.bearing + '°';
}

// ── Looking ────────────────────────────────────────────────────────────

/** The reach she lies at, while she lies there. */
export const reachHere = (game: Pick<Game, 'inPort' | 'world'>) => (game.inPort ? beltReach(game.world) : undefined);
export const looking = (game: Pick<Game, 'belt'>) => game.belt?.look;

export function lookHold(game: Game, kind: LookKind): string | undefined {
  const reach = reachHere(game), now = looking(game);
  if (!reach) return 'She looks from a reach of the belt, and lies at none.';
  if (now) return looks[now.kind].name + ' is running.';
  if (kind === 'climb' && dronesOut(game)) return 'The drones are down on a rock.';
  if (covered(game, reach.id) >= 1 && (kind !== 'climb' || nextTo(reach).every((r) => covered(game, r.id) >= 1)))
    return 'There is nothing more to find from here.';
}
export function startLook(game: Game, kind: LookKind): Did {
  const hold = lookHold(game, kind);
  if (hold) return no(hold);
  const reach = reachHere(game)!;
  const look = { kind, reach: reach.id, since: game.at, until: game.at + looks[kind].hours * HOUR };
  const loud = kind === 'radar' ? { lastSweep: game.at } : {};
  return did({ ...game, ...loud, belt: { ...beltLog(game), look } }, looks[kind].name + ' at ' + reach.name + '. ' + spoken(looks[kind].hours * HOUR) + '.');
}
export function stopLook(game: Game): Did {
  const now = looking(game);
  return now ? did({ ...game, belt: { ...beltLog(game), look: undefined } }, looks[now.kind].name + ' is called off. Half a picture is no picture.') : no('Nothing is running.');
}

const count = (n: number, one: string, many = one + 's') => (n === 1 ? 'one ' + one : n + ' ' + many);
const upper = (text: string) => text[0].toUpperCase() + text.slice(1);
/** Write down what the looks say by now: new clusters, new contacts, and what was dust. */
function develop(game: Game, before: Game, lead: string): Game {
  const log = beltLog(game);
  const settled = clusterIds.filter((id) => clusterState(before, id) !== 'chart' && !log.found.includes(id) && signal(game, id) >= SETTLED);
  const next: Game = settled.length ? { ...game, belt: { ...log, found: [...log.found, ...settled] } } : game;
  const real = settled.filter((id) => thereIs(next, id)), dust = settled.length - real.length;
  const fresh = clusterIds.filter((id) => clusterState(next, id) === 'contact' && clusterState(before, id) === 'unknown').length;
  const words = [
    real.length ? upper(count(real.length, 'new cluster')) + ' on the chart: ' + real.map((id) => regions[id].name).join(', ') + '.' : '',
    fresh ? upper(count(fresh, 'new contact')) + '. ' + (fresh === 1 ? 'It needs' : 'They need') + ' another look.' : '',
    dust ? (dust === 1 ? 'One contact was' : 'Some contacts were') + ' nothing but dust.' : '',
  ].filter(Boolean);
  if (!words.length && !lead) return next;
  const told = note(next, [lead || 'Seen in passing.', ...(words.length ? words : ['Nothing new.'])].join(' '));
  return real.length ? credit(told, 'prospector', 10 * real.length) : told;
}
const looked = (log: BeltLog, reach: string, kind: LookKind | 'pass'): BeltLog => ({
  ...log, looks: { ...log.looks, [reach]: { ...log.looks[reach], [kind]: Math.min(99, (log.looks[reach]?.[kind] ?? 0) + 1) } },
});
/** Read the plates, once a look has run its time. */
export function settleLook(game: Game): Game {
  const look = looking(game);
  if (!look || look.until > game.at) return game;
  const log = looked({ ...beltLog(game), look: undefined }, look.reach, look.kind);
  return develop({ ...game, belt: log }, game, looks[look.kind].name + ' at ' + spotName(look.reach) + ' is done.');
}

// ── The way there ──────────────────────────────────────────────────────

/** Degrees ahead of Ceres, along the belt. The worlds move against her, so theirs is that of the day. */
export const turnOf = (world: string, jd: number) => {
  const reach = beltReach(world);
  if (reach && inRing(reach)) return reach.turn;
  return world === 'ceres' ? 0 : ((longitude(world, jd) - longitude('ceres', jd) + 540) % 360) - 180;
};
const inBelt = (world: string) => inRing(beltReach(world)) || ['ceres', 'vesta', 'pallas', 'psyche'].includes(world);
/** The reaches a crossing goes by. The straight way between two places far apart cuts through the middle, and passes none. */
export function passed(from: string, to: string, jd: number): ReachId[] {
  if (!inBelt(from) || !inBelt(to)) return [];
  const a = turnOf(from, jd), span = ((turnOf(to, jd) - a + 540) % 360) - 180;
  if (Math.abs(span) > 125) return [];
  return beltReaches.filter(({ id, turn }) => {
    const on = ((turn - a + 540) % 360) - 180;
    return id !== from && id !== to && Math.sign(on) === Math.sign(span) && Math.abs(on) < Math.abs(span) - 1 && Math.abs(on) > 1;
  }).map((r) => r.id);
}
/** She came in somewhere: what was seen on the way goes on the plates. */
export function crossed(game: Game, world: string): Game {
  const from = game.belt?.from;
  if (!from) return game;
  const log: BeltLog = { ...beltLog(game), from: undefined };
  const by = passed(from, world, dateOf(game) ?? USUAL_JD);
  return develop({ ...game, belt: by.reduce((l, reach) => looked(l, reach, 'pass'), log) }, game, '');
}
/** She casts off from a place in the belt. What is running is called off. */
export const leftBelt = (game: Game, world: string | undefined): Game =>
  world && inBelt(world) ? { ...game, belt: { ...beltLog(game), look: undefined, from: world } } : beltReach(world) && looking(game) ? { ...game, belt: { ...beltLog(game), look: undefined } } : game;

/** Where she can fill up beside the belt: every port and way station there is. Out past Neptune, and from a comet, they are all as far. */
const elsewhere = () => [...new Set([...Object.values(towns).map((t) => t.world as string), ...wayStations.map((s) => s.id)])];
/** The places where she can fill up: those in the belt, and from a place that does not go round with it all others as well. */
export const refuges = (game: Pick<Game, 'belt' | 'at'>, at = game.at, from?: string): string[] => [
  'ceres', 'vesta', 'pallas', 'psyche',
  ...wayStations.filter((s) => beltReach(s.id)).map((s) => s.id),
  ...beltReaches.filter((r) => !r.camp && stopAt({ belt: game.belt, at }, r.id)).map((r) => r.id),
  ...(from && beltReach(from) && !inRing(beltReach(from)) ? elsewhere() : []),
  ...[...farReaches, ...comets].filter((r) => stopAt({ belt: game.belt, at }, r.id)).map((r) => r.id),
].filter((id, i, all) => all.indexOf(id) === i);
export interface WayBack {
  to: string;
  name: string;
  days: number;
  drive: number;
  /** What the crossing burns, and a tenth to spare. */
  fuelKg: number;
}
const settings = [...LOW_DRIVES, 1];
/** The ways from a place to fuel on a date, the quickest first. Each at the setting that burns least. */
export function waysBack(game: Game, from: string, jd: number, mass: MassProfile, fuelKg = mass.tankKg): WayBack[] {
  const then = game.at + (jd - (dateOf(game) ?? jd)) * DAY;
  return refuges(game, then, from).filter((to) => to !== from).map((to) => settings.map((drive): WayBack => {
    const { days, deltaV } = leg(from, to, jd, drive, mass.pace);
    return { to, name: spotName(to), days, drive, fuelKg: Math.ceil(burnOf(deltaV, mass, fuelKg, drive) * 1.1) };
  }).sort((a, b) => a.fuelKg - b.fuelKg)[0]).sort((a, b) => a.days - b.days);
}
/** The days of stores she has aboard. */
export const storesAboard = (game: Pick<Game, 'provisions' | 'crew' | 'cabins' | 'jobs' | 'hold'>) => game.provisions / heads(game as Game) + larderDays(game as Game);

/** Why a reach with no fuel in it is out of reach: she has to be able to go on from there. */
export function refugeHold(game: Game, ask: { to: string; days: number; wait: number; fuelKg: number }, mass: MassProfile, limit: number): string | undefined {
  const name = spotName(ask.to), jd = (dateOf(game) ?? USUAL_JD) + ask.wait + ask.days;
  const left = game.fuel === undefined || ask.fuelKg <= 0 ? mass.tankKg : game.fuel - ask.fuelKg;
  const ways = waysBack(game, ask.to, jd, mass, Math.max(0, left));
  const stores = storesAboard(game);
  if (ways.some((w) => w.fuelKg <= left && ask.days + w.days + SEARCH_DAYS <= stores)) return;
  const near = ways[0], need = Math.ceil(ask.days + near.days + SEARCH_DAYS);
  const lead = 'No fuel and no stores at ' + name + '. The nearest are at ' + near.name + ', ' + Math.ceil(near.days) + ' days on. ';
  if (need > limit) return lead + 'There, on and ' + SEARCH_DAYS + ' days to look take stores for ' + need + ' days, and she carries ' + limit + ' at most.';
  if (need > stores) return lead + 'Take stores for ' + need + ' days. She has ' + Math.floor(stores) + '.';
  const able = ways.find((w) => ask.days + w.days + SEARCH_DAYS <= stores) ?? near;
  return lead + 'That takes ' + tonnes(able.fuelKg, 'up') + ' of fuel, and she would come in with ' + tonnes(left, 'down') + '.';
}
export const lookNames = lookKinds.map((kind) => looks[kind].name);
