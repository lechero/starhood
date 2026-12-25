import { For, Show, createMemo, createSignal, useContext } from 'solid-js';
import { ships } from '~/engine/company';
import { related, type Entry } from '~/engine/encyclopedia';
import { BrowseContext } from './navigation';
import { outline } from './outlines';
import { ReadingContext } from './reading';

/** Every ship a page is tied to: what a power flies, and what a people builds or crews. */
export const fleetOf = (page: Entry) => {
  const tied = new Set(related(page).flatMap((group) => group.ties.map((tie) => tie.entry)));
  return ships.filter((s) => tied.has(s)).sort((a, b) => a.metres! - b.metres!);
};

/** A fleet from the side, bows to the right, smallest first: on one scale, or each as long as the row. */
export function FleetList(props: { page: Entry }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const [scaled, setScaled] = createSignal(true);
  const fleet = createMemo(() => fleetOf(props.page).filter(reading.open));
  const longest = createMemo(() => Math.max(1, ...fleet().map((s) => s.metres!)));
  return (
    // One ship alone has nothing to stand beside.
    <Show when={fleet().length > 1}>
      <section class="en-fleet">
        <header>
          <h2>The fleet</h2>
          <div class="en-views" aria-label="Scale of the fleet" role="group">
            <button type="button" aria-pressed={scaled() ? 'true' : 'false'} onClick={() => setScaled(true)}>
              True scale
            </button>
            <button type="button" aria-pressed={scaled() ? 'false' : 'true'} onClick={() => setScaled(false)}>
              Same length
            </button>
          </div>
        </header>
        <ol>
          <For each={fleet()} keyed={(s) => s.id}>
            {(ship) => (
              <li>
                <a href={browse.to(ship().id)} style={{ '--tone': ship().color }}>
                  <span>
                    <b>{ship().name}</b>
                    <small>
                      {ship().type} · {ship().size}
                    </small>
                  </span>
                  <Show when={outline(ship().id)}>
                    {(form) => (
                      <svg
                        viewBox={`0 0 100 ${form()[0]}`}
                        style={{ width: scaled() ? (100 * ship().metres!) / longest() + '%' : '100%' }}
                        preserveAspectRatio="xMinYMid meet"
                        aria-hidden="true"
                      >
                        <path d={form()[1]} fill-rule="evenodd" />
                      </svg>
                    )}
                  </Show>
                </a>
              </li>
            )}
          </For>
        </ol>
      </section>
    </Show>
  );
}
