import { Show, createMemo, createSignal } from 'solid-js';
import { beltMap, jdOf, pinsOf, type PinFact } from '~/lib/uncharted/belt-map';
import { siteOf } from '~/lib/uncharted/claims';
import type { Game } from '~/lib/uncharted/types';
import { Paper } from './Paper';
import { dateAt } from '~/lib/uncharted/readings';

// The table map of the claims office on the page: the drawing in a box that
// scrolls sideways on a narrow screen, and under it the pin that was picked.

export function BeltMap(props: { game: Game; onPick?: (site?: string) => void }) {
  // Drawn again when a pin changes or a day passes, not at every tick of the clock.
  const facts = createMemo(() => JSON.stringify({ pins: pinsOf(props.game), jd: Math.floor(jdOf(props.game)), today: dateAt(props.game) }));
  const shown = createMemo(() => JSON.parse(facts()) as { pins: PinFact[]; jd: number; today: string });
  const drawing = createMemo(() => beltMap(shown().pins, shown().jd, shown().today));
  const [picked, setPicked] = createSignal<string>();
  const pin = createMemo(() => shown().pins.find((p) => p.id === picked()));
  return (
    <figure class="pp-figure">
      <div class="pp-box" tabindex="0" role="group" aria-label="Table map of the claims. It scrolls sideways.">
        <Paper
          drawing={drawing()}
          picked={picked()}
          onPick={(id) => {
            const next = picked() === id ? undefined : id;
            setPicked(next);
            props.onPick?.(next);
          }}
        />
      </div>
      <figcaption class="pp-caption" aria-live="polite">
        <Show when={pin()} fallback="Pick a pin on the map to read what the office knows of the site.">
          <b>{siteOf(pin()!.id)?.name}</b>
          {' · '}
          {pin()!.line}
        </Show>
      </figcaption>
    </figure>
  );
}
