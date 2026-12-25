import { random } from '../world/random';
import { materials, type Material } from '../flight/ship-industry';
import { bound, fit, harm, homeward, joined, shipIn, strength } from './fleet';
import {
  encounterIds,
  encounters,
  firstPostings,
  OPERATION_SHIPS,
  POSTING_EVERY,
  POSTING_STANDS,
  postingKinds,
  POSTINGS,
  postings,
  SIGNAL_AT,
  SIGNAL_WINDOW,
  STEADY,
  WORKS_MOST,
  type Answer,
  type Choice,
  type EncounterId,
  type PostingKind,
  type Skill,
  type Stakes,
} from './postings';
import { chapterIds, claimIds, HOUR, zoneIds, type ClaimId, type ForceId } from './script';
import {
  claimOf,
  clamp,
  list,
  say,
  shipOf,
  span,
  zoneOf,
  type Operation,
  type SignalId,
  type Story,
  type StoryEffect,
  type StoryFacts,
} from './state';

// Work for the ships of the task force while Aurora does something else, and
// what it meets on passage. Every one turns on an answer she has to give, and
// a roll that is settled when the work is taken on: a reload changes nothing.

// ── The ground still to search ──────────────────────────────────────────
/** Where the incursion lies on this flight. */
export const hiding = (s: Pick<Story, 'seed'>) =>
  zoneIds[Math.floor(random('story/' + Math.floor(s.seed))() * zoneIds.length)];
// The order clues rule ground out in, the same for the whole flight.
function clueOrder(s: Story) {
  const roll = random('story-clues/' + Math.floor(s.seed));
  return zoneIds
    .map((id) => [roll(), id] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, id]) => id);
}
export function ruleOut(s: Story, n: number): { story: Story; named: string[] } {
  const here = hiding(s);
  const ruled = clueOrder(s)
    .filter(
      (zone) =>
        zone !== here &&
        !s.searched.includes(zone) &&
        !s.ruled.includes(zone) &&
        !s.probes.some((p) => p.zone === zone),
    )
    .slice(0, n);
  return { story: { ...s, ruled: [...s.ruled, ...ruled] }, named: ruled.map((zone) => zoneOf(zone).name) };
}

// ── Odds and stakes ─────────────────────────────────────────────────────
/** The chance of an even match is a half, and each point either way moves it. */
export const chance = (power: number, need: number, ease = 0) => clamp(0.5 + 0.15 * (power - need) + ease, 0.1, 0.95);
/** What the ships named bring to a kind of work, and the odds of each answer. */
export function oddsOf(kind: PostingKind, ships: readonly ForceId[]) {
  const { skill, need } = postings[kind];
  const power = ships.reduce((n, id) => n + shipOf(id).skills[skill], 0);
  return { power, need, bold: chance(power, need), steady: chance(power, need, STEADY) };
}
const roll = (s: Story, about: string) => random('story-work/' + Math.floor(s.seed) + '/' + about)();

const signed = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
/** What an outcome is worth, in the words of a price list. */
export function stakesWords(stakes: Stakes, material: Material, claim = 'claim'): string[] {
  const out: string[] = [];
  if (stakes.credits) out.push(stakes.credits + ' cr');
  if (stakes.kg) out.push(stakes.kg + ' kg ' + materials[material].name.toLowerCase());
  if (stakes.works) out.push(claim + ' works ' + signed(stakes.works));
  if (stakes.condition) out.push(claim + ' condition ' + signed(stakes.condition));
  if (stakes.scouted) out.push('next raiders ' + stakes.scouted + '% down');
  if (stakes.delay) out.push('next raid ' + Math.abs(stakes.delay) + ' h ' + (stakes.delay > 0 ? 'later' : 'sooner'));
  if (stakes.zones) out.push(stakes.zones === 1 ? 'one zone ruled out' : stakes.zones + ' zones ruled out');
  return out;
}

/** Put a raid on the calendar, moved by what the operations have done about it. */
export const callRaid = (s: Story, at: number, now: number): Story => ({
  ...s,
  nextRaid: Math.max(now + HOUR, at + s.ahead.delay * HOUR),
  ahead: { ...s.ahead, delay: 0 },
});

function settle(
  s: Story,
  f: StoryFacts,
  out: StoryEffect[],
  stakes: Stakes,
  on: { claim: ClaimId; material: Material; text: string },
): { story: Story; tail: string } {
  let next = s;
  let tail = '';
  if (stakes.credits) out.push({ kind: 'credits', amount: stakes.credits, text: on.text });
  if (stakes.kg) out.push({ kind: 'stock', material: on.material, kg: stakes.kg });
  if (stakes.condition || stakes.works) {
    const claim = next.claims[on.claim];
    next = {
      ...next,
      claims: {
        ...next.claims,
        [on.claim]: {
          ...claim,
          condition: clamp(claim.condition + (stakes.condition ?? 0), 0, 100),
          works: clamp(claim.works + (stakes.works ?? 0), 0, WORKS_MOST),
        },
      },
    };
  }
  // The ones already on their way are past changing.
  if (stakes.scouted) next = { ...next, ahead: { ...next.ahead, hurt: Math.max(next.ahead.hurt, stakes.scouted) } };
  if (stakes.delay)
    next =
      next.nextRaid === undefined
        ? { ...next, ahead: { ...next.ahead, delay: clamp(next.ahead.delay + stakes.delay, -48, 240) } }
        : { ...next, nextRaid: Math.max(f.now + HOUR, next.nextRaid + stakes.delay * HOUR) };
  if (stakes.zones && !next.found) {
    const { story, named } = ruleOut(next, stakes.zones);
    next = story;
    tail = named.length ? ' That rules out the ' + list(named) + '.' : '';
  }
  return { story: next, tail };
}

// ── The board of work ───────────────────────────────────────────────────
const working = (s: Story) => claimIds.filter((id) => s.claims[id].supplied);
const later = (s: Story, id: (typeof chapterIds)[number]) => chapterIds.indexOf(s.chapter) >= chapterIds.indexOf(id);

function postWork(s: Story, f: StoryFacts): Story {
  if (s.chapter === 'contact') return s.postings.length ? { ...s, postings: [], nextPosting: undefined } : s;
  let next = s;
  const standing = s.postings.filter((p) => f.now < p.until);
  if (standing.length < s.postings.length) next = { ...next, postings: standing };
  const claims = working(next);
  if (!claims.length) return next;
  const post = (kind: PostingKind) => {
    const n = next.posted + 1;
    const claim = claims[Math.floor(roll(next, 'claim/' + n) * claims.length)];
    next = {
      ...next,
      posted: n,
      postings: [...next.postings, { n, kind, claim, until: f.now + POSTING_STANDS }],
      nextPosting: f.now + POSTING_EVERY,
    };
    next = say(next, f.now, claimOf(claim).owner + ' asks for ships: ' + postings[kind].name.toLowerCase() + '.');
  };
  if (!next.posted) {
    for (const kind of firstPostings) post(kind);
    return next;
  }
  if (next.postings.length >= POSTINGS || f.now < (next.nextPosting ?? 0)) return next;
  // Nothing is asked for twice at once, and a trail is only worth following
  // while there is somebody to find.
  const busy = [...next.postings, ...next.operations].map((p) => p.kind);
  const free = postingKinds.filter((kind) => !busy.includes(kind) && (kind !== 'trail' || later(next, 'search')));
  const trail = next.chapter === 'search' && free.includes('trail') && !next.found;
  post(trail ? 'trail' : free[Math.floor(roll(next, 'kind/' + (next.posted + 1)) * free.length)]);
  return next;
}

function finish(s: Story, f: StoryFacts, out: StoryEffect[], op: Operation): Story {
  const work = postings[op.kind];
  const bold = op.choice === 'bold';
  const choice: Choice = bold ? work.bold : work.steady;
  const odds = oddsOf(op.kind, op.ships);
  const won = roll(s, op.n + '/' + op.kind) < (bold ? odds.bold : odds.steady);
  const claim = claimOf(op.claim);
  const on = { claim: op.claim, material: work.material ?? claim.material, text: claim.owner + ' · ' + work.name };
  let { story, tail } = settle(s, f, out, won ? choice.gain : (choice.loss ?? {}), on);
  story = {
    ...story,
    operations: story.operations.filter((other) => other.n !== op.n),
    tally: { run: story.tally.run + 1, made: story.tally.made + (won ? 1 : 0) },
  };
  for (const id of op.ships) {
    if (!won) story = harm(story, id, choice.hurt);
    story = homeward(story, f, id);
  }
  const names = list(op.ships.map((id) => shipOf(id).name));
  return say(story, f.now, names + ': ' + (won ? choice.won : choice.lost) + tail, won ? 'good' : 'warn');
}

function runWork(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  let next = s;
  for (const { n } of s.operations) {
    const op = next.operations.find((o) => o.n === n)!;
    const set = (over: Partial<Operation>) => {
      next = { ...next, operations: next.operations.map((o) => (o.n === n ? { ...o, ...over } : o)) };
    };
    if (op.until === undefined) {
      if (f.now < op.hail) continue;
      // The signal stands from when it is read, however far the clock jumped.
      set({ until: f.now + SIGNAL_WINDOW, due: Math.max(op.due, f.now + SIGNAL_WINDOW + HOUR) });
      out.push({ kind: 'slow' });
      next = say(next, f.now, shipOf(op.ships[0]).name + ' signals: ' + postings[op.kind].signal, 'alarm');
      continue;
    }
    if (!op.choice) {
      if (f.now < op.until) continue;
      set({ choice: 'steady' });
      const word = postings[op.kind].steady.word;
      next = say(
        next,
        op.until,
        'No answer in time. ' + shipOf(op.ships[0]).name + ' chooses: ' + word.toLowerCase() + '.',
      );
    }
    if (f.now >= op.due)
      next = finish(
        next,
        f,
        out,
        next.operations.find((o) => o.n === n)!,
      );
  }
  return next;
}

// ── On passage ──────────────────────────────────────────────────────────
function answerPassage(s: Story, f: StoryFacts, out: StoryEffect[], id: EncounterId, answer: Answer): Story {
  const { test } = answer;
  const won = !test || roll(s, 'passage/' + id) < chance(strength(s, test.skill), test.need);
  const claim = claimOf('ernutet');
  const on = { claim: claim.id, material: claim.material, text: encounters[id].name };
  let { story } = settle(s, f, out, won ? answer.gain : (answer.loss ?? {}), on);
  story = { ...story, passage: { ...story.passage!, met: [...story.passage!.met, id], open: undefined } };
  if (!won && answer.who) {
    const near = joined(story).filter((ship) => ship.duty.kind === 'form' && fit(ship));
    const best = [...near].sort((a, b) => shipOf(b.id).skills.care - shipOf(a.id).skills.care)[0];
    const hurt = answer.who === 'van' ? (near.find((ship) => ship.station === 'van') ?? near[0]) : best;
    if (hurt) story = harm(story, hurt.id, answer.hurt);
  }
  return say(story, f.now, won ? answer.won : answer.lost, !won ? 'warn' : test ? 'good' : 'info');
}

function sail(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  if (s.chapter !== 'claims' || s.done.includes('ceres'))
    return s.passage?.open ? { ...s, passage: { ...s.passage, open: undefined } } : s;
  if (!s.passage) return f.world === undefined ? { ...s, passage: { since: f.now, met: [] } } : s;
  const { open, met, since } = s.passage;
  if (open) {
    if (f.now < open.until) return s;
    const { answers, fallback } = encounters[open.id];
    return answerPassage(
      s,
      f,
      out,
      open.id,
      answers.find((a) => a.id === fallback)!,
    );
  }
  const id = encounterIds.find((e) => !met.includes(e));
  if (!id || f.world !== undefined || f.now < since + encounters[id].after * HOUR) return s;
  out.push({ kind: 'slow' });
  const called = { id, called: f.now, until: f.now + SIGNAL_WINDOW };
  return say({ ...s, passage: { ...s.passage, open: called } }, f.now, encounters[id].text, 'alarm');
}

/** Bring the operations, the board of work and the passage up to the clock. */
export function runOperations(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  if (f.fighting) return s;
  return postWork(runWork(sail(s, f, out), f, out), f);
}

// ── Orders ──────────────────────────────────────────────────────────────
/** Why a ship cannot be sent on an operation now. */
export function holdShip(s: Story, id: ForceId) {
  const ship = shipIn(s, id);
  if (!ship || ship.duty.kind === 'moon') return 'Not under your command';
  if (ship.duty.kind === 'away') return 'Away';
  if (ship.leg) return 'Under way';
  return fit(ship) ? undefined : 'Too badly hurt';
}
export function holdSend(s: Story, f: StoryFacts, n: number, ships: readonly ForceId[]) {
  if (!s.postings.some((p) => p.n === n)) return 'That work is no longer offered';
  if (f.world !== 'ceres') return 'Aurora must be at Ceres';
  if (!ships.length) return 'Choose a ship';
  if (ships.length > OPERATION_SHIPS || new Set(ships).size < ships.length) return 'Two ships at most';
  for (const id of ships) {
    const hold = holdShip(s, id);
    if (hold) return shipOf(id).name + ': ' + hold.toLowerCase();
  }
}
export function send(s: Story, f: StoryFacts, n: number, ships: ForceId[]): Story {
  const { kind, claim } = s.postings.find((p) => p.n === n)!;
  const length = postings[kind].hours * HOUR;
  const op: Operation = {
    n,
    kind,
    claim,
    ships,
    began: f.now,
    due: f.now + length,
    hail: f.now + Math.round(length * SIGNAL_AT),
  };
  let next: Story = {
    ...s,
    postings: s.postings.filter((p) => p.n !== n),
    // A place on the board is filled again in its own time.
    nextPosting: Math.max(s.nextPosting ?? 0, f.now + POSTING_EVERY / 2),
    operations: [...s.operations, op],
  };
  for (const id of ships) next = bound(next, f, id, { kind: 'away', op: n });
  const names = list(ships.map((id) => shipOf(id).name));
  return say(
    next,
    f.now,
    names +
      (ships.length > 1 ? ' are' : ' is') +
      ' away: ' +
      postings[kind].name.toLowerCase() +
      '. Back in ' +
      span(length) +
      '.',
  );
}

export function holdAnswer(s: Story, to: SignalId, answer: string) {
  if (to === 'passage') {
    const open = s.passage?.open;
    if (!open) return 'Nobody is waiting';
    return encounters[open.id].answers.some((a) => a.id === answer) ? undefined : 'No such answer';
  }
  const op = s.operations.find((o) => o.n === to);
  if (!op || op.until === undefined || op.choice) return 'Nobody is waiting';
  return answer === 'bold' || answer === 'steady' ? undefined : 'No such answer';
}
export function answerSignal(s: Story, f: StoryFacts, out: StoryEffect[], to: SignalId, answer: string): Story {
  if (to === 'passage') {
    const { id } = s.passage!.open!;
    return answerPassage(
      s,
      f,
      out,
      id,
      encounters[id].answers.find((a) => a.id === answer)!,
    );
  }
  const op = s.operations.find((o) => o.n === to)!;
  const choice = answer as 'bold' | 'steady';
  const next = { ...s, operations: s.operations.map((o) => (o === op ? { ...o, choice } : o)) };
  return say(next, f.now, 'To ' + shipOf(op.ships[0]).name + ': ' + postings[op.kind][choice].word.toLowerCase() + '.');
}

// ── The picture ─────────────────────────────────────────────────────────
export interface SignalView {
  to: SignalId;
  // Who is calling, and about what.
  from: string;
  title: string;
  text: string;
  left: number;
  window: number;
  answers: {
    id: string;
    word: string;
    note: string;
    // The chance it comes off, or nothing where it cannot fail.
    odds?: number;
    gain: string[];
    loss: string[];
    // What is done if nobody answers.
    fallback: boolean;
  }[];
}
export interface WorkView {
  postings: {
    n: number;
    kind: PostingKind;
    name: string;
    brief: string;
    claim: string;
    skill: Skill;
    need: number;
    hours: number;
    left: number;
    // The most it can bring in.
    gain: string[];
  }[];
  under: {
    n: number;
    name: string;
    claim: string;
    ships: string[];
    left: number;
    // How far through it is, from 0 to 1.
    share: number;
    state: 'out' | 'waiting' | 'answered';
    odds: number;
  }[];
  // Why each ship cannot be sent, where she cannot.
  hold: Partial<Record<ForceId, string>>;
  // Why nothing can be sent at all.
  shut?: string;
  tally: Story['tally'];
}

const outcome = (choice: Choice, material: Material, claim?: string) => ({
  gain: stakesWords(choice.gain, material, claim),
  loss: [
    ...stakesWords(choice.loss ?? {}, material, claim),
    ...(choice.hurt ? ['ships ' + choice.hurt + '% hurt'] : []),
  ],
});
/** Every signal that waits for an answer, the most pressing first. */
export function signalsOf(s: Story, f: StoryFacts): SignalView[] {
  const out: SignalView[] = [];
  const open = s.passage?.open;
  if (open) {
    const { name, text, answers, fallback } = encounters[open.id];
    const { material, name: home } = claimOf('ernutet');
    out.push({
      to: 'passage',
      from: 'On passage',
      title: name,
      text,
      left: Math.max(0, open.until - f.now),
      window: open.until - open.called,
      answers: answers.map((a) => ({
        id: a.id,
        word: a.word,
        note: a.note,
        odds: a.test && chance(strength(s, a.test.skill), a.test.need),
        ...outcome(a, material, home),
        loss: a.test ? outcome(a, material, home).loss.map((word) => word.replace(/^ships/, 'one ship')) : [],
        fallback: a.id === fallback,
      })),
    });
  }
  for (const op of s.operations) {
    if (op.until === undefined || op.choice) continue;
    const work = postings[op.kind];
    const odds = oddsOf(op.kind, op.ships);
    const material = work.material ?? claimOf(op.claim).material;
    out.push({
      to: op.n,
      from: shipOf(op.ships[0]).name,
      title: work.name,
      text: work.signal,
      left: Math.max(0, op.until - f.now),
      window: SIGNAL_WINDOW,
      answers: (['bold', 'steady'] as const).map((id) => ({
        id,
        word: work[id].word,
        note: work[id].note,
        odds: odds[id],
        ...outcome(work[id], material),
        fallback: id === 'steady',
      })),
    });
  }
  return out.sort((a, b) => a.left - b.left);
}

export function workView(s: Story, f: StoryFacts): WorkView {
  const hold: WorkView['hold'] = {};
  for (const { id } of joined(s)) {
    const why = holdShip(s, id);
    if (why) hold[id] = why;
  }
  return {
    postings: s.postings.map((p) => {
      const work = postings[p.kind];
      const claim = claimOf(p.claim);
      return {
        n: p.n,
        kind: p.kind,
        name: work.name,
        brief: work.brief.replace('@', claim.name),
        claim: claim.name,
        skill: work.skill,
        need: work.need,
        hours: work.hours,
        left: Math.max(0, p.until - f.now),
        gain: stakesWords(work.bold.gain, work.material ?? claim.material),
      };
    }),
    under: s.operations.map((op) => {
      const odds = oddsOf(op.kind, op.ships);
      return {
        n: op.n,
        name: postings[op.kind].name,
        claim: claimOf(op.claim).name,
        ships: op.ships.map((id) => shipOf(id).name),
        left: Math.max(0, op.due - f.now),
        share: clamp((f.now - op.began) / Math.max(1, op.due - op.began), 0, 1),
        state: op.choice ? ('answered' as const) : op.until === undefined ? ('out' as const) : ('waiting' as const),
        odds: op.choice ? odds[op.choice] : odds.steady,
      };
    }),
    hold,
    shut: f.world === 'ceres' ? undefined : 'Aurora must be at Ceres to send them',
    tally: s.tally,
  };
}
