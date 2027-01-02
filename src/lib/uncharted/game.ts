import type { CourseAsk, GameFacts } from '../flight/deck-profile';
import { beltReach } from '../flight/belt-reaches';
import { darkAt, fuelMoney, mooredAt, spotName as worldName, stopAt, wayOn, wayStation, type WayStation } from './anchorages';
import { crossed, leftBelt, looking, looks, refugeHold, settleLook } from './belt-scout';
import { thereAndBack } from './legs';
import type { MassProfile } from '../flight/fuel';
import { finishWork, stockKg } from './bench';
import { studied } from './fab-prints';
import { settleDigs } from './claims';
import { breakdownChance, credit, heads, startingCrew, trim, wagesPerDay, workPace } from './crew';
import { cometHold, cometDue, settleComets } from './comet-watch';
import { companyDue, settleCompany } from './company-clock';
import { trackLead } from './convoy-lead';
import { convoyDue, convoyHold, matchesLane, trackConvoy } from './convoys';
import { doseAt } from './deep-space';
import { built, COLLAR_TRIM, fittedKg, systems } from './engine-room';
import { burnerOf } from './engines';
import { engineeringDue, failing, lashedUp, leftBerth, plated, settleEngineering, unlashed } from './engineering';
import { readEyes } from './fab-bench';
import { seePrices, usedPods } from './goods';
import { fleetNews } from './fleet-news';
import { hailEnd, receiveHail } from './hails';
import { berthFee, mouths } from './harbour';
import { backWords, larderDays, openLarder, storesHold, storesReach } from './larder';
import { isFarTown } from './far-ports';
import { book, note, OPENING_PURSE } from './money';
import { drillNews } from './drill';
import { settleOutposts, tugDue } from './outposts';
import { errandName, settleErrands } from './prospecting';
import { dronesHome, dronesOut, settleDrones } from './soundings';
import { moorPartners, partnersCastOff, partnersDue } from './partners';
import { LIMP_HULL, TOW_FEE, clearLane, drawMeeting, payToll, storyRaider, trailWords } from './raiders';
import { beginHunt, endAtPort, playHunt, STEP as HUNT_STEP } from './hunt';
import { engineHeat } from './thermal';
import { HEAD_KG, POD_KG, magpie, shuttles } from './ship';
import { cutting } from './rooms';
import { settleShuttle } from './shuttle';
import { dropOf } from './shuttle-flight';
import { flyPlan, waitsFor } from './shuttle-plan';
import { BURN_MARGIN, lastHome, runsOf, shoreBoat } from './shuttle-roster';
import { advanceStory, SCRIPT } from './story';
import { sheet, valueOf } from './upgrades';
import { iceHold } from './torch';
import { cr, daysOf, roll, dayOf, DAY, HOUR, type Game, type Lot, type TownId } from './types';
import { dateOf, townOn, towns, USUAL_JD } from './towns';
import { crewSay, say } from './words';
import { spoken, tonnes } from './readings';

// The game on the voyage clock. The deck tells it the time and where she
// is. It settles what the time cost, and notices when she comes in or casts
// off. It is told the same thing many times a second, so it answers with
// the same object until something has changed.

/** What is in her tank when the flight begins: enough to learn that fuel costs money. */
export const START_FUEL_KG = 400;
/** Stores aboard at the start, in days for her crew. */
const START_DAYS = 2;
/** What the last owner left in her hold, and nobody came back for: two big containers of four pods, ours to sell. Never ore: what cost nothing and is ore counts as dug by us. */
const OPENING_HOLD: Lot[] = [{ goods: 'machinery', pods: 8 }];
/** The clock is settled in steps of this many seconds, or at once when something happens. */
const STEP = 900;
/** A meeting nobody answers is settled for them after this long. */
const MEETING_WAIT = 6 * HOUR;

export function newGame(seed = Math.floor(Math.random() * 2 ** 31), epoch?: number): Game {
  const crew = startingCrew();
  return {
    v: 1,
    seed,
    name: magpie.name,
    renamed: 0,
    at: 0,
    ...(epoch === undefined ? {} : { epoch }),
    purse: OPENING_PURSE,
    owed: 0,
    ledger: [],
    provisions: START_DAYS * (crew.length + 1),
    short: false,
    hull: magpie.hullPoints,
    hold: OPENING_HOLD.map((lot) => ({ ...lot })),
    cabins: [],
    jobs: [],
    taken: [],
    seen: {},
    glut: {},
    crew,
    ashore: {},
    upgrades: {},
    craft: magpie.craft.map((kind) => ({ kind, name: shuttles[kind].class + ' One' })),
    bench: { queue: [], stock: {}, patches: 0, decoys: 0, belts: 0 },
    deeds: [],
    assays: {},
    raids: { day: -1, met: 0 },
    story: { chapter: 1, done: [], began: 0, read: 0, purse: OPENING_PURSE, script: SCRIPT },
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
  const s = sheet(game), burner = burnerOf(game);
  return {
    dryKg: s.dryKg + fittedKg(game),
    tankKg: s.tankKg,
    cargoKg: usedPods(game) * POD_KG + heads(game) * HEAD_KG + stockKg(game),
    trim: Math.round((trim(game) + (built(game, 'collar') ? COLLAR_TRIM : 0) + valueOf(game, 'computer') / 100) * burner.gives * 1000) / 1000,
    ...(burner.pace === 1 ? {} : { pace: burner.pace }),
  };
}
export const sameMass = (a: MassProfile, b: MassProfile) =>
  a.dryKg === b.dryKg && a.tankKg === b.tankKg && a.cargoKg === b.cargoKg && a.trim === b.trim && a.pace === b.pace;

// Waiting for a burn keeps the previous berth or holding orbit. A delay
// alongside a captain must not create a port call or spoil a nonstop fare.
const berthed = (phase: string, inPort?: boolean) =>
  phase === 'parked' || phase === 'arrived' || (phase === 'waiting' && inPort !== false);

/** The docking fee of this call, while nobody has paid it. */
const feeHold = ({ call }: Game, fee: number) =>
  'Pay ' + cr(fee) + ' in docking fees at the ' + towns[call!.town].name + ' harbour office.';
/** The fee, where it is the one thing that keeps her and the purse covers it. */
export function feeDue(game: Game, burn?: number): number | undefined {
  if (!game.call || game.call.berthPaid) return;
  const fee = berthFee(game, game.call.town);
  return fee <= game.purse && castOffHold(game, burn) === feeHold(game, fee) ? fee : undefined;
}
/** Why she cannot cast off now, whatever the course. Where the burn is known, a shuttle that is home before it keeps nobody waiting. */
export function castOffHold(game: Game, burn?: number): string | undefined {
  const out = runsOf(game);
  if (out.length && !(burn !== undefined && lastHome(game)! + BURN_MARGIN <= burn)) return 'Wait for ' + (out.length === 1 ? 'the shuttle' : 'all shuttles') + ' to return in ' +
    spoken(lastHome(game)! - game.at) + '.';
  if (game.meeting) return game.meeting.raider + (game.meeting.site ? ' is at your claim. Answer her first.' : ' is astern. Answer her first.');
  if (game.busy && game.busy.until > game.at)
    return game.busy.what + ': ' + spoken(game.busy.until - game.at) + ' more.';
  const call = game.call;
  if (call && !call.berthPaid)
    return feeHold(game, berthFee(game, call.town));
  // At a way station nobody can earn, so the crew waits for its money until the next port.
  if (game.inPort && !mooredAt(game) && !beltReach(game.world) && Math.round(game.owed) > game.purse)
    return 'The crew is owed ' + cr(game.owed) + ' and will not cast off until they are paid.';
  // Where nobody can mend her she may limp on: the next port with a dock will hold her.
  if (call && game.hull <= LIMP_HULL && towns[call.town].places.includes('yard'))
    return 'Her hull is at ' + game.hull + ' points. A yard must see her before she casts off.';
  const away = game.craft.find((c) => c.away);
  if (away) return away.name + ' is out at ' + (away.away!.task ? errandName(away.away!) : 'a claim') + '. Recall it first.';
  const drones = dronesOut(game);
  if (drones) return 'The drones are down on ' + errandName({ site: drones.rock }) + '. Call them in first.';
  const look = looking(game);
  if (look) return looks[look.kind].name + ' runs for ' + spoken(look.until - game.at) + ' more. Call it off first.';
}
/** Why a course cannot be flown, or nothing. */
export function courseHold(game: Game, ask: CourseAsk): string | undefined {
  return castOffHold(game, ask.burn) ?? convoyHold(game, ask) ?? crossingHold(game, ask);
}

/** Limits that vary between departure dates. Shore errands and fees are
 * checked separately at Execute, as they are for an immediate crossing. */
export function crossingHold(game: Game, ask: CourseAsk): string | undefined {
  if (ask.wait && game.convoy && matchesLane(game.convoy, ask.from, ask.to))
    return 'Clear the scheduled wait or withdraw from the convoy.';
  // From a buoy she may always sail on. Nobody can earn there, so a rule that kept her would keep her for good.
  const moored = !!wayStation(ask.from) || !!beltReach(ask.from);
  if (ask.wait && !moored && Math.round(game.owed + wagesPerDay(game) * ask.wait / DAY) > game.purse)
    return 'The crew’s wages will exceed your balance before departure. Choose an earlier window.';
  const days = ask.seconds / DAY;
  const far = moored && (townOn(ask.to) || (darkAt(game, ask.from) && stopAt(game, ask.to))) ? undefined : storesHold(game, days, townOn(ask.from)?.id ?? ask.from);
  return far ?? iceHold(game, ask.fuelKg) ?? farHold(game, ask);
}
/**
 * A world with no port sells nothing, so she must carry the way back: stores
 * for both crossings and fuel to come home on with a full hold. Without this
 * a captain could fly her somewhere she could never leave.
 */
export function farHold(game: Game, ask: CourseAsk): string | undefined {
  if (townOn(ask.to) || ask.to === ask.from) return;
  const days = ask.seconds / DAY;
  // What counts is what lies there when she comes in: a tender may be on its way, and a comet on its way out.
  const then = { ...game, at: game.at + (ask.wait ?? 0) + ask.seconds };
  const gone = cometHold(game, ask.to, (dateOf(then) ?? USUAL_JD));
  if (gone) return gone;
  const stop = stopAt(then, ask.to);
  const name = worldName(ask.to);
  const limit = storesReach(game);
  // Out on the long belt the way on is as good as the way back, and nobody sells stores.
  if (darkAt(then, ask.to)) return refugeHold(game, { to: ask.to, days, wait: (ask.wait ?? 0) / DAY, fuelKg: ask.fuelKg }, massOf(game), limit);
  // From a place with no fuel she may always go to one that has it. They fill a ship for what is in her purse.
  if (stop && darkAt(game, ask.from)) return;
  if (!stop && days * 2 > limit)
    return 'No port at ' + name + ': she carries stores for the way back too. ' + daysOf(Math.ceil(days * 2)) + ', and she carries provisions for ' + limit + '.';
  if (game.fuel === undefined || ask.fuelKg <= 0) return;
  const mass = massOf(game);
  if (stop) {
    // Fuel and stores are sold there, so only the money for the way on must be aboard.
    const { short } = thereAndBack(ask.fuelKg, game.fuel, mass);
    const missing = Math.ceil((short * stop.fuelPerTonne) / 1000) - game.purse;
    return missing > 0 ? name + ' sells fuel for the way on, and you are ' + cr(missing) + ' short of it.' : undefined;
  }
  const home = { ...mass, cargoKg: sheet(game).pods * POD_KG + heads(game) * HEAD_KG + stockKg(game) };
  const { short } = thereAndBack(ask.fuelKg, game.fuel, mass, home);
  if (short > 0)
    return 'No port at ' + name + ': she carries fuel for the way back too, and is ' + tonnes(short, 'up') + ' short of it.';
}
/** What the captain should know before a course is flown, though it may be. */
export function courseWarning(game: Game, ask: CourseAsk): string | undefined {
  const days = ask.seconds / DAY;
  const aboard = game.provisions / heads(game) + larderDays(game);
  if (days > aboard + 0.25)
    return 'You are short ' + daysOf(Math.ceil(days - aboard)) + ' of provisions for ' + (townOn(ask.to)?.name ?? worldName(ask.to)) +
      '. On short rations every skill counts one lower.';
  if (doseAt(game, ask.to) && !game.dose) return 'No storm shelter aboard. Near Jupiter everybody takes a dose: every skill counts one lower until she berths somewhere else.';
  const waiting = game.jobs.filter((j) => !j.loaded && j.from === game.call?.town);
  if (waiting.length) return waiting[0].title + ' is taken and not loaded. It is still on the quay.';
  const from = townOn(ask.from)?.id, to = townOn(ask.to)?.id;
  const back = from && to && !isFarTown(from) && backWords(game, to, days);
  if (back) return back;
  // Said on the way out. Whoever turns for home knows what is out there.
  if (from && to && towns[to].au > towns[from].au) return trailWords(game, from, to);
}

/** Pay the crew what the purse allows. What is left stays owed. */
function settleWages(game: Game, why: string, purse = game.purse): Game {
  const due = Math.round(game.owed);
  if (due < 1) return game;
  const amount = Math.min(due, purse);
  if (amount < 1) return game;
  const next = book(game, 'Wages', why, -amount);
  // What is owed is kept to the fraction and paid to the credit: never below nothing.
  return { ...next, owed: Math.max(0, game.owed - amount) };
}

/** A tug brought her the last of the way. The fee is booked once, and only what the purse holds. */
function payTow(game: Game, place: string): Game {
  if (!game.towed) return game;
  const fee = Math.min(TOW_FEE, game.purse);
  const next = { ...game, towed: undefined };
  return note(fee ? book(next, 'Repair', say.booking('tow', { town: place }), -fee) : next, say.log('towed', { hull: LIMP_HULL, fee: cr(fee) }));
}
/** What broke on the way is put right at the berth before she may cast off. */
const mendBroken = (game: Game): Game =>
  game.mend ? { ...unlashed(game), busy: { until: game.at + game.mend * HOUR, what: 'Mending what broke on the way' }, mend: undefined } : game;
/** Wages are paid on arrival, as far as the purse goes. */
function payArrival(game: Game, place: string, purse?: number): Game {
  const days = Math.max(1, Math.round(game.owed / Math.max(1, wagesPerDay(game))));
  return settleWages(game, say.booking('wagesArrival', { days: daysOf(days), town: place }), purse);
}

/** She picks up a buoy at a balance point. Mooring is free, and it is no port: no town, no jobs, no market. */
function moorAt(game: Game, stop: WayStation, sailed: boolean): Game {
  let next: Game = {
    ...game,
    // A stop on the way is a stop: some passengers mind.
    jobs: game.jobs.map((j) => (j.loaded ? { ...j, called: true } : j)),
    tally: {
      ...game.tally,
      crossings: game.tally.crossings + (sailed ? 1 : 0),
      far: game.tally.far.includes(stop.id) ? game.tally.far : [...game.tally.far, stop.id],
    },
  };
  if (sailed) next = credit(next, 'helm', 1);
  next = mendBroken(payTow(next, stop.name));
  // The fuel for the way on comes before the wages.
  const on = wayOn(next, stop, massOf(next), dateOf(next) ?? USUAL_JD);
  next = payArrival(next, stop.name, next.purse - fuelMoney(stop, on, next.fuel ?? 0));
  next = note(next, say.log('moored', { place: stop.name }));
  return sailed ? crewSay(next, 'arrive') : next;
}

function comeIn(game: Game, town: TownId | undefined, world: string, sailed: boolean): Game {
  const dose = doseAt(game, world);
  let next: Game = { ...clearLane(endAtPort(game)), short: false, dose, meeting: undefined, quiet: undefined };
  if (dose && !game.dose) next = note(next, say.log('dose'));
  next = crossed(next, world);
  const stop = stopAt(next, world);
  if (stop) return moorAt(next, stop, sailed);
  if (!town) {
    return next.tally.far.includes(world) ? next : note({ ...next, tally: { ...next.tally, far: [...next.tally.far, world] } }, say.log('noPort', { world: worldName(world) }));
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
  next = payArrival(mendBroken(payTow(next, towns[town].name)), towns[town].name);
  const owing = Math.round(next.owed) >= 1;
  next = note(next, owing ? say.log('berthedOwing', { town: towns[town].name, owed: cr(next.owed) }) : say.log('berthed', { town: towns[town].name }));
  if (sailed) next = crewSay(next, owing ? 'wagesLate' : 'arrive');
  if (next.favours.includes('calliope') && town === 'phobos-yard') {
    next = { ...next, call: { town, since: next.at, berthPaid: true, rounds: 0 }, favours: next.favours.filter((f) => f !== 'calliope') };
    next = note(next, say.log('favourReturned'));
  }
  return next;
}
function castOff(game: Game, stop?: WayStation): Game {
  let next = game;
  const call = next.call;
  if (stop) next = crewSay(note(next, say.log('castOff', { town: stop.name })), 'castOff');
  if (call) {
    const days = Math.max(1, Math.round(next.owed / Math.max(1, wagesPerDay(next))));
    next = settleWages(next, say.booking('wagesPort', { days: daysOf(days) }));
    next = crewSay(note(next, say.log('castOff', { town: towns[call.town].name })), 'castOff');
    next = partnersCastOff(next);
  }
  return {
    ...dronesHome(next),
    call: undefined,
    busy: undefined,
    craft: next.craft.map((c) => (c.away ? { ...c, away: undefined } : c)),
    tally: { ...next.tally, casts: next.tally.casts + 1 },
  };
}

/** What a breakdown costs at most, in hours of work at the next berth. */
export const MEND_HOURS_MOST = 12;
/**
 * Something small fails under way. A patch plate from the locker puts it
 * right on the spot. Without one it is lashed up, and costs hours at the
 * next berth, or of the engineer's rounds before that. It never costs the
 * hull, so it can never cost the ship.
 */
export function breakdown(game: Game, day = dayOf(game.at)): Game {
  const id = failing(game, day), { part } = systems[id];
  if (game.bench.patches > 0) {
    const patches = game.bench.patches - 1;
    return note({ ...plated(game, id), bench: { ...game.bench, patches } }, say.log('patched', { part, patches }));
  }
  const hours = Math.min(MEND_HOURS_MOST - (game.mend ?? 0), Math.max(1, Math.round((4 + Math.floor(roll(game.seed, 'wear-hours', day) * 5)) * workPace(game))));
  if (hours <= 0) return game;
  return note({ ...lashedUp(game, id), mend: (game.mend ?? 0) + hours }, say.log('lashed', { part, hours: spoken(hours * HOUR) }));
}

/** One day under way: what may break, who may be astern, what the liner asks. */
function underWay(game: Game, au: number, transfer?: GameFacts['transfer']): Game {
  const day = dayOf(game.at);
  let next = game;
  if (next.hunt) {
    const rating = sheet(next).plume;
    next = playHunt(next, next.at, (at) => engineHeat(transfer?.course, rating, at));
  }
  if (next.raids.day < day && !next.meeting && !next.hunt) {
    if (roll(next.seed, 'wear', day) < breakdownChance(next)) next = breakdown(next, day);
    // The story sends one shadow on the Ceres run. After that the lane is as it is.
    const forced = storyRaider(next, au);
    const before = next.raids;
    next = drawMeeting(next, au, forced, transfer?.course);
    if (next.raids === before) next = { ...next, raids: { ...next.raids, day } };
    // Nobody is simply there. They pick up our trail far out, and have to find us on it.
    if (next.meeting) next = beginHunt(next, next.meeting);
    if (next.story?.chapter === 3 && !next.signal && !next.favours.includes('calliope') && !next.taken.includes('signal-mail') && au > 1.15 && au < 1.45)
      next = note({ ...next, signal: { id: 'mail', at: next.at } }, say.log('signal'));
  }
  return next;
}

/** Let the game see the clock and where she is. The same object back means nothing changed. */
export function tick(game: Game, told: GameFacts & { jd?: number }): Game {
  const facts = told;
  // The deck may say the date. The game keeps the date its clock began on, and every crossing is reckoned from it.
  const epoch = told.jd === undefined ? game.epoch : told.jd - told.elapsed / DAY;
  if (epoch !== undefined && (game.epoch === undefined || Math.abs(epoch - game.epoch) > 1e-4)) game = { ...game, epoch };
  const inPort = !facts.withShip && berthed(facts.phase, game.inPort);
  const town = inPort ? townOn(facts.world)?.id : undefined;
  const dt = facts.elapsed - game.at;
  const came = inPort && (!game.inPort || game.world !== facts.world);
  const left = !inPort && game.inPort === true;
  const due =
    convoyDue(game, facts) ||
    dayOf(facts.elapsed) !== dayOf(game.at) ||
    (game.hail && facts.elapsed >= hailEnd(game.hail)) ||
    runsOf(game).some((r) => r.until <= facts.elapsed) ||
    // A boat that has unloaded may go straight on. That is settled there and then, or she would turn for home first.
    (game.plan?.length && runsOf(game).some((r) => dropOf(r) > game.at && dropOf(r) <= facts.elapsed)) ||
    (game.busy && game.busy.until <= facts.elapsed) ||
    game.bench.queue.some((w) => w.until <= facts.elapsed) ||
    engineeringDue(game, facts.elapsed) ||
    game.craft.some((c) => c.away && c.away.until <= facts.elapsed) ||
    (dronesOut(game)?.until ?? Infinity) <= facts.elapsed ||
    (looking(game)?.until ?? Infinity) <= facts.elapsed ||
    game.deeds.some((d) => (cutting(d)?.ready ?? Infinity) <= facts.elapsed ||
      (d.outpost && d.outpost.ready > game.at && d.outpost.ready <= facts.elapsed)) ||
    tugDue(game, facts.elapsed) ||
    companyDue(game, facts.elapsed) ||
    cometDue(game, facts.elapsed) ||
    (game.meeting && facts.elapsed - game.meeting.at > MEETING_WAIT) ||
    partnersDue(game, facts.station) ||
    facts.leaves !== game.leaves;
  // A short final approach can end inside STEP. Settle the arrival time
  // and tank before a captain quotes loading or repair work.
  const alongside = facts.withShip && (facts.phase === 'parked' || facts.phase === 'waiting');
  const fuelled = berthed(facts.phase) && Math.round(facts.fuel) !== game.fuel;
  // Shore transactions can now take place while the shuttle clock is running.
  const step = runsOf(game).length || (game.plan?.length && (inPort || alongside)) ? 60 : game.hunt ? HUNT_STEP : STEP;
  if (!came && !left && !due && !fuelled && !(alongside && dt > 0) && dt < step && game.inPort !== undefined)
    return receiveHail(game, facts.phase);
  if (dt < 0) return { ...game, at: facts.elapsed };

  let next: Game = { ...game, at: facts.elapsed, world: facts.world, inPort, fuel: Math.round(facts.fuel) };
  // Wages run by the day wherever she is. Stores run down under way, and where there is nobody to eat with.
  if (dt > 0) {
    next = { ...next, owed: next.owed + (wagesPerDay(next) * dt) / DAY };
    const alone = !!game.inPort && darkAt(game, game.world);
    if (!game.inPort || alone) {
      const eaten = (mouths(next) * dt) / DAY;
      next = openLarder(next, eaten);
      const provisions = Math.max(0, next.provisions - eaten);
      const short = next.short || (provisions <= 0 && (!inPort || alone));
      if (short && !next.short) next = note(next, say.log('shortRations'));
      next = { ...next, provisions, short };
    }
  }
  if (next.busy && next.busy.until <= next.at) next = { ...next, busy: undefined };
  next = settleEngineering(game, fleetNews(studied(finishWork(next)), game.at), dt);
  next = trackLead(trackConvoy(next, facts), facts);
  if (left) next = leftBerth(castOff(leftBelt(next, game.world), mooredAt(game)));
  if (came) next = comeIn(next, town, facts.world, game.inPort === false);
  next = moorPartners(next, facts.station);
  // What is booked leaves on the minute, even where the clock took a long step: first send, then settle.
  next = flyPlan(waitsFor(next, facts.leaves), {
    here: inPort ? town : facts.withShip && berthed(facts.phase) ? townOn(facts.world)?.id : undefined,
    only: came ? facts.world : berthed(facts.phase, game.inPort) ? undefined : facts.transfer?.target,
  }, came ? next.at : Math.max(game.at, Math.min(next.at, game.busy?.until ?? 0)));
  next = settleShuttle(next);
  next = settleLook(settleDrones(settleErrands(settleDigs(next))));
  // The company first: it reckons its own bunkers, ship by ship and day by day.
  next = readEyes(settleCompany(next));
  next = settleComets(next, game.at);
  // Outposts dig while she is away, and jumpers come for what they dug.
  if (next.deeds.some((d) => d.outpost) || next.jumps?.some((j) => !j.end)) next = drillNews(settleOutposts(next));
  if (!inPort && !facts.withShip) next = underWay(next, facts.au, facts.transfer);
  if (next.meeting && next.at - next.meeting.at > MEETING_WAIT) {
    const paid = payToll(next);
    if ('game' in paid) next = note(paid.game, say.log('unanswered', { what: paid.say }));
  }
  return receiveHail(advanceStory(next, inPort ? undefined : facts.transfer?.target), facts.phase);
}

/** Answer the liner: a fee now, or a favour owed. */
export function answerSignal(game: Game, answer: 'fee' | 'favour'): Game {
  if (!game.signal) return game;
  const next: Game = { ...game, signal: undefined, taken: [...game.taken, 'signal-mail'] };
  return answer === 'fee'
    ? note(book(next, 'Fare', say.booking('mail'), 150), say.log('mailFee', { fee: cr(150) }))
    : note({ ...next, favours: [...next.favours, 'calliope'] }, say.log('mailFavour'));
}

/** Mark that the captain went ashore, came back aboard, or stood in a place. */
export function wentAshore(game: Game): Game {
  // The board in the concourse is the first thing anybody sees: her price book has this port from now.
  const seen = game.call ? seePrices(game, game.call.town) : game;
  const boat = game.craft[shoreBoat(game)];
  const portLaunch = !boat || !!boat.away || runsOf(game).length > 0;
  const call = seen.call && { ...seen.call, portLaunch };
  return advanceStory({ ...seen, call, tally: { ...seen.tally, ashore: seen.tally.ashore + 1 } });
}
export function cameAboard(game: Game): Game {
  // The port's pilot flew this crossing. The shuttle earns her own credit on return.
  if (game.call?.portLaunch) return advanceStory({ ...game, call: { ...game.call, portLaunch: false } });
  return advanceStory(credit({ ...game, tally: { ...game.tally, shuttleRuns: game.tally.shuttleRuns + 1 } }, 'pilot', 1));
}
export function stoodIn(game: Game, place: Game['tally']['places'][number]): Game {
  return game.tally.places.includes(place) ? game : advanceStory({ ...game, tally: { ...game.tally, places: [...game.tally.places, place] } });
}
