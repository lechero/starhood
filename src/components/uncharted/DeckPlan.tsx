import { Show, createMemo, createSignal } from 'solid-js';
import { deckPlan, planKeys, rooms, type PlanGame } from '~/lib/uncharted/deck-plan';
import { magpie } from '~/lib/uncharted/ship';
import type { Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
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

/** Her papers as the harbour office keeps them: her sheet in figures, and her deck plan. */
export function ShipPapers(props: { game: Game }) {
  const s = createMemo(() => sheet(props.game));
  return (
    <>
      <dl class="pp-sheet">
        <div><dt>Name</dt><dd>{props.game.name}</dd></div>
        <div><dt>Class</dt><dd>{magpie.class} · {magpie.registry}</dd></div>
        <div><dt>Length</dt><dd>{magpie.metres} m</dd></div>
        <div><dt>Hull</dt><dd>{props.game.hull} of {s().hullPoints}</dd></div>
        <div><dt>Drive</dt><dd>{s().drives.at(-1)} g</dd></div>
        <div><dt>Tanks</dt><dd>{s().tankKg / 1000} t</dd></div>
        <div><dt>Provisions</dt><dd>{s().provisionsDays} days</dd></div>
        <div><dt>Hold</dt><dd>{s().pods} pods</dd></div>
        <div><dt>Cabins</dt><dd>{s().cabins}</dd></div>
        <div><dt>Bunks</dt><dd>{s().bunks}</dd></div>
        <div><dt>Cradles</dt><dd>{s().cradles}</dd></div>
        <div><dt>Gun mounts</dt><dd>{s().mounts}</dd></div>
        <div><dt>Power</dt><dd>{s().power}%</dd></div>
        <div><dt>Fabricator</dt><dd>{s().lines === 1 ? '1 line' : s().lines + ' lines'} · tooling {s().tooling}</dd></div>
        <div><dt>Bunker</dt><dd>{s().bunkerKg} kg</dd></div>
      </dl>
      <DeckPlan game={props.game} />
    </>
  );
}
