import { metalKg, take } from './bench';
import { credit, heads, mateAt, skill } from './crew';
import { built, conditionOf, CRAWLER_PACE, engineOf, handPace, systems, wearOf, wearRate, works } from './engine-room';
import { bellWear } from './deep-space';
import { engineIn } from './engines';
import { usedPods } from './goods';
import { feedTorch } from './torch';
import { note } from './money';
import { did, no, DAY, HOUR, goodsIds, roll, systemIds, workIds, type Did, type EngineJob, type Engineering, type Game, type GoodsId, type HumPart, type SystemId, type WorkId } from './types';
import { spoken } from './readings';

// Engineering. Everything aboard wears with use. The engineer walks the
// rounds and mends the most worn of it, a little every day. What the captain
// wants done beside that, a system put right or something new built in,
// takes the engineer off the rounds, for there is one pair of hands. The
// crawler, once it is built, goes round whatever the engineer is at.
//
// A worn system fails more often and nothing else: it never slows her,
// never changes a course that is laid and can never strand her.

/** Who stands at Engineering, if anybody. */
export const engineer = (game: Game) => mateAt(game, 'engineer');
/** The engineer is on the rounds while no job is in hand. */
export const onRounds = (game: Game) => !!engineer(game) && !game.engineering?.job;
/** Points of wear mended in a day on the rounds, by the engineer and the crawler. */
export const rounds = (game: Game) => (onRounds(game) ? handPace(skill(game, 'engineer')) : 0) + (built(game, 'crawler') ? CRAWLER_PACE : 0);
/** Hours of lashed-up work put right for each point the rounds could have mended. */
export const LASHED_HOURS = 3;
/** How long a job takes of what it takes a novice. With nobody in the department Pip and the captain do it by the book. */
export const jobPace = (game: Game) => (engineer(game) ? 1 / (1 + 0.1 * skill(game, 'engineer')) : 1.5);

/** Mend so many points, the most worn first, down to the level of the next. */
function smooth(wear: Partial<Record<SystemId, number>>, points: number) {
  const order = systemIds.filter((id) => (wear[id] ?? 0) > 0).sort((a, b) => wear[b]! - wear[a]!);
  for (let n = 1; n <= order.length && points > 1e-9; n++) {
    const level = wear[order[n - 1]]!, next = n < order.length ? wear[order[n]]! : 0;
    const cut = Math.min(level - next, points / n);
    for (const id of order.slice(0, n)) wear[id] = wear[id]! - cut;
    points -= cut * n;
  }
}
const tidy = (wear: Partial<Record<SystemId, number>>) =>
  Object.fromEntries(Object.entries(wear).map(([id, n]) => [id, Math.round(Math.max(0, n) * 1e4) / 1e4])) as typeof wear;

/** What the time since the last look did to her, and what the rounds put right again. */
function wearAndMend(before: Game, game: Game, dt: number): Game {
  const room = engineOf(game), days = dt / DAY, pods = usedPods(game);
  const sailing = dt > 0 && !before.inPort;
  const lifted = room.pods === undefined ? 0 : Math.abs(pods - room.pods);
  if (!sailing && !lifted && !(game.engineering && dt > 0)) return game;
  const wear = { ...room.wear };
  const add = (id: SystemId, points: number) => { if (points > 0) wear[id] = Math.min(100, (wear[id] ?? 0) + points); };
  if (sailing) {
    const tonnes = Math.max(0, (before.fuel ?? 0) - (game.fuel ?? before.fuel ?? 0)) / 1000;
    add('drive', tonnes * wearRate.driveTonne * engineIn(before).wear * bellWear(before) * (built(game, 'collar') ? 0.5 : 1));
    add('pumps', tonnes * wearRate.pumpTonne);
    add('reactor', days * wearRate.reactorDay);
    add('radiators', days * (before.hunt?.dark || before.quiet ? wearRate.sealedDay : wearRate.radiatorDay));
    add('air', days * heads(game) * wearRate.headDay);
  }
  add('arm', lifted * wearRate.pod);
  let points = dt > 0 ? rounds(game) * days : 0;
  let next = sailing ? feedTorch(game, Math.max(0, (before.fuel ?? 0) - (game.fuel ?? before.fuel ?? 0))) : game;
  // Under way what is lashed up comes first. In a berth all hands are on it already.
  if (points > 0 && game.mend && !game.inPort) {
    const hours = Math.min(game.mend, points * LASHED_HOURS);
    const left = Math.round((game.mend - hours) * 100) / 100;
    points -= hours / LASHED_HOURS;
    next = { ...next, mend: left || undefined };
    if (!left) next = note(next, 'What was lashed up is put right. Nothing is left of it for the next berth.', onRounds(game) ? engineer(game)!.name : undefined);
  }
  smooth(wear, points);
  return { ...next, engineering: { ...room, wear: tidy(wear), pods, lashed: next.mend ? room.lashed : undefined } };
}

/** Something let go: which system, by how worn each is. */
export function failing(game: Game, day: number): SystemId {
  const weights = systemIds.map((id) => 10 + wearOf(game, id));
  let at = roll(game.seed, 'wear-which', day) * weights.reduce((sum, n) => sum + n, 0);
  return systemIds.find((_, i) => (at -= weights[i]) < 0) ?? 'radiators';
}
/** A patch plate takes some of the wear with it. */
export const plated = (game: Game, id: SystemId): Game => {
  const room = engineOf(game);
  return { ...game, engineering: { ...room, wear: { ...room.wear, [id]: Math.max(0, wearOf(game, id) - 30) } } };
};
export const lashedUp = (game: Game, id: SystemId): Game => {
  const room = engineOf(game);
  return { ...game, engineering: { ...room, lashed: [...new Set([...(room.lashed ?? []), id])] } };
};
/** At a berth all hands put right what was lashed up. */
export const unlashed = (game: Game): Game =>
  game.engineering?.lashed ? { ...game, engineering: { ...game.engineering, lashed: undefined, wear: Object.fromEntries(Object.entries(game.engineering.wear).map(([id, n]) => [id, game.engineering!.lashed!.includes(id as SystemId) ? Math.min(n, 20) : n])) } } : game;

// ── Jobs ───────────────────────────────────────────────────────────────

const jobHold = (game: Game) => {
  const job = game.engineering?.job;
  if (!job) return;
  const first = engineer(game);
  return (first ? first.name.split(' ')[0] + ' has' : 'We have') + ' one job in hand already: ' + jobName(job).toLowerCase() + '.';
};
export const COUPLING_HOURS = 6;
export function jobName(job: Pick<EngineJob, 'kind' | 'of'>) {
  if (job.kind === 'look') return 'Opening the port coupling';
  return job.kind === 'work' ? 'Building: ' + works[job.of as WorkId].name : 'Service: ' + systems[job.of as SystemId].name;
}
/** What a system asks to be as new: hours, and metal for the parts. With an empty bunker the old parts are cleaned and go back in, which takes twice as long. */
export function serviceQuote(game: Game, id: SystemId) {
  const wear = wearOf(game, id), lashed = conditionOf(game, id) === 'lashed';
  const wanted = 5 * Math.ceil(wear / 20), bare = metalKg(game) < wanted;
  const hours = (3 + wear / 8 + (lashed ? 4 : 0)) * jobPace(game) * (bare ? 2 : 1);
  return { hours: Math.round(hours * 10) / 10, metal: bare ? 0 : wanted, wanted, bare };
}
/** Under this there is nothing worth taking apart. */
export const SERVICE_FROM = 10;
export function serviceHold(game: Game, id: SystemId) {
  if (conditionOf(game, id) !== 'lashed' && wearOf(game, id) < SERVICE_FROM) return 'As good as new.';
  return jobHold(game);
}
const begun = (game: Game, job: EngineJob, stock = game.bench.stock): Game =>
  ({ ...game, bench: { ...game.bench, stock }, engineering: { ...engineOf(game), job } });
/** What went from one bunker reading to the next, by the kilogram and the kind. */
const gone = (before: Game['bench']['stock'], after: Game['bench']['stock']) =>
  Object.fromEntries(goodsIds.flatMap((g: GoodsId) => ((before[g] ?? 0) - (after[g] ?? 0) > 0 ? [[g, (before[g] ?? 0) - (after[g] ?? 0)]] : []))) as Partial<Record<GoodsId, number>>;

export function service(game: Game, id: SystemId): Did {
  const hold = serviceHold(game, id);
  if (hold) return no(hold);
  const quote = serviceQuote(game, id), stock = take(game.bench.stock, quote.metal);
  return did(
    begun(game, { kind: 'service', of: id, since: game.at, until: game.at + quote.hours * HOUR, took: gone(game.bench.stock, stock) }, stock),
    systems[id].name + ' taken apart. As new in ' + spoken(quote.hours * HOUR) + '.',
  );
}

/** Whether a work is on the list at all. The collar is not until somebody knows what hums. */
export const listed = (game: Game, id: WorkId) => id !== 'collar' || (!!game.engineering?.hum && !(['heard', 'opening'] as HumPart[]).includes(game.engineering.hum.part));
/** What is on the list, and what has come off it. */
export const list = (game: Game) => workIds.filter((id) => listed(game, id));
export const workHours = (game: Game, id: WorkId) => Math.round(works[id].days * 24 * jobPace(game));
export function workHold(game: Game, id: WorkId) {
  const work = works[id];
  if (built(game, id)) return 'Built.';
  if (!listed(game, id)) return 'Nothing to build it for.';
  const held = jobHold(game);
  if (held) return held;
  const first = engineer(game), has = skill(game, 'engineer');
  if (work.skill && has < work.skill) return 'Asks for skill ' + work.skill + ' at Engineering. ' + (first ? first.name.split(' ')[0] + ' has ' + has + '.' : 'Nobody stands there.');
  const have = (kg: number) => Math.floor(kg);
  if (metalKg(game) < work.metal) return 'Needs ' + work.metal + ' kg of metal in the bunker. There is ' + have(metalKg(game)) + ' kg.';
  if ((game.bench.stock.basalt ?? 0) < (work.basalt ?? 0)) return 'Needs ' + work.basalt + ' kg of basalt in the bunker. There is ' + have(game.bench.stock.basalt ?? 0) + ' kg.';
  if ((game.bench.stock.pgm ?? 0) < (work.pgm ?? 0)) return 'Needs ' + work.pgm + ' kg of platinum group in the bunker. There is ' + have(game.bench.stock.pgm ?? 0) + ' kg.';
}
export function build(game: Game, id: WorkId): Did {
  const hold = workHold(game, id);
  if (hold) return no(hold);
  const work = works[id], stock = take(game.bench.stock, work.metal, work.basalt, work.pgm);
  return did(
    begun(game, { kind: 'work', of: id, since: game.at, until: game.at + workHours(game, id) * HOUR, took: gone(game.bench.stock, stock) }, stock),
    work.name + ' begun. It goes on under way and in port.',
  );
}
/** The port coupling apart, to find what hums. She flies on one bell meanwhile, and nobody notices but the engineer. */
export function openCoupling(game: Game): Did {
  const hold = jobHold(game);
  if (hold) return no(hold);
  if (game.engineering?.hum?.part !== 'heard') return no('Nothing hums.');
  const hours = Math.round(COUPLING_HOURS * jobPace(game) * 10) / 10;
  const next = begun(game, { kind: 'look', of: 'drive', since: game.at, until: game.at + hours * HOUR });
  return did({ ...next, engineering: { ...next.engineering!, hum: { part: 'opening', at: game.at, read: true } } }, 'The port coupling comes apart. We know more in ' + spoken(hours * HOUR) + '.');
}
/** Leave the job in hand. What it took goes back into the bunker, and the hours are gone. */
export function setDown(game: Game): Did {
  const room = game.engineering;
  if (!room?.job) return no('Nothing is in hand.');
  const { job, ...rest } = room, stock = { ...game.bench.stock };
  for (const [g, kg] of Object.entries(job.took ?? {})) stock[g as GoodsId] = (stock[g as GoodsId] ?? 0) + (kg ?? 0);
  return did(
    { ...game, bench: { ...game.bench, stock }, engineering: { ...rest, hum: job.kind === 'look' ? { part: 'heard', at: game.at, read: true } : rest.hum } },
    'Set down. What it took is back in the bunker.',
  );
}

function finish(game: Game): Game {
  const room = game.engineering, job = room?.job;
  if (!room || !job || job.until > game.at) return game;
  const { job: _, ...rest } = room;
  const who = engineer(game)?.name;
  if (job.kind === 'look') return { ...game, engineering: { ...rest, hum: { part: 'crack', at: game.at } } };
  if (job.kind === 'work') {
    const id = job.of as WorkId, work = works[id];
    const next: Engineering = { ...rest, built: [...rest.built, id] };
    if (id === 'collar') next.hum = { part: 'quiet', at: game.at };
    return credit(note({ ...game, engineering: next }, work.done, who), 'engineer', work.metal + (work.basalt ?? 0) + (work.pgm ?? 0));
  }
  const id = job.of as SystemId, lashed = (rest.lashed ?? []).filter((other) => other !== id);
  const freed = rest.lashed?.includes(id) ? (game.mend ?? 0) * (lashed.length / rest.lashed.length) : game.mend;
  return credit(
    note({ ...game, mend: freed || undefined, engineering: { ...rest, wear: { ...rest.wear, [id]: 0 }, lashed: lashed.length ? lashed : undefined } }, systems[id].name + ': taken apart, cleaned and as new.', who),
    'engineer', Math.round(wearOf(game, id)),
  );
}

// ── The hum ────────────────────────────────────────────────────────────

/** Days out of a berth before anybody hears it. */
export const HUM_AFTER = 4;
/** Days until the letter, or the sale, is answered. */
export const ANSWER_AFTER = 20;
/** It wants a long quiet crossing: from the run to Mars on, or after the first crossing where no story is told. */
const humming = (game: Game) => {
  const room = game.engineering;
  return !!room && !room.hum && room.left !== undefined && !game.inPort && !game.meeting && !game.hunt && !game.signal &&
    game.at - room.left >= HUM_AFTER * DAY && (game.story ? game.story.chapter >= 3 : game.tally.crossings > 0);
};
function hum(game: Game): Game {
  const room = game.engineering;
  if (humming(game)) return { ...game, engineering: { ...room!, hum: { part: 'heard', at: game.at } } };
  if (room?.hum?.part === 'sent' && game.at - room.hum.at >= ANSWER_AFTER * DAY)
    return { ...game, engineering: { ...room, hum: { ...room.hum, part: 'answer', at: game.at, read: undefined } } };
  return game;
}

/** She casts off: the days of a crossing are counted from here. */
export const leftBerth = (game: Game): Game => ({ ...game, engineering: { ...engineOf(game), left: game.at } });
/** The department on the clock: wear, the rounds, the job in hand and the tale. `dt` is the time since `before`. */
export const settleEngineering = (before: Game, game: Game, dt: number): Game => hum(finish(wearAndMend(before, game, dt)));
/** When something is ready at Engineering. */
export const engineeringDue = (game: Game, at: number) => (game.engineering?.job?.until ?? Infinity) <= at;
/** The captain came aft. */
export const wentAft = (game: Game): Game => game.engineering?.seen ? game : { ...game, engineering: { ...engineOf(game), seen: true } };
