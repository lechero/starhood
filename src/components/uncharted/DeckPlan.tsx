import { Show, createMemo, createSignal } from 'solid-js';
import { deckPlan, planKeys, rooms, type PlanGame } from '~/lib/uncharted/deck-plan';
import type { Game } from '~/lib/uncharted/types';
import { Paper } from './Paper';

// Her deck plan on the page: the drawing in a box that scrolls sideways on a
// narrow screen, and under it the room that was picked, in words.

export function DeckPlan(props: { game: Game }) {
  // The plan is drawn again only when something it shows has changed, not at every tick of the clock.
  const facts = createMemo(() => JSON.stringify(planKeys.map((key) => props.game[key])));
  const shown = createMemo((): PlanGame => {
    const values = JSON.parse(facts()) as unknown[];
    return Object.fromEntries(planKeys.map((key, i) => [key, values[i]])) as PlanGame;
  });
  const drawing = createMemo(() => deckPlan(shown()));
  const [picked, setPicked] = createSignal<string>();
  const room = createMemo(() => rooms(shown()).find((r) => r.id === picked()));
  return (
    <figure class="pp-figure">
      <div class="pp-box" tabindex="0" role="group" aria-label="Deck plan. It scrolls sideways.">
        <Paper drawing={drawing()} picked={picked()} onPick={(id) => setPicked((was) => (was === id ? undefined : id))} />
      </div>
      <figcaption class="pp-caption" aria-live="polite">
        <Show when={room()} fallback="Pick a room on the plan to read what it is. A dashed room is one a yard can add.">
          <b>{room()!.name}</b>
          {' · '}
          {room()!.line}
        </Show>
      </figcaption>
    </figure>
  );
}
