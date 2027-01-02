import { huntingEars, passiveRange, QUIET_RANGE, RADAR_HEARD, silentRange } from '../flight/ranges';
import { mateAt, skill } from './crew';
import { probeLeft, pulse, rechargeIn, sealedFor } from './equipment';
import { book, note } from './money';
import { raiders, type Habit } from './raider-crews';
import { shakeOff } from './raiders';
import { magpie } from './ship';
import { HOT } from './thermal';
import { cr, did, HOUR, no, roll, type Did, type Game, type Hunt, type Meeting } from './types';
import { valueOf } from './upgrades';
import { say } from './words';

// A raider on our trail, in the day or so before she has us. She works in
// turns. She burns to close: we see her plume, and her own drive blinds her.
// Then she cuts it and listens: we lose her, and she reads our heat.
//
// We answer with the radiators. Sealed, there is nothing to read, and the
// heat goes into a bank that fills. Open, the bank empties, and she can read
// us from six times as far as a ship under way would. So the heat goes out
// while she burns. Everything else on the desk buys time or tells us when.
//
// The hunt is played in even steps counted from its start, so it
// ends the same way at any speed of the clock and after any reload.

export const QUARTER = HOUR / 4;
/** The hunt is played in steps of five minutes, so an order takes hold at once. A burn or a watch lasts whole quarter hours. */
export const STEP = HOUR / 12;
/** How far astern she lights her drive for the first time, in km: nearest and farthest. */
const opening = [395_000, 455_000] as const;
/** How much one full burn closes, in km: least and most. */
const stride = [78_000, 104_000] as const;
/** Closer than this she either has us or goes by. */
export const CROSSING_KM = 95_000;
/** What she must know of our track by then to find us on it. */
const CROSSING_TRAIL = 35;
/** With this much of a fix we know her name, her habits and when she changes over. */
export const NAMED = 60;
/** With this much we know how far off she is. */
export const RANGED = 20;
/** What they make of our last burn before the hunt begins, give or take twelve. */
const FIRST_TRAIL = 52, QUIET_TRAIL = 40;
const JET_DARK = 12;
const JET_SEEN = 3;
const LURE_HOURS = 8;
const PULSE_TRAIL = 14;
/** The bank ran over. It has to come down to this before she can be sealed again. */
export const COOLED = 50;
const dumpPerHour = 17;

export type HuntOrder = 'seal' | 'open' | 'jet' | 'decoy' | 'pulse' | 'scout' | 'crew' | 'fast';
/** What the engines give off at a moment, on the scale of `thermal.ts`. */
export type Engines = (at: number) => number;
const stopped: Engines = () => 0;

const clamp = (x: number) => Math.max(0, Math.min(100, x));
export const habitOf = (name: string): Habit => (raiders.find((r) => r.name === name) ?? raiders[0]).habit;
const between = ([low, high]: readonly [number, number], x: number) => low + (high - low) * x;
const quarters = (hours: number) => Math.max(1, Math.round(hours * 4)) * QUARTER;

/** How far our heat shows to a ship under way, in km. A hot bank makes the open radiators brighter. */
export function shine(game: Pick<Game, 'radar'>, bank: number, dark: boolean, heat: number) {
  if (dark && heat <= HOT) return silentRange(magpie.metres);
  const panels = QUIET_RANGE * (1 + bank / 100);
  const glow = Math.sqrt(Math.max(0, passiveRange(heat) ** 2 - QUIET_RANGE ** 2 + panels ** 2));
  return game.radar ? Math.max(glow, RADAR_HEARD) : glow;
}

/** One look at both sides: what she can read, how fast each figure is changing, and what we know. */
export function reading(game: Game, engines: Engines = stopped, at = game.hunt?.at ?? 0) {
  const h = game.hunt;
  if (!h) return;
  const heat = engines(at);
  const hot = heat > HOT;
  const dark = h.dark && !hot;
  const signature = shine(game, h.bank, h.dark, heat);
  const reach = signature * (h.burning ? huntingEars.lit : huntingEars.cold);
  const lured = !hot && h.decoy !== undefined && at < h.decoy;
  const seen = !lured && reach >= h.km;
  const scouted = h.scout !== undefined && at >= h.scout;
  const named = h.fix >= NAMED;
  // Points an hour. The deeper we are inside her reach the better she reads us.
  const trail = seen ? 3 + 7 * Math.min(1, (reach / h.km - 1) / 1.5) : lured ? -3 : -1.3;
  const fix = (h.burning ? (game.equipment?.suite ? 15 : 9) : 0) + (scouted ? 18 : 0);
  // Better coolers empty the bank sooner once the radiators are open.
  const bank = dark ? 100 / sealedFor(game) : (-dumpPerHour * valueOf(game, 'cooling')) / 100;
  return {
    h, heat, hot, dark, signature, reach, lured, seen, scouted, named, ranged: h.fix >= RANGED,
    trail, fix, bank,
    /** Seconds until the bank runs over, or until it is empty. */
    bankIn: ((dark ? 100 - h.bank : h.bank) / Math.abs(bank)) * HOUR,
    /** Seconds until she changes over, when we know her well enough to say. */
    turnIn: named ? Math.max(0, h.until - at) : undefined,
    habit: named ? habitOf(h.meeting.raider) : undefined,
  };
}
export type Reading = NonNullable<ReturnType<typeof reading>>;

/** The figures at a moment between two steps, for a gauge that moves. */
export function live(r: Reading, now: number) {
  const h = r.h;
  const hours = Math.max(0, Math.min(STEP, now - h.at)) / HOUR;
  return {
    trail: clamp(h.trail + r.trail * hours), bank: clamp(h.bank + r.bank * hours), fix: clamp(h.fix + r.fix * hours),
    km: h.burning ? Math.max(0, h.km - closing(h) * hours) : h.km,
  };
}

/** A burn closes so many km an hour, the same all through it. A feint closes as fast and is over sooner. */
function closing(h: Hunt) {
  return between(stride, roll(h.meeting.id, 'stride', h.turn, Math.round(h.since))) / 3;
}

function phase(game: Game, h: Hunt, turn: number, burning: boolean) {
  const habit = habitOf(h.meeting.raider);
  const x = roll(game.seed, h.meeting.id, 'turn', turn);
  if (!burning) return between(habit.listen, x);
  if (turn > 1 && roll(game.seed, h.meeting.id, 'feint', turn) < habit.feint) return 0.75;
  return between(habit.burn, x);
}

const mark = (h: Hunt): Hunt => ({ ...h, marks: [...h.marks, { at: h.at, burning: h.burning, dark: h.dark, trail: Math.round(h.trail) }].slice(-200) });
const tell = (h: Hunt, text: string): Hunt => ({ ...h, log: [{ at: h.at, text }, ...h.log].slice(0, 30) });

/** What the bank holds on an ordinary day of a crossing, in percent. */
export const cruiseBank = (game: Pick<Game, 'quiet'>) => (game.quiet ? 10 : 40);
/** A standing order for the crossing: run cooler than the lane expects, at the cost of the stores. It ends at the berth. */
export function runQuiet(game: Game): Did {
  if (game.inPort) return no('We’re at a berth.');
  const quiet = !game.quiet || undefined;
  const text = say.log(quiet ? 'quiet' : 'quietOff');
  return did(note({ ...game, quiet, ...(quiet && { radar: false }) }, text), text);
}

/** The day's draw put somebody on the lane. She lights her drive far astern, and the hunt is on. */
export function beginHunt(game: Game, meeting: Meeting): Game {
  const x = (key: string) => roll(game.seed, meeting.id, key);
  const since = game.at;
  const first: Hunt = {
    meeting, since, at: since, km: Math.round(between(opening, x('from'))),
    trail: Math.round((game.quiet ? QUIET_TRAIL : FIRST_TRAIL) + 24 * (x('glimpse') - 0.5)) + (habitOf(meeting.raider).sure ?? 0), fix: 0, burning: true, turn: 0, began: since, until: since + quarters(1.5 + x('first')),
    dark: false, bank: cruiseBank(game), jets: 2, marks: [], log: [],
  };
  return { ...game, meeting: undefined, shaken: undefined, hunt: tell(mark(first), say.log('hunted')) };
}

/** She has us. What follows is the encounter, with whatever is left in the bottle. */
function found(game: Game): Game {
  const h = game.hunt!;
  // The hours to answer run from when the captain hears of it, not from inside a long skip.
  const met: Game = { ...game, hunt: undefined, meeting: { ...h.meeting, at: Math.max(h.at, game.at), ...(h.jets < 2 && { jets: h.jets }), ...(h.fix >= NAMED && { known: true }) } };
  return note(met, say.log('found'), 'Pip');
}
/** What the insurers pay for a record of her plume. They want the name on it. */
export const recordFee = (fix: number) => fix < NAMED ? 0 : 120 + 20 * Math.floor((Math.min(100, fix) - NAMED) / 10);
function lost(game: Game, how: 'lost' | 'passed' | 'tired' | 'port'): Game {
  const h = game.hunt!;
  const paid = recordFee(h.fix);
  const raider = h.fix >= NAMED ? h.meeting.raider : undefined;
  let next = shakeOff(game);
  if (paid) next = book(next, 'Papers', say.booking('plume', { raider: h.meeting.raider }), paid);
  next = note(next, say.log(how === 'lost' ? 'shaken' : how === 'passed' ? 'passed' : how === 'tired' ? 'tired' : 'portFirst') +
    (paid ? ' ' + say.log('plume', { raider: h.meeting.raider, fee: cr(paid) }) : ''), 'Pip');
  return { ...next, shaken: { id: h.meeting.id, at: h.at, raider, hours: Math.max(1, Math.round((h.at - h.since) / HOUR)), paid, how } };
}

/** How long Tactical takes to answer a change, in seconds. Knowing when it comes, they are ready for it. */
export function crewLag(game: Game) {
  if ((game.hunt?.fix ?? 0) >= NAMED) return QUARTER;
  return Math.max(2, Math.round(9 - 1.5 * skill(game, 'tactical'))) * QUARTER;
}

function radiators(h: Hunt, dark: boolean): Hunt {
  return h.dark === dark ? h : mark({ ...h, dark });
}

/** Play the hunt up to a moment. Nothing here depends on how often it is called. */
export function playHunt(game: Game, now: number, engines: Engines = stopped): Game {
  let next = game;
  const share = STEP / HOUR;
  while (next.hunt && next.hunt.at + STEP <= now) {
    const r = reading(next, engines)!;
    let h: Hunt = { ...r.h, at: r.h.at + STEP };
    h.trail = clamp(h.trail + r.trail * share);
    h.fix = clamp(h.fix + r.fix * share);
    h.bank = clamp(h.bank + r.bank * share);
    if (h.burning) h.km = Math.max(1000, h.km - closing(h) * share);
    if (h.locked && h.bank <= COOLED) h.locked = undefined;
    if (r.hot && h.dark) h = tell(radiators(h, false), say.log('burnOpen'));
    if (h.dark && h.bank >= 100) h = tell({ ...radiators(h, false), locked: true }, say.log('bankFull'));
    if (r.h.fix < NAMED && h.fix >= NAMED) h = tell(h, say.log('named', { raider: h.meeting.raider }) + ' ' + habitOf(h.meeting.raider).words);
    if (h.decoy !== undefined && h.at >= h.decoy) h = tell({ ...h, decoy: undefined }, say.log('lureOut'));
    next = { ...next, hunt: h };
    if (h.trail >= 100) return found(next);
    if (h.trail <= 0) return lost(next, 'lost');
    if (h.at >= h.until) {
      const burning = !h.burning;
      if (burning) {
        const burns = habitOf(h.meeting.raider).burns;
        if (burns && h.turn >= 2 * burns - 1) return lost(next, 'tired');
      } else if (h.km <= CROSSING_KM) return h.trail >= CROSSING_TRAIL ? found(next) : lost(next, 'passed');
      const turn = h.turn + 1;
      h = { ...h, burning, turn, began: h.at, until: h.at + quarters(phase(next, h, turn, burning)) };
      h = tell(mark(h), say.log(burning ? 'lit' : 'cut'));
      if (h.crew) h.hand = h.at + crewLag(next);
      next = { ...next, hunt: h };
    } else if ((h.at - h.since) % HOUR === 0) next = { ...next, hunt: (h = mark(h)) };
    // Tactical seals her while they listen and opens her while they burn.
    if (h.crew && h.at >= (h.hand ?? 0)) {
      const dark = !h.burning && !h.locked && !r.hot;
      if (dark !== h.dark) next = { ...next, hunt: radiators(h, dark), ...(dark && next.radar && { radar: false }) };
    }
  }
  return next;
}

/** Why an order cannot be given now, or nothing. */
export function huntHold(game: Game, order: HuntOrder, engines: Engines = stopped): string | undefined {
  const r = reading(game, engines);
  if (!r) return 'Nobody is on our trail';
  const h = r.h;
  switch (order) {
    case 'seal': return h.dark ? 'Sealed' : h.locked ? 'Cooling to ' + COOLED + '%' : r.hot ? 'Engines too hot' : undefined;
    case 'open': return h.dark ? undefined : 'Open';
    case 'jet': return h.jets ? undefined : 'Bottle empty';
    case 'decoy': return h.decoy !== undefined ? 'Burning' : game.bench.decoys ? undefined : 'None aboard';
    case 'pulse': return !game.equipment?.pulse ? 'Not fitted' : rechargeIn(game, h.at) ? 'Recharging' : undefined;
    case 'scout': return !game.equipment?.drone ? 'Not fitted' : h.scout !== undefined || probeLeft(game, h.at) ? 'Away' : undefined;
    case 'crew': return h.crew || mateAt(game, 'tactical') ? undefined : 'Nobody at Tactical';
    default: return undefined;
  }
}

/** One order from the desk. */
export function huntOrder(game: Game, order: HuntOrder, engines: Engines = stopped): Did {
  const hold = huntHold(game, order, engines);
  if (hold) return no(hold + '.');
  const r = reading(game, engines)!;
  const h = r.h;
  const give = (hunt: Hunt, text: string, more: Partial<Game> = {}) => did({ ...game, ...more, hunt: text ? tell(hunt, text) : hunt }, text);
  switch (order) {
    case 'seal': return give({ ...radiators(h, true), crew: undefined, hand: undefined }, say.log(game.radar ? 'sealedRadar' : 'sealed'), { radar: false });
    case 'open': return give({ ...radiators(h, false), crew: undefined, hand: undefined }, say.log('opened'));
    case 'jet': return give(mark({ ...h, jets: h.jets - 1, trail: clamp(Math.max(1, h.trail - (r.seen ? JET_SEEN : JET_DARK))) }), say.log(r.seen ? 'jetSeen' : 'jetDark'));
    case 'decoy': return give({ ...h, decoy: h.at + LURE_HOURS * HOUR }, say.log('lure'), { bench: { ...game.bench, decoys: game.bench.decoys - 1 } });
    case 'pulse': {
      const swept = pulse(game, h.at);
      if ('no' in swept) return swept;
      return did({ ...swept.game, hunt: tell(mark({ ...h, fix: 100, trail: clamp(Math.min(99, h.trail + PULSE_TRAIL)) }),
        say.log('swept', { raider: h.meeting.raider }) + ' ' + habitOf(h.meeting.raider).words) }, say.log('swept', { raider: h.meeting.raider }));
    }
    case 'scout': return give({ ...h, scout: h.at + HOUR }, say.log('scoutAway'));
    case 'crew': return h.crew ? give({ ...h, crew: undefined, hand: undefined }, '') : give({ ...h, crew: true, hand: h.at + QUARTER }, say.log('crewWatch'));
    case 'fast': return give({ ...h, fast: h.fast ? undefined : true }, '');
  }
}

/** How her radiators look from outside: how hot they glow, and whether the louvres are shut. */
export function radiatorLook(game: Pick<Game, 'hunt' | 'inPort' | 'quiet'>, heat: number) {
  const h = game.hunt;
  // At a berth the plant idles. Under way the panels carry the ship, and what the engines leave behind.
  const idle = game.inPort ? 0.16 : game.quiet ? 0.2 : 0.3;
  return { glow: Math.min(1, Math.max(idle, Math.min(1, heat)) + (h && !h.dark ? 0.6 * h.bank / 100 : 0)), sealed: !!h?.dark && heat <= HOT };
}

/** The clock's pace while she hunts us, in seconds of flight a second: slow enough to answer her. */
export const HUNT_PACE = 1800;
export const huntPace = (game: Game) => game.hunt && !game.meeting ? HUNT_PACE * (game.hunt.fast ? 3 : 1) : undefined;

/** What stands between the captain and the crossing: a hunt, or the word on how the last one ended. A name for it, or nothing. */
export const hunted = (game: Pick<Game, 'hunt' | 'shaken' | 'inPort'>): string | undefined =>
  game.hunt ? 'hunt ' + game.hunt.meeting.id : game.shaken && game.shaken.how !== 'port' && !game.inPort ? 'shaken ' + game.shaken.id : undefined;

/** Reached a berth with her still behind us. */
export const endAtPort = (game: Game): Game => game.hunt ? lost(game, 'port') : game;

/** What Pip would do now, in one line, and the order that does it: the key that is lit. Without one there is nothing to do but wait. */
export function huntCounsel(game: Game, r: Reading): { text: string; order?: HuntOrder } {
  const h = r.h;
  if (r.hot) return { text: 'Our engines are still hot and they show. The radiators have to stay open until they cool.' };
  if (h.locked) return { text: 'The bank ran over. Let it cool to ' + COOLED + '% and we can seal the radiators again.' };
  if (h.crew) return { text: 'Tactical has the radiators. ' + (r.named ? 'They know when the raider changes over.' : 'They answer a change in about ' + Math.round(crewLag(game) / 60) + ' minutes.') };
  const warm = h.bank > 25;
  if (h.burning) {
    if (h.dark) return warm ? { order: 'open', text: 'Their drive is lit and it blinds them. Open the radiators and let the heat out.' } : { text: 'They’re burning. The bank is nearly cold, so we can stay sealed.' };
    if (r.turnIn !== undefined && r.turnIn <= HOUR) return { order: 'seal', text: 'They’re about to cut the drive. Seal the radiators.' };
    return warm ? { text: 'They’re burning and can’t see us. Let the heat out, and be ready to seal when the plume goes dark.' } : { order: 'seal', text: 'The bank is cold. Seal the radiators before the plume goes dark.' };
  }
  if (r.lured) return { order: h.dark && warm ? 'open' : undefined, text: 'They’re listening to the decoy. We can let some heat out behind it.' };
  // How long the bank would last from here, sealed. Opened too late it runs over, and then nothing shuts it until it is half cold.
  const short = r.turnIn !== undefined && r.turnIn > ((100 - h.bank) / 100) * sealedFor(game) * HOUR;
  if (!h.dark) {
    if (short && warm) return { text: 'They’ll listen for longer than the bank lasts. Let it out a little longer, then we seal.' };
    return { order: 'seal', text: r.seen ? 'They’re listening and our radiators are open. Seal them.' : 'They’re listening, still too far off to read us. Seal the radiators before they come closer.' };
  }
  if (short) return { order: 'open', text: 'They’ll listen for longer than the bank lasts. Open up for a while now, before they’re any closer.' };
  if (h.bank > 80) return h.jets ? { order: 'jet', text: 'The bank is nearly full. Fire a cold jet, then hold on.' } : { text: 'The bank is nearly full. Hold on, or open up before it runs over.' };
  return h.jets && h.trail > 30 ? { order: 'jet', text: 'We’re dark. A cold jet now takes us off the track they’re watching.' } : { text: 'We’re dark. Wait for them to light the drive.' };
}
