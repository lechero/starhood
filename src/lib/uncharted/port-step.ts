import { HOUR, DAY, cr, daysOf, type Game, type Offer, type PlaceId } from './types';
import { stow } from './goods';
import { crossingSupplies, daysAboard, portDues } from './harbour';
import type { ShoreAdvice } from './highport';
import { forHere, inShort, loadHours, settlement, suggestedJob, together } from './jobs';
import { debtAdvice, stockUp } from './shakedown';
import { shuttleHold, localRuns } from './shuttle';
import { towns } from './towns';
import { isRock } from './rocks';
import { beltWord, halfway, loadCost, loadWords, runTo, wares, type Load } from './straight-run';
import { sheet } from './upgrades';
import { repairQuote } from './yard';
import { spoken } from './readings';

/** Under this share of her hull the yard's door is lit, and Pip sends her there before the next crossing. */
export const WORN_HULL = 0.6;
/** With less food than this aboard Pip restocks before she looks for the next port. */
export const LOW_STORES = 7;

/** Fewer pods than this are not worth a walk to the exchange. */
const WORTH_LOADING = 4;
export interface PortStep extends ShoreAdvice {
  /** The same step in a few words, for the key on the deck. */
  title: string;
}

/**
 * What a berthed ship needs next, whatever the captain is looking at: paid work first, then what holds her,
 * then the next work, then the next port. It always has an answer, so Pip is never without one. `place` is the
 * counter the captain stands at. There the step is said as what to press, everywhere else as where to go.
 */
export function portStep(game: Game, place: PlaceId | undefined, fuelKg: number, offers: () => Offer[]): PortStep {
  const here = game.call!.town;
  const at = (door: PlaceId, title: string, lead: string, text: string, pick: string): PortStep =>
    place === door ? { title, text, pick } : { title, text: lead, door };
  const local = (title: string, text: string): PortStep => ({ title, text, local: true });

  const brought = forHere(game);
  if (brought.length) {
    const pay = cr(brought.reduce((sum, job) => sum + settlement(game, job).total, 0));
    return at('jobs', 'Collect ' + pay, 'What we carried here is worth ' + pay + ' as soon as we hand it over.',
      'Choose “Hand over' + (brought.length > 1 ? ' ' + together(brought.length) : '') + '” to collect ' + pay + '.', brought[0].id);
  }
  const waiting = game.jobs.find(job => !job.loaded && job.from === here);
  if (waiting) return at('jobs', 'Load ' + inShort(waiting.title), 'Our load for ' + towns[waiting.to].name + ' is still on the dock.',
    'Choose “Load it” for “' + inShort(waiting.title) + '”, ' + spoken(loadHours(game, waiting) * HOUR) + '.', waiting.id);

  const owed = portDues(game);
  // Whoever has filed a rock keeps her parts for it, unless the fees have to come from somewhere.
  const goods = owed > game.purse || !game.deeds.some(deed => isRock(deed.site)) ? wares(game, here) : [];
  if (goods.length) {
    const pays = cr(goods.reduce((sum, row) => sum + row.pays, 0));
    return at('exchange', 'Sell our cargo', 'Our ' + loadWords(goods) + ' will bring ' + pays + ' here. It’s what we brought them for.',
      'Sell our ' + loadWords(goods) + ': ' + pays + ' in all. Every pod lowers the price of the next a little.', goods[0].goods);
  }
  if (owed > game.purse) {
    const debt = debtAdvice(game, place);
    return debt ? { ...debt, title: 'Take a job paid up front' }
      : local('Earn ' + cr(owed - game.purse) + ' to clear departure', 'We’re ' + cr(owed - game.purse) + ' short for docking fees and wages. A local shuttle run will help.');
  }
  const worn = game.hull < sheet(game).hullPoints * WORN_HULL && towns[here].places.includes('yard') ? repairQuote(game, here) : undefined;
  if (worn?.points) return at('yard', 'Mend the hull', 'Our hull is down to ' + game.hull + ' of ' + worn.max + '. Let’s mend it before the next crossing.',
    'Mend her hull: +' + worn.points + ' for ' + cr(worn.cost) + ', ' + spoken(worn.hours * HOUR) + ' on the slip.', 'repairs');

  // The first voyages are the story's. After them our own cargo for the belt is worth a word.
  const trader = !game.story || game.story.chapter >= 3;
  const fill = (load: Load[], to: string, lead: string) => load.reduce((n, row) => n + row.pods, 0) < WORTH_LOADING ? undefined
    : at('exchange', 'Buy cargo for ' + to, lead, 'Load ' + loadWords(load) + ' for ' + to + ', ' + cr(loadCost(load)) + ' in all. That still leaves us fuel and food for the way.', 'runs');

  const job = game.jobs.find(row => row.loaded && row.to !== here);
  if (job) {
    const to = towns[job.to].name;
    // A hold that goes to the belt half empty goes there as slowly and as dear.
    const cargo = trader && towns[here].sells.includes('electronics') && halfway(here, job.to)
      ? fill(runTo(game, here, job.to, fuelKg).load, to, 'We’re bound for ' + to + ' with room to spare, Captain. Goods of our own would sell there.') : undefined;
    if (cargo) return cargo;
    const left = Math.max(0, Math.floor(job.days - (game.at - job.taken) / DAY));
    const stock = stockUp(game, place, fuelKg, here, job.to,
      to + ' is about ' + daysOf(crossingSupplies(game, here, job.to).days) + ' away. Let’s settle up and stock the ship.');
    return stock ? { ...stock, title: 'Stock up for ' + to }
      : { title: 'Plot a course to ' + to, text: 'We’re ready for ' + to + ', with ' + daysOf(left) + ' left on the contract.', course: job.to };
  }

  const best = suggestedJob(game, offers());
  const belt = trader ? beltWord(game, here, fuelKg) : undefined;
  const run = belt?.best && belt[belt.best];
  const next = run && (run.via ?? run.to);
  // Against a run of our own a job counts with the goods that still fit beside it, for every day it takes.
  const jobADay = () => best && best.quote.leaves > 0
    ? (best.quote.leaves + runTo(best.job.pods ? { ...game, hold: stow(game.hold, 'food', best.job.pods, 0, best.job.id) } : game, here, best.job.to, fuelKg).made) / (best.quote.days + 1) : 0;
  if (belt && run && next && jobADay() < run.aDay) {
    const { name, worldName } = towns[next];
    return fill(run.load, name, belt.text)
      ?? { title: 'Stock up for ' + name, ...(stockUp(game, place, fuelKg, here, next, 'Our cargo for ' + worldName + ' is aboard. Let’s settle up and stock the ship.')
        ?? { title: 'Plot a course to ' + name, text: belt.text, course: next, bound: next }) };
  }
  if (best && best.quote.leaves > 0) {
    const name = '“' + inShort(best.job.title) + '”', net = cr(best.quote.leaves);
    return at('jobs', 'Find the next job', 'We’ve room for work, Captain. ' + name + ' leaves us about ' + net + '.',
      name + ' leaves us about ' + net + ' after fuel, food and wages. It’s the best on the board.', best.job.id);
  }
  if (owed) return at('harbour', 'Settle up · ' + cr(owed), 'We owe ' + cr(owed) + ' here before we can cast off.',
    'Pay the ' + cr(owed) + ' here and nothing holds us.', 'bill');
  const food = Math.floor(daysAboard(game));
  if (food < LOW_STORES && game.purse > 0) return at('harbour', 'Restock the lockers', 'We have ' + daysOf(food) + ' of food left. Let’s restock before the next crossing.',
    'We have ' + daysOf(food) + ' of food left. Fill up before the next crossing.', 'stores');
  if (!shuttleHold(game) && localRuns(game).length) return local('Fly a local run', belt ? belt.text + ' A local shuttle run does pay.' : 'No freight pays its way from here today. A local shuttle run does.');
  return { title: 'Choose where to go', text: belt?.text ?? 'We’re done here, Captain. Pick the next port and I’ll check the tanks.', door: 'aboard', board: 'navigation' };
}
