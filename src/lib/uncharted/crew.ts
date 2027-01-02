import { built, TROLLEY_PACE, wornChance, type WithEngine } from './engine-room';
import { pay, note } from './money';
import { magpie } from './ship';
import { did, no, roll, dayOf, cr, stations, type Did, type Game, type LineId, type Mate, type Station, type TownId } from './types';
import { towns } from './towns';
import { valueOf } from './upgrades';
import { answer, hireSay, say } from './words';

// Four officers who know more than their captain, twelve people looking for
// a berth, and one small rule for each desk. A skill is felt and is never
// needed: with every desk empty she can still be flown, slower and dearer.

export interface Person {
  id: string;
  name: string;
  station: Station;
  skill: number;
  wage: number;
  was: string;
  trait?: string;
  /** The line of upgrades that pleases them. */
  wants?: LineId;
  /** What they say of themselves. */
  says: string;
  /** How the original officers introduce their jobs on first boarding. */
  watch?: string;
  /** Where a hire turns up. Officers sign on at Highport. */
  town: TownId;
}

export const stationNames: Record<Station, string> = {
  helm: 'Helm',
  tactical: 'Tactical',
  operations: 'Operations',
  engineer: 'Engineer',
  pilot: 'Shuttle pilot',
  prospector: 'Prospector',
  steward: 'Steward',
  gunner: 'Gunner',
};

/** About 5 cr a day for skill 1 and 16 cr for skill 4. */
export const wageFor = (skill: number) => Math.round(5 + ((Math.max(1, skill) - 1) * 11) / 3);

export const officers: Person[] = [
  {
    id: 'junia-vale', name: 'Junia Vale', station: 'helm', skill: 2, wage: 8, town: 'highport',
    was: 'Second pilot on a Meridian liner. Left after a quarrel about a schedule.',
    trait: 'Light hand: the drive gives 3% more for the same fuel',
    wants: 'drive',
    says: 'A liner flies itself. I would like to fly something.',
    watch: 'You set the course. I fly her.',
  },
  {
    id: 'dov-marchetti', name: 'Dov Marchetti', station: 'tactical', skill: 2, wage: 8, town: 'highport',
    was: 'Gunner on an Ironvale escort, three contracts.',
    trait: 'Counts rounds: 5 points better in a fight when the hull is under half',
    wants: 'frame',
    says: 'You have two guns and no habits. I can work with that.',
    watch: 'I keep raiders off our tail.',
  },
  {
    id: 'sefa-lindqvist', name: 'Sefa Lindqvist', station: 'operations', skill: 3, wage: 9, town: 'highport',
    was: 'Purser in Highport’s lower ring. Knows every clerk.',
    trait: 'Knows a clerk who halves docking fees at Highport',
    wants: 'hold',
    says: 'Somebody has to read what you sign. It may as well be me.',
    watch: 'I negotiate our rates and load the hold.',
  },
  {
    id: 'mirela-castellan', name: 'Mirela Castellan', station: 'engineer', skill: 2, wage: 9, town: 'highport',
    was: 'Fitter on the Shackleton slips. Built hulls like this one.',
    trait: 'Slip-trained: repairs in a yard take a fifth less time',
    wants: 'lines',
    says: 'I know where every weld on her is. I did some of them.',
    watch: 'I patch the hull and keep the drive running.',
  },
];

export const hires: Person[] = [
  { id: 'caspian-oyelaran', name: 'Caspian Oyelaran', station: 'helm', skill: 4, wage: 16, town: 'highport', was: 'Academy pilot, first in the year.', says: 'I fly by the book. I also wrote two pages of it.' },
  { id: 'marguerite-zeller', name: 'Marguerite Zeller', station: 'steward', skill: 3, wage: 12, town: 'highport', was: 'Liner steward, eleven years.', says: 'A passenger who is fed on time forgives a great deal.' },
  { id: 'tobias-renkema', name: 'Tobias Renkema', station: 'gunner', skill: 3, wage: 12, town: 'highport', was: 'Navy gunner on half pay.', says: 'Half pay is half a life. Give me a gun to look after.' },
  { id: 'ingrid-mwangi', name: 'Ingrid Mwangi', station: 'engineer', skill: 3, wage: 12, town: 'shackleton', was: 'Fitter off the slips, laid off between hulls.', says: 'I can mend what I can reach, and I can reach most of her.' },
  { id: 'pavo-lindahl', name: 'Pavo Lindahl', station: 'pilot', skill: 2, wage: 9, town: 'shackleton', was: 'Shuttle pilot for the tanker piers.', says: 'Forty runs a shift, and never once a scratch. Nearly never.' },
  { id: 'noor-aldaine', name: 'Noor Aldaine', station: 'operations', skill: 2, wage: 9, town: 'shackleton', was: 'A young purser with one good reference.', says: 'I am cheaper than a mistake in the manifest.' },
  { id: 'greta-okonkwo', name: 'Greta Okonkwo', station: 'gunner', skill: 2, wage: 9, town: 'phobos-yard', was: 'Left the Commonwealth navy with a clean record.', says: 'I would like to shoot less and be paid on time.' },
  { id: 'silas-varga', name: 'Silas Varga', station: 'helm', skill: 3, wage: 12, town: 'phobos-yard', was: 'Helmsman on the farm transports.', says: 'Tomatoes do not like a hard burn. Neither do I.' },
  { id: 'amara-dufresne', name: 'Amara Dufresne', station: 'steward', skill: 2, wage: 9, town: 'phobos-yard', was: 'Ran a canteen for a mine crew.', says: 'I can make thirty days of stores last forty. Nobody has complained twice.' },
  { id: 'jorun-keita', name: 'Jorun Keita', station: 'prospector', skill: 2, wage: 9, town: 'occator', was: 'Dug ice on Ceres for a company that folded.', says: 'I can tell good ground by how the dust sits.' },
  { id: 'tamsin-bell', name: 'Tamsin Wetherby', station: 'prospector', skill: 3, wage: 12, town: 'occator', was: 'Surveyed the drift for the registrar.', says: 'I wrote some of those papers. Ask me which ones.' },
  { id: 'ezekiel-moto', name: 'Ezekiel Moto', station: 'pilot', skill: 3, wage: 12, town: 'occator', was: 'A pilot who knows the drift round Ceres.', says: 'The rocks move. I move a little sooner.' },
];
export const people: Record<string, Person> = Object.fromEntries([...officers, ...hires].map((p) => [p.id, p]));

export const startingCrew = (): Mate[] =>
  officers.map(({ id, name, station, skill, wage }) => ({ id, name, station, skill, wage, work: 0 }));

export const mateAt = (game: Pick<Game, 'crew'>, station: Station) =>
  game.crew.filter((m) => m.station === station).sort((a, b) => b.skill - a.skill)[0];
/** Who is aboard, and what a yard has fitted that helps them. */
type Hands = Pick<Game, 'crew' | 'short'> & Partial<Pick<Game, 'upgrades' | 'dose'>>;
const fitted = (game: Hands, line: LineId) => valueOf({ upgrades: game.upgrades ?? {} }, line);
/** The skill at a desk, 0 when nobody stands the watch. Short rations cost a point, unless a steward or a sick bay sees to it. A dose costs the same point, and nobody can cook it away. */
export function skill(game: Hands, station: Station) {
  const mate = mateAt(game, station);
  if (!mate) return 0;
  const eased = game.dose || (game.short && !mateAt(game, 'steward') && !game.upgrades?.sickbay) ? 1 : 0;
  return Math.max(0, mate.skill - eased);
}
export const has = (game: Pick<Game, 'crew'>, id: string) => game.crew.some((m) => m.id === id);
export const heads = (game: Pick<Game, 'crew' | 'cabins'>) =>
  1 + game.crew.length + game.cabins.reduce((n, p) => n + p.heads, 0);
export const wagesPerDay = (game: Pick<Game, 'crew'>) => game.crew.reduce((n, m) => n + m.wage, 0);

// ── What a skill does ──────────────────────────────────────────────────

/** How much more the drive gives: 2% a point, 5% less with nobody at the helm. */
export function trim(game: Pick<Game, 'crew' | 'short'>) {
  const s = skill(game, 'helm');
  return Math.round((s ? 1 + 0.02 * s + (has(game, 'junia-vale') && mateAt(game, 'helm')?.id === 'junia-vale' ? 0.03 : 0) : 0.95) * 1000) / 1000;
}
/** Buying and selling: 1.5% better a point. */
export const haggle = (game: Pick<Game, 'crew' | 'short'>) => 0.015 * skill(game, 'operations');
/** What a bed in the sick bay adds to a fare. */
export const BED_BONUS = 0.05;
/** A job pays 2% more a point. A steward adds 4% a point to a fare, and a sick bay 5% a bed. */
export const jobBonus = (game: Hands, fare = false) =>
  0.02 * skill(game, 'operations') + (fare ? 0.04 * skill(game, 'steward') + BED_BONUS * fitted(game, 'sickbay') : 0);
/** Loading is 10% faster a point, and slow with nobody at the desk. A second trolley under the arm takes a fifth off, and a yard makes the arm itself quicker. */
export const loadingPace = (game: Hands & WithEngine) => {
  const s = skill(game, 'operations');
  return (s ? 1 / (1 + 0.1 * s) : 1.5) * (built(game, 'trolley') ? TROLLEY_PACE : 1) * 100 / fitted(game, 'arm');
};
/** Repairs and the bench are 10% faster a point. */
export const workPace = (game: Pick<Game, 'crew' | 'short'>, inYard = false) =>
  (1 / (1 + 0.1 * skill(game, 'engineer'))) * (inYard && has(game, 'mirela-castellan') ? 0.8 : 1);
/** Points on the odds in a fight, and what makes them. */
export function fightPoints(game: Pick<Game, 'crew' | 'short' | 'hull' | 'upgrades'>, hullPoints: number) {
  const t = skill(game, 'tactical');
  const parts: [string, number][] = [];
  const dov = mateAt(game, 'tactical');
  if (dov) parts.push([dov.name + ', Tactical ' + t, 5 * t + (t >= 5 ? 6 : t >= 3 ? 3 : 0)]);
  else parts.push(['Nobody at Tactical: guns at half rate', -15]);
  if (dov?.id === 'dov-marchetti' && game.hull < hullPoints / 2) parts.push(['He counts rounds', 5]);
  const gunner = mateAt(game, 'gunner');
  if (gunner) parts.push([gunner.name + ' on the second gun', 4 + 2 * gunner.skill]);
  return parts;
}
/** Points on the odds of getting clear: 4 for a point of skill, and what the course computer finds. */
export const runPoints = (game: Hands) => 4 * skill(game, 'helm') + Math.round(1.5 * fitted(game, 'computer'));
/** The chance in a day under way that something small fails: less with a good engineer, more with every worn system. */
export const breakdownChance = (game: Pick<Game, 'crew' | 'short'> & WithEngine) => (skill(game, 'engineer') >= 3 ? 0.0075 : 0.015) + wornChance(game);

// ── Growth ─────────────────────────────────────────────────────────────

const steps: Record<Station, number[]> = {
  helm: [5, 15, 40, 100],
  operations: [10_000, 40_000, 150_000, 500_000],
  tactical: [2, 6, 15, 40],
  engineer: [100, 400, 1_500, 5_000],
  pilot: [10, 30, 80, 200],
  prospector: [50, 200, 600, 2_000],
  steward: [3, 10, 25, 60],
  gunner: [2, 6, 15, 40],
};
export const growthUnit: Record<Station, string> = {
  helm: 'crossings',
  operations: 'cr of deals',
  tactical: 'meetings',
  engineer: 'points mended or kilograms made',
  pilot: 'shuttle runs',
  prospector: 'pods dug',
  steward: 'parties carried',
  gunner: 'meetings',
};
export const nextStep = (mate: Mate) => steps[mate.station].find((s) => s > mate.work);

/** Count work done at a desk. Whoever stands the watch may grow a point, and says so in the log. */
export function credit(game: Game, station: Station, amount: number, assigned?: string): Game {
  const mate = assigned === undefined ? mateAt(game, station) : game.crew.find((m) => m.station === station && m.id === assigned);
  if (!mate || amount <= 0) return game;
  const work = mate.work + amount;
  const grown = steps[station].filter((s) => mate.work < s && work >= s).length;
  const skillNow = Math.min(5, mate.skill + grown);
  const next = {
    ...game,
    crew: game.crew.map((m) => (m.id === mate.id ? { ...m, work, skill: skillNow } : m)),
  };
  return skillNow > mate.skill
    ? note(next, say.log('grown', { name: mate.name, desk: stationNames[station], skill: skillNow }), mate.name)
    : next;
}

// ── Hire and dismiss ───────────────────────────────────────────────────

/** Who is looking for a berth at this port today: two or three, the same for the same save and day. */
export function looking(game: Game, town: TownId): Person[] {
  const window = Math.floor(dayOf(game.at) / 4);
  const local = hires.filter((p) => p.town === town && !has(game, p.id));
  const back = (game.ashore[town] ?? []).map((id) => people[id]).filter((p) => p && !has(game, p.id));
  // Somebody a bar has named stays to be found for as long as that rumour runs.
  const named = (id: string) => game.rumours.some((r) => r.kind === 'crew' && r.until > game.at && r.id.includes(':' + id + '@'));
  const shown = local.filter((p, i) => local.length <= 2 || named(p.id) || roll(game.seed, 'bar', town, window, p.id) > 0.25 || i === window % local.length);
  return [...new Set([...back, ...shown])].slice(0, 3);
}

/** A watch officer takes over a desk. Other hires need a free bunk. */
export function berthFor(game: Game, person: Person) {
  const replaces = stations.includes(person.station as (typeof stations)[number]) ? mateAt(game, person.station) : undefined;
  return { replaces, full: !replaces && game.crew.length >= magpie.bunks };
}

export function hire(game: Game, town: TownId, id: string): Did {
  const person = looking(game, town).find((p) => p.id === id);
  if (!person) return no('Nobody of that name is looking for a berth here.');
  const { replaces, full } = berthFor(game, person);
  if (full)
    return no(answer(game, town, 'bar', 'noBunk', 'All ' + magpie.bunks + ' bunks are taken. Let somebody go first.'));
  let next: Game = { ...game, ashore: { ...game.ashore, [town]: (game.ashore[town] ?? []).filter((x) => x !== id) } };
  if (replaces) next = letGo(next, town, replaces.id);
  next = {
    ...next,
    crew: [...next.crew, { id: person.id, name: person.name, station: person.station, skill: person.skill, wage: person.wage, work: 0 }],
  };
  return did(
    note(next, hireSay(person.id, 'hired', person.says), person.name),
    answer(game, town, 'bar', 'hired', person.name + ' signs on as ' + stationNames[person.station] + ' for ' + cr(person.wage) + ' a day' +
      (replaces ? ', and ' + replaces.name + ' goes ashore.' : '.')),
  );
}
function letGo(game: Game, town: TownId, id: string): Game {
  return {
    ...game,
    crew: game.crew.filter((m) => m.id !== id),
    ashore: { ...game.ashore, [town]: [...(game.ashore[town] ?? []), id] },
  };
}
export function payOff(game: Game, mate: Mate) {
  return game.crew.length ? Math.round((game.owed * mate.wage) / wagesPerDay(game)) : 0;
}

/** Let somebody go. What they are owed is paid on the spot. */
export function dismiss(game: Game, town: TownId, id: string): Did {
  const mate = game.crew.find((m) => m.id === id);
  if (!mate) return no('They are not aboard.');
  if (game.shuttle?.runs.some((run) => run.pilot === id)) return no(mate.name + ' is flying a shuttle. Wait for the return.');
  const flown = game.craft.find((c) => c.away?.pilot === id)?.away;
  if (flown) return no(mate.name + ' is ' + (flown.task === 'survey' ? 'out on a survey' : flown.task === 'core' ? 'out for a core' : 'mining') + '. Recall the craft first.');
  const share = payOff(game, mate);
  const paid = share ? pay(game, 'Wages', say.booking('paidOff', { name: mate.name }), share) : did(game);
  if ('no' in paid) return no(answer(game, town, 'bar', 'short', 'Pay ' + mate.name + ' the ' + cr(share) + ' owed first. ' + paid.no));
  return did(
    letGo({ ...paid.game, owed: Math.max(0, game.owed - share) }, town, id),
    answer(game, town, 'bar', 'letGo', mate.name + ' goes ashore at ' + towns[town].name + '. The ' + stationNames[mate.station] + ' desk is empty.'),
  );
}
