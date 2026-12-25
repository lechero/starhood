import { Title } from '@solidjs/meta';
import { useLocation, useSearchParams } from '@solidjs/router';
import { For, Loading, Show, createEffect, createMemo, createSignal, lazy, onSettled } from 'solid-js';
import { Glyph, SearchIcon, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { FleetChart } from '~/components/encyclopedia/FleetChart';
import { Reader } from '~/components/encyclopedia/Reader';
import { standing } from '~/components/encyclopedia/pictures';
import { Thumb } from '~/components/encyclopedia/Thumb';
import { HeightLineup, SpeciesFigure } from '~/components/encyclopedia/SpeciesFigure';
import { encyclopedia, entryById, hidden, searchEntries, titleOf, type Entry } from '~/engine/encyclopedia';
import { armamentText, libraryHull, yardstick, yardstickNames } from '~/engine/library-hulls';
import { refittable, shipFor } from '~/engine/part-pages';
import {
  covered,
  kindIds,
  kinds,
  lateDiscovery,
  parseReading,
  settingOf,
  universeIds,
  universes,
  type Kind,
  type Reading,
} from '~/lib/encyclopedia/page';
import { isSculpted } from '~/engine/life/bodies';
import { inspectionLabel, inspectionViews } from '~/engine/fleet-inspection';
import type { Inspection, encyclopediaView } from '~/engine/encyclopedia-view';
import { craft, isCraft, type Detail } from '~/engine/capitals';
import { dockingOptions } from '~/engine/docking';
import { berthNames } from '~/lib/flight/ship-docking';
import { arsenal, isArmed, portsFor, salvoDuration } from '~/engine/fleet-arsenal';
import '~/components/ship/encyclopedia.css';

// Try parts brings the whole fitting screen, and most readers never open it.
const TryParts = lazy(() => import('~/components/encyclopedia/TryParts'));
// The drawings of ideas and battles come with the first page that has one.
const Scene = lazy(() => import('~/components/encyclopedia/Scene'));

const icons = {
  ship: 'ship',
  craft: 'rocket',
  ordnance: 'radar',
  part: 'cube',
  station: 'layers',
  outpost: 'industry',
  world: 'orbit',
  species: 'people',
  organization: 'flag',
  technology: 'stars',
  battle: 'shield',
  guide: 'compass',
} as const satisfies Record<Kind, string>;
/** Kinds that have a page. A universe that waits for its author can leave some empty. */
const listed = kindIds.filter((id) => encyclopedia.some((entry) => entry.kind === id));
const readKey = 'starhood:read';
const angles = ['Angled', 'Top down', 'Side'];
const lineup = craft.map((c) => c.name).join(', ') + ' and Petrel at matching scale.';

export default function Encyclopedia() {
  const location = useLocation();
  const [, navigate] = useSearchParams<{ object?: string; universe?: string }>();
  const asked = createMemo(() => new URLSearchParams(location.search));
  const entry = createMemo(() => entryById(asked().get('object') ?? 'avendahl') ?? encyclopedia[0]);
  const universe = createMemo(() => universeIds.find((id) => id === asked().get('universe')));
  const [query, search] = createSignal('');
  const [group, filter] = createSignal<Kind>();
  const [browser, browse] = createSignal(false);
  const [reading, read] = createSignal<Reading>({});
  // Covers lifted one at a time. They come back with the next visit.
  const [lifted, setLifted] = createSignal<ReadonlySet<string>>(new Set());
  const lift = (key: string) => setLifted((keys) => new Set([...keys, key]));
  const items = createMemo(() => searchEntries(query(), { kind: group(), universe: universe(), reading: reading() }));
  /** The whole page gives an ending away, and nobody has asked for it. */
  const closed = createMemo(() => covered(entry().spoils, entry().universe, reading()) && !lifted().has(entry().id));
  const name = createMemo(() => (closed() ? lateDiscovery : entry().name));
  /** A ship that hides is lit at first, and a world that sleeps is asleep. */
  const rest = (source: Entry['source']) => ('hull' in source && libraryHull(source.hull)?.hides ? 1 : 0);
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
    awake: rest(entry().source),
    hurt: false,
    company: 0,
    look: 0,
  }));
  const [playing, play] = createSignal(false);
  const [length, setLength] = createSignal(salvoDuration);
  const [trying, tryOn] = createSignal<{ ship?: string; part?: string }>();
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
  /** A ship that is only in the encyclopedia. */
  const library = createMemo(() => {
    const s = entry().source;
    return 'hull' in s ? libraryHull(s.hull) : undefined;
  });
  const figure = createMemo(() => {
    const s = entry().source;
    return 'figure' in s ? s.figure : undefined;
  });
  /** A people that stands there in the round. */
  const sculpture = createMemo(() => !!figure() && isSculpted('tns-' + figure()));
  const fleet = createMemo(() => {
    const s = entry().source;
    return 'fleet' in s ? s.fleet : undefined;
  });
  const scene = createMemo(() => {
    const s = entry().source;
    return 'scene' in s ? s : undefined;
  });
  /** A page with a drawing or with words alone. It needs no 3D code at all. */
  const flat = createMemo(
    () => closed() || (!!figure() && !sculpture()) || !!fleet() || !!scene() || 'text' in entry().source,
  );
  const views = createMemo((): { key: Detail; label: string }[] => {
    const ship = capital(),
      hull = library();
    if (ship) return inspectionViews(ship).map((key) => ({ key, label: inspectionLabel(ship, key) }));
    if (sculpture())
      return [
        { key: 'Hull', label: 'Figure' },
        ...(figure() === 'human' ? [] : [{ key: 'Scale' as const, label: 'Beside a human' }]),
      ];
    if (!hull) return [];
    return [
      { key: 'Hull', label: 'Hull' },
      ...(armamentText(hull.ship) ? [{ key: 'Weapons' as const, label: 'Weapons' }] : []),
      { key: 'Scale', label: 'Scale' },
    ];
  });
  const weapon = createMemo(() => {
    const hull = capital()?.hull,
      ship = library()?.ship;
    if (ship) return armamentText(ship);
    return hull && isArmed(hull) ? arsenal[hull].name + ' · ' + portsFor(hull).length + ' guns' : '';
  });
  const beside = createMemo(() => {
    const hull = library(),
      ship = capital();
    if (sculpture())
      return 'An average human stands alongside at the same scale. The marks on the pole are 10 cm apart.';
    if (hull) return yardstickNames[yardstick(hull.metres)] + ' shown alongside at the same scale.';
    return ship && (isCraft(ship.hull) ? lineup : 'UES Aurora shown alongside at the same scale.');
  });
  /** What the fitting screen opens with from this page. */
  const trial = createMemo((): { ship?: string; part?: string } | undefined => {
    const s = entry().source;
    if ('part' in s) return shipFor(s.part) && { part: s.part };
    const id = 'capital' in s ? s.capital.hull : 'vessel' in s ? s.vessel : 'hull' in s ? s.hull : entry().id;
    return refittable.some((ship) => ship.id === id) ? { ship: id } : undefined;
  });
  const [scaled, setScaled] = createSignal(true);
  const plain = () => !capital() && !library() && !port() && !sculpture() && !('site' in entry().source);
  const angled = createMemo(() =>
    plain() ? angles : library() ? ['Whole ship', ...library()!.spec.views.map((v) => v.label)] : shots(),
  );
  let canvas!: HTMLCanvasElement;
  let catalog!: HTMLDivElement;
  let page!: HTMLDivElement;
  let heading!: HTMLHeadingElement;
  let view: ReturnType<typeof encyclopediaView> | undefined;
  let frame = 0,
    last = 0,
    rousing = 0,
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
      const seconds = Math.min(length(), inspection().seconds + dt);
      patch({ seconds });
      if (seconds === length()) play(false);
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
    patch({
      detail,
      spin: false,
      seconds: autoplay ? 0 : 0.71,
      track: false,
      close: false,
      test: 'idle',
      approach: 1,
      // Nothing fires asleep.
      awake: detail === 'Weapons' ? 1 : inspection().awake,
      hurt: false,
      company: 0,
      look: 0,
    });
  }
  function open(id: string) {
    navigate({ object: id }, { scroll: false });
    browse(false);
  }
  /** From a link in the text. A screen reader and the keyboard go on from the new heading. */
  function follow(id: string) {
    open(id);
    requestAnimationFrame(() => heading.focus());
  }
  function clear() {
    search('');
    filter(undefined);
    navigate({ universe: undefined }, { scroll: false });
  }
  function finish(books: number) {
    const to = { ...reading(), [entry().universe]: books };
    read(to);
    localStorage.setItem(readKey, JSON.stringify(to));
  }
  /** The slow way from one shape to the other. */
  function wakeHer() {
    const to = inspection().awake < 0.5 ? 1 : 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return patch({ awake: to });
    const from = inspection().awake,
      start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 5000);
      patch({ awake: from + (to - from) * t * t * (3 - 2 * t) });
      if (t < 1 && !dead) rousing = requestAnimationFrame(step);
    };
    cancelAnimationFrame(rousing);
    rousing = requestAnimationFrame(step);
  }
  function reset() {
    setDetail('Hull');
    patch({ shot: 0 });
    view?.reset();
  }
  createEffect(entry, () => {
    play(false);
    setShots([]);
    setLength(salvoDuration);
    cancelAnimationFrame(rousing);
    page?.scrollTo(0, 0);
    catalog?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
    wake();
  });
  // The 3D code comes with the first page that has something to turn.
  let asking = false;
  createEffect(flat, (still) => {
    if (still || asking) return;
    asking = true;
    import('~/engine/encyclopedia-view')
      .then(({ encyclopediaView }) => {
        if (dead) return;
        view = encyclopediaView(canvas, inspection, setShots, setLength, wake);
        setReady(true);
        wake();
      })
      .catch(() => {
        if (!dead) setError(true);
      });
  });
  onSettled(() => {
    read(parseReading(localStorage.getItem(readKey)));
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !trying()) browse(false);
      if (event.key === 'Home' && event.target === canvas) reset();
    };
    window.addEventListener('keydown', keys);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(rousing);
      view?.dispose();
      window.removeEventListener('keydown', keys);
    };
  });
  return (
    <>
      <Title>{name()} · Encyclopedia · Starhood</Title>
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
        <div class="ec-page" ref={page} data-flat={flat()}>
          <section class="ec-stage" aria-label={flat() ? 'Picture' : '3D model viewer'}>
            <canvas
              hidden={flat()}
              tabindex={0}
              ref={canvas}
              aria-label={entry().name + ' · Drag to orbit and scroll to zoom'}
              onPointerDown={() => patch({ spin: false })}
            />
            <Show when={!closed() && sculpture() && !shots().length && standing(figure()!)}>
              {(still) => <img class="ec-still" src={still().src} alt="" />}
            </Show>
            <Show when={!flat() && (!ready() || (sculpture() && !shots().length))}>
              <p role="status">
                {error() ? '3D preview unavailable' : sculpture() ? 'Sculpting the figure…' : 'Loading model…'}
              </p>
            </Show>
            <div class="ec-title">
              <small>{closed() ? settingOf(entry().universe).name : entry().origin + ' · ' + entry().type}</small>
              <h1 ref={heading} tabindex={-1}>
                {name()}
              </h1>
              <Show when={entry().size && !closed()}>
                <span>
                  {entry().sizeLabel ?? 'Length'} <b>{entry().size}</b>
                </span>
              </Show>
            </div>
            <Show when={!closed()}>
              <Show when={!sculpture() && figure()} keyed>
                {(id) => <SpeciesFigure id={id} />}
              </Show>
              <Show when={fleet()} keyed>
                {(id) => <FleetChart faction={id} scaled={scaled()} reading={reading()} open={follow} />}
              </Show>
              <Show when={scene()} keyed>
                {(source) => (
                  <Loading fallback={<p>Drawing…</p>}>
                    <Scene source={source} reading={reading()} open={follow} />
                  </Loading>
                )}
              </Show>
            </Show>
            <Show when={!flat()}>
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
                <Show when={plain() || ((capital() || library() || sculpture()) && inspection().detail === 'Hull')}>
                  <button
                    aria-pressed={inspection().spin ? 'true' : 'false'}
                    onClick={() => patch({ spin: !inspection().spin })}
                  >
                    <Glyph name="orbit" /> Orbit
                  </button>
                </Show>
              </div>
            </Show>
            <Show when={entry().id === 'aurora' || capital()?.orbit}>
              <a class="ec-follow" href={entry().id === 'aurora' ? '/vessel' : '/vessel?follow=' + entry().id}>
                Follow in Vessel <Glyph name="right" />
              </a>
            </Show>
          </section>
          <section class="ec-info">
            <Show
              when={!closed()}
              fallback={
                <>
                  <p>
                    This page gives away something from{' '}
                    {settingOf(entry().universe).books?.[entry().spoils! - 1] ?? 'the book'}.
                  </p>
                  <button onClick={() => lift(entry().id)}>Show it</button>
                </>
              }
            >
              <Show when={fleet()}>
                <div class="ec-views" aria-label="Fleet chart" role="group">
                  <button aria-pressed={scaled() ? 'true' : 'false'} onClick={() => setScaled(true)}>
                    True scale
                  </button>
                  <button aria-pressed={scaled() ? 'false' : 'true'} onClick={() => setScaled(false)}>
                    By class
                  </button>
                </div>
              </Show>
              <Show when={!flat()}>
                <div class="ec-views" aria-label="Model views" role="group">
                  <For each={views()}>
                    {(v) => (
                      <button
                        aria-pressed={inspection().detail === v.key ? 'true' : 'false'}
                        onClick={() => setDetail(v.key)}
                      >
                        {v.label}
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
                              aria-pressed={
                                inspection().detail === 'Scale' && inspection().berth === b ? 'true' : 'false'
                              }
                              onClick={() => patch({ detail: 'Scale', berth: b })}
                            >
                              {berthNames[b]}
                            </button>
                          )}
                        </For>
                      </>
                    )}
                  </Show>
                  <For each={(library() || sculpture()) && inspection().detail !== 'Hull' ? [] : angled()}>
                    {(name, i) => (
                      <button
                        aria-pressed={
                          inspection().shot === i() && !inspection().company && !inspection().look ? 'true' : 'false'
                        }
                        onClick={() =>
                          patch({
                            shot: i(),
                            spin: false,
                            awake: library() && i() ? 1 : inspection().awake,
                            company: 0,
                            look: 0,
                          })
                        }
                      >
                        {name}
                      </button>
                    )}
                  </For>
                  <Show when={inspection().detail === 'Hull' && library()?.hurt}>
                    {(damage) => (
                      <button
                        aria-pressed={inspection().hurt ? 'true' : 'false'}
                        onClick={() => patch({ hurt: !inspection().hurt, company: 0, look: 0 })}
                      >
                        {damage().label}
                      </button>
                    )}
                  </Show>
                  <For each={inspection().detail === 'Hull' ? library()?.looks : []}>
                    {(look, i) => (
                      <button
                        aria-pressed={inspection().look === i() + 1 ? 'true' : 'false'}
                        onClick={() =>
                          patch({ look: inspection().look === i() + 1 ? 0 : i() + 1, hurt: false, company: 0, shot: 0 })
                        }
                      >
                        {look.label}
                      </button>
                    )}
                  </For>
                  <For each={inspection().detail === 'Hull' ? library()?.company : []}>
                    {(group, i) => (
                      <button
                        aria-pressed={inspection().company === i() + 1 ? 'true' : 'false'}
                        onClick={() =>
                          patch({
                            company: inspection().company === i() + 1 ? 0 : i() + 1,
                            look: 0,
                            hurt: false,
                            shot: 0,
                            spin: false,
                          })
                        }
                      >
                        {group.label}
                      </button>
                    )}
                  </For>
                  <Show when={trial()}>
                    {(with_) => (
                      <button class="ec-fit" onClick={() => tryOn(with_())}>
                        {with_().part ? 'Try it on a ship' : 'Try parts'}
                      </button>
                    )}
                  </Show>
                </div>
              </Show>
              <Show
                when={
                  (library()?.spec.sleeps || library()?.hides) && inspection().detail === 'Hull' && !inspection().hurt
                }
              >
                <div class="ec-play">
                  <button onClick={wakeHer}>
                    {library()?.hides
                      ? inspection().awake < 0.5
                        ? 'Power up'
                        : 'Go dark'
                      : inspection().awake < 0.5
                        ? 'Wake it'
                        : 'Let it sleep'}
                  </button>
                  <label>
                    {library()?.hides ? 'Cold and hidden' : 'Asleep'}{' '}
                    <input
                      aria-label={library()?.hides ? 'From cold and hidden to hot' : 'From asleep to awake'}
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={inspection().awake}
                      onInput={(e) => {
                        cancelAnimationFrame(rousing);
                        patch({ awake: e.currentTarget.valueAsNumber });
                      }}
                    />{' '}
                    {library()?.hides ? 'Hot' : 'Awake'}
                  </label>
                </div>
              </Show>
              <Show when={inspection().detail === 'Weapons'}>
                <div class="ec-play">
                  <button
                    aria-label={playing() ? 'Pause salvo' : 'Play salvo'}
                    onClick={() => {
                      if (inspection().seconds >= length()) patch({ seconds: 0 });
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
                    max={length()}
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
                          inspection().test === 'idle'
                            ? 'linked'
                            : inspection().test === 'linked'
                              ? 'isolated'
                              : 'idle',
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
              <p class="ec-lead">
                {(inspection().detail === 'Weapons' && weapon()) ||
                  (inspection().detail === 'Scale' && beside()) ||
                  (inspection().detail === 'Hull' && library()?.looks?.[inspection().look - 1]?.text) ||
                  entry().description}
              </p>
              <Show when={figure()} keyed>
                {(id) => <HeightLineup id={id} open={follow} />}
              </Show>
              <Reader entry={entry()} reading={reading()} lifted={lifted()} lift={lift} finish={finish} open={follow} />
            </Show>
          </section>
        </div>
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
            {/* Without `off` the browser puts back an older choice when a reader returns to the page. */}
            <select
              aria-label="Object type"
              autocomplete="off"
              value={group() ?? ''}
              onChange={(e) => filter(kindIds.find((id) => id === e.currentTarget.value))}
            >
              <option value="">All objects</option>
              <For each={listed}>{(id) => <option value={id}>{kinds[id]}</option>}</For>
            </select>
            <select
              aria-label="Universe"
              autocomplete="off"
              value={universe() ?? ''}
              onChange={(e) => navigate({ universe: e.currentTarget.value || undefined }, { scroll: false })}
            >
              <option value="">All universes</option>
              <For each={universeIds}>{(id) => <option value={id}>{universes[id].name}</option>}</For>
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
                  onClick={() => open(item.id)}
                  style={{ '--tone': item.color }}
                >
                  <i>
                    <Glyph name={icons[item.kind]} size={18} />
                    <Show when={!covered(item.spoils, item.universe, reading())}>
                      <Thumb entry={item} />
                    </Show>
                  </i>
                  <span>
                    {titleOf(item, reading())}
                    <small>{hidden(item, reading()) ? kinds[item.kind] : item.origin + ' · ' + item.type}</small>
                  </span>
                  <Show when={!universe()}>
                    <small class="ec-from">{universes[item.universe].name}</small>
                  </Show>
                </button>
              )}
            </For>
          </div>
        </aside>
        <Show when={trying()}>
          {(with_) => (
            <Loading>
              <TryParts {...with_()} close={() => tryOn(undefined)} />
            </Loading>
          )}
        </Show>
      </main>
    </>
  );
}
