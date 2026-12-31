import { Title } from '@solidjs/meta';
import { revalidate, useLocation, useSearchParams, type RouteDefinition } from '@solidjs/router';
import { For, Loading, Repeat, Show, createEffect, createMemo, createSignal, isPending, onSettled } from 'solid-js';

import { SearchIcon } from '~/components/ui/icons';
import { Segmented } from '~/components/ui/Segmented';
import { formatNumber, formatParsecs } from '~/lib/astro/format';
import { getCatalogStatus, getSystems } from '~/lib/catalog';
import {
  isPlanetFilter,
  isSystemSort,
  type CatalogSource,
  type PlanetFilter,
  type SystemSort,
  type SystemSummary,
} from '~/lib/catalog-types';
import { paths } from '~/router';

export const route = {
  preload: () => {
    void getCatalogStatus();
    void getSystems('', 'distance', 'all', 0);
  },
} satisfies RouteDefinition;

const SORTS: readonly { value: SystemSort; label: string }[] = [
  { value: 'distance', label: 'Nearest' },
  { value: 'planets', label: 'Most planets' },
  { value: 'recent', label: 'Newest' },
  { value: 'name', label: 'A–Z' },
];

const PLANETS: readonly { value: PlanetFilter; label: string }[] = [
  { value: 'all', label: 'All stars' },
  { value: 'hosts', label: 'With planets' },
  { value: 'multi', label: '2+ planets' },
];

// One grid for the header and every row, so the columns line up.
const COLUMNS =
  'grid grid-cols-[14px_minmax(0,1fr)_4.5rem] items-center gap-x-4 ' +
  'sm:grid-cols-[14px_minmax(0,1fr)_13rem_4.5rem] md:grid-cols-[14px_minmax(0,1fr)_13rem_4rem_4.5rem_3.5rem]';

/**
 * Every system in the database. The filter lives in the URL, results arrive
 * a page at a time as the list is scrolled, and each page is its own cached
 * request, so going back to a search costs nothing.
 */
export default function Systems() {
  // Parsed from the query string in one memo. (The router's per-key proxy
  // makes its memos lazily on first read, which Solid's diagnostics flag.)
  const location = useLocation();
  const [, setSearch] = useSearchParams<{ q?: string; sort?: string; planets?: string; multi?: string }>();
  const params = createMemo(() => new URLSearchParams(location.search));
  const q = createMemo(() => params().get('q') ?? '');
  const sort = createMemo((): SystemSort => {
    const value = params().get('sort');
    return isSystemSort(value) ? value : 'distance';
  });
  const planets = createMemo((): PlanetFilter => {
    const value = params().get('planets');
    if (isPlanetFilter(value)) return value;
    // Links from before the filter had three settings.
    return params().get('multi') === '1' ? 'multi' : 'all';
  });

  // How many pages are on screen. Starts over whenever the question changes.
  const [pages, setPages] = createSignal(() => {
    q();
    sort();
    planets();
    return 1;
  });
  const first = createMemo(() => getSystems(q(), sort(), planets(), 0));

  let input!: HTMLInputElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onSettled(() => () => clearTimeout(timer));

  // The URL fills the box (back button, shared link) but never fights the keyboard.
  createEffect(q, (value) => {
    if (document.activeElement !== input) input.value = value;
  });

  const applySearch = (value: string, delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => setSearch({ q: value.trim() ? value : undefined }, { replace: true }), delay);
  };

  return (
    <main class="mx-auto max-w-5xl px-4 pt-20 pb-24 sm:px-6">
      <Title>Systems · Void Mogul</Title>

      <header class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h1 class="text-2xl font-semibold tracking-tight">Star systems</h1>
          <p class="mt-1 max-w-prose text-muted">
            Every system in the database, starting at home. Open one to see it in 3D.
          </p>
        </div>
        <Loading fallback={<p class="tabular text-xs text-subtle">Checking sources…</p>}>
          <CatalogSummary />
        </Loading>
      </header>

      <div class="sticky top-14 z-20 -mx-2 mt-6 flex flex-wrap items-center gap-2 bg-bg/85 px-2 py-2 backdrop-blur">
        <form
          role="search"
          action={paths.systems()}
          class="flex min-w-48 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-subtle focus-within:border-line-strong"
          onSubmit={(event) => {
            event.preventDefault();
            applySearch(input.value, 0);
          }}
        >
          <SearchIcon />
          <input
            ref={(el) => (input = el)}
            type="search"
            name="q"
            autocomplete="off"
            spellcheck="false"
            placeholder="Search by star name: TRAPPIST, Proxima, 51 Peg…"
            aria-label="Search systems by star name"
            class="h-8 w-full bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
            onInput={(event) => applySearch(event.currentTarget.value, 180)}
          />
        </form>
        <div class="w-full sm:w-auto">
          <Segmented
            label="Sort by"
            value={sort()}
            options={SORTS}
            onChange={(value) => setSearch({ sort: value === 'distance' ? undefined : value }, { replace: true })}
          />
        </div>
        <div class="w-full sm:w-auto">
          <Segmented
            label="Show"
            value={planets()}
            options={PLANETS}
            onChange={(value) =>
              setSearch({ planets: value === 'all' ? undefined : value, multi: undefined }, { replace: true })
            }
          />
        </div>
      </div>

      <Loading fallback={<ListSkeleton />}>
        <p class="tabular mt-4 text-xs text-subtle" aria-live="polite">
          {formatCount(first().total, 'system')}
          {q() ? ` matching “${q()}”` : ''}
        </p>

        <div class={`${COLUMNS} mt-2 border-b border-line px-2 pb-2 text-[11px] tracking-wide text-subtle uppercase`}>
          <span />
          <span>Star</span>
          <span class="hidden justify-between sm:flex" title="Orbit radius, logarithmic">
            <span>0.01</span>
            <span>1 AU</span>
            <span>100</span>
          </span>
          <span class="hidden text-right md:block">Planets</span>
          <span class="text-right">Distance</span>
          <span class="hidden text-right md:block">Found</span>
        </div>

        <ul class={['transition-opacity', { 'opacity-50': isPending(() => first()) }]}>
          <Repeat count={pages()}>
            {(page) => (
              <PageRows
                q={q()}
                sort={sort()}
                planets={planets()}
                page={page}
                last={page === pages() - 1}
                onMore={() => setPages((n) => n + 1)}
              />
            )}
          </Repeat>
        </ul>

        <Show when={first().total === 0}>
          <p class="py-16 text-center text-muted">
            No system by that name. Try a star, a catalogue number such as GJ 876, or a survey name.
          </p>
        </Show>
      </Loading>
    </main>
  );
}

const formatCount = (n: number, noun: string) => `${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : 's'}`;

/** One page of results: its own request, cached by the router, loaded when scrolled to. */
function PageRows(props: {
  q: string;
  sort: SystemSort;
  planets: PlanetFilter;
  page: number;
  last: boolean;
  onMore: () => void;
}) {
  const page = createMemo(() => getSystems(props.q, props.sort, props.planets, props.page));
  return (
    <Loading fallback={<RowsSkeleton />}>
      <For each={page().items}>{(system) => <SystemRow system={system} />}</For>
      <Show when={props.last && page().nextOffset !== null}>
        <LoadMore onMore={props.onMore} />
      </Show>
    </Loading>
  );
}

/** Loads the next page as it nears the viewport; also a plain button for keyboards. */
function LoadMore(props: { onMore: () => void }) {
  let button!: HTMLButtonElement;
  onSettled(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) props.onMore();
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(button);
    return () => observer.disconnect();
  });
  return (
    <li class="py-4 text-center">
      <button
        ref={(el) => (button = el)}
        type="button"
        class="rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:border-line-strong hover:text-fg"
        onClick={() => props.onMore()}
      >
        Load more
      </button>
    </li>
  );
}

function SystemRow(props: { system: SystemSummary }) {
  const home = () => props.system.id === 'sol';
  return (
    <li>
      <a
        href={paths.systems(props.system.id)}
        class={`${COLUMNS} rounded-md border-b border-line px-2 py-2.5 transition-colors hover:bg-surface`}
      >
        <span
          class="h-2.5 w-2.5 justify-self-center rounded-full"
          style={{ background: props.system.starColor, 'box-shadow': `0 0 10px 1px ${props.system.starColor}` }}
          aria-hidden="true"
        />
        <span class="min-w-0">
          <span class="block truncate font-medium text-fg">{props.system.alias ?? props.system.name}</span>
          <span class="block truncate text-[11px] text-subtle">{describeStar(props.system)}</span>
        </span>
        <OrbitStrip planets={props.system.planets} />
        <span class="tabular hidden text-right text-muted md:block">{props.system.planetCount}</span>
        <span class="tabular text-right text-muted">
          {home() ? 'Home' : props.system.distancePc == null ? '—' : formatParsecs(props.system.distancePc)}
        </span>
        <span class="tabular hidden text-right text-subtle md:block">
          {home() ? '' : (props.system.discoveryYear ?? '—')}
        </span>
      </a>
    </li>
  );
}

function describeStar(system: SystemSummary): string {
  const parts: string[] = [];
  // Listed under its well-known name; this is what its own catalogue calls it.
  if (system.alias) parts.push(system.name);
  if (system.spectralType) parts.push(system.spectralType);
  else if (system.starTempK) parts.push(`${formatNumber(system.starTempK)} K`);
  if (system.starCount > 1) parts.push(`${system.starCount} stars`);
  if (system.moonCount > 0) parts.push(formatCount(system.moonCount, 'moon'));
  return parts.join(' · ') || 'Star type not catalogued';
}

// The strip's axis: orbit radius from 0.01 to 100 AU, logarithmic.
const AXIS_MIN = -2;
const AXIS_DECADES = 4;

const planetTone = (r: number) => (r < 1.7 ? '#cbb9a2' : r < 4.5 ? '#86b6cb' : '#d9b98c');

/** A system at a glance: each planet placed by orbit radius and sized by its own radius. */
function OrbitStrip(props: { planets: SystemSummary['planets'] }) {
  return (
    <span class="relative hidden h-4 sm:block" aria-hidden="true">
      <span class="absolute inset-x-0 top-1/2 h-px bg-line" />
      <span class="absolute top-1/2 left-1/2 h-2 w-px -translate-y-1/2 bg-line-strong" />
      <For each={props.planets}>
        {(planet) => {
          const at = Math.min(1, Math.max(0, (Math.log10(planet.a) - AXIS_MIN) / AXIS_DECADES));
          const size = Math.min(12, 2.5 + 2.4 * Math.log2(1 + planet.r));
          return (
            <span
              class="absolute top-1/2 rounded-full"
              style={{
                left: `${at * 100}%`,
                width: `${size}px`,
                height: `${size}px`,
                background: planetTone(planet.r),
                transform: 'translate(-50%, -50%)',
              }}
            />
          );
        }}
      </For>
    </span>
  );
}

const STATE: Record<CatalogSource['state'], string> = {
  never: 'not loaded yet',
  syncing: 'updating now…',
  fresh: 'up to date',
  stale: 'refresh due',
  error: 'unreachable',
};

function ago(ms: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** Catalog totals and the state of each source. Keeps asking while a sync is running. */
function CatalogSummary() {
  const status = createMemo(() => getCatalogStatus());

  createEffect(status, (current) => {
    if (!current.syncing) return;
    const timer = setTimeout(() => revalidate([getCatalogStatus.key, getSystems.key]), 2500);
    return () => clearTimeout(timer);
  });

  return (
    <div class="text-right text-xs">
      <p class="tabular text-muted">
        {formatCount(status().systems, 'system')} · {formatCount(status().planets, 'planet')} ·{' '}
        {formatCount(status().moons, 'moon')}
      </p>
      <For each={status().sources}>
        {(source) => (
          <p class="mt-1 text-subtle">
            <span
              class={[
                'mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle',
                {
                  'bg-accent': source.state === 'fresh',
                  'animate-pulse bg-warn': source.state === 'syncing' || source.state === 'never',
                  'bg-warn': source.state === 'stale' || source.state === 'error',
                },
              ]}
              aria-hidden="true"
            />
            <a href={source.homepage} target="_blank" rel="noreferrer" class="hover:text-fg hover:underline">
              {source.name}
            </a>
            {' · '}
            {STATE[source.state]}
            {source.lastSyncedAt ? ` · synced ${ago(source.lastSyncedAt)}` : ''}
          </p>
        )}
      </For>
    </div>
  );
}

function RowsSkeleton() {
  return (
    <Repeat count={8}>
      {() => (
        <li class={`${COLUMNS} border-b border-line px-2 py-2.5`} aria-hidden="true">
          <span class="h-2.5 w-2.5 justify-self-center rounded-full bg-raised" />
          <span class="h-8 w-40 rounded-sm bg-surface" />
        </li>
      )}
    </Repeat>
  );
}

function ListSkeleton() {
  return (
    <ul class="mt-12" aria-label="Loading systems">
      <RowsSkeleton />
    </ul>
  );
}
