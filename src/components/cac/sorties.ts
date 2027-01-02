import type { DeckFlight } from '~/engine/deck-board';
import { brief, refusal, type Sortie } from '~/engine/deck-orders';
import type { CacDesk } from './desk';

/** What a flight from the deck would be sent out to do, from what is marked on
 * the plot and the mission on the desk: after a hostile, or to guard a ship of
 * ours. With nothing marked there is nothing to send her after. */
export function sortieOf(desk: CacDesk): { order: Sortie; words: string; whom: string; blocked: string } | undefined {
  const track = desk.track();
  if (!track) return;
  const kind = desk.mission();
  const order: Sortie = !track.friendly
    ? { kind: 'Attack', target: track.id }
    : {
        kind: kind === 'Attack' ? 'Defend' : kind,
        target: track.kind === 'Ship' ? track.id : desk.air().carrier.id,
        priority: desk.priority(),
      };
  const words = { Attack: 'Attack', Defend: 'Guard', Patrol: 'Patrol' }[order.kind];
  return { order, words, whom: desk.nameOf(order.target), blocked: refusal(desk.game(), order) };
}

/** Send a flight up, at once or as soon as her crews let go of her, and with an order if there is one. */
export function sendOut(desk: CacDesk, flight: DeckFlight, early: boolean, order?: Sortie) {
  const first = desk.controls().deploy('eagles', false, flight.squadron, { flight: flight.flight, early });
  if (!first) return false;
  desk.controls().onDeck((deck, game) => {
    const units = deck.flight(flight).flatMap((slot) => slot.unit ?? []);
    if (order && !brief(game, units, order)) desk.say(flight.name + ' is away, but ' + game.commands.warning);
  });
  desk.choose(flight.id);
  return true;
}
