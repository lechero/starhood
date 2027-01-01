import { wayStation, wayStations, type WayStation } from './anchorages';
import { freePods, stow } from './goods';
import { leg } from './legs';
import { book, note } from './money';
import { have } from './old-hulls';
import { dateOf, USUAL_JD } from './towns';
import { cr, DAY, daysOf, did, no, roll, type Did, type Game } from './types';

// The laboratories at the balance points. They have no ships, so a captain who
// passes by flies their experiments: from one laboratory to another, or just
// along, for so many days, to be handed in at any of them. Each is a crate or
// two in the hold that is not hers to sell, and nobody robs her of it.

export interface Trial {
  id: string;
  name: string;
  from: string;
  /** Where it has to go. One that only has to stay aboard may end at any laboratory. */
  to?: string;
  pods: number;
  pay: number;
  taken: number;
  /** The second by which it has to be there, or from which it has been aboard for long enough. */
  due: number;
}
export type TrialOffer = Omit<Trial, 'taken' | 'due'> & { days: number };

/** As many as she may have aboard at a time. */
export const TRIALS_MOST = 3;
/** How long the same two offers stand. */
const FORTNIGHT = 15 * DAY;
/** What each one she brought in adds to the next pay, and how far that goes. */
const KNOWN = 0.05,
  KNOWN_MOST = 0.25;
/** Too late is worth this much. */
const LATE = 0.5;
/** So many brought in, and the collider shares its prize. */
export const PRIZE_AFTER = 5;
export const PRIZE = 2_500;

export const labs = wayStations.filter((stop) => stop.lab);

const carried: Record<string, string[]> = {
  'earth-moon-l2': ['A box of silence', 'Antenna patterns', 'The last of the old tapes'],
  'earth-moon-l3': ['Muon counters', 'A cracked magnet', 'Detector plates', 'One very cold bottle'],
  'sun-earth-l1': ['Flare plates', 'A burnt mirror', 'Forty days of Sun'],
  'sun-venus-l4': ['Seedlings in the dark', 'A beehive, sealed', 'Tomatoes that glow'],
};
const kept = [
  'Emulsion plates',
  'A clock that must not stop',
  'Mould, under glass',
  'Sleeping snails',
  'A crystal that grows',
  'Crew dosimeters',
];
const pick = <T>(list: readonly T[], at: number) => list[Math.floor(at * list.length)];
const round10 = (n: number) => Math.round(n / 10) * 10;
const doneOf = (game: Pick<Game, 'science'>) => game.science?.done ?? 0;
/** What a laboratory pays us, as a share of what it pays anybody. */
export const standing = (game: Pick<Game, 'science' | 'at' | 'oldShips'>) =>
  (1 + Math.min(KNOWN_MOST, KNOWN * doneOf(game))) * (have(game, 'laboratory') ? 1.5 : 1);

/** The two experiments that wait here: one for another laboratory, and one that only wants to fly. */
export function offers(game: Game, stop: WayStation): TrialOffer[] {
  if (!stop.lab) return [];
  const turn = Math.floor(game.at / FORTNIGHT);
  const r = (what: string) => roll(game.seed, 'lab', stop.id, turn, what);
  const id = 'trial/' + stop.id + '/' + turn;
  const others = labs.filter((lab) => lab.id !== stop.id);
  const to = pick(others, r('to'));
  const jd = (dateOf(game) ?? USUAL_JD) - (game.at - turn * FORTNIGHT) / DAY;
  const way = leg(stop.id, to.id, jd, 0.5).days;
  const pods = 1 + Math.floor(r('pods') * 3);
  const days = 20 + 10 * Math.floor(r('days') * 4);
  const crates = 1 + Math.floor(r('crates') * 2);
  const all: TrialOffer[] = [
    {
      id: id + '/carry',
      name: pick(carried[stop.id], r('name')),
      from: stop.id,
      to: to.id,
      pods,
      // The worlds move on: there is time to spare, and a call on the way.
      days: Math.ceil(way * 1.4 + 6),
      pay: round10((150 + 22 * way + 60 * pods) * (0.9 + 0.3 * r('pay')) * standing(game)),
    },
    {
      id: id + '/keep',
      name: pick(kept, r('kept')),
      from: stop.id,
      pods: crates,
      days,
      pay: round10((60 + 10 * days) * (0.75 + 0.25 * crates) * (0.9 + 0.3 * r('rent')) * standing(game)),
    },
  ];
  return all.filter((offer) => !game.taken.includes(offer.id));
}

const podsOf = (n: number) => (n === 1 ? '1 pod' : n + ' pods');
export function takeTrial(game: Game, stop: WayStation, id: string): Did {
  const offer = offers(game, stop).find((o) => o.id === id);
  if (!offer) return no('That one has gone with somebody else.');
  const held = game.trials ?? [];
  if (held.length >= TRIALS_MOST) return no('You have ' + TRIALS_MOST + ' experiments aboard. Hand one in first.');
  if (offer.pods > freePods(game))
    return no('It needs room for ' + podsOf(offer.pods) + ', and the hold has ' + freePods(game) + '.');
  const { days, ...trial } = offer;
  const next: Game = {
    ...game,
    trials: [...held, { ...trial, taken: game.at, due: game.at + days * DAY }],
    taken: [...game.taken, id],
    hold: stow(game.hold, 'optics', offer.pods, 0, id),
  };
  return did(
    next,
    offer.name +
      ' aboard, ' +
      podsOf(offer.pods) +
      '. ' +
      (offer.to
        ? wayStation(offer.to)!.name + ' expects it within ' + daysOf(days) + '.'
        : 'Any laboratory takes it after ' + daysOf(days) + '.'),
  );
}

/** Where an experiment stands at this laboratory, or at none. */
export function trialAt(game: Game, trial: Trial, stop?: WayStation) {
  const late = !!trial.to && game.at > trial.due;
  const left = Math.ceil(Math.max(0, trial.due - game.at) / DAY);
  const here = !!stop?.lab && (trial.to ? trial.to === stop.id : game.at >= trial.due);
  const pay = late ? Math.round(trial.pay * LATE) : trial.pay;
  const where = trial.to ? wayStation(trial.to)!.name : 'any laboratory';
  const word = late
    ? 'Late at ' + where + ': half the pay'
    : trial.to
      ? 'To ' + where + ' within ' + daysOf(left)
      : left
        ? 'Stays aboard for ' + daysOf(left) + ' more'
        : 'Ready for ' + where;
  return { late, left, here, pay, word };
}
export const readyHere = (game: Game, stop: WayStation) =>
  (game.trials ?? []).filter((t) => trialAt(game, t, stop).here);
const ashore = (game: Game, id: string): Game => ({
  ...game,
  trials: game.trials!.filter((t) => t.id !== id),
  hold: game.hold.filter((lot) => lot.job !== id),
});

export function handIn(game: Game, stop: WayStation, id: string): Did {
  const trial = game.trials?.find((t) => t.id === id);
  if (!trial) return no('That experiment is not aboard.');
  const { here, pay, late, word } = trialAt(game, trial, stop);
  if (!here) return no(word + '.');
  const done = doneOf(game) + 1;
  let next = book(ashore(game, id), 'Science', trial.name + ', ' + stop.name, pay);
  next = { ...next, science: { ...game.science, done } };
  const prize = done >= PRIZE_AFTER && !game.science?.prize;
  if (prize) {
    next = { ...book(next, 'Science', 'A share of the prize', PRIZE), science: { done, prize: true } };
    next = note(
      next,
      'They found what they were looking for, and we flew half of it. Our share of the prize is ' + cr(PRIZE) + '.',
    );
  }
  return did(
    next,
    trial.name +
      ' handed in for ' +
      cr(pay) +
      (late ? ', half the pay for coming late.' : '.') +
      (prize ? ' And the prize: ' + cr(PRIZE) + ' for us. The ship is thanked on page 41.' : ''),
  );
}
/** Put an experiment ashore for nothing. Any laboratory takes it back. */
export function giveBack(game: Game, stop: WayStation, id: string): Did {
  const trial = game.trials?.find((t) => t.id === id);
  if (!trial) return no('That experiment is not aboard.');
  if (!stop.lab) return no('Only a laboratory takes it back.');
  return did(ashore(game, id), trial.name + ' is ashore. No pay, and no hard feelings.');
}
