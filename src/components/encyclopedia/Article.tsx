import { For, Show, createMemo, createSignal, onSettled, useContext } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { tierIn, universes, type Fact, type Named, type Tier, type Universe } from '~/data/encyclopedia/page';
import { entryOf, related, type Entry, type Tie } from '~/engine/encyclopedia';
import { aboutPage, bookNumber, settingOf } from '~/lib/encyclopedia/universes';
import { EntryIcon } from './EntryIcon';
import { FleetList } from './FleetList';
import { LineUp, standers } from './LineUp';
import { BrowseContext } from './navigation';
import { Cover, ReadingChoice, ReadingContext, handOver } from './reading';

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const number = (v: string | number) => (typeof v === 'number' ? v.toLocaleString('en-US') : v);
const slug = (name: string) => 'at-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** How sure we are of a size, a section, a list or a source. */
export function Mark(props: { universe: Universe; tier?: Tier }) {
  return (
    <Show when={props.tier}>
      {(tier) => (
        <span class="en-tier" data-tier={tier()} title={tierIn(props.universe, tier()).note}>
          {tierIn(props.universe, tier()).mark}
        </span>
      )}
    </Show>
  );
}

// Facts, and beside each a small mark that says how sure we are of it. The
// marks open one line of plain words under the list.
function Facts(props: { facts: Fact[]; universe: Universe }) {
  const [asked, ask] = createSignal<Tier>();
  return (
    <section class="en-facts" aria-label="Facts">
      <dl>
        <For each={props.facts}>
          {(fact) => (
            <div>
              <dt>{fact.label}</dt>
              <dd>
                <Cover universe={props.universe} book={fact.book} what="this fact">
                  {number(fact.value)}
                  <Show when={fact.unit}>
                    <small> {fact.unit}</small>
                  </Show>
                </Cover>
                <Show when={fact.tier}>
                  {(tier) => (
                    <button
                      type="button"
                      class="en-tier"
                      data-tier={tier()}
                      aria-expanded={asked() === tier() ? 'true' : 'false'}
                      onClick={() => ask(asked() === tier() ? undefined : tier())}
                    >
                      {tierIn(props.universe, tier()).mark}
                      <Show when={fact.at}> · {fact.at}</Show>
                    </button>
                  )}
                </Show>
              </dd>
            </div>
          )}
        </For>
      </dl>
      <p class="en-asked" role="status">
        <Show when={asked()}>
          {(tier) => (
            <>
              <b>{tierIn(props.universe, tier()).mark}.</b> {tierIn(props.universe, tier()).note}
            </>
          )}
        </Show>
      </p>
    </section>
  );
}

// Make a list longer and go on to the first line that was not there before.
function more(list: Element, change: () => void) {
  const before = new Set(list.children);
  handOver(change, () => [...list.children].find((line) => !before.has(line)));
}

// A long list opens on its first few lines.
function Names(props: { title: string; list: Named[]; tier?: Tier; universe: Universe; at?: string }) {
  const browse = useContext(BrowseContext);
  const few = 7;
  const wanted = () => props.list.findIndex((n) => n.name === props.at) >= few;
  const [all, showAll] = createSignal(false);
  let list!: HTMLUListElement;
  const rows = createMemo(() => (all() || wanted() || props.list.length <= few + 2 ? props.list : props.list.slice(0, few)));
  return (
    <section class="en-names">
      <h2>
        {props.title}
        <Mark universe={props.universe} tier={props.tier} />
      </h2>
      <ul ref={list}>
        <For each={rows()}>
          {(n) => {
            const there = n.id ? entryOf(n.id) : undefined;
            return (
              <li id={slug(n.name)} data-at={n.name === props.at ? '' : undefined}>
                <Cover universe={props.universe} book={n.book} what="this name">
                  <b>
                    <Show when={there} fallback={n.name}>
                      <a href={browse.to(n.id)}>{n.name}</a>
                    </Show>
                  </b>
                  <Show when={n.also?.length}>
                    <small> also {n.also!.join(', ')}</small>
                  </Show>
                  <Show when={n.note}>
                    <span>{n.note}</span>
                  </Show>
                </Cover>
              </li>
            );
          }}
        </For>
      </ul>
      <Show when={rows().length < props.list.length}>
        <button type="button" class="en-more" onClick={() => more(list, () => showAll(true))}>
          Show all {props.list.length}
        </button>
      </Show>
    </section>
  );
}

// Other pages this one is tied to, as cards under the words that tie them. A
// page the reader should not know of yet is only counted.
function Group(props: { as: string; ties: Tie[] }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const few = 6;
  const [all, showAll] = createSignal(false);
  const [bare, uncover] = createSignal(false);
  const known = createMemo(() =>
    props.ties.filter(
      (t) => bare() || reading.open({ book: Math.max(t.book ?? 0, t.entry.book ?? 0), universe: t.entry.universe }),
    ),
  );
  let list!: HTMLDivElement;
  const rows = createMemo(() => (all() || known().length <= few + 2 ? known() : known().slice(0, few)));
  return (
    <section class="en-ties">
      <h3>
        {capital(props.as)} <em>{props.ties.length}</em>
      </h3>
      <div ref={list}>
        <For each={rows()} keyed={(t) => t.entry.id}>
          {(t) => (
            <a href={browse.to(t().entry.id)}>
              <EntryIcon entry={t().entry} />
              <span>
                <b>{t().entry.name}</b>
                <small>{t().note || t().entry.type}</small>
              </span>
            </a>
          )}
        </For>
      </div>
      <Show when={rows().length < known().length}>
        <button type="button" class="en-more" onClick={() => more(list, () => showAll(true))}>
          Show all {known().length}
        </button>
      </Show>
      <Show when={known().length < props.ties.length}>
        <button type="button" class="en-cover block" onClick={() => more(list, () => uncover(true))}>
          <i aria-hidden="true" />
          <span>
            {props.ties.length - known().length} covered
            <b>Show what comes later</b>
          </span>
        </button>
      </Show>
    </section>
  );
}

// The words of a page.
// Under a chart the summary has been said already.
export function Article(props: { entry: Entry; at?: string; brief?: boolean }) {
  const browse = useContext(BrowseContext),
    reading = useContext(ReadingContext);
  const ties = createMemo(() => related(props.entry));
  const setting = createMemo(() => settingOf(props.entry.universe));
  // The other peoples of the same books.
  const kin = createMemo(() =>
    standers.filter((e) => e === props.entry || (e.universe === props.entry.universe && reading.open(e))),
  );
  let root!: HTMLElement;
  onSettled(() => {
    if (props.at) root.querySelector('[data-at]')?.scrollIntoView({ block: 'center' });
  });
  return (
    <article class="en-article" ref={root}>
      <p class="en-tags">
        <span style={{ '--tone': '#' + universes[props.entry.universe].color.toString(16).padStart(6, '0') }}>
          {universes[props.entry.universe].name}
        </span>
        <a href={browse.to(undefined)} class="en-home">
          Front page
        </a>
      </p>
      <Show when={!props.brief}>
        <p class="en-lead">{props.entry.description}</p>
      </Show>
      <Show when={standers.includes(props.entry)}>
        <div class="en-kin">
          <LineUp peoples={kin()} current={props.entry.id} />
          <a href={browse.to('chart/heights')}>Compare with the peoples of every series</a>
        </div>
      </Show>
      <Show when={props.entry.facts.length}>
        <Facts facts={props.entry.facts} universe={props.entry.universe} />
      </Show>
      <For each={props.entry.sections}>
        {(s) => (
          <section class="en-text">
            <Cover universe={props.entry.universe} book={s.book} what="this part" block>
              <h2>
                {s.title}
                <Mark universe={props.entry.universe} tier={s.tier} />
              </h2>
              <For each={s.text}>{(p) => <p>{p}</p>}</For>
            </Cover>
          </section>
        )}
      </For>
      <For each={props.entry.named}>
        {(n) => (
          <Cover universe={props.entry.universe} book={n.book} what={'“' + n.title + '”'} block>
            <Names title={n.title} list={n.list} tier={n.tier} universe={props.entry.universe} at={props.at} />
          </Cover>
        )}
      </For>
      <Show when={props.entry.category === 'Organizations' || props.entry.category === 'Species'}>
        <FleetList page={props.entry} />
      </Show>
      <Show when={ties().length}>
        <section class="en-related" aria-label="Related pages">
          <h2>Related pages</h2>
          <For each={ties()}>{(group) => <Group as={group.as} ties={group.ties} />}</For>
        </section>
      </Show>
      <Show when={props.entry.sources.length}>
        <section class="en-sources">
          <h2>Sources</h2>
          <ul>
            <For each={props.entry.sources}>
              {(s) => (
                <li>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title}
                  </a>
                  <Show when={s.by}> by {s.by}</Show>
                  <Mark universe={props.entry.universe} tier={s.tier} />
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>
      <footer>
        <Show
          when={setting().credit}
          fallback={<p>The worlds are real. The people, ships and stations on them are Starhood’s own.</p>}
        >
          {(credit) => (
            <p>
              From <cite>{setting().name}</cite> by {credit().author}. {credit().about}{' '}
              <Show
                when={props.entry.id !== aboutPage(props.entry.universe)}
                fallback={
                  <For each={credit().links}>
                    {(link) => (
                      <a href={link.url} target="_blank" rel="noopener noreferrer">
                        {link.label}
                      </a>
                    )}
                  </For>
                }
              >
                <a href={browse.to(aboutPage(props.entry.universe))}>About these pages</a>
              </Show>
            </p>
          )}
        </Show>
      </footer>
    </article>
  );
}

// What stands in place of a page that gives something away.
export function CoveredPage(props: { universe: Universe; book: number; onShow: () => void }) {
  return (
    <section class="en-notice">
      <Glyph name="shield" size={40} />
      <h1>This page is covered</h1>
      <p>
        Its subject turns up in {bookNumber(props.universe, props.book).replace(/^[BT]/, (c) => c.toLowerCase())} of{' '}
        {settingOf(props.universe).name}, and even the name would give something away.
      </p>
      <div>
        <button type="button" onClick={() => handOver(() => props.onShow(), () => document.querySelector('.en-page h1'))}>
          Show it this once
        </button>
        <label>
          I have read as far as
          <ReadingChoice universe={props.universe} />
        </label>
      </div>
    </section>
  );
}

export function MissingPage(props: { id: string }) {
  const browse = useContext(BrowseContext);
  return (
    <section class="en-notice">
      <Glyph name="compass" size={40} />
      <h1>There is no such page</h1>
      <p>
        Nothing in the encyclopedia is filed under <code>{props.id}</code>. The link may be old, or a letter may have gone
        astray.
      </p>
      <div>
        <a href={browse.to(undefined)}>Go to the front page</a>
      </div>
    </section>
  );
}
