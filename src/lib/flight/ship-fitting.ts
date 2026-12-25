import { partById, upgrades } from '../fitting/components';
import type { Loadout } from '../fitting/hardpoints';
import { learn, stow, type Ship } from '../fitting/locker';
import { atLeast, forSale, planPrice, priceOf, terms, yardIssue, type Place } from '../fitting/recipes';
import { account, recordEntry } from './ship-economy';
import type { Books } from './ship-estate';
import { quoteFit, startFit, storeSize, storeTaken, withLocker } from './ship-industry';
import type { Mining } from './ship-mining';

// What a yard sells and does for the voyage: parts, drawings, software and
// the work of fitting them. The same books back mean the order did not stand.
const upgrade = (id: string) => upgrades.find((u) => u.id === id);
const short = (books: Books, mining: Mining, price: number) => {
  const missing = price - account(books.fleet, mining).balance;
  return missing > 0 ? 'Short of ' + missing.toLocaleString('en-US') + ' cr' : undefined;
};
function pay(books: Books, price: number, text: string): Books {
  if (!price) return books;
  const { exchange } = books.fleet;
  const next = { ...exchange, spent: exchange.spent + price };
  return {
    ...books,
    fleet: { ...books.fleet, exchange: recordEntry(next, { kind: 'Upgrade', text, change: -price }) },
  };
}

/** Why a yard here does not sell a finished part. Any dock has the small ones. */
export function buyPartIssue(books: Books, mining: Mining, id: string, place: Place): string | undefined {
  const part = partById(id);
  if (!part || !forSale(id)) return 'Not for sale';
  if (!atLeast(place, 'dock')) return 'Dock to buy parts';
  const issue =
    part.size === 'XS' || part.size === 'S'
      ? ''
      : yardIssue(part, place) || (atLeast(place, 'yard') ? '' : 'Dock at a shipyard');
  if (issue) return issue;
  if (storeTaken(books.industry) + terms[part.size].slots > storeSize(books.industry))
    return 'No room in the parts store';
  return short(books, mining, priceOf(id));
}
export function buyPart(books: Books, mining: Mining, id: string, place: Place): Books | undefined {
  if (buyPartIssue(books, mining, id, place)) return;
  const paid = pay(books, priceOf(id), partById(id)!.name + ' bought');
  return { ...paid, industry: withLocker(paid.industry, stow(paid.industry.locker, id)) };
}

/** Software costs what a small part does. It has no drawings and nothing to make. */
export const SOFTWARE = 2400;
export const lessonPrice = (id: string) => (upgrade(id) ? SOFTWARE : planPrice(id));
/** Why the drawings of a part, or a piece of software, cannot be bought here. */
export function learnIssue(books: Books, mining: Mining, id: string, place: Place): string | undefined {
  if (!upgrade(id) && !forSale(id)) return 'Not for sale';
  if (books.industry.locker.plans.includes(id)) return 'Aboard already';
  if (!atLeast(place, 'yard')) return 'Dock at a shipyard';
  return short(books, mining, lessonPrice(id));
}
export function buyLesson(books: Books, mining: Mining, id: string, place: Place): Books | undefined {
  if (learnIssue(books, mining, id, place)) return;
  const name = upgrade(id)?.name ?? partById(id)!.name + ' drawings';
  const paid = pay(books, lessonPrice(id), name + ' bought');
  return { ...paid, industry: withLocker(paid.industry, learn(paid.industry.locker, id)) };
}

/** Why a new fit cannot go ahead, with the fee counted. */
export const fitIssue = (books: Books, mining: Mining, ship: Ship, to: Loadout, place: Place) => {
  const { issue, fee } = quoteFit(books.industry, ship, to, place);
  return issue || short(books, mining, fee);
};
export function orderFit(books: Books, mining: Mining, ship: Ship, to: Loadout, place: Place): Books | undefined {
  if (fitIssue(books, mining, ship, to, place)) return;
  const { fee } = quoteFit(books.industry, ship, to, place);
  const industry = startFit(books.industry, ship, to, place);
  return industry === books.industry ? undefined : { ...pay(books, fee, ship.frame.name + ' refitted'), industry };
}
