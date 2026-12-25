import { For, Show, createMemo, onSettled } from 'solid-js';
import { species } from '~/data/new-species/species';
import { speciesPage, type SpeciesId } from '~/data/new-species/text';
import { levels } from '~/lib/encyclopedia/page';
import { figures } from './figures';
import { standing } from './pictures';

const reach = (s: (typeof species)[number]) => s.height?.meters ?? standing(s.id)?.high ?? 0;
const known = species.filter((s) => standing(s.id) || (s.height && figures[s.id])).sort((a, b) => reach(a) - reach(b));
const top = 2.2,
  marks = [0, 0.5, 1, 1.5, 2];
/** The height of the line-up in pixels, and in the units of a figure of this height. */
const floor = 230,
  tall = (height: number) => (100 * top) / height;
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

/** Everyone on one floor. A solid line marks a height the story states, and a dashed one ours. */
export function HeightLineup(props: { id?: SpeciesId; open: (id: string) => void }) {
  let row!: HTMLOListElement;
  // The row is wider than a phone. Bring this people into it, and leave the page where it is.
  onSettled(() => {
    const mine = row.querySelector<HTMLElement>('[aria-current]');
    if (mine) row.scrollLeft = mine.offsetLeft - (row.clientWidth - mine.offsetWidth) / 2;
  });
  return (
    <div class="en-lineup">
      <ol ref={(el) => (row = el)} aria-label="Average heights, smallest first">
        <For each={known}>
          {(s) => (
            <li aria-current={s.id === props.id ? 'true' : undefined}>
              <button onClick={() => props.open(speciesPage(s.id))}>
                <span class="en-stand" style={{ height: floor + 'px' }}>
                  {standing(s.id) ? (
                    <img
                      src={standing(s.id)!.src}
                      alt=""
                      loading="lazy"
                      width={(standing(s.id)!.wide * floor) / top}
                      height={(standing(s.id)!.high * floor) / top}
                    />
                  ) : (
                    <svg
                      viewBox={`${-figures[s.id]!.half} ${-tall(s.height!.meters)} ${2 * figures[s.id]!.half} ${tall(s.height!.meters)}`}
                      width={(floor * 2 * figures[s.id]!.half) / tall(s.height!.meters)}
                      height={floor}
                      aria-hidden="true"
                    >
                      <path class={figures[s.id]!.guess && 'en-guess'} d={figures[s.id]!.path} />
                    </svg>
                  )}
                  <Show when={s.height}>
                    {(height) => (
                      <i
                        class="en-height"
                        data-stated={height().level === 'official'}
                        style={{ bottom: (100 * height().meters) / top + '%' }}
                      />
                    )}
                  </Show>
                </span>
                <b>{s.name}</b>
                <small>
                  {s.height ? `${meters(s.height.meters)} · ${levels[s.height.level].name}` : 'Body not described'}
                </small>
              </button>
            </li>
          )}
        </For>
      </ol>
      <div class="en-scale" aria-hidden="true">
        <For each={marks}>{(m) => <span style={{ bottom: (100 * m) / top + '%' }}>{meters(m)}</span>}</For>
      </div>
    </div>
  );
}
