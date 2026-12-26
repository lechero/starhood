import type { CourseAsk, GameFacts } from '../flight/deck-profile';
import type { MassProfile } from '../flight/fuel';
import { finishWork, stockKg } from './bench';
import { settleDigs } from './claims';
import { breakdownChance, credit, heads, startingCrew, trim, wagesPerDay } from './crew';
import { seePrices, usedPods } from './goods';
import { berthFee } from './harbour';
import { book, note, OPENING_PURSE } from './money';
import { LIMP_HULL, PATROLLED_AU, clearLane, drawMeeting, payToll } from './raiders';
import { HEAD_KG, POD_KG, magpie } from './ship';
import { advanceStory } from './story';
import { sheet } from './upgrades';
import { cr, daysOf, roll, dayOf, DAY, HOUR, type Game, type TownId } from './types';
import { townOn, towns } from './towns';

// The game on the voyage clock. The deck tells it the time and where she
// is. It settles what the time cost, and notices when she comes in or casts
// off. It is told the same thing many times a second, so it answers with
// the same object until something has changed.

/** What is in her tank when the flight begins: enough to learn that fuel costs money. */
export const START_FUEL_KG = 400;
/** Stores aboard at the start, in days for her crew. */
const START_DAYS = 2;
/** The clock is settled in steps of this many seconds, or at once when something happens. */
const STEP = 900;
/** A meeting nobody answers is settled for them after this long. */
const MEETING_WAIT = 6 * HOUR;

export function newGame(seed = Math.floor(Math.random() * 2 ** 31)): Game {
  const crew = startingCrew();
  return {
    v: 1,
    seed,
    name: magpie.name,
    renamed: 0,
    at: 0,
    purse: OPENING_PURSE,
    owed: 0,
    ledger: [],
    provisions: START_DAYS * (crew.length + 1),
    short: false,
    hull: magpie.hullPoints,
    hold: [],
    cabins: [],
    jobs: [],
    taken: [],
    seen: {},
    glut: {},
    crew,
    ashore: {},
    upgrades: {},
    craft: [{ kind: 'wren', name: 'Wren One' }],
    bench: { queue: [], stock: {}, patches: 0, decoys: 0, belts: 0 },
    deeds: [],
    assays: {},
    raids: { day: -1, met: 0 },
    story: { chapter: 1, done: [], began: 0, read: 0, purse: OPENING_PURSE },
    rumours: [],
    log: [],
    favours: [],
    tally: {
      crossings: 0, deals: 0, meetings: 0, mended: 0, made: 0, dug: 0, oreSold: 0, shuttleRuns: 0, refits: 0,
      visited: [], ashore: 0, places: [], casts: 0, far: [],
    },
  };
}

/** What she weighs with all she carries: the planner flies her on this. */
export function massOf(game: Game): MassProfile {
  const s = sheet(game);
  return {
    dryKg: s.dryKg,
    tankKg: s.tankKg,
    cargoKg: usedPods(game) * POD_KG + heads(game) * HEAD_KG + stockKg(game),
    trim: trim(game),
  };
}
export const sameMass = (a: MassProfile, b: MassProfile) =>
  a.dryKg === b.dryKg && a.tankKg === b.tankKg && a.cargoKg === b.cargoKg && a.trim === b.trim;

const berthed = (phase: string) => phase === 'parked' || phase === 'arrived' || phase === 'waiting';
const worldName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** Why she cannot cast off now, whatever the course. */
export function castOffHold(game: Game): string | undefined {
  if (game.meeting) return game.meeting.raider + ' is astern. Answer her first.';
  if (game.busy && game.busy.until > game.at)
    return game.busy.what + ': ' + hoursLeft(game.busy.until - game.at) + ' more.';
  const call = game.call;
  if (call && !call.berthPaid)
    return 'The berth at ' + towns[call.town].name + ' is not paid: ' + cr(berthFee(game, call.town)) + ' at the harbour office.';
  if (game.inPort && Math.round(game.owed) > game.purse)
    return 'The crew is owed ' + cr(game.owed) + ' and will not cast off until they are paid.';
  if (call && game.hull <= LIMP_HULL) return 'Her hull is at ' + game.hull + ' points. A yard must see her before she casts off.';
  if (game.craft.some((c) => c.away)) return game.craft.find((c) => c.away)!.name + ' is out at a claim. Recall it first.';
}
export const hoursLeft = (seconds: number) => {
  const hours = Math.max(0, seconds) / HOUR;
  return hours >= 48 ? daysOf(Math.ceil(hours / 24)) : hours >= 1 ? Math.ceil(hours) + ' h' : Math.max(1, Math.ceil(hours * 60)) + ' min';
};
/** Why a course cannot be flown, or nothing. */
export function courseHold(game: Game, ask: CourseAsk): string | undefined {
  const hold = castOffHold(game);
  if (hold) return hold;
  const days = ask.seconds / DAY;
  const limit = sheet(game).provisionsDays;
  if (days > limit) return daysOf(Math.ceil(days)) + '. She carries provisions for ' + limit + '.';
}
/** What the captain should know before a course is flown, though it may be. */
export function courseWarning(game: Game, ask: CourseAsk): string | undefined {
  const days = ask.seconds / DAY;
  const aboard = game.provisions / heads(game);
  if (days > aboard + 0.25)
    return 'You are short ' + daysOf(Math.ceil(days - aboard)) + ' of provisions for ' + (townOn(ask.to)?.name ?? worldName(ask.to)) +
      '. On short rations every skill counts one lower.';
  const waiting = game.jobs.filter((j) => !j.loaded && j.from === game.call?.town);
  if (waiting.length) return waiting[0].title + ' is taken and not loaded. It is still on the quay.';
}

/** Pay the crew what the purse allows. What is left stays owed. */
function settleWages(game: Game, why: string): Game {
  const due = Math.round(game.owed);
  if (due < 1) return game;
  const amount = Math.min(due, game.purse);
  if (!amount) return game;
  const next = book(game, 'Wages', why, -amount);
  // What is owed is kept to the fraction and paid to the credit: never below nothing.
  return { ...next, owed: Math.max(0, game.owed - amount) };
}

function comeIn(game: Game, town: TownId | undefined, world: string, sailed: boolean): Game {
  let next: Game = { ...clearLane(game), short: false, meeting: undefined };
  if (!town) {
    return next.tally.far.includes(world) ? next : note({ ...next, tally: { ...next.tally, far: [...next.tally.far, world] } }, 'She lies at ' + worldName(world) + '. No port here.');
  }
  const first = !next.tally.visited.includes(town);
  next = {
    ...next,
    call: { town, since: next.at, berthPaid: false, rounds: 0 },
    // A stop on the way is a stop: some passengers mind.
    jobs: next.jobs.map((j) => (j.loaded && j.to !== town ? { ...j, called: true } : j)),
    tally: { ...next.tally, crossings: next.tally.crossings + (sailed ? 1 : 0), visited: first ? [...next.tally.visited, town] : next.tally.visited },
  };
  if (sailed) next = credit(next, 'helm', 1);
  const days = Math.max(1, Math.round(next.owed / Math.max(1, wagesPerDay(next))));
  next = settleWages(next, 'Wages for ' + daysOf(days) + ', paid at ' + towns[town].name);
  next = note(next, 'Berthed at ' + towns[town].name + '.' + (Math.round(next.owed) >= 1 ? ' The crew is still owed ' + cr(next.owed) + '.' : ''));
  if (next.favours.includes('calliope') && town === 'phobos-yard') {
    next = { ...next, call: { town, since: next.at, berthPaid: true, rounds: 0 }, favours: next.favours.filter((f) => f !== 'calliope') };
    next = note(next, 'The agent of the Calliope has paid your berth. The favour is returned.');
  }
  return next;
}
function castOff(game: Game): Game {
  let next = game;
  const call = next.call;
  if (call) {
    const days = Math.max(1, Math.round(next.owed / Math.max(1, wagesPerDay(next))));
    next = settleWages(next, 'Wages for ' + daysOf(days) + ' in port');
    next = note(next, 'Cast off from ' + towns[call.town].name + '.');
  }
  return {
    ...next,
    call: undefined,
    busy: undefined,
    craft: next.craft.map((c) => (c.away ? { ...c, away: undefined } : c)),
    tally: { ...next.tally, casts: next.tally.casts + 1 },
  };
}

/** One day under way: what may break, who may be astern, what the liner asks. */
function underWay(game: Game, au: number): Game {
  const day = dayOf(game.at);
  let next = game;
  if (next.raids.day < day && !next.meeting) {
    if (roll(next.seed, 'wear', day) < breakdownChance(next) && next.hull > LIMP_HULL + 4) {
      const points = 2 + Math.floor(roll(next.seed, 'wear-points', day) * 3);
      next = note({ ...next, hull: next.hull - points }, 'A coolant pump let go. It is patched, and cost ' + points + ' hull points.');
    }
    // The story sends one shadow on the Ceres run. After that the lane is as it is.
    const forced = next.story?.chapter === 4 && next.tally.meetings === 0 && au > PATROLLED_AU + 0.15;
    const before = next.raids;
    next = drawMeeting(next, au, forced);
    if (next.raids === before) next = { ...next, raids: { ...next.raids, day } };
    if (next.story?.chapter === 3 && !next.signal && !next.favours.includes('calliope') && !next.taken.includes('signal-mail') && au > 1.15 && au < 1.45)
      next = note({ ...next, signal: { id: 'mail', at: next.at } }, 'A signal: the liner Calliope asks you to relay her mail to Mars.');
  }
  return next;
}

/** Let the game see the clock and where she is. The same object back means nothing changed. */
export function tick(game: Game, facts: GameFacts): Game {
  const inPort = berthed(facts.phase);
  const town = inPort ? townOn(facts.world)?.id : undefined;
  const dt = facts.elapsed - game.at;
  const came = inPort && (!game.inPort || game.world !== facts.world);
  const left = !inPort && game.inPort === true;
  const due =
    (game.busy && game.busy.until <= facts.elapsed) ||
    game.bench.queue.some((w) => w.until <= facts.elapsed) ||
    game.craft.some((c) => c.away && c.away.until <= facts.elapsed) ||
    (game.meeting && facts.elapsed - game.meeting.at > MEETING_WAIT);
  if (!came && !left && !due && dt < STEP && game.inPort !== undefined) return game;
  if (dt < 0) return { ...game, at: facts.elapsed };

  let next: Game = { ...game, at: facts.elapsed, world: facts.world, inPort, fuel: Math.round(facts.fuel) };
  // Wages run by the day wherever she is. Stores run down only under way.
  if (dt > 0) {
    next = { ...next, owed: next.owed + (wagesPerDay(next) * dt) / DAY };
    if (!game.inPort) {
      const provisions = Math.max(0, next.provisions - (heads(next) * dt) / DAY);
      const short = next.short || (provisions <= 0 && !inPort);
      if (short && !next.short) next = note(next, 'The stores are empty. Short rations until the next port: every skill counts one lower.');
      next = { ...next, provisions, short };
    }
  }
  if (next.busy && next.busy.until <= next.at) next = { ...next, busy: undefined };
  next = finishWork(next);
  if (left) next = castOff(next);
  if (came) next = comeIn(next, town, facts.world, game.inPort === false);
  next = settleDigs(next);
  if (!inPort) next = underWay(next, facts.au);
  if (next.meeting && next.at - next.meeting.at > MEETING_WAIT) {
    const paid = payToll(next);
    if ('game' in paid) next = note(paid.game, 'Nobody answered. ' + (paid.say ?? ''));
  }
  return advanceStory(next);
}

/** Answer the liner: a fee now, or a favour owed. */
export function answerSignal(game: Game, answer: 'fee' | 'favour'): Game {
  if (!game.signal) return game;
  const next: Game = { ...game, signal: undefined, taken: [...game.taken, 'signal-mail'] };
  return answer === 'fee'
    ? note(book(next, 'Fare', 'Mail relayed for the liner Calliope', 150), 'The Calliope pays 150 cr for the relay, and thanks you by name.')
    : note({ ...next, favours: [...next.favours, 'calliope'] }, 'The Calliope owes you one. Her agent at Phobos Yard will know your name.');
}

/** Mark that the captain went ashore, came back aboard, or stood in a place. */
export function wentAshore(game: Game): Game {
  // The board in the concourse is the first thing anybody sees: her price book has this port from now.
  const seen = game.call ? seePrices(game, game.call.town) : game;
  return advanceStory({ ...seen, tally: { ...seen.tally, ashore: seen.tally.ashore + 1 } });
}
export function cameAboard(game: Game): Game {
  return advanceStory(credit({ ...game, tally: { ...game.tally, shuttleRuns: game.tally.shuttleRuns + 1 } }, 'pilot', 1));
}
export function stoodIn(game: Game, place: Game['tally']['places'][number]): Game {
  return game.tally.places.includes(place) ? game : advanceStory({ ...game, tally: { ...game.tally, places: [...game.tally.places, place] } });
}
