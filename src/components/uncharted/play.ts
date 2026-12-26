import { createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { advanceStory } from '~/lib/uncharted/story';
import type { Did, Game, PlaceId } from '~/lib/uncharted/types';

// What the frame's own pieces share: which board is open, whether the
// captain is ashore and where, and the last thing somebody said.
export type BoardId = 'port' | 'ship' | 'jobs' | 'crew' | 'ledger' | 'story';

export function createUi() {
  const [board, setBoard] = createSignal<BoardId>();
  const [ashore, setAshore] = createSignal(false);
  const [place, setPlace] = createSignal<PlaceId>();
  const [said, setSaid] = createSignal('');
  return {
    board,
    setBoard,
    toggle: (next: BoardId) => setBoard((now) => (now === next ? undefined : next)),
    ashore,
    setAshore,
    place,
    setPlace,
    said,
    setSaid,
  };
}
export type Ui = ReturnType<typeof createUi>;

/** The game as the deck last read it, and the one way to change it. */
export function usePlay(deck: () => DeckFrame, ui: () => Ui) {
  const game = () => deck().played() as Game;
  /** Make a move. What was said of it is kept for the room to show. True when it was made. */
  let lastSaid = '';
  function act(move: (game: Game) => Did, quiet = false) {
    let said: string | undefined;
    let made = false;
    deck().play((state) => {
      const d = move(state as Game);
      if ('no' in d) {
        said = d.no;
        return state;
      }
      said = d.say;
      made = true;
      // A move can be the very thing the story waited for.
      return advanceStory(d.game);
    });
    lastSaid = said ?? '';
    if (!quiet || !made) ui().setSaid(lastSaid);
    return made;
  }
  /** Change the game with no word about it. */
  const change = (move: (game: Game) => Game) => deck().play((state) => advanceStory(move(state as Game)));
  const now = () => deck().status().state.elapsed;
  const fuel = () => deck().status().liveFuel;
  /** What the last move said, at once: the signal it is kept in is read a beat later. */
  const last = () => lastSaid;
  return { game, act, change, now, fuel, ui, last };
}
export const day = (seconds: number) => 'Day ' + (Math.floor(seconds / 86_400) + 1);
export const tonnes = (kg: number) => (kg / 1000).toFixed(1) + ' t';
