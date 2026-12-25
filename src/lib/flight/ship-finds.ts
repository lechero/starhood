import { partById } from '../fitting/components';
import { learn } from '../fitting/locker';
import { rareDrawings } from '../fitting/recipes';
import { pick, random } from '../world/random';
import type { Fleet } from './ship-dispatch';
import { isOrder, worldOf } from './ship-hauls';
import { logged, withLocker, type Industry } from './ship-industry';

// Where the drawings turn up that no yard sells. There are three places, and
// each goes by a count that the save keeps already, so closing the page and
// opening it again never changes what is found. A captain who knows them all
// finds no more. Every figure is game balance.

type Place = { every: number; count: (fleet: Fleet) => Record<string, number>; words: string };
const total = (done: Record<string, number>, of: (id: string) => boolean = () => true) =>
  Object.entries(done).reduce((sum, [id, n]) => sum + (of(id) ? n : 0), 0);
export const findPlaces = {
  // Raiders keep what they took from better ships.
  salvage: { every: 2, count: ({ hunts }) => ({ '': hunts.done }), words: 'In the hold of a raider' },
  // A station short of material pays with what lies in its safe.
  order: {
    every: 6,
    count: ({ haulage }) => ({ '': total(haulage.done, isOrder) }),
    words: 'With the pay for an order',
  },
  // A world that she flies for again and again gives her a present.
  present: {
    every: 20,
    count: ({ haulage }) =>
      Object.fromEntries(
        [...new Set(Object.keys(haulage.done).map(worldOf))].map((world) => [
          world,
          total(haulage.done, (id) => worldOf(id) === world),
        ]),
      ),
    words: 'A present from a world she flies for',
  },
} satisfies Record<string, Place>;

/** What turned up between two states of the fleet goes into the locker and the log. */
export function settleFinds(before: Fleet, after: Fleet, industry: Industry): Industry {
  let next = industry;
  for (const [id, place] of Object.entries<Place>(findPlaces)) {
    const was = place.count(before);
    for (const [where, now] of Object.entries(place.count(after)))
      for (let n = Math.floor((was[where] ?? 0) / place.every) + 1; n * place.every <= now; n++) {
        const left = rareDrawings().filter((part) => !next.locker.plans.includes(part));
        if (!left.length) return next;
        const part = pick(random(['find', id, where, n].join('/')), left);
        next = logged(withLocker(next, learn(next.locker, part)), `${place.words} · ${partById(part)!.name} drawings`);
      }
  }
  return next;
}
