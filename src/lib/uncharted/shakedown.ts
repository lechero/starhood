import type { Phase } from '../flight/simulation';
import { castOffHold } from './game';
import { crossingSupplies, daysAboard, departureBill, portDues, provisionsQuote, type Bill, type BillRow } from './harbour';
import type { ShoreAdvice } from './highport';
import { board, inShort, jobHold, loadHours, payOf, settlement, together } from './jobs';
import { LIMP_HULL } from './raiders';
import { runsOf } from './shuttle-roster';
import { loadWords, wares } from './straight-run';
import { moonDelivery } from './story-script';
import { towns } from './towns';
import { HOUR, DAY, cr, daysOf, type Game, type Offer, type PlaceId, type TownId } from './types';
import { spoken } from './readings';

/** Ship and shore share the live manifest. A captain's consignment stays aboard. */
export function moonArrival(game: Game) {
  // Mending what broke on the way does not wait for our pay, nor our pay for the mending.
  if (!game.story || game.call?.town !== 'shackleton') return;
  const jobs = game.jobs.filter(moonDelivery);
  if (!jobs.length) return;
  const sums = jobs.map(j => settlement(game, j));
  return { jobs, pay: sums.reduce((sum, s) => sum + s.total, 0), late: sums.some(s => s.late > 0) };
}

/** What Pip says of the first crossing, while there is something to look at. The burns at its end are over in seconds,
 * so the turn is told of on the way there. `share` is how much of the flight is behind her. */
export function moonFlight(game: Game, phase: Phase, station?: string, share = 0) {
  if (game.story?.chapter !== 2 || game.inPort || !game.jobs.some(moonDelivery)) return;
  const berth = station && station !== 'Shackleton Port' ? ' at ' + station : '';
  if (phase === 'braking') return `Braking for Shackleton Port. Junia docks us${berth}.`;
  if (phase === 'flipping') return 'Round we go. Engines to the Moon, and then we slow down.';
  if (phase === 'coasting' && share > 0.5) return 'Next we turn round, Captain. The engines have to face the Moon before they can slow us down.';
  if (phase === 'coasting') return 'Engines off. From here we coast to the Moon, and it costs us nothing but time.';
  if (phase === 'accelerating') return 'That’s the engines pushing us out of Earth orbit. It’s the loud part.';
}

/** On the first crossing she turns when the captain says so. Later on Junia does it without asking. */
export const turnOnWord = (game: Game) => game.story?.chapter === 2 && !game.inPort && game.jobs.some(moonDelivery);

/** What Pip asks while she hangs there, waiting for it. */
export const turnCall = 'The brakes are at the back, Captain. Say the word and we turn her round.';

/** The last minutes, once the main engines are off. */
export const berthing = (target: string) => target === 'moon'
  ? 'Main engines off. Junia is taking us in on the small jets. This is the part where I don’t talk.'
  : 'Main engines off, small jets on. Junia has it, and I’m still not talking.';

export function shackletonAdvice(game: Game, place?: PlaceId): ShoreAdvice | undefined {
  if (place && place !== 'jobs' && place !== 'harbour') return;
  const due = moonArrival(game);
  if (!due) return;
  if (place !== 'jobs') {
    const cargo = due.jobs.length === 2 ? 'The machinery and survey team are here.' : 'We have a delivery here.';
    return { text: `${cargo} Let’s collect our ${cr(due.pay)}.`, door: 'jobs' };
  }
  const job = due.jobs[0];
  if (due.jobs.length > 1) {
    const tips = due.jobs.reduce((sum, j) => sum + settlement(game, j).tip, 0);
    return { text: `Choose “Hand over ${together(due.jobs.length)}” to collect ${cr(due.pay)}${tips ? `, including a ${cr(tips)} tip` : ''}.`, pick: job.id };
  }
  const { total, tip } = settlement(game, job);
  const bonus = tip ? `, including a ${cr(tip)} tip` : '';
  return { text: `Choose “Hand over” for “${inShort(job.title)}” to collect ${cr(total)}${bonus}.`, pick: job.id };
}

/** Match the signed assignment. Shackleton can also post a cheaper,
 * similarly named propellant run or a delivery to a ship near Mars. */
export function phobosFreight(game: Game) {
  if (!game.story || game.call?.town !== 'shackleton') return;
  return game.jobs.find(j => j.id === 'first-propellant' && j.from === 'shackleton' && j.to === 'phobos-yard' && !j.recipient);
}

/** Paid at the Moon with an empty hold: the run to Mars, before the captain has to look for it. */
export function marsOffer(game: Game, place: PlaceId | undefined, offers: () => Offer[]): ShoreAdvice | undefined {
  const chapter = game.story?.chapter;
  if ((chapter !== 2 && chapter !== 3) || game.busy || game.call?.town !== 'shackleton' || (place && place !== 'jobs' && place !== 'harbour')) return;
  if (moonArrival(game) || game.tally.visited.includes('phobos-yard') || game.jobs.some(j => j.to === 'phobos-yard') ||
      game.hold.some(l => l.goods === 'propellant' && !l.job)) return;
  const offer = offers().find(o => o.id === 'first-propellant' && !jobHold(game, o));
  // Weeks of fuel and food come before the pay. Without the credits for them she earns nearer by first.
  if (!offer || departureBill(game, 'phobos-yard', 0)?.short) return;
  if (place !== 'jobs') return { text: 'Mars wants propellant, and it’s our kind of money. I’ve found us a contract.', door: 'jobs' };
  return { text: 'Next one is a real crossing: “' + inShort(offer.title) + '”, ' + offer.pods + ' pods to Mars for ' + cr(payOf(game, offer)) + '.', pick: offer.id };
}

export function phobosAdvice(game: Game, place: PlaceId | undefined, fuelKg: number): ShoreAdvice | undefined {
  if (game.busy || (place && place !== 'jobs' && place !== 'harbour')) return;
  const job = phobosFreight(game);
  if (!job) return;
  if (!job.loaded) {
    if (place !== 'jobs') return { text: 'Our propellant is still on the dock. Let’s get it aboard.', door: 'jobs' };
    return { text: 'Choose “Load it”: ' + job.pods + ' pods of propellant, ' + spoken(loadHours(game, job) * HOUR) + '.', pick: job.id };
  }
  const left = Math.ceil(job.days - (game.at - job.taken) / DAY);
  const aboard = job.pods + ' pods aboard, Captain. Phobos Yard is about ' + daysOf(crossingSupplies(game, job.from, job.to).days) + ' away. Let’s settle up and stock the ship.';
  return stockUp(game, place, fuelKg, job.from, job.to, aboard) ?? { course: 'phobos-yard', text: left > 0
    ? 'We’re ready for Phobos Yard, with ' + daysOf(left) + ' left on the contract.'
    : 'We’re out of time for full pay. Check the arrival before you execute.' };
}

/** More owed here than the purse holds: the goods she brought when they cover it, or the one job that pays before it is flown. */
export function debtAdvice(game: Game, place: PlaceId | undefined): ShoreAdvice | undefined {
  const owed = portDues(game);
  if (owed <= game.purse || game.busy || (place && place !== 'jobs' && place !== 'harbour')) return;
  const goods = game.call ? wares(game, game.call.town) : [], pays = goods.reduce((sum, row) => sum + row.pays, 0);
  if (game.purse + pays >= owed) return { text: 'We owe ' + cr(owed) + ' here and have ' + cr(game.purse) + '. Our ' + loadWords(goods) + ' will bring ' + cr(pays) + ', so let’s sell first.', door: 'exchange' };
  const offer = game.call && board(game, game.call.town).find(o => o.advance);
  // Taken already, and the purse is still short: a local run is what is left.
  if (!offer) return;
  const debt = 'We owe ' + cr(owed) + ' here and have ' + cr(game.purse) + '. ';
  if (place !== 'jobs') return { text: debt + 'The shipping office has a job that pays up front.', door: 'jobs' };
  if (jobHold(game, offer)) return { text: debt + 'One job here pays up front, but we’re full. Hand a job back or sell some cargo to make room for it.' };
  return { text: debt + 'Take “' + inShort(offer.title) + '”: ' + cr(offer.advance!) + ' of it is paid now, and that clears us.', pick: offer.id };
}

/** What holds her at a berth that is paid for, with the key that gets her out of it. */
function wayOut(game: Game, place: PlaceId | undefined, hold: string): ShoreAdvice {
  if (runsOf(game).length || game.busy) return { text: hold, skip: true };
  if (game.hull <= LIMP_HULL) return place === 'yard' ? { text: hold, pick: 'repairs' } : { text: hold, door: 'yard' };
  if (game.craft.some(craft => craft.away)) return { text: hold, door: 'aboard', board: 'belt' };
  return { text: hold };
}

/** Fees, wages, fuel and stores for a crossing, in that order. Nothing back means she is ready to go. */
export function stockUp(game: Game, place: PlaceId | undefined, fuelKg: number, from: TownId, to: TownId, lead: string): ShoreAdvice | undefined {
  const name = towns[to].name;
  const trip = crossingSupplies(game, from, to);
  const owed = portDues(game);
  if (owed > game.purse) return debtAdvice(game, place) ?? { text: 'We’re ' + cr(owed - game.purse) + ' short for docking fees and wages. Try a local shuttle run.', local: true };
  const office = (text: string): ShoreAdvice => place === 'harbour' ? { text, pick: 'bill', bound: to } : { text: lead, door: 'harbour' };
  // Fees first: what else holds her in port is told once the berth is settled.
  const hold = game.call?.berthPaid ? castOffHold(game) : undefined;
  if (hold) return wayOut(game, place, hold);
  const bill = departureBill(game, to, fuelKg);
  if (!bill) return;
  if (bill.far) return { text: 'The crossing to ' + name + ' is longer than our stores will last. Check the route before leaving.', course: to };
  if (bill.ready) return;
  if (!bill.short) return office(billWords(game, bill));
  // Not enough for all of it. Pay what can be paid here, and say what is missing.
  if (owed && place !== 'harbour') return { text: lead, door: 'harbour' };
  if (owed) return { text: 'Settle the ' + cr(owed) + ' we owe here first. For fuel and food to ' + name + ' we’re ' + cr(bill.short) + ' short. Try a local shuttle run.', local: true };
  const stores = provisionsQuote(game, from, trip.stores);
  if (daysAboard(game) < trip.minimum && stores.partial) return { text: 'We’re short on provisions. Try a local shuttle run to cover the crossing.', local: true };
  return { text: 'We need more credits for fuel. Try a local shuttle run.', local: true };
}

/** What the one bill covers, in Pip's words. */
export function billWords(game: Game, bill: Bill) {
  const has = (what: BillRow['what']) => bill.rows.some((row) => row.what === what);
  const parts = [has('berth') && 'fees', has('wages') && 'wages', has('fuel') && 'fuel', has('stores') && 'food'].filter((p): p is string => !!p);
  const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0];
  return 'One bill for ' + towns[bill.to].name + ': ' + list + ', ' + cr(bill.total) + '. That leaves us ' + cr(game.purse - bill.total) + '.';
}

/** At the harbour office with a load for somewhere else: the bill, or a ship that is ready to go. */
export function officeAdvice(game: Game, fuelKg: number, to: TownId): ShoreAdvice | undefined {
  if (game.busy || !game.call || game.call.town === to) return;
  return stockUp(game, 'harbour', fuelKg, game.call.town, to, '') ??
    { text: 'Fuel and food for ' + towns[to].name + ' are aboard, Captain. Junia is at the helm.', course: to };
}
