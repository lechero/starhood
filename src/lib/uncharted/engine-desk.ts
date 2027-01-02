import { metalKg } from './bench';
import { skill } from './crew';
import { built, conditionOf, engineOf, systems, wearOf, works, WORN, type Condition, type System } from './engine-room';
import { engineer, jobName, list, rounds, serviceHold, serviceQuote, workHold, workHours } from './engineering';

import { engineIn, feedOf, lit } from './engines';
import { livesWith, voiceOf, type Voice } from './engine-words';
import { ownPods } from './goods';
import { feedName } from './torch';
import { humCard, type HumCard } from './hum';
import { portStop } from './port-clock';
import { DAY, HOUR, systemIds, type Game, type HumPart, type SystemId, type WorkId } from './types';
import { left, span, spoken } from './readings';

// The engineering desk: what the engineer makes of her today, and what the
// keys do for whatever is looked at. The screen only draws it.

/** What is looked at on the desk: something that wears, or something on the list. */
export type EnginePick = { kind: 'system'; id: SystemId } | { kind: 'work'; id: WorkId };
export type EngineMove = 'service' | 'build' | 'skip' | 'down';
export interface EngineKey {
  move: EngineMove;
  label: string;
  small?: string;
  /** Why it cannot be done now. */
  hold?: string;
  system?: SystemId;
  work?: WorkId;
}
export interface EngineDesk {
  says: string;
  /** The tale waits for an answer. */
  hum?: HumCard;
  main?: EngineKey;
  other?: EngineKey;
  /** The job in hand: what it is, how far it is and where. */
  job?: { name: string; share: number; left: string; at: System['id'] | (typeof works)[WorkId]['at'] | 'coupling' };
}

/** From bad to sound, and the most worn first. */
export const readSystems = (game: Game) => {
  const rank: Record<Condition, number> = { lashed: 0, bad: 1, worn: 2, sound: 3 };
  return [...systemIds].sort((a, b) => rank[conditionOf(game, a)] - rank[conditionOf(game, b)] || (rank[conditionOf(game, a)] < 3 ? wearOf(game, b) - wearOf(game, a) : 0));
};
/** How a system is doing, in a word or two. */
export function conditionWord(game: Game, id: SystemId) {
  const state = conditionOf(game, id), wear = wearOf(game, id);
  if (state === 'lashed') return 'Lashed up';
  if (state === 'bad') return 'Badly worn';
  if (state === 'worn') return 'Worn';
  return wear < 2 ? 'As new' : wear < WORN / 2 ? 'Sound' : 'Used';
}
/** What the drives are today: the engine on her mounts, and what it does to the wear. */
export function driveWords(game: Game) {
  const engine = engineIn(game), { wear } = engine;
  return {
    name: engine.name + ', ' + low(engine.kind),
    does: engine.one ? 'One chamber, on a cage across the two couplings that held the pair.' : systems.drive.does,
    wears: systems.drive.wears + (wear < 1 ? ', at half the rate of the pair she was built with' : wear > 1 ? ', ' + (wear === 2 ? 'twice' : Math.round((wear - 1) * 100) + '%') + (wear === 2 ? ' as fast as' : ' faster than') + ' the pair she was built with' : ''),
  };
}
/** What the torch or the bonfire has to burn. Nothing: neither is on her mounts. */
export function torchWord(game: Game) {
  const feed = feedOf(game), name = feedName(game);
  if (!feed) return;
  const pods = ownPods(game, feed.goods), some = pods === 1 ? '1 pod' : pods + ' pods', lasts = 'A pod lasts for ' + feed.kg / 1000 + ' t of fuel.';
  if (game.engines?.plain) return 'It runs plain: slower, on more fuel, and harder to see. ' + (pods ? some + ' of ' + name + ' stay in the hold.' : 'There is no ' + name + ' aboard.');
  if (lit(game)) return 'It burns ' + name + '. ' + (pods ? some + ' aboard. ' : 'The last pod is in the burner. ') + lasts;
  return 'There is no ' + name + ' aboard, so it runs plain. ' + feed.from + ' Fuel pellets do as well, and last half as long again. ' + lasts;
}
/** The list: what can be built first, then what asks for more, then what is built. */
export const readList = (game: Game) => {
  const rank = (id: WorkId) => (built(game, id) ? 2 : workHold({ ...game, engineering: { ...engineOf(game), job: undefined } }, id) ? 1 : 0);
  return [...list(game)].sort((a, b) => rank(a) - rank(b));
};

/** What the keys are about while nobody has chosen: what fails first, or the next thing on the list. */
export function firstPick(game: Game, tab: 'systems' | 'build'): EnginePick | undefined {
  if (tab === 'build') {
    const next = readList(game).find((id) => !built(game, id));
    return next && { kind: 'work', id: next };
  }
  const [worst] = readSystems(game);
  return conditionOf(game, worst) === 'sound' ? undefined : { kind: 'system', id: worst };
}
/** How long a work takes here. */
export const workWord = (game: Game, id: WorkId) => span(Math.max(1, Math.round(workHours(game, id) / 24)) * DAY);

type Word = { hum: Record<'heard' | 'crack' | 'quiet' | 'answer', string>; job: (what: string, left: string) => string; lashed: (name: string) => string; bad: (name: string) => string; worn: (name: string) => string; build: (name: string) => string; fine: string };
// Mirela speaks for the ship, Ingrid of what she can reach, and Pip reads it out of the manual.
const voices: Record<Voice, Word> = {
  mirela: {
    hum: {
      heard: 'She still hums, Captain. I want to see what it is.',
      crack: 'The crack is where it was. A collar will hold her.',
      quiet: 'Forty-one ships fly on that casting, Captain. It is your name under it.',
      answer: 'There is an answer, Captain. You should read it yourself.',
    },
    job: (what, left) => 'I have her open. ' + what + ', and ' + left + ' to go. Nobody lean on anything.',
    lashed: (name) => 'The ' + name + ' is tied up with good intentions. I would like to do it properly.',
    bad: (name) => 'She does not complain, so I will. The ' + name + ' wants taking apart.',
    worn: (name) => 'The ' + name + ' is getting tired. It can wait, but it will not get better by waiting.',
    build: (name) => 'All is well back here. I have a drawing on the bench: ' + name + '. We have what it takes.',
    fine: 'Listen to her. Nothing rattles that should not. I walk the rounds, and she tells me the rest.',
  },
  ingrid: {
    hum: {
      heard: 'It’s still humming, Captain. I want that coupling open so I can reach it.',
      crack: 'The crack’s still there. I can make a collar that reaches all the way round.',
      quiet: 'Forty-one ships fly on that casting, Captain. It goes out under your name.',
      answer: 'There’s an answer, Captain. It’s on the bench, where you can reach it.',
    },
    job: (what, left) => 'Mind the floor, it’s open. ' + what + ', and ' + left + ' to go.',
    lashed: (name) => 'The ' + name + ' is held together with tape. I can reach it now, if you let me.',
    bad: (name) => 'I can hear the ' + name + ' from my bunk, and my bunk is forward. Let me take it apart.',
    worn: (name) => 'The ' + name + ' is worn. I can reach it whenever you say so.',
    build: (name) => 'Nothing’s broken, so I’ve got a hand free. We have what it takes for this: ' + name + '.',
    fine: 'Everything I can reach is in order, Captain. I’m working on the rest.',
  },
  pip: {
    hum: {
      heard: 'It’s still humming, Captain. I’ve stopped humming along.',
      crack: 'The crack hasn’t gone away. The manual suggests a collar.',
      quiet: 'Forty-one ships fly on that casting, Captain. This one is yours to decide.',
      answer: 'There’s an answer, Captain. I haven’t opened it. I’ve wanted to.',
    },
    job: (what, left) => what + ', ' + left + ' to go. I read the page, you hold the wrench.',
    lashed: (name) => 'The ' + name + ' is lashed up, and nobody here knows a better knot. We could use an engineer.',
    bad: (name) => 'The ' + name + ' is badly worn, and nobody walks the rounds. We can do it by the book, slowly.',
    worn: (name) => 'The ' + name + ' is worn. Without an engineer nothing back here mends itself. I’ve asked it to.',
    build: (name) => 'Nobody stands at Engineering, but the manual has a page on this: ' + name + '.',
    fine: 'Nobody stands at Engineering. It all still works, and I’m as surprised as you are.',
  },
};
const tell = (part: HumPart | undefined) => (part === 'heard' || part === 'crack' || part === 'quiet' || part === 'answer' ? part : undefined);
const low = (text: string) => text.toLowerCase();
/** A name that takes one verb, for a sentence about it. */
const single: Record<SystemId, string> = { drive: 'port drive', reactor: 'reactor', radiators: 'radiator loop', pumps: 'feed pump', arm: 'cargo arm', air: 'air and water plant' };

/** What the engineer says as the captain comes in, or Pip where nobody stands. */
export function engineerSays(game: Game, now = game.at): string {
  const word = voices[voiceOf(game)], job = game.engineering?.job, part = tell(humCard(game)?.part);
  if (part) return word.hum[part];
  if (job) return word.job(jobName(job), spoken(job.until - now));
  const [worst] = readSystems(game), state = conditionOf(game, worst);
  if (state !== 'sound') return word[state](single[worst]);
  const next = readList(game).find((id) => !workHold(game, id));
  return next ? word.build(low(works[next].name)) : (livesWith(game) ?? word.fine);
}

/** The desk as it stands, for what is looked at. */
export function engineDesk(game: Game, pick?: EnginePick, now = game.at): EngineDesk {
  const hum = humCard(game), job = game.engineering?.job, says = engineerSays(game, now);
  const inHand: EngineDesk['job'] = job && {
    name: jobName(job), left: left(job.until - now), share: Math.max(0, Math.min(1, (now - job.since) / (job.until - job.since))),
    at: job.kind === 'look' ? 'coupling' : job.kind === 'work' ? works[job.of as WorkId].at : (job.of as SystemId),
  };
  if (job) return {
    says, hum, job: inHand,
    // Under way the days go by on their own. At a berth nothing else may be waiting for them.
    main: game.inPort && portStop(game) ? { move: 'skip', label: 'Skip ahead' } : undefined,
    other: { move: 'down', label: 'Set it down' },
  };
  if (!pick) return { says, hum };
  if (pick.kind === 'work') {
    if (built(game, pick.id)) return { says, hum };
    return { says, hum, main: { move: 'build', work: pick.id, label: 'Build it', small: workWord(game, pick.id), hold: workHold(game, pick.id) } };
  }
  const quote = serviceQuote(game, pick.id);
  return {
    says, hum,
    main: {
      move: 'service', system: pick.id, label: 'Take it apart',
      small: span(quote.hours * HOUR) + (quote.metal ? ', ' + quote.metal + ' kg of metal' : ''),
      hold: serviceHold(game, pick.id),
    },
  };
}
/** What the bar of the desk says: who stands there and what the rounds do. */
export function roundsWord(game: Game) {
  const first = engineer(game), points = rounds(game);
  const who = first ? first.name + ' · skill ' + skill(game, 'engineer') : 'Nobody stands here';
  return who + ' · ' + (points ? 'the rounds mend ' + points.toFixed(1) + ' a day' : first ? 'off the rounds' : 'no rounds');
}
/** Something aft asks for the captain. Pip points at it on a crossing, where there is time for it. */
export function waitsAft(game: Game): { title: string; hint: string } | undefined {
  if (game.engineering?.job) return;
  const hum = humCard(game);
  if (hum) return { title: hum.title, hint: engineerSays(game) };
  const [worst] = readSystems(game), state = conditionOf(game, worst);
  if (state === 'bad') return { title: systems[worst].name + ': ' + low(conditionWord(game, worst)), hint: engineerSays(game) };
}
/** Hours a job in hand still asks, for the small word on a tab. */
export const engineWord = (game: Game, now = game.at) => {
  const job = game.engineering?.job;
  if (job) return left(job.until - now);
  if (humCard(game)) return 'Waits';
  const [worst] = readSystems(game);
  return conditionOf(game, worst) === 'sound' ? 'Sound' : conditionWord(game, worst);
};
/** What is in the bunker for it, by the kilogram. */
export const bunkerWord = (game: Game) =>
  [[metalKg(game), 'metal'], [game.bench.stock.basalt ?? 0, 'basalt'], [game.bench.stock.pgm ?? 0, 'platinum group']]
    .filter(([kg], i) => !i || Number(kg) > 0).map(([kg, name]) => Math.floor(Number(kg)) + ' kg ' + name).join(', ');
