import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { debrief } from '~/engine/cac/debrief';
import { airReport } from '~/engine/cac/picture';
import { exercises } from '~/engine/battle-scenarios';
import type { CacDesk } from './desk';

/** What a practice fight came to, over the plot it was flown on: the numbers,
 * what went well and one thing to do better. */
export function Debrief(props: { desk: CacDesk; close: () => void }) {
  const controls = () => props.desk.controls();
  const report = createMemo(() =>
    controls().hud().result && controls().hud().exercise ? airReport(props.desk.game()) : undefined,
  );
  return (
    <Show when={report()}>
      {(done) => {
        const words = createMemo(() => debrief(done()));
        // The raids on the air wing follow one another, from the first lesson on.
        const next = createMemo(() => {
          const raids = exercises.filter((e) => e.raid);
          const i = raids.findIndex((e) => e.id === done().exercise?.id);
          return i >= 0 ? raids[i + 1] : undefined;
        });
        return (
          <section class="cac-debrief" aria-label="Debrief" data-won={done().won ? 'yes' : 'no'} data-over-plot>
            <header>
              <small>Debrief · {done().exercise?.name}</small>
              <h2>{words().title}</h2>
              <p>{words().text}</p>
            </header>
            <dl>
              <For each={words().figures}>
                {(figure) => (
                  <div>
                    <dt>{figure.name}</dt>
                    <dd>{figure.value}</dd>
                    <Show when={figure.note}>
                      <dd class="cac-note">{figure.note}</dd>
                    </Show>
                  </div>
                )}
              </For>
            </dl>
            <ul>
              <For each={words().well}>
                {(line) => (
                  <li data-kind="well">
                    <Glyph name="shield" size={17} />
                    {line}
                  </li>
                )}
              </For>
              <Show when={words().better}>
                {(line) => (
                  <li data-kind="better">
                    <Glyph name="up" size={17} />
                    {line()}
                  </li>
                )}
              </Show>
            </ul>
            <footer>
              <Show when={done().exercise}>
                {(drill) => (
                  <button class={{ 'cac-next': !done().won }} onClick={() => controls().choose(drill().id, true)}>
                    Fly it again
                  </button>
                )}
              </Show>
              <Show when={next()}>
                {(raid) => (
                  <button class={{ 'cac-next': done().won }} onClick={() => controls().choose(raid().id, true)}>
                    Next: {raid().name}
                  </button>
                )}
              </Show>
              <button onClick={() => props.close()}>Leave</button>
            </footer>
          </section>
        );
      }}
    </Show>
  );
}
