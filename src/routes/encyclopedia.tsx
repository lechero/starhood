import { Title } from '@solidjs/meta';
import { useLocation, useSearchParams } from '@solidjs/router';
import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph, SearchIcon, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { categories, encyclopedia, searchEntries, type Category, type Entry } from '~/engine/encyclopedia';
import { inspectionLabel, inspectionViews } from '~/engine/fleet-inspection';
import type { Inspection, encyclopediaView } from '~/engine/encyclopedia-view';
import { fighters, isFighter, type Detail } from '~/engine/capitals';
import { dockingOptions } from '~/engine/docking';
import { berthNames } from '~/lib/flight/ship-docking';
import { arsenal, isArmed, portsFor, salvoDuration } from '~/engine/fleet-arsenal';
import '~/components/ship/encyclopedia.css';

const icons = {
  Ships: 'ship',
  'Small craft': 'rocket',
  Ordnance: 'radar',
  Stations: 'layers',
  Outposts: 'industry',
  Worlds: 'orbit',
} as const;
const angles = ['Angled', 'Top down', 'Side'];
const lineup = fighters.map((c) => c.name).join(', ') + ' and Petrel at matching scale.';

export default function Encyclopedia() {
  const location = useLocation();
  const [, navigate] = useSearchParams<{ object?: string }>();
  const entry = createMemo(() => {
    const key = new URLSearchParams(location.search).get('object') ?? 'avendahl';
    return encyclopedia.find((e) => e.id === key) ?? encyclopedia[0];
  });
  const [query, search] = createSignal('');
  const [group, filter] = createSignal<Category>();
  const [browser, browse] = createSignal(false);
  const items = createMemo(() => searchEntries(query(), group()));
  const [inspection, update] = createSignal<Inspection>((): Inspection => ({
    entry: entry(),
    detail: 'Hull',
    spin: false,
    shot: 0,
    seconds: 0,
    close: false,
    track: false,
    berth: 'arm-a',
    approach: 1,
    test: 'idle',
  }));
  const [playing, play] = createSignal(false);
  const [shots, setShots] = createSignal<string[]>([]);
  const [error, setError] = createSignal(false);
  const [ready, setReady] = createSignal(false);
  const capital = createMemo(() => {
    const s = entry().source;
    return 'capital' in s ? s.capital : undefined;
  });
  const port = createMemo(() => {
    const s = entry().source;
    return 'port' in s ? s.port : undefined;
  });
  const views = createMemo(() => {
    const ship = capital();
    return ship ? inspectionViews(ship) : [];
  });
  const weapon = createMemo(() => {
    const hull = capital()?.hull;
    return hull && isArmed(hull) ? arsenal[hull].name + ' · ' + portsFor(hull).length + ' guns' : '';
  });
  const plain = () => !capital() && !port() && !('site' in entry().source);
  let canvas!: HTMLCanvasElement;
  let catalog!: HTMLDivElement;
  let view: ReturnType<typeof encyclopediaView> | undefined;
  let frame = 0,
    last = 0,
    dead = false;
  function wake() {
    if (!frame && view && !dead) frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const moving = view?.render(dt);
    if (playing() && inspection().detail === 'Weapons') {
      const seconds = Math.min(salvoDuration, inspection().seconds + dt);
      patch({ seconds });
      if (seconds === salvoDuration) play(false);
    }
    if (moving || playing()) wake();
  }
  function patch(values: Partial<Inspection>) {
    update((state) => ({ ...state, ...values }));
    wake();
  }
  function setDetail(detail: Detail) {
    const autoplay = detail === 'Weapons' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    play(autoplay);
    patch({ detail, spin: false, seconds: autoplay ? 0 : 0.71, track: false, close: false, test: 'idle', approach: 1 });
  }
  function choose(item: Entry) {
    navigate({ object: item.id }, { scroll: false });
    browse(false);
  }
  function clear() {
    search('');
    filter(undefined);
  }
  function reset() {
    setDetail('Hull');
    patch({ shot: 0 });
    view?.reset();
  }
  createEffect(entry, () => {
    play(false);
    setShots([]);
    catalog?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
    wake();
  });
  onSettled(() => {
    import('~/engine/encyclopedia-view')
      .then(({ encyclopediaView }) => {
        if (dead) return;
        view = encyclopediaView(canvas, inspection, setShots, wake);
        setReady(true);
        wake();
      })
      .catch(() => {
        if (!dead) setError(true);
      });
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') browse(false);
      if (event.key === 'Home' && event.target === canvas) reset();
    };
    window.addEventListener('keydown', keys);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      view?.dispose();
      window.removeEventListener('keydown', keys);
    };
  });
  return (
    <>
      <Title>{entry().name} · Encyclopedia · Starhood</Title>
      <main class="ec" data-open={browser()} style={{ '--accent': entry().color }}>
        <header>
          <a href="/vessel" aria-label="Return to Vessel">
            <Glyph name="left" /> Vessel
          </a>
          <span>
            <Glyph name="book" size={18} /> Encyclopedia
          </span>
          <button class="ec-browse" aria-expanded={browser() ? 'true' : 'false'} onClick={() => browse(!browser())}>
            {browser() ? 'Close' : 'Browse'} <Glyph name={browser() ? 'close' : 'layers'} />
          </button>
          <a class="ec-admiral" href="/admiral">
            <Glyph name="flag" />
            Admiral
          </a>
        </header>
        <section class="ec-stage" aria-label="3D model viewer">
          <canvas
            tabindex={0}
            ref={canvas}
            aria-label={entry().name + ' · Drag to orbit and scroll to zoom'}
            onPointerDown={() => patch({ spin: false })}
          />
          <Show when={!ready()}>
            <p role="status">{error() ? '3D preview unavailable' : 'Loading model…'}</p>
          </Show>
          <div class="ec-title">
            <small>
              {entry().origin} · {entry().type}
            </small>
            <h1>{entry().name}</h1>
            <Show when={entry().size}>
              <span>
                {entry().sizeLabel ?? 'Length'} <b>{entry().size}</b>
              </span>
            </Show>
          </div>
          <div class="ec-camera">
            <button aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
              <Glyph name="minus" />
            </button>
            <button aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
              <Glyph name="plus" />
            </button>
            <button aria-label="Fit model" onClick={reset}>
              <Glyph name="focus" />
            </button>
            <Show when={plain() || (capital() && inspection().detail === 'Hull')}>
              <button
                aria-pressed={inspection().spin ? 'true' : 'false'}
                onClick={() => patch({ spin: !inspection().spin })}
              >
                <Glyph name="orbit" /> Orbit
              </button>
            </Show>
          </div>
          <Show when={entry().id === 'aurora' || capital()?.orbit}>
            <a class="ec-follow" href={entry().id === 'aurora' ? '/vessel' : '/vessel?follow=' + entry().id}>
              Follow in Vessel <Glyph name="right" />
            </a>
          </Show>
        </section>
        <section class="ec-info">
          <div class="ec-views" aria-label="Model views" role="group">
            <For each={views()}>
              {(v) => (
                <button aria-pressed={inspection().detail === v ? 'true' : 'false'} onClick={() => setDetail(v)}>
                  {inspectionLabel(capital()!, v)}
                </button>
              )}
            </For>
            <Show when={port()}>
              {(p) => (
                <>
                  <button aria-pressed={inspection().detail === 'Hull' ? 'true' : 'false'} onClick={reset}>
                    Station
                  </button>
                  <For each={dockingOptions(p())}>
                    {(b) => (
                      <button
                        aria-pressed={inspection().detail === 'Scale' && inspection().berth === b ? 'true' : 'false'}
                        onClick={() => patch({ detail: 'Scale', berth: b })}
                      >
                        {berthNames[b]}
                      </button>
                    )}
                  </For>
                </>
              )}
            </Show>
            <For each={plain() ? angles : shots()}>
              {(name, i) => (
                <button
                  aria-pressed={inspection().shot === i() ? 'true' : 'false'}
                  onClick={() => patch({ shot: i(), spin: false })}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
          <Show when={inspection().detail === 'Weapons'}>
            <div class="ec-play">
              <button
                aria-label={playing() ? 'Pause salvo' : 'Play salvo'}
                onClick={() => {
                  if (inspection().seconds >= salvoDuration) patch({ seconds: 0 });
                  play(!playing());
                  wake();
                }}
              >
                {playing() ? <PauseIcon /> : <PlayIcon />}
              </button>
              <input
                aria-label="Salvo time"
                type="range"
                min="0"
                max={salvoDuration}
                step="0.01"
                value={inspection().seconds}
                onInput={(e) => {
                  play(false);
                  patch({ seconds: e.currentTarget.valueAsNumber });
                }}
              />
              <button
                aria-pressed={inspection().close ? 'true' : 'false'}
                onClick={() => patch({ close: !inspection().close })}
              >
                Hardpoint
              </button>
            </div>
          </Show>
          <Show when={port() && inspection().detail === 'Scale'}>
            <label class="ec-play">
              Approach{' '}
              <input
                aria-label="Docking approach"
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={inspection().approach}
                onInput={(e) => patch({ approach: e.currentTarget.valueAsNumber })}
              />{' '}
              Docked
            </label>
          </Show>
          <Show when={capital()?.hull === 'karuzara'}>
            <Show when={inspection().detail === 'Bays'}>
              <button onClick={() => patch({ track: !inspection().track })}>
                {inspection().track ? 'Return to bay' : 'Follow Falcon'}
              </button>
            </Show>
            <Show when={inspection().detail === 'Hull'}>
              <button
                onClick={() =>
                  patch({
                    test:
                      inspection().test === 'idle' ? 'linked' : inspection().test === 'linked' ? 'isolated' : 'idle',
                  })
                }
              >
                {inspection().test === 'idle'
                  ? 'Test jump field'
                  : inspection().test === 'linked'
                    ? 'Isolate bank 01'
                    : 'End field test'}
              </button>
            </Show>
          </Show>
          <p>
            {inspection().detail === 'Weapons'
              ? weapon()
              : inspection().detail === 'Scale' && capital()
                ? isFighter(capital()!.hull)
                  ? lineup
                  : 'UES Aurora shown alongside at the same scale.'
                : entry().description}
          </p>
        </section>
        <aside aria-label="Object index">
          <div class="ec-search">
            <label>
              <SearchIcon />
              <input
                type="search"
                aria-label="Search encyclopedia"
                placeholder="Search ships, stations, worlds…"
                value={query()}
                onInput={(e) => search(e.currentTarget.value)}
              />
            </label>
            <select
              aria-label="Object type"
              value={group() ?? ''}
              onChange={(e) => filter(categories.find((c) => c === e.currentTarget.value))}
            >
              <option value="">All objects</option>
              <For each={categories}>{(g) => <option>{g}</option>}</For>
            </select>
            <small>
              {items().length} {items().length === 1 ? 'entry' : 'entries'}
            </small>
          </div>
          <div class="ec-list" ref={catalog}>
            <For
              each={items()}
              fallback={
                <div class="ec-none">
                  No matching objects. <button onClick={clear}>Clear filters</button>
                </div>
              }
            >
              {(item) => (
                <button
                  aria-current={entry() === item ? 'true' : undefined}
                  onClick={() => choose(item)}
                  style={{ '--tone': item.color }}
                >
                  <i>
                    <Glyph name={icons[item.category]} size={18} />
                  </i>
                  <span>
                    {item.name}
                    <small>
                      {item.origin} · {item.type}
                    </small>
                  </span>
                  <Glyph name="right" size={14} />
                </button>
              )}
            </For>
          </div>
        </aside>
      </main>
    </>
  );
}
