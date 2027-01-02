import type { Wing } from '../lib/flight/aurora/grid';
import { DeckCraft, landSpeed } from './aurora/live-sortie';
import type { Craft } from './aurora/sortie';
import { laneStagger, organisation, wingPlan, type Seat, type Squadron } from './aurora/squadrons';
import type { Capital } from './capitals';

/** What one carrier brings to her flight deck: who is aboard, where they leave
 * and where they come down. AdmiralDeck does the rest in the same way for each
 * of them, and `deckBoard` reads the times off `recovery`. */
export interface DeckGear {
  plan: { squadrons: Squadron[]; seats: Seat[] };
  /** What stands in this seat. */
  model: (seat: Seat) => Wing | Capital;
  rig: (craft: Craft, side: number, second: boolean, outbound: boolean, delay?: number, seat?: Seat) => DeckCraft;
  /** The sides with a Petrel on the shuttle apron. Without any she has no apron to land on. */
  petrels: readonly number[];
  /** Crews of each bay that make craft ready again. */
  crews: number;
  /** Seconds after the first tube that this lane fires. */
  stagger: (lane: number) => number;
  /** How fast a fighter comes down the last leg, from the gate to where she stops, in m/s. */
  land: number;
  /** Seconds, read off the battle itself and held to it by a test: to lose the
   * speed of the way home, from the stack to below, and how soon the next one
   * follows on the same line. `lines` is how many come down side by side. */
  recovery: { turn: number; lines: number; lift: number; liftNext: number; apron: number; apronNext: number };
}

/** Aurora: four tubes, two lifts, and the shuttle apron when that is not enough. */
export const auroraGear = (wing: Wing): DeckGear => ({
  plan: wingPlan(wing),
  model: () => wing,
  rig: (craft, side, second, outbound, delay, seat) =>
    new DeckCraft(craft, side, second, wing, outbound, undefined, delay, seat),
  petrels: [-1, 1],
  // One bay takes on a whole flight at once: two flights, one from each bay's
  // doors, and a third one waits. See TurnRound.
  crews: organisation.flight,
  stagger: (lane) => lane * laneStagger,
  land: landSpeed,
  recovery: { turn: 5, lines: 2, lift: 21, liftNext: 10.5, apron: 23, apronNext: 15.5 },
});
