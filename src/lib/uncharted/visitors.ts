import { isFarTown } from './far-ports';
import { owners, type OwnerId } from './owners';
import { stations, type StationScene } from './stations';
import { towns, typicalDays } from './towns';
import { DAY, HOUR, pick, roll, type GoodsId, type TownId } from './types';

// The ships at the other berths, each with a name, a captain and a flag.
//
// They keep a timetable. Every small-ship berth is one end of a run between
// two stations, and the ships of that run follow each other round it. So a
// berth never holds two ships, a captain is never in two places, and one who
// says "I dock at Phobos Yard in 30 days" is there in 30 days. Nothing here is
// saved or drawn from the game's seed: the chart, the pier in the 3D view and
// the Lounge all read the same page of the same timetable.

/** The small-ship berths of a station, by the ship that lies there. The pier draws one of each. */
export const visitorBerths = ['trader', 'lighter', 'courier', 'cutter'] as const;
export type VisitorBerth = (typeof visitorBerths)[number];
export type VisitorHull = 'Magpie' | 'Courier' | 'Cutter';

export type Flag = OwnerId | 'independent';
export type Side = 'government' | 'corporation' | 'independent';
export const sideNames: Record<Side, string> = { government: 'Government', corporation: 'Corporation', independent: 'Independent' };
export function flagOf(flag: Flag): { name: string; side: Side; ink: string } {
  if (flag === 'independent') return { name: 'Independent', side: 'independent', ink: '#ffe08a' };
  const { name, kind, ink } = owners[flag];
  return { name, side: kind, ink };
}

/** How a captain talks. The words are in `lounge-words.ts`. */
export const moods = ['dry', 'warm', 'proud', 'wary', 'cheerful', 'formal'] as const;
export type Mood = (typeof moods)[number];

export interface HullSheet { hull: VisitorHull; job: string; pods: number; guns: number; drive: number; crew: [least: number, most: number] }
/** What each kind of visitor is, and what they bring to a joint contract. */
export const visitorHulls: Record<VisitorBerth, HullSheet> = {
  trader: { hull: 'Magpie', job: 'Trader', pods: 20, guns: 1, drive: 1.5, crew: [4, 6] },
  lighter: { hull: 'Magpie', job: 'Lighter', pods: 16, guns: 0, drive: 1, crew: [2, 4] },
  courier: { hull: 'Courier', job: 'Courier', pods: 6, guns: 0, drive: 2, crew: [2, 3] },
  cutter: { hull: 'Cutter', job: 'Patrol cutter', pods: 0, guns: 3, drive: 2, crew: [6, 9] },
};

export interface Visitor {
  id: string;
  name: string;
  ship: string;
  berth: VisitorBerth;
  flag: Flag;
  mood: Mood;
  crew: number;
  /** Years they have had her. */
  years: number;
  /** Hull points left, in percent. */
  hull: number;
  /** The paint on her hull: the flag's colour, or one of their own. */
  paint: string;
  /** The two ends of the run. */
  ends: [string, string];
}
/** One stay at a berth. */
export interface Visit {
  visitor: Visitor;
  station: string;
  berth: VisitorBerth;
  since: number;
  until: number;
  /** The other end of the run: where they came from, and where they go next. */
  other: string;
  /** When they left the other end, and when they dock there again. */
  left: number;
  docks: number;
  /** Which stay of theirs this is. The same number never comes twice. */
  call: number;
  /** They are off their run: they came here with us on a joint contract. */
  landed?: boolean;
}

interface Run {
  id: string;
  berth: VisitorBerth;
  ends: [StationScene, StationScene];
  stay: number;
  cross: number;
  loop: number;
  ships: number;
  phase: number;
  /** Ships on the runs before this one: it numbers the names. */
  first: number;
  /** The same count for a run between the far ports, whose ships have names of their own. */
  far?: number;
}

const byKey = new Map(stations.map((s) => [s.key, s]));
export const stationNamed = (key: string) => byKey.get(key);
const slug = (key: string) => key.replace('station/', '').replace('/', '-');

// How far each kind of ship goes, how long they lie at a berth and how long
// it is empty after them, in days.
const service: Record<VisitorBerth, { local: number; stay: [number, number]; gap: [number, number] }> = {
  trader: { local: 0.12, stay: [3.5, 6.5], gap: [0.6, 2.6] },
  lighter: { local: 1, stay: [1.4, 2.6], gap: [0.3, 0.9] },
  courier: { local: 0.1, stay: [1.6, 3], gap: [1.6, 4] },
  cutter: { local: 0.45, stay: [2.5, 4.5], gap: [1, 3.6] },
};
const between = ([low, high]: [number, number], n: number) => low + (high - low) * n;
const reach = (a: StationScene, b: StationScene) => towns[a.town].lanes.includes(b.town) || !!towns[a.town].far?.includes(b.town);

// The far ports keep a timetable among themselves, so the one between the old
// ports stays as it was. Most ships there only go round their own world. The
// others are under way for months, lie longer and come far less often.
const farService: Record<VisitorBerth, number> = { trader: 0.45, lighter: 1, courier: 0.5, cutter: 0.6 };
const farLonger = { stay: 3, gap: 18 };

/** Join the stations in pairs for one kind of ship. An odd one out has no run, and that berth stays empty. */
function pairs(berth: VisitorBerth, far: boolean) {
  const open = stations.filter((s) => isFarTown(s.town) === far).sort((a, b) => roll('run', berth, a.key) - roll('run', berth, b.key));
  const made: [StationScene, StationScene][] = [];
  while (open.length > 1) {
    const from = open.shift()!;
    const near = (s: StationScene) => s.world === from.world;
    const wants = roll('run', berth, from.key, 'local') < (far ? farService[berth] : service[berth].local) ? [near, reach.bind(null, from)] : [reach.bind(null, from), near];
    const list = wants.map((fits) => open.filter((s) => fits(s))).find((l) => l.length) ?? (berth === 'lighter' ? [] : open);
    if (!list.length) continue;
    const to = pick(list, 'run', berth, from.key, 'to');
    open.splice(open.indexOf(to), 1);
    made.push([from, to]);
  }
  return made;
}

function makeRuns() {
  // Solving a crossing is slow, and a few dozen pairs of ports share all the runs.
  const crossings = new Map<string, number>();
  const usual = (a: TownId, b: TownId) => {
    const key = [a, b].sort().join('>');
    if (!crossings.has(key)) crossings.set(key, typicalDays(a, b));
    return crossings.get(key)!;
  };
  const runs: Run[] = [];
  let first = 0, near = 0;
  for (const far of [false, true]) for (const berth of visitorBerths) for (const ends of pairs(berth, far)) {
    const id = berth + '/' + slug(ends[0].key);
    const n = (part: string) => roll('timetable', id, part);
    const { stay, gap } = service[berth];
    const hop = ends[0].town === ends[1].town, long = far && !hop;
    const lie = between(stay, n('stay')) * DAY * (long ? farLonger.stay : 1);
    // The usual length of the crossing. Between stations of one world it is a few hours.
    const cross = hop
      ? (4 + 10 * n('hop')) * HOUR
      : usual(ends[0].town, ends[1].town) * (berth === 'courier' ? 0.8 : 1) * DAY + 4 * HOUR;
    const loop = 2 * (lie + cross);
    const ships = Math.max(1, Math.floor(loop / (lie + between(gap, n('gap')) * DAY * (long ? farLonger.gap : 1))));
    runs.push({ id, berth, ends, stay: lie, cross, loop, ships, phase: n('phase') * loop, first, ...(far && { far: first - near }) });
    first += ships;
    if (!far) near = first;
  }
  return runs;
}

const given = [
  'Abena', 'Agnes', 'Aiko', 'Alasdair', 'Alba', 'Anders', 'Anika', 'Ansel', 'Aroha', 'Astrid', 'Basil', 'Beatriz', 'Bjarne', 'Bosede', 'Calum', 'Camille',
  'Chidi', 'Cleo', 'Conrad', 'Dagny', 'Dalia', 'Desmond', 'Dilnoza', 'Edda', 'Eitan', 'Elif', 'Emil', 'Esther', 'Fatou', 'Femi', 'Freya', 'Gideon',
  'Hana', 'Hector', 'Henrik', 'Ilse', 'Ines', 'Isak', 'Ivana', 'Jamila', 'Jonas', 'Kaia', 'Kenji', 'Kofi', 'Lars', 'Lena', 'Linnea', 'Lorcan',
  'Magnus', 'Malika', 'Mateo', 'Milos', 'Nadia', 'Nils', 'Nora', 'Olu', 'Orla', 'Osman', 'Paloma', 'Pilar', 'Priya', 'Quentin', 'Rana', 'Renzo',
  'Rosa', 'Rurik', 'Salma', 'Samir', 'Sanna', 'Soren', 'Tariq', 'Teodor', 'Thandi', 'Ulla', 'Viktor', 'Wanda', 'Yara', 'Yusuf', 'Zainab', 'Zora',
];
const family = [
  'Abara', 'Adair', 'Akana', 'Almeida', 'Amari', 'Ashdown', 'Baranov', 'Beaumont', 'Bergstrom', 'Bianchi', 'Blackwood', 'Boateng', 'Carrow', 'Castillo', 'Chaudhry', 'Corrigan',
  'Dahl', 'Danjuma', 'Delacroix', 'Demir', 'Drummond', 'Eklund', 'Escobar', 'Falk', 'Ferrante', 'Fontaine', 'Gallagher', 'Garang', 'Grimaldi', 'Halvorsen', 'Haruna', 'Hawthorne',
  'Ibarra', 'Ishikawa', 'Jansen', 'Kaplan', 'Karimi', 'Kivela', 'Kowal', 'Lachance', 'Larkin', 'Lombardi', 'Maalouf', 'Macleod', 'Marek', 'Mendoza', 'Mensah', 'Moreau',
  'Nakamura', 'Navarro', 'Norgaard', 'Obuya', 'Okafor', 'Olsen', 'Pereira', 'Petrov', 'Quispe', 'Rahman', 'Redfern', 'Rossi', 'Sandoval', 'Sato', 'Sinclair', 'Soto',
  'Stroem', 'Tanaka', 'Tesfaye', 'Thorne', 'Torres', 'Tveit', 'Usman', 'Valdez', 'Vasquez', 'Weiss', 'Whitaker', 'Yamada', 'Yilmaz', 'Zeman', 'Zhang', 'Zubiri',
];
const first = [
  'Amber', 'Brave', 'Bright', 'Bronze', 'Calm', 'Copper', 'Crooked', 'Distant', 'Early', 'Even', 'Fair', 'Far', 'First', 'Gentle', 'Glass', 'Golden',
  'Good', 'Grey', 'Honest', 'Idle', 'Iron', 'Last', 'Late', 'Little', 'Long', 'Lucky', 'Merry', 'Morning', 'Northern', 'Old', 'Patient', 'Plain',
  'Proper', 'Quiet', 'Red', 'Restless', 'Second', 'Silver', 'Small', 'Southern', 'Steady', 'Stubborn', 'Sunday', 'Tall', 'Velvet', 'Wandering',
  'White', 'Willing', 'Winter', 'Yellow',
];
const second = [
  'Anchor', 'Argument', 'Bell', 'Bargain', 'Candle', 'Compass', 'Crossing', 'Cousin', 'Debt', 'Drum', 'Errand', 'Fiddler', 'Finch', 'Fortune', 'Garden', 'Habit',
  'Harvest', 'Heron', 'Kettle', 'Lantern', 'Ledger', 'Letter', 'Marigold', 'Measure', 'Meridian', 'Orchard', 'Otter', 'Petition', 'Pilgrim', 'Promise', 'Quarter', 'Reason',
  'River', 'Sailor', 'Saddle', 'Shilling', 'Signal', 'Sparrow', 'Spoon', 'Summer', 'Supper', 'Tide', 'Thimble', 'Uncle', 'Valley', 'Verdict',
  'Wager', 'Whistle', 'Window', 'Witness',
];
// Whoever lives past the belt names a ship after what is missing there.
const farFirst = [
  'Borrowed', 'Cold', 'Dim', 'Eleventh', 'Faithful', 'Frosted', 'Hollow', 'Hushed', 'Kindly', 'Lone', 'Mended', 'Narrow', 'Nearly', 'Outer', 'Overdue', 'Pale',
  'Polite', 'Remote', 'Salted', 'Second-Hand', 'Shy', 'Single', 'Sleepless', 'Slow', 'Spare', 'Still', 'Tenth', 'Thrifty', 'Unhurried', 'Upright', 'Warm', 'Woollen',
];
const farSecond = [
  'Afternoon', 'Almanac', 'Apple', 'August', 'Beach', 'Birthday', 'Blanket', 'Bonfire', 'Breakfast', 'Butter', 'Cricket', 'Daylight', 'Doorstep', 'Ember', 'Fireside', 'Footpath',
  'Hearth', 'Holiday', 'Honey', 'July', 'Lamp', 'Meadow', 'Mitten', 'Neighbour', 'Noon', 'Oven', 'Parasol', 'Pillow', 'Postcard', 'Radish', 'Sunrise', 'Teapot',
];
/** Paint of a captain who flies nobody's flag. */
const ownPaint = ['#efa631', '#ee6244', '#5fc7b8', '#c86fc9', '#8fb84e', '#e9d9b0', '#6f8df0', '#e07a9b'];

// Who may fly each kind of ship besides the owners of the two stations: an
// owner of either end, one of these, or nobody's flag.
const flags: Record<VisitorBerth, OwnerId[]> = {
  trader: ['meridian', 'halden', 'occator', 'earth-accord', 'mars-commonwealth'],
  lighter: ['meridian', 'selene', 'freehold'],
  courier: ['meridian', 'earth-accord', 'mars-commonwealth'],
  cutter: ['earth-accord', 'mars-commonwealth', 'ironvale'],
};

/** One name of two lists for each number, and never the same one twice until every pair is used. */
function named(a: string[], b: string[], step: number, n: number) {
  const all = a.length * b.length;
  const i = (n * step + 911) % all;
  const row = i % a.length;
  return a[row] + ' ' + b[(Math.floor(i / a.length) + row * 37) % b.length];
}

function castOf(run: Run, n: number): Visitor {
  const id = 'visitor/' + run.id + '/' + n;
  const draw = roll(id, 'flag');
  // A cutter under no flag at all is rare. Traders often have none.
  const free = run.berth === 'cutter' ? 0.18 : 0.38;
  const flag: Flag = draw < free ? 'independent'
    : draw < free + 0.36 ? pick(run.ends, id, 'home').owner.id : pick(flags[run.berth], id, 'house');
  const { crew } = visitorHulls[run.berth];
  return {
    id, berth: run.berth, flag,
    name: named(given, family, 2477, run.first + n),
    ship: run.far === undefined ? named(first, second, 1213, run.first + n) : named(farFirst, farSecond, 437, run.far + n),
    mood: pick(moods, id, 'mood'),
    crew: crew[0] + Math.floor(roll(id, 'crew') * (crew[1] - crew[0] + 1)),
    years: 1 + Math.floor(roll(id, 'years') ** 1.6 * 24),
    hull: 64 + Math.floor(roll(id, 'hull') * 37),
    paint: flag === 'independent' ? pick(ownPaint, id, 'paint') : flagOf(flag).ink,
    ends: [run.ends[0].key, run.ends[1].key],
  };
}

interface Line { run: Run; ship: (n: number) => Visitor }
interface Book { runs: Map<string, Line>; at: Map<string, (Line & { end: 0 | 1 })[]> }
let book: Book | undefined;
/** Written once, when somebody first looks. A captain is made up when first met. */
function timetable(): Book {
  if (book) return book;
  const made: Book = { runs: new Map(), at: new Map() };
  for (const run of makeRuns()) {
    const cast: Visitor[] = [];
    const line: Line = { run, ship: (n) => (cast[n] ??= castOf(run, n)) };
    made.runs.set(run.id, line);
    run.ends.forEach((s, end) => {
      const list = made.at.get(s.key) ?? [];
      list.push({ ...line, end: end as 0 | 1 });
      made.at.set(s.key, list);
    });
  }
  return (book = made);
}
/** The run and the place on it that an id names. */
function lineOf(id: string | undefined) {
  const [, run, n] = /^visitor\/(.+)\/(\d+)$/.exec(id ?? '') ?? [];
  const line = run ? timetable().runs.get(run) : undefined;
  return line && Number(n) < line.run.ships ? { ...line, n: Number(n) } : undefined;
}
export function visitorOf(id: string | undefined) {
  const line = lineOf(id);
  return line?.ship(line.n);
}
export const everyVisitor = () => [...timetable().runs.values()].flatMap(({ run, ship }) => Array.from({ length: run.ships }, (_, n) => ship(n)));

/** When a ship is at one end of its run: the stay under way at a time, or else the next. */
function turnAt(run: Run, n: number, end: 0 | 1, time: number) {
  const start = (n * run.loop) / run.ships - run.phase + end * (run.stay + run.cross);
  // The first turn that has not ended yet.
  const turn = Math.floor((time - start - run.stay) / run.loop) + 1;
  return { since: start + turn * run.loop, call: 2 * turn + end };
}
function visit({ run, ship }: Line, n: number, end: 0 | 1, { since, call }: { since: number; call: number }): Visit {
  return {
    visitor: ship(n), station: run.ends[end].key, berth: run.berth, since, until: since + run.stay,
    other: run.ends[1 - end].key, left: since - run.cross, docks: since + run.stay + run.cross, call,
  };
}
const turns = (station: string, time: number) => (timetable().at.get(station) ?? []).flatMap((line) =>
  Array.from({ length: line.run.ships }, (_, n) => ({ line, n, turn: turnAt(line.run, n, line.end, time) })));

/** Everybody at the small-ship berths of a station, in the order of the berths. */
export const visitsAt = (station: string, time: number): Visit[] =>
  turns(station, time).filter(({ turn }) => turn.since <= time).map(({ line, n, turn }) => visit(line, n, line.end, turn));
/** Who docks here next, soonest first. */
export const dueAt = (station: string, time: number): Visit[] =>
  turns(station, time).filter(({ turn }) => turn.since > time).sort((a, b) => a.turn.since - b.turn.since)
    .map(({ line, n, turn }) => visit(line, n, line.end, turn));
/** Where a captain is now, or docks next. */
export function whereIs(id: string, time: number): Visit | undefined {
  const line = lineOf(id);
  if (!line) return;
  const [next] = ([0, 1] as const).map((end) => ({ end, turn: turnAt(line.run, line.n, end, time) })).sort((a, b) => a.turn.since - b.turn.since);
  return visit(line, line.n, next.end, next.turn);
}

/** The first stay on their run a captain is in time for, after casting off from some other port. */
export function backOnRun(id: string, from: TownId, time: number): Visit | undefined {
  const line = lineOf(id);
  if (!line) return;
  const { run, n } = line;
  const [next] = ([0, 1] as const).map((end) => {
    const there = time + Math.max(4 * HOUR, typicalDays(from, run.ends[end].town) * DAY);
    // A stay later than the one that ends by then has not begun yet.
    return visit(line, n, end, turnAt(run, n, end, there + run.stay));
  }).sort((a, b) => a.since - b.since);
  return next;
}

/** The goods aboard on this stay: something the port they came from sells and the next one buys. */
export function cargoOf(visit: Visit): { goods: GoodsId; pods: number } | undefined {
  const { pods } = visitorHulls[visit.berth];
  if (!pods || visit.landed) return;
  const here = towns[byKey.get(visit.station)!.town], there = towns[byKey.get(visit.other)!.town];
  const seed = [visit.visitor.id, visit.call] as const;
  const fits = here.sells.filter((g) => there.wants.includes(g));
  const goods = pick(fits.length ? fits : here.sells, ...seed, 'cargo');
  return { goods, pods: Math.max(3, Math.round(pods * (0.4 + 0.6 * roll(...seed, 'load')))) };
}
export const townAt = (station: string): TownId => byKey.get(station)!.town;
