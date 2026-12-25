// What a shipyard does for the captain: it sells parts and buys them back, and
// its gang puts them on the captain's own ship. The yards sell to people they
// deal with. Weapons of war go only to people they trust, and what launches
// comes from the navies' own yards alone.
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { partById, type Component } from '../fitting/components';
import type { Loadout } from '../fitting/hardpoints';
import { STORE, handled, refit, refitIssue, stow, storeUsed } from '../fitting/locker';
import { fittingFee, fittingHours, forSale, priceOf, resaleOf, terms, yardIssue, type Place } from '../fitting/recipes';
import { addLog, type Career } from './career';
import { FACTIONS, type FactionId, standingTier } from './factions';
import { hasYard } from './fleet';
import { LENT_NAME } from './lent-identity';
import { PORTS, type PortId } from './ports';
import { fittedTo, fittingShip, lockerOf } from './refits';

/** Who runs the yard at a port: the port's owner. */
export const yardOwner = (port: PortId): FactionId | null => (hasYard(port) ? PORTS[port].owner : null);

const NAVY_YARDS: readonly PortId[] = ['highport', 'phobos-yard'];
const placeAt = (port: PortId): Place => (NAVY_YARDS.includes(port) ? 'navy' : hasYard(port) ? 'yard' : 'dock');
const launches = (part: Component) => part.effect.kind === 'launcher';
/** Sold only to a captain the yard's owner trusts. */
export const needsTrust = (part: Component) => launches(part) || part.family === 'mac' || part.family === 'sensor';

/** Why no yard can do anything for the captain's ship now, or ''. */
export function yardHold(career: Career): string {
  if (career.loan) return `${LENT_NAME} is the navy's ship: the yards refit your own.`;
  const port = career.ships[0].dockedAt;
  if (!port) return 'Dock at a shipyard first.';
  const owner = yardOwner(port);
  if (!owner) return `${PORTS[port].name} has no shipyard.`;
  const tier = standingTier(career.standing[owner]);
  return tier === 'Hostile' || tier === 'Wary' ? `${FACTIONS[owner].name} will not work on your ship.` : '';
}

/** Why the captain cannot buy a part here now, or ''. */
export function cannotBuy(career: Career, id: string): string {
  const hold = yardHold(career);
  if (hold) return hold;
  const part = partById(id);
  if (!part || !forSale(id)) return 'No yard sells these.';
  const port = career.ships[0].dockedAt!;
  const place = placeAt(port);
  if (launches(part) && place !== 'navy') return `${PORTS[port].name} does not sell these. The navy yards do.`;
  const size = yardIssue(part, place);
  if (size) return size;
  const owner = yardOwner(port)!;
  if (needsTrust(part) && standingTier(career.standing[owner]) === 'Neutral')
    return `${FACTIONS[owner].name} wants Trusted standing first.`;
  if (storeUsed(lockerOf(career).parts) + terms[part.size].slots > STORE) return 'No room in the store.';
  return career.credits < priceOf(id) ? 'Not enough credits.' : '';
}

/** Why the captain cannot sell a part here now, or ''. */
export const cannotSell = (career: Career, id: string): string =>
  yardHold(career) || (lockerOf(career).parts[id] ? (forSale(id) ? '' : 'No yard buys these.') : 'None in store.');

/** What a new fit for the captain's own ship would take, and why it cannot be done. */
export function quoteWork(career: Career, to: Loadout) {
  const own = career.ships[0];
  const ship = fittingShip(own);
  const parts = handled(ship, fittedTo(career), to);
  const fee = fittingFee(parts);
  const issue =
    yardHold(career) ||
    (career.yard ? 'The gang is still at work on her.' : '') ||
    refitIssue(ship, lockerOf(career), to) ||
    parts.map((id) => yardIssue(partById(id)!, placeAt(own.dockedAt!))).find(Boolean) ||
    (parts.length ? '' : 'Nothing to change.') ||
    (career.credits < fee ? 'Not enough credits.' : '');
  return { issue, hours: fittingHours(parts), fee };
}

const money = (n: number) => `${n.toLocaleString('en-US')} cr`;
type Done = { career: Career; message: string };
const write = (career: Career, message: string): Done => ({
  career: addLog(career, career.clock.jd, message),
  message,
});

export function buyPart(career: Career, id: string): Done {
  const issue = cannotBuy(career, id);
  if (issue) return { career, message: issue };
  const price = priceOf(id);
  return write(
    { ...career, credits: career.credits - price, locker: stow(lockerOf(career), id) },
    `${partById(id)!.name} bought at ${PORTS[career.ships[0].dockedAt!].name}. −${money(price)}.`,
  );
}

export function sellPart(career: Career, id: string): Done {
  const issue = cannotSell(career, id);
  if (issue) return { career, message: issue };
  const price = resaleOf(id);
  return write(
    { ...career, credits: career.credits + price, locker: stow(lockerOf(career), id, -1) },
    `${partById(id)!.name} sold at ${PORTS[career.ships[0].dockedAt!].name}. +${money(price)}.`,
  );
}

/** Hand the captain's ship to the gang. The parts wait in store until the work is done. */
export function startWork(career: Career, to: Loadout): Done {
  const { issue, hours, fee } = quoteWork(career, to);
  if (issue) return { career, message: issue };
  const own = career.ships[0];
  return write(
    {
      ...career,
      credits: career.credits - fee,
      yard: { port: own.dockedAt!, to, done: career.clock.jd + hours / 24 },
    },
    `${own.name} is in hand at ${PORTS[own.dockedAt!].name} for ${hours} h.${fee ? ` −${money(fee)}.` : ''}`,
  );
}

/** Send the gang away. Nothing on her was changed, and the fee is spent. */
export function stopWork(career: Career): Done {
  const { yard, ...idle } = career;
  return yard ? write(idle, 'Yard work stopped. Nothing was changed.') : { career, message: 'No work in hand.' };
}

/** A tenth of a second, in days: the page asks at the very moment the work is done. */
const TICK = 1e-6;
/** Finish the gang's work when its time has come. A captain who sails first leaves without it. */
export function settleWork(career: Career): Career {
  const { yard, ...idle } = career;
  if (!yard) return career;
  const own = career.ships[0];
  const trip = career.trade?.fleet[0]?.trip;
  const due = career.clock.jd >= yard.done - TICK;
  const sailed = trip ? career.trade!.epoch + trip.at / DAY < yard.done : own.dockedAt !== yard.port && !due;
  if (sailed)
    return addLog(
      idle,
      career.clock.jd,
      `${own.name} left ${PORTS[yard.port].name} before the gang was done. Nothing on her was changed.`,
    );
  if (!due) return career;
  const ship = fittingShip(own);
  const issue = refitIssue(ship, lockerOf(career), yard.to);
  if (issue) return addLog(idle, yard.done, `Yard work stopped. ${issue}`);
  return addLog(
    { ...idle, locker: refit(ship, lockerOf(career), yard.to) },
    yard.done,
    `${own.name} is ready at ${PORTS[yard.port].name}, with her new parts on.`,
  );
}
