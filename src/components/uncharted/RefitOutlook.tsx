import { For, Show } from 'solid-js';
import type { Outlook } from '~/lib/uncharted/forecast';

/** What a refit means for her next trip: the trip in a sentence, and every figure that changes with it. */
export function RefitOutlook(props: { look: Outlook }) {
  return (
    <Show when={props.look.line || props.look.changes.length} fallback={<small class="uc-outlook-same">The trip to {props.look.way} stays as it is.</small>}>
      <div class="uc-outlook">
        <p>{props.look.line ?? 'On the way to ' + props.look.way}</p>
        <dl>
          <For each={props.look.changes} keyed={change => change.label}>{change =>
            <div data-good={change().good}><dt>{change().label}</dt><dd>{change().from} → <b>{change().to}</b></dd></div>
          }</For>
        </dl>
      </div>
    </Show>
  );
}
