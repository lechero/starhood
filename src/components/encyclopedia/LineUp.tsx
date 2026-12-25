import { For, Show, createMemo, onSettled, useContext } from 'solid-js';
import { tierIn, type Tier } from '~/data/encyclopedia/page';
import { encyclopedia, type Entry } from '~/engine/encyclopedia';
import { settingOf } from '~/lib/encyclopedia/universes';
import { BrowseContext } from './navigation';
import { outline } from './outlines';
import { standing } from './pictures';

// Peoples of any series on one floor and to one scale, smallest first. Whoever
// has a height or a picture of the whole body is in it.
const tallOf = (e: Entry) => e.height?.metres ?? standing(e.id)?.high ?? 0;
export const standers = encyclopedia
  .filter((e) => e.category === 'Species' && tallOf(e))
  .sort((a, b) => tallOf(a) - tallOf(b));
// What we worked out or made up is drawn dashed.
const given: readonly Tier[] = ['official', 'stated', 'author', 'wiki'];
const meters = (n: number) => n.toLocaleString('en-US') + ' m';

/** A solid line marks a height that the books or their readers give, and a dashed one our own estimate. */
export function LineUp(props: { peoples: Entry[]; current?: string; mixed?: boolean }) {
  const browse = useContext(BrowseContext);
  // An antenna may stand higher than the people it belongs to.
  const top = createMemo(
    () => Math.max(2, ...props.peoples.map((e) => Math.max(tallOf(e), standing(e.id)?.high ?? 0))) + 0.12,
  );
  const marks = createMemo(() => Array.from({ length: Math.floor(top() * 2) + 1 }, (_, i) => i / 2));
  const share = (m: number) => `calc(${m / top()} * var(--tall))`;
  let row!: HTMLOListElement;
  // The row is wider than a phone. Bring this people into it, and leave the page where it is.
  onSettled(() => {
    const mine = row.querySelector<HTMLElement>('[aria-current]');
    if (mine) row.scrollLeft = mine.offsetLeft - (row.clientWidth - mine.offsetWidth) / 2;
  });
  return (
    <div class="en-lineup">
      <ol ref={(el) => (row = el)} aria-label="Heights, smallest first">
        <For each={props.peoples} keyed={(e) => e.id}>
          {(e) => {
            const picture = createMemo(() => standing(e().id)),
              shape = createMemo(() => (picture() ? undefined : outline(e().id)));
            return (
              <li aria-current={e().id === props.current ? 'true' : undefined} style={{ '--tone': e().color }}>
                <a href={browse.to(e().id)}>
                  <span class="en-stand">
                    <Show when={picture()}>
                      {(p) => (
                        <img
                          src={p().src}
                          alt=""
                          loading="lazy"
                          style={{ height: share(p().high), 'aspect-ratio': `${p().wide} / ${p().high}` }}
                        />
                      )}
                    </Show>
                    <Show when={shape()}>
                      {(form) => (
                        <svg
                          viewBox={`0 0 100 ${form()[0]}`}
                          style={{ height: share(tallOf(e())), 'aspect-ratio': `100 / ${form()[0]}` }}
                          aria-hidden="true"
                        >
                          <path d={form()[1]} fill-rule="evenodd" />
                        </svg>
                      )}
                    </Show>
                    <Show when={e().height}>
                      {(height) => (
                        <i
                          class="en-height"
                          data-stated={given.includes(height().tier) ? '' : undefined}
                          style={{ bottom: share(height().metres) }}
                        />
                      )}
                    </Show>
                  </span>
                  <b>{e().name}</b>
                  <small>
                    {e().height
                      ? `${meters(e().height!.metres)} · ${tierIn(e().universe, e().height!.tier).mark}`
                      : 'Body not described'}
                  </small>
                  <Show when={props.mixed}>
                    <small>{settingOf(e().universe).short}</small>
                  </Show>
                </a>
              </li>
            );
          }}
        </For>
      </ol>
      <div class="en-scale" aria-hidden="true">
        <For each={marks()}>{(m) => <span style={{ bottom: share(m) }}>{meters(m)}</span>}</For>
      </div>
    </div>
  );
}
