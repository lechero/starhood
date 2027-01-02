import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { faces, pipPortrait } from '~/lib/uncharted/faces';

/** Somebody from the ship has a word at the yard: Pip, or whoever stands at Engineering. */
export function YardCounsel(props: { mate?: { id: string; name: string }; text: string; children?: JSX.Element }) {
  return (
    <div class="uc-counsel">
      <img src={(props.mate && faces[props.mate.id]?.round) || pipPortrait} alt="" width="38" height="38" />
      <p><b>{props.mate?.name ?? 'Pip'}</b>{props.text}</p>
      <Show when={props.children}>{props.children}</Show>
    </div>
  );
}
