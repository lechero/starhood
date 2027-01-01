import type { DeckFrame } from '~/components/ship/deck-frame';
import type { Ui } from './play';

/** One step back, and the same one for Escape, the back arrow and the ship's key: a ring folds into the fan it came
 * out of, and a board or a counter into the ring, the street or the deck it was opened from. False with nothing to leave. */
export function useBack(deck: () => DeckFrame, ui: () => Ui) {
  const fan = () => { if (!deck().fan.open()) deck().fan.toggle(); };
  return () => {
    if (ui().ashore()) {
      // What lies over the town goes first: the view tools, then the settings.
      if (deck().camera.open()) deck().camera.toggle();
      else if (ui().board() === 'settings') ui().setBoard(undefined);
      else if (ui().place() === 'lounge' && ui().guest()) {
        ui().setSaid('');
        ui().setGuest(undefined);
      } else if (ui().place()) ui().leaveRoom();
      else if (ui().ring()) ui().setRing(undefined);
      else if (ui().decks() || ui().street()) ui().setDecks();
      else ui().goAboard();
      return true;
    }
    if (ui().ring() && deck().fan.open()) ui().setRing(undefined);
    // The places to fly to are a ring as well. Asked for from the course itself, they lead back to that.
    else if (deck().picking()) {
      if (ui().overCourse()) deck().change('course');
      else {
        deck().change();
        fan();
      }
    } else if (ui().board()) ui().leaveDesk();
    else return false;
    return true;
  };
}
