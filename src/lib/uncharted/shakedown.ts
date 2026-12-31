import type { Phase } from '../flight/simulation';
import { castOffHold } from './game';
import { berthFee, crossingSupplies, daysAboard, fuelQuote, portDues, provisionsQuote } from './harbour';
import type { ShoreAdvice } from './highport';
import { loadHours, settlement } from './jobs';
import { moonDelivery } from './story-script';
import { towns } from './towns';
import { DAY, cr, daysOf, type Game, type PlaceId, type TownId } from './types';

/** Ship and shore share the live manifest. A captain's consignment stays aboard. */
export function moonArrival(game: Game) {
  if (!game.story || game.call?.town !== 'shackleton' || game.busy) return;
  const jobs = game.jobs.filter(moonDelivery);
  if (!jobs.length) return;
  const pay = jobs.reduce((sum, j) => sum + settlement(game, j).total, 0);
  return { jobs, pay };
}

export function moonFlight(game: Game, phase: Phase, station?: string) {
  if (game.story?.chapter !== 2 || game.inPort || !game.jobs.some(moonDelivery)) return;
  const berth = station ?? 'Shackleton Port';
  if (phase === 'braking') return `Braking for ${berth}. Junia will dock us automatically. I’ll have the manifest ready.`;
  if (phase === 'flipping') return 'We’re turning the engines toward the Moon, ready to slow down.';
  if (phase === 'accelerating' || phase === 'coasting') return `We’re bound for ${berth}. Watch the approach or let Junia fly us in.`;
}

export function shackletonAdvice(game: Game, place?: PlaceId): ShoreAdvice | undefined {
  if (place && place !== 'jobs' && place !== 'harbour') return;
  const due = moonArrival(game);
  if (!due) return;
  if (place !== 'jobs') {
    const cargo = due.jobs.length === 2 ? 'The machinery and survey team are here.' : 'We have a delivery here.';
    return { text: `${cargo} Let’s collect ${cr(due.pay)} at the Job board.`, door: 'jobs' };
  }
  const job = due.jobs[0];
  const { total, tip } = settlement(game, job);
  const bonus = tip ? `, including a ${cr(tip)} tip` : '';
  return { text: `Choose “Hand over” for “${job.title}” to collect ${cr(total)}${bonus}.`, pick: job.id };
}

/** Match the signed assignment. Shackleton can also post a cheaper,
 * similarly named propellant run or a delivery to a ship near Mars. */
export function phobosFreight(game: Game) {
  if (!game.story || game.call?.town !== 'shackleton') return;
  return game.jobs.find(j => j.id === 'first-propellant' && j.from === 'shackleton' && j.to === 'phobos-yard' && !j.recipient);
}

export function phobosAdvice(game: Game, place: PlaceId | undefined, fuelKg: number): ShoreAdvice | undefined {
  if (game.busy || (place && place !== 'jobs' && place !== 'harbour')) return;
  const job = phobosFreight(game);
  if (!job) return;
  if (!job.loaded) {
    if (place !== 'jobs') return { text: 'Our propellant is still on the dock. Let’s collect it at the Job board.', door: 'jobs' };
    return { text: 'Choose “Load it” for ' + job.pods + ' pods of propellant (' + loadHours(game, job) + ' h), then “Skip ahead”.', pick: job.id };
  }
  const left = Math.ceil(job.days - (game.at - job.taken) / DAY);
  const aboard = job.pods + ' pods aboard, Captain. Phobos Yard is about ' + daysOf(crossingSupplies(game, job.from, job.to).days) + ' away. Let’s settle up and stock the ship.';
  return stockUp(game, place, fuelKg, job.from, job.to, aboard) ?? { text: 'Back aboard, open Navigation for Phobos Yard. ' + (left > 0
    ? 'Check the arrival against our deadline. We have ' + daysOf(left) + ' left.'
    : 'We’re out of time for full pay. Check the arrival before you execute.') };
}

/** Fees, wages, fuel and stores for a crossing, in that order. Nothing back means she is ready to go. */
export function stockUp(game: Game, place: PlaceId | undefined, fuelKg: number, from: TownId, to: TownId, lead: string): ShoreAdvice | undefined {
  const name = towns[to].name;
  const trip = crossingSupplies(game, from, to);
  const owed = portDues(game);
  if (owed > game.purse) return { text: 'We’re ' + cr(owed - game.purse) + ' short for docking fees and wages. Try a local shuttle run.' };
  const office = (text: string): ShoreAdvice => place === 'harbour' ? { text } : { text, door: 'harbour' };
  if (!game.call?.berthPaid) {
    const fee = cr(berthFee(game, from));
    return office(place === 'harbour' ? 'Pay ' + fee + ' in docking fees first. Then we’ll check wages, fuel and provisions for ' + name + '.' : lead);
  }
  const hold = castOffHold(game);
  if (hold) return { text: hold };
  if (owed) return office('Choose “Crew wages” to pay the ' + cr(owed) + ' we owe before the crossing.');
  const tanks = fuelQuote(game, from, fuelKg);
  const stores = provisionsQuote(game, from, trip.stores);
  if (trip.days > stores.limit) return { text: 'The crossing to ' + name + ' is longer than our stores will last. Check the route before leaving.' };
  if (fuelKg < trip.fuelKg && fuelKg + tanks.kg < trip.fuelKg) return { text: 'We need more credits for fuel. Check Shuttles for a local run.' };
  if (!tanks.full && !tanks.partial && !stores.partial && tanks.cost + stores.cost <= game.purse) {
    return office('“Fill the tanks” costs ' + cr(tanks.cost) + '. That gives us a fuel reserve and leaves enough for provisions.');
  }
  if (fuelKg < trip.fuelKg) return office('We need at least ' + (Math.ceil((trip.fuelKg - fuelKg) / 100) / 10) + ' t more fuel for ' + name + '.');
  if (daysAboard(game) < trip.minimum) {
    if (stores.partial) return { text: 'We’re short on provisions. Try a local shuttle run to cover the crossing.' };
    return office('Under Provisions, choose “' + name + '”. ' + cr(stores.cost) + ' puts ' + daysOf(trip.stores) + ' of food aboard.');
  }
}
