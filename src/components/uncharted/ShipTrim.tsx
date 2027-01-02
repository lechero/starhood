import { For, Show, createMemo } from 'solid-js';
import type { OldShip } from '~/lib/uncharted/old-hulls';
import { trimFacts } from '~/lib/uncharted/old-ships';
import './company-fleet.css';

/** How a ship flies a line of ours, in five figures. Speed and fuel are those of a Mule, times so much. */
export function ShipTrim(props: { ship: Pick<OldShip, 'hull' | 'fit' | 'use'> }) {
  const facts = createMemo(() => trimFacts(props.ship));
  return (
    <Show when={facts().length}>
      <dl class="uc-co-trim">
        <For each={facts()} keyed={(fact) => fact.name}>{(fact) =>
          <div><dt>{fact().name}</dt><dd>{fact().text}</dd></div>
        }</For>
      </dl>
    </Show>
  );
}
