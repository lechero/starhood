import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { relatedTo, titleOf, type Entry } from '~/engine/encyclopedia';
import { covered, factText, levelIn, settingOf, type Level, type Reading } from '~/lib/encyclopedia/page';
import { Thumb } from './Thumb';

/** What a page says: facts with how sure each is, text in sections, the pages
 * it leads to, and whose story it is. Covered text is not in the page at all. */
export function Reader(props: {
  entry: Entry;
  reading: Reading;
  /** Covers the reader has lifted, by page and part. */
  lifted: ReadonlySet<string>;
  lift: (key: string) => void;
  finish: (books: number) => void;
  open: (id: string) => void;
}) {
  const [asked, ask] = createSignal<Level>();
  const setting = createMemo(() => settingOf(props.entry.universe));
  const hides = (key: string, spoils?: number) =>
    covered(spoils, props.entry.universe, props.reading) && !props.lifted.has(props.entry.id + key);
  const related = createMemo(() => relatedTo(props.entry.id));
  // Our own companies and ships are all made up by us. One line says so.
  const marked = () => props.entry.universe !== 'starhood';
  const books = createMemo(() => setting().books ?? []);
  return (
    <div class="ec-reader">
      <Show when={props.entry.facts?.length}>
        <dl>
          <For each={props.entry.facts}>
            {(fact) => (
              <div>
                <dt>{fact.label}</dt>
                <dd>
                  <Show
                    when={!hides('/' + fact.label, fact.spoils)}
                    fallback={
                      <button class="ec-cover" onClick={() => props.lift(props.entry.id + '/' + fact.label)}>
                        Shows how a book ends. Show it
                      </button>
                    }
                  >
                    <span>{factText(fact)}</span>
                    <Show when={marked()}>
                      <button
                        class="ec-level"
                        data-level={fact.level}
                        aria-label={`${levelIn(props.entry.universe, fact.level).name}${fact.at ? ', ' + fact.at : ''}. What does this mean?`}
                        onClick={() => ask(asked() === fact.level ? undefined : fact.level)}
                      >
                        {levelIn(props.entry.universe, fact.level).name}
                        <Show when={fact.at}> · {fact.at}</Show>
                      </button>
                    </Show>
                  </Show>
                </dd>
              </div>
            )}
          </For>
        </dl>
        <p class="ec-asked" role="status">
          <Show when={asked()}>
            {(level) => (
              <>
                <b>{levelIn(props.entry.universe, level()).name}:</b> {levelIn(props.entry.universe, level()).text}
              </>
            )}
          </Show>
        </p>
      </Show>
      <For each={props.entry.sections}>
        {(section) => (
          <section>
            <h2>{section.title}</h2>
            <Show
              when={!hides('#' + section.title, section.spoils)}
              fallback={
                <button class="ec-cover" onClick={() => props.lift(props.entry.id + '#' + section.title)}>
                  This part gives away something from {books()[(section.spoils ?? 1) - 1] ?? 'the book'}. Show it
                </button>
              }
            >
              <For each={section.text.split('\n\n')}>{(text) => <p>{text}</p>}</For>
            </Show>
          </section>
        )}
      </For>
      <Show when={related().length}>
        <nav aria-label="Related pages">
          <For each={related()}>
            {(group) => (
              <div>
                <h2>{group.heading}</h2>
                <ul>
                  <For each={group.entries}>
                    {(entry) => (
                      <li>
                        <button style={{ '--tone': entry.color }} onClick={() => props.open(entry.id)}>
                          <Show when={!covered(entry.spoils, entry.universe, props.reading)}>
                            <Thumb entry={entry} />
                          </Show>
                          {titleOf(entry, props.reading)}
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
            )}
          </For>
        </nav>
      </Show>
      <Show when={setting().credit}>
        {(credit) => (
          <footer>
            <p>
              From <cite>{setting().name}</cite> by {credit().author}. {credit().about}
            </p>
            <p>
              <For each={credit().links}>
                {(link) => (
                  <a href={link.url} target="_blank" rel="noreferrer">
                    {link.label} <Glyph name="right" size={13} />
                  </a>
                )}
              </For>
              <Show when={credit().page && credit().page !== props.entry.id}>
                <button onClick={() => props.open(credit().page!)}>About these pages</button>
              </Show>
            </p>
            <Show when={books().length}>
              <label>
                How far have you read?{' '}
                <select
                  value={String(props.reading[props.entry.universe] ?? setting().finished ?? 0)}
                  onChange={(e) => props.finish(Number(e.currentTarget.value))}
                >
                  <option value="0">Not finished {books()[0]}</option>
                  <For each={books()}>{(book, i) => <option value={String(i() + 1)}>Finished {book}</option>}</For>
                </select>
              </label>
            </Show>
          </footer>
        )}
      </Show>
    </div>
  );
}
