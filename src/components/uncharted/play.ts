import { createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { stoodIn } from '~/lib/uncharted/game';
import { buyFuel } from '~/lib/uncharted/harbour';
import { seePrices } from '~/lib/uncharted/goods';
import { advanceStory } from '~/lib/uncharted/story';
import type { WindowChoice } from '~/lib/uncharted/job-route';
import type { Skip } from '~/lib/uncharted/port-clock';
import { placeIds, type Did, type Game, type PlaceId, type TownId } from '~/lib/uncharted/types';

/** Number keys, story orders and street buttons must all record the same visit. */
export function stepInside(game: Game, door: PlaceId) {
  return stoodIn(door === 'exchange' && game.call ? seePrices(game, game.call.town) : game, door);
}

// What the frame's own pieces share: which board is open, whether the
// captain is ashore and where, and the last thing somebody said.
export type BoardId = 'port' | 'navigation' | 'earn' | 'ship' | 'jobs' | 'crew' | 'ledger' | 'story' | 'settings';

// A reload in the middle of a call ashore comes back to the same room: the
// tab remembers where the captain stood. What was bought is in the save.
const ASHORE_KEY = 'starhood:uncharted:ashore';
interface DeckView { key: string; floor: number }
type DispatchView = 'dispatch' | 'activity';
function stood(): { ashore: boolean; place?: PlaceId; decks?: DeckView; dispatch?: DispatchView } {
  try {
    const kept = sessionStorage.getItem(ASHORE_KEY);
    if (kept === null) return { ashore: false };
    // Older tabs remember only the room. Keep that first and append the
    // station and lift selection only while using its deck plan.
    const [room, key, floor, desk] = kept.split('|');
    return {
      ashore: true, place: placeIds.find((id) => id === room), decks: key ? { key, floor: Number(floor) } : undefined,
      dispatch: desk === 'dispatch' || desk === 'activity' ? desk : undefined,
    };
  } catch {
    return { ashore: false };
  }
}

export function createUi() {
  const first = stood();
  // Only a date to compare on the next visit. Never part of flight orders or the save.
  let choice: WindowChoice | undefined;
  const [board, setBoard] = createSignal<BoardId>();
  const [selected, watch] = createSignal<number>();
  const [posting, setPosting] = createSignal<string>();
  const [ashore, showAshore] = createSignal(first.ashore);
  const [place, showPlace] = createSignal<PlaceId | undefined>(first.place);
  const [decks, showDecks] = createSignal(first.decks);
  const [dispatch, showDispatch] = createSignal(first.dispatch);
  const [said, setSaid] = createSignal('');
  const [skip, setSkip] = createSignal<Skip>();
  const [shuttlePaused, pauseShuttle] = createSignal(false);
  // Reads lag writes, so what is kept is told apart from what is shown.
  const now = { ...first };
  const keep = () => {
    try {
      if (!now.ashore) return sessionStorage.removeItem(ASHORE_KEY);
      const where = now.decks ? '|' + now.decks.key + '|' + now.decks.floor : now.dispatch ? '||' : '';
      sessionStorage.setItem(ASHORE_KEY, (now.place ?? 'town') + where + (now.dispatch ? '|' + now.dispatch : ''));
    } catch {
      // No storage for the tab: a reload goes back aboard, and nothing is lost.
    }
  };
  // The browser's Back button steps out of a room, then out of the town. Each
  // step ashore is an entry on its trail, laid over whatever the deck keeps there.
  const want = () => (now.ashore ? (now.place ? 2 : 1) + (now.dispatch ? 1 : 0) : 0);
  const stepAt = () => (typeof history === 'undefined' ? 0 : ((history.state?.unchartedStep as number | undefined) ?? 0));
  let depth = stepAt();
  let queued = false;
  function settle() {
    queued = false;
    if (typeof history === 'undefined') return;
    const to = want();
    for (let step = depth + 1; step <= to; step++) history.pushState({ ...history.state, unchartedStep: step }, '');
    if (to < depth) history.go(to - depth);
    depth = to;
  }
  // Going ashore and into a room is often two calls in a row: settle once, after both.
  const later = () => {
    keep();
    if (queued) return;
    queued = true;
    queueMicrotask(settle);
  };
  onSettled(() => {
    const pop = () => {
      const at = stepAt();
      // Our own step back landing, or an entry that is not ours.
      if (at === depth) return;
      depth = at;
      if (at >= want()) return;
      if (now.dispatch) showDispatch((now.dispatch = undefined));
      if (at < 2 && now.place) showPlace((now.place = undefined));
      if (at < 1 && now.ashore) {
        showAshore((now.ashore = false));
        showDecks((now.decks = undefined));
      }
      keep();
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  });
  const setAshore = (on: boolean) => {
    now.ashore = on;
    if (!on) {
      showDispatch((now.dispatch = undefined));
      showPlace((now.place = undefined));
      showDecks((now.decks = undefined));
    }
    later();
    showAshore(on);
  };
  const setPlace = (next?: PlaceId) => {
    if (next !== 'jobs') setPosting(undefined);
    now.place = next;
    later();
    showPlace(next);
  };
  return {
    board,
    skip,
    setSkip,
    shuttlePaused,
    pauseShuttle,
    selected,
    watching: () => selected() !== undefined,
    watch,
    posting,
    setPosting,
    routeChoice: () => choice,
    rememberWindow: (next?: WindowChoice) => { choice = next; },
    setBoard,
    toggle: (next: BoardId) => setBoard((now) => (now === next ? undefined : next)),
    ashore,
    setAshore,
    dispatch,
    setDispatch: (tab?: DispatchView) => {
      now.dispatch = tab;
      showDispatch(tab);
      later();
    },
    place,
    setPlace,
    decks,
    setDecks: (next?: DeckView) => {
      showDecks((now.decks = next));
      keep();
    },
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
  /** Book the payment and the actual tank reading in the same save, whether
   * the hose comes from the harbour office or through another ship. */
  function takeFuel(town: TownId, kg: number) {
    const before = fuel();
    let delivery: { kg: number; cost: number } | undefined;
    act((g) => {
      const offered = buyFuel(g, town, kg);
      if ('no' in offered) return offered;
      const taken = deck().bunker(kg);
      if (!taken) return { no: 'The fuel line is closed.' };
      const paid = taken === kg ? offered : buyFuel(g, town, taken);
      if ('no' in paid) return paid;
      delivery = { kg: taken, cost: g.purse - paid.game.purse };
      return { ...paid, game: { ...paid.game, fuel: Math.round(before + taken) } };
    });
    return delivery;
  }
  return { game, act, change, now, fuel, ui, last, takeFuel };
}
export const day = (seconds: number) => 'Day ' + (Math.floor(seconds / 86_400) + 1);
export const tonnes = (kg: number) => (kg / 1000).toFixed(1) + ' t';
