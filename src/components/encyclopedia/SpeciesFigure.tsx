import { For, Show, createMemo } from 'solid-js';
import { species } from '~/data/new-species/species';
import type { SpeciesId } from '~/data/new-species/text';
import { figures } from './figures';

const meters = (n: number) => n.toLocaleString('en-US') + ' m';

/** One people, standing. Beside a human, because a height alone says little. */
export function SpeciesFigure(props: { id: SpeciesId }) {
  const who = createMemo(() => species.find((s) => s.id === props.id)!);
  const shown = createMemo(() => {
    const human = species.find((s) => s.id === 'human');
    return [who(), ...(human && props.id !== 'human' ? [human] : [])].filter((s) => s.height && figures[s.id]);
  });
  return (
    <div class="en-figure">
      <Show
        when={figures[props.id] && who().height}
        fallback={
          <p>
            Not described.
            <small>The story never says what they look like, so we do not draw them.</small>
          </p>
        }
      >
        <svg viewBox="-90 -112 210 122" role="img" aria-label={who().name + ', about ' + meters(who().height!.meters)}>
          <path class="en-floor" d="M-90 0H120" />
          <For each={shown()}>
            {(s, i) => (
              <g
                class={i() ? 'en-other' : undefined}
                transform={`translate(${i() ? 72 : -14} 0) scale(${s.height!.meters / Math.max(...shown().map((o) => o.height!.meters))})`}
              >
                <path class={figures[s.id]!.guess && 'en-guess'} d={figures[s.id]!.path} />
              </g>
            )}
          </For>
        </svg>
      </Show>
    </div>
  );
}
