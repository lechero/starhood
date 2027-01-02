// Raiders prey on the trade of the world they prowl. They do not cross the
// system to find a carrier. What the flagship knows of them is what a local
// force tells her: the guard cutter on that beat, or the security arm of the
// company with the most to lose there. That force keeps the picture, and its
// flag posts the bounty. Nothing here is set by hand for one world: who runs
// a station follows from what the station is, and what the trade is worth
// from the stations' own books. The names and every figure are Starhood's own.
import { dividendOf, holdingAt, takingsOf, type Holdings } from '../flight/ship-holdings';
import { designFor, facilitiesFor, facilityKey, type Design, type Port } from '../flight/ship-stations';
import { FACTIONS, type FactionId } from '../world/factions';

// The power that runs each kind of station: water and propellant are
// Occator's, ore and castings Halden's, freight Meridian's, yards Selene's,
// and the relays, observatories and rescue posts their government's.
const runs: Record<Design, FactionId> = {
  depot: 'occator',
  mining: 'halden',
  foundry: 'halden',
  terminal: 'meridian',
  logistics: 'meridian',
  shipyard: 'selene',
  drydock: 'selene',
  habitat: 'independents',
  relay: 'earth-accord',
  research: 'earth-accord',
  rescue: 'earth-accord',
  roadstead: 'independents',
  bunker: 'occator',
  freeyard: 'selene',
  torus: 'independents',
  deepwatch: 'earth-accord',
  raft: 'independents',
  collider: 'earth-accord',
  helios: 'earth-accord',
  sunfarm: 'independents',
  shiplot: 'independents',
  mothballs: 'meridian',
  hullworks: 'selene',
  buoy: 'occator',
  icehall: 'independents',
  ferryhead: 'independents',
  pumpmast: 'independents',
  longdock: 'independents',
  lamphouse: 'independents',
};
export function operatorOf(port: Port): FactionId {
  const power = runs[designFor(port)];
  // Mars keeps its own public works, and Ceres is Occator's whatever is built there.
  if (port.id === 'mars' && power === 'earth-accord') return 'mars-commonwealth';
  return port.id === 'ceres' ? 'occator' : power;
}

// The police of the inner system, and of the one cutter past the belt.
export const GUARD = { force: 'Orbital Guard', faction: 'earth-accord' as FactionId };
// Credits for each raider hull brought in, before the purse the trade adds.
export const HEAD_MONEY = 1200;
const round = (n: number, to: number) => Math.round(n / to) * to;

export interface Backer {
  faction: FactionId;
  // What its stations there take in a shift, and how many they are.
  takings: number;
  stations: number;
}
export interface Stake {
  stations: number;
  // Credits a shift through every station of the world.
  takings: number;
  // What the flagship's own shares there pay her a shift.
  own: number;
  // The powers that work the world, the one with the most at stake first.
  backers: Backer[];
}

// What a world's trade is worth, and to whom.
export function stakeAt(world: string, holdings: Holdings): Stake {
  const ports = facilitiesFor(world);
  const backers = new Map<FactionId, Backer>();
  let takings = 0,
    own = 0;
  for (const port of ports) {
    const key = facilityKey(port);
    const holding = holdingAt(holdings, key);
    const gross = takingsOf(key, holding);
    const faction = operatorOf(port);
    const backer = backers.get(faction) ?? { faction, takings: 0, stations: 0 };
    backers.set(faction, { faction, takings: backer.takings + gross, stations: backer.stations + 1 });
    takings += gross;
    own += dividendOf(key, holding);
  }
  return {
    stations: ports.length,
    takings,
    own,
    backers: [...backers.values()].sort((a, b) => b.takings - a.takings || a.faction.localeCompare(b.faction)),
  };
}

export type WatchKind = 'guard' | 'company';
export interface Reporter {
  // The ship or the office that holds the picture: "Outrider", "Selene security".
  name: string;
  // The force it answers to: "Orbital Guard", "Selene Combine".
  force: string;
  kind: WatchKind;
  // The power that signs a contract on its word.
  faction: FactionId;
}

// Who watches a world. A cutter on the beat reports for the Guard. Where no
// cutter goes, the company with the most to lose keeps its own watch.
export function reporterFor(cutters: readonly string[], backers: readonly Backer[]): Reporter {
  if (cutters.length) return { name: cutters[0], kind: 'guard', ...GUARD };
  const lead = backers.find((backer) => FACTIONS[backer.faction].kind === 'company') ?? backers[0];
  const power = FACTIONS[lead?.faction ?? 'independents'];
  return { name: power.short + ' security', force: power.name, kind: 'company', faction: power.id };
}

export const bountyFor = (hulls: number, takings: number) => round(HEAD_MONEY * hulls + takings, 50);

export interface Raider {
  id: string;
  name: string;
  // Ships under the one name.
  hulls: number;
  doing: string;
}
export interface RaidReport {
  world: string;
  // The world by name, and the haven the crews lie up at.
  name: string;
  haven?: string;
  // The crews at large now. One that was subdued is not among them.
  raiders: Raider[];
  hulls: number;
  reporter: Reporter;
  stake: Stake;
  // The freighters that call there: what the raiders are after.
  shipping: string[];
  // Police cutters on the beat. They share their plot with a hunter.
  cutters: string[];
  bounty: number;
  // The clock time a haven that lies empty is worked again.
  quiet?: number;
}

export function raidReport(input: {
  world: string;
  name: string;
  haven?: string;
  raiders: Raider[];
  cutters: string[];
  shipping: string[];
  holdings: Holdings;
  quiet?: number;
}): RaidReport {
  const { holdings, ...facts } = input;
  const stake = stakeAt(input.world, holdings);
  const hulls = input.raiders.reduce((n, raider) => n + raider.hulls, 0);
  return {
    ...facts,
    hulls,
    stake,
    reporter: reporterFor(input.cutters, stake.backers),
    bounty: bountyFor(hulls, stake.takings),
  };
}

// ── How a report is said ────────────────────────────────────────────────
export const hullsText = (n: number) => n + (n === 1 ? ' hull' : ' hulls');
// "Outrider · Orbital Guard", as a board credits its source.
export const reporterLine = (reporter: Reporter) =>
  reporter.kind === 'guard' ? reporter.name + ' · ' + reporter.force : reporter.name;
// The companies that add to the purse, by their short names.
export function backersLine(stake: Stake, limit = 3) {
  const names = stake.backers
    .filter((backer) => FACTIONS[backer.faction].kind === 'company')
    .slice(0, limit)
    .map((backer) => FACTIONS[backer.faction].short);
  if (!names.length) return '';
  return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
}
// What the raiders are doing there, in a line a watch officer would pass on.
export function reportLine(report: RaidReport) {
  const who = report.reporter.kind === 'guard' ? report.reporter.force + ' cutter ' + report.reporter.name : report.reporter.name;
  const what = report.hulls === 1 ? 'one raider' : report.hulls + ' raiders';
  return who + ' reports ' + what + ' working ' + report.name + (report.haven ? ' from ' + report.haven : '') + '.';
}
