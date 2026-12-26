import { For, Show, createEffect, createMemo, createSignal, onSettled, useContext } from 'solid-js';
import { SearchIcon, Glyph } from '~/components/ui/icons';
import { universes, type Universe } from '~/data/encyclopedia/page';
import { categories, encyclopedia, listed, type Category, type Entry } from '~/engine/encyclopedia';
import { find, type Filter, type Found } from '~/engine/encyclopedia-search';
import { universeIds } from '~/lib/encyclopedia/universes';
import { EntryIcon, glyphs } from './EntryIcon';
import { BrowseContext, orders, type Order } from './navigation';
import { ReadingContext } from './reading';

type Shelf = { title: string; rows: Found[] };
const tally = <K extends string>(list: Entry[], key: (e: Entry) => K) => {
  const count = new Map<K, number>();
  for (const e of list) count.set(key(e), (count.get(key(e)) ?? 0) + 1);
  return count;
};
// Under a kind, the pages stand by whose they are. An organisation of one
// people belongs with its people, and a planet does not need the Sun's heading.
const shelf = (e: Entry) =>
  e.category === 'Organizations' || e.category === 'Overviews'
    ? universes[e.universe].name
    : e.category === 'Worlds'
      ? e.type
      : e.origin;

// Everything there is, on the left: a search box, three filters and the list.
// On a phone it is a sheet, which is `open` or not.
export function Catalog(props: { current?: string; open: boolean }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const place = browse.place;
  const [toggled, toggle] = createSignal<Record<string, boolean>>({});
  // The box answers at once, and the address follows when the typing stops.
  const [query, setQuery] = createSignal(() => place().q);
  let field!: HTMLInputElement, list!: HTMLDivElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const write = (q: string) => {
    setQuery(q);
    clearTimeout(timer);
    timer = setTimeout(() => browse.set({ q }), 250);
  };
  // Going to another page changes the address and not the filter, so the
  // catalogue is not searched again for it.
  const filter = createMemo(
    (): Filter => ({ category: place().kind, universe: place().universe, origin: place().origin }),
    { equals: (a, b) => a.category === b.category && a.universe === b.universe && a.origin === b.origin },
  );
  const found = createMemo(() => find(query(), filter(), reading.read()));
  const visible = createMemo(() => found().filter((f) => reading.open(f.entry)));
  const covered = createMemo(() => found().length - visible().length);
  // The number beside a choice is what the reader would get by making it.
  const pool = (without: keyof Filter) =>
    find(query(), { ...filter(), [without]: undefined }, reading.read())
      .map((f) => f.entry)
      .filter((e) => reading.open(e));
  const kinds = createMemo(() => tally(pool('category'), (e) => e.category));
  const worlds = createMemo(() => tally(pool('universe'), (e) => e.universe));
  const origins = createMemo(() =>
    [...tally(pool('origin'), (e) => e.origin)].sort((a, b) => a[0].localeCompare(b[0])),
  );
  const flat = createMemo(() => Boolean(query().trim()) || place().order !== 'kind');
  const sorted = createMemo(() => {
    const rows = [...visible()];
    if (place().order === 'name') rows.sort((a, b) => a.entry.name.localeCompare(b.entry.name, 'en', { numeric: true }));
    if (place().order === 'size') rows.sort((a, b) => (b.entry.metres ?? 0) - (a.entry.metres ?? 0));
    return rows;
  });
  const groups = createMemo(() =>
    categories.flatMap((category): { category: Category; count: number; shelves: Shelf[] }[] => {
      const rows = visible().filter((f) => f.entry.category === category);
      if (!rows.length) return [];
      const shelves = new Map<string, Found[]>();
      for (const row of rows) shelves.set(shelf(row.entry), [...(shelves.get(shelf(row.entry)) ?? []), row]);
      return [{ category, count: rows.length, shelves: [...shelves].map(([title, rows]) => ({ title, rows })) }];
    }),
  );
  const here = createMemo(() => encyclopedia.find((e) => e.id === props.current)?.category);
  const isOpen = (category: Category) =>
    toggled()[category] ?? (category === here() || category === place().kind || Boolean(place().universe || place().origin));
  const filters = () => [place().kind, place().universe, place().origin].filter(Boolean).length;
  const clear = () => {
    setQuery('');
    clearTimeout(timer);
    browse.set({ q: '', kind: undefined, universe: undefined, origin: undefined, order: 'kind' });
    field.focus();
  };
  // Keep the open page in sight when the reader comes to it some other way. A
  // reader who comes back to the sheet finds it where it was left.
  const left = new Map<string | undefined, number>();
  createEffect(
    () => ({ current: props.current, open: props.open }),
    ({ current, open }, before) => {
      if (before && before.current === current) return;
      const top = open ? left.get(current) : undefined;
      queueMicrotask(() => {
        if (top !== undefined) list?.scrollTo({ top });
        else list?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest' });
      });
    },
  );
  onSettled(() => {
    const keys = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest('input, select, textarea');
      if (event.key !== '/' || typing || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      browse.list({}, true);
      field.select();
    };
    window.addEventListener('keydown', keys);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', keys);
    };
  });
  // The list has answered already. On a phone the keyboard still lies over it.
  function submit(event: Event) {
    event.preventDefault();
    if (matchMedia('(pointer: coarse)').matches) field.blur();
  }
  const Row = (row: { found: Found; kind?: boolean }) => (
    <a
      class="en-row"
      href={browse.to(row.found.entry.id, row.found.named?.name)}
      aria-current={row.found.entry.id === props.current ? 'page' : undefined}
      onClick={() => left.set(props.current, list.scrollTop)}
    >
      <EntryIcon entry={row.found.entry} />
      <span>
        <b>{row.found.named ? row.found.named.name : row.found.entry.name}</b>
        <small>
          {row.found.named
            ? 'On the page ' + row.found.entry.name
            : row.kind
              ? [row.found.entry.category, row.found.entry.origin].join(' · ')
              : row.found.entry.type}
        </small>
      </span>
      <Show when={place().order === 'size' && row.found.entry.size}>
        <em>{row.found.entry.size}</em>
      </Show>
    </a>
  );
  return (
    <aside class="en-catalog" aria-label="Index">
      <form class="en-search" role="search" onSubmit={submit}>
        <label>
          <SearchIcon />
          <input
            ref={field}
            type="search"
            aria-label="Search the encyclopedia"
            placeholder="Search ships, people, places"
            autocomplete="off"
            enterkeyhint="search"
            value={query()}
            onInput={(e) => write(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                list.querySelector<HTMLElement>('.en-row')?.focus();
              }
            }}
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
        <details class="en-filters">
          <summary>
            Filter and sort
            <Show when={filters()}>
              <b>{filters()}</b>
            </Show>
            <Glyph name="down" size={14} />
          </summary>
          <div>
            <label>
              Kind
              <select
                value={place().kind ?? ''}
                onChange={(e) => browse.set({ kind: (e.currentTarget.value || undefined) as Category | undefined })}
              >
                <option value="">Everything</option>
                <For each={listed}>
                  {(c) => (
                    <option value={c} disabled={!kinds().get(c)}>
                      {c} ({kinds().get(c) ?? 0})
                    </option>
                  )}
                </For>
              </select>
            </label>
            <label>
              Universe
              <select
                value={place().universe ?? ''}
                onChange={(e) =>
                  browse.set({ universe: (e.currentTarget.value || undefined) as Universe | undefined, origin: undefined })
                }
              >
                <option value="">All universes</option>
                <For each={universeIds}>
                  {(u) => (
                    <option value={u}>
                      {universes[u].name} ({worlds().get(u) ?? 0})
                    </option>
                  )}
                </For>
              </select>
            </label>
            <label>
              Whose or where
              <select
                value={place().origin ?? ''}
                onChange={(e) => browse.set({ origin: e.currentTarget.value || undefined })}
              >
                <option value="">Anyone, anywhere</option>
                <For each={origins()} keyed={([name]) => name}>
                  {(origin) => (
                    <option value={origin()[0]}>
                      {origin()[0]} ({origin()[1]})
                    </option>
                  )}
                </For>
              </select>
            </label>
            <label>
              Order
              <select value={place().order} onChange={(e) => browse.set({ order: e.currentTarget.value as Order })}>
                <For each={Object.entries(orders)}>{([value, name]) => <option value={value}>{name}</option>}</For>
              </select>
            </label>
          </div>
        </details>
        <p role="status">
          {visible().length} {visible().length === 1 ? 'page' : 'pages'}
          <Show when={filters() || query()}>
            <button type="button" onClick={clear}>
              Clear
            </button>
          </Show>
        </p>
      </form>
      <div class="en-list" ref={list}>
        <Show
          when={flat()}
          fallback={
            <For each={groups()} keyed={(g) => g.category}>
              {(g) => (
                <section>
                  <h2>
                    <button
                      type="button"
                      aria-expanded={isOpen(g().category) ? 'true' : 'false'}
                      onClick={() => {
                        const { category } = g();
                        const next = !isOpen(category);
                        toggle((t) => ({ ...t, [category]: next }));
                      }}
                    >
                      <Glyph name={glyphs[g().category]} size={16} />
                      {g().category}
                      <em>{g().count}</em>
                      <Glyph name="down" size={14} />
                    </button>
                  </h2>
                  <Show when={isOpen(g().category)}>
                    <For each={g().shelves} keyed={(s) => s.title}>
                      {(s) => (
                        <>
                          <Show when={g().shelves.length > 1}>
                            <h3>{s().title}</h3>
                          </Show>
                          <For each={s().rows} keyed={(r) => r.entry.id}>
                            {(r) => <Row found={r()} />}
                          </For>
                        </>
                      )}
                    </For>
                  </Show>
                </section>
              )}
            </For>
          }
        >
          <For each={sorted()} keyed={(r) => r.entry.id}>
            {(r) => <Row found={r()} kind />}
          </For>
        </Show>
        <Show when={!visible().length}>
          <div class="en-none">
            <p>Nothing here has that name.</p>
            <p>Try fewer letters, or a kind of thing: “frigate”, “clan”, “shipyard”.</p>
            <button type="button" onClick={clear}>
              Start again
            </button>
          </div>
        </Show>
        <Show when={covered()}>
          <p class="en-later">
            {covered()} more {covered() === 1 ? 'page is' : 'pages are'} covered:{' '}
            {covered() === 1 ? 'it comes' : 'they come'} later in the books than you have read.
          </p>
        </Show>
      </div>
    </aside>
  );
}
