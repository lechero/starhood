import { createContext, createEffect, useContext } from 'solid-js';

// What is up on the deck, said on the deck itself. Much of her makes room for
// something else: the zoom rail for the port clock, the chart's names for a
// card, the corner for the strip that reads the leg. The sheets used to ask
// for it with `.sd:has(.am-leg) .sb-hud`, and that is dear. A browser keeps
// one list for every `:has()` on the page. Whenever something that any of them
// asks about comes or goes, it styles all that lies under an element that was
// asked, and the deck is the one over everything.
//
// So whoever draws such a part says its word, and the sheets read it as
// `.sd[data-has-leg] .sb-hud`. Each word is an attribute of its own: the
// browser then looks only at the rules that name it. `deck-words.test.ts`
// keeps the two sides together and the old way out.

/** A word, and the part that is up while the deck has it. */
export const deckWords = {
  // The deck's own
  home: 'the key back to the flagship',
  back: 'the key on the zoom rail that leads back',
  stop: 'the zoom rail at a stop that holds',
  leg: 'the strip that reads the leg she flies',
  track: 'the line with the orders in hand',
  section: 'a section of Aurora’s command',
  aiming: 'that command, pointing on the chart',
  pick: 'the card of a ship or a place that was picked',
  intercept: 'a key on that card to go after her',
  pin: 'the contact that is pinned',
  look: 'the bar to look from one place to another',
  picker: 'the list of ships in the orbit on the chart',
  courier: 'a courier job on offer',
  'courier-open': 'that offer, read in full',
  console: 'the course controls, open',
  places: 'Aurora’s list of places to fly to, open',
  vectors: 'the key to the flight dynamics',
  thrust: 'the reading of a burn',
  'speed-fan': 'the clock with a fan of speeds',
  // A battle, and orders on the local grid
  orders: 'the fleet’s orders, open',
  command: 'the orders on the grid',
  'command-aim': 'an order on the grid that wants a place',
  'command-group': 'ships on the grid taken together',
  drawer: 'a drawer of the battle',
  tools: 'the view tools of the battle',
  result: 'the end of a battle',
  // A game of her own on the deck
  star: 'the sign of the game over the way out',
  boot: 'the first page, before the deck stands',
  intro: 'the first page of the story',
  page: 'a page or a question that holds the game',
  bar: 'the keys for the view and the settings, aboard and ashore',
  dock: 'her keys and shortcuts, aboard',
  first: 'the first chapter, with less on the deck',
  advice: 'Pip’s advice, in full',
  'skip-advice': 'that advice, with a key to let time go by',
  'skip-belt': 'the same key on the Belt board',
  berthed: 'the fan with the berth round it',
  wide: 'the inner ring of that fan, drawn as the large one',
  'port-clock': 'the port’s clock on the deck itself, not in a town',
  'skip-key': 'that clock, with something to skip to',
  'skip-view': 'the orbit, while hours go by',
  filmed: 'a scene that plays over her',
  course: 'her own course controls',
  'helm-approach': 'the approach, drawn up at the helm',
  board: 'one of her boards',
  own: 'a desk of her own ship, wider than a board',
  settings: 'the settings',
  watch: 'a shuttle that is watched',
  town: 'a town, or the bridge of another ship',
  panel: 'a town with its counters',
  hub: 'the ring of a station',
  'shore-pip': 'Pip ashore, in full',
  'port-desk': 'a desk over a counter',
  raid: 'a raider alongside or astern',
  'raid-watch': 'the watch on one astern',
  'far-card': 'the card of something past the last planet',
} as const;
export type DeckWord = keyof typeof deckWords;

/** Keeps the words on the deck. A word stays for as long as anybody says it. */
export function createDeckWords(deck: () => Element | undefined) {
  const said = new Map<DeckWord, number>();
  const count = (word: DeckWord, by: 1 | -1) => {
    const now = (said.get(word) ?? 0) + by;
    said.set(word, now);
    deck()?.toggleAttribute('data-has-' + word, now > 0);
  };
  return (word: DeckWord) => {
    count(word, 1);
    return () => count(word, -1);
  };
}

/** Off the deck, as in a test or a study, nobody listens. */
export const DeckWords = createContext<ReturnType<typeof createDeckWords>>(() => () => {});

/** Says a word on the deck for as long as the caller is up and `when` holds. Before the next picture, like the part itself. */
export function useDeckWord(word: DeckWord, when: () => unknown = () => true) {
  const say = useContext(DeckWords);
  createEffect(
    () => !!when(),
    (on) => {
      if (on) return say(word);
    },
  );
}

/** The same for a part that has no component of its own: it stands beside it, and draws nothing. */
export function Says(props: { word: DeckWord; when?: boolean }) {
  const say = useContext(DeckWords);
  createEffect(
    () => (!('when' in props) || props.when ? props.word : undefined),
    (word) => {
      if (word) return say(word);
    },
  );
  return null;
}
