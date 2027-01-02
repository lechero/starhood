import { For, Show, createMemo } from 'solid-js';
import { deepWord } from '~/lib/uncharted/far-lanes';
import type { OldShip } from '~/lib/uncharted/old-hulls';
import { trimFacts } from '~/lib/uncharted/old-ships';
import './company-fleet.css';

/** How a ship flies a line of ours, in a few figures. Speed and fuel are those of a Mule, times so much. What a class of the far lanes does besides is said under them. */
export function ShipTrim(props: { ship: Pick<OldShip, 'hull' | 'fit' | 'use' | 'light'> }) {
  const facts = createMemo(() => trimFacts(props.ship));
  return (
    <Show when={facts().length}>
      <dl class="uc-co-trim">
        <For each={facts()} keyed={(fact) => fact.name}>{(fact) =>
          <div><dt>{fact().name}</dt><dd>{fact().text}</dd></div>
        }</For>
      </dl>
      <Show when={deepWord(props.ship)}>{(word) => <p class="uc-co-deep">{word()}</p>}</Show>
    </Show>
  );
}
