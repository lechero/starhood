import { useLocation, useNavigate } from '@solidjs/router';
import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Silhouette } from '~/components/encyclopedia/EntryIcon';
import { fetchOutlines } from '~/components/encyclopedia/outlines';
import { Glyph } from '~/components/ui/icons';
import type { CarrierShow, News } from '~/engine/carrier/show';
import { carried, bandOf, fitsTube, metres, tubes } from '~/engine/carrier/ship';
import { sights, type SightId } from '~/engine/carrier/sights';
import { phases, saying } from '~/engine/carrier/sortie';
import { craftPlans, readyCraft, type CraftId } from '~/engine/craft/plans';
import type { CraftPlan } from '~/engine/craft/types';
import { entryLink } from '~/engine/encyclopedia-links';
import { spotLink, spotOf } from './place';
import './carrier.css';

// The Simurgh and her gallery, full screen. The address says what is on show,
// and everything to do with it lies over the picture.

const craft: readonly CraftId[] = readyCraft;
const longest = Math.max(...craft.map((id) => craftPlans[id].metres));
const idle: News = {
  built: 0,
  seen: false,
  sizes: {},
  place: 'ship',
  raised: false,
  turning: false,
  playing: false,
  seconds: 0,
  end: 0,
};
const n = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** What is the author's about a craft, and what is ours. */
const lengths: Record<CraftPlan['basis'], string> = {
  measured: 'Her length is measured from it.',
  worked: 'Her length is worked out from it.',
  ours: 'Her length is our own figure.',
};

export function Carrier() {
  const location = useLocation(),
    navigate = useNavigate();
  const spot = createMemo(() => spotOf(location.search, craft));
  const [news, setNews] = createSignal<News>(idle);
  const [broken, setBroken] = createSignal(false);
  const ready = createMemo(() => news().built === 1);
  const lit = createMemo(() => Object.keys(news().sizes).length > 0);
  const plan = createMemo(() => {
    const { craft: id } = spot();
    return id && { id, ...craftPlans[id] };
  });
  const size = createMemo(() => {
    const { craft: id } = spot();
    return id && news().sizes[id];
  });
  const flying = createMemo(() => news().place === 'trip');
  const sight = createMemo(() => sights.find(({ id }) => id === news().sight));
  const inside = createMemo(() => spot().deck === 'gallery');

  let page!: HTMLElement, canvas!: HTMLCanvasElement, layer!: HTMLDivElement, panel!: HTMLDivElement;
  let show: CarrierShow | undefined;
  // What the scene last said. The page hears it once a picture, however often it speaks.
  let told: News | undefined;
  let frame = 0,
    last = 0,
    dead = false,
    applied = '';
  const wake = () => {
    if (!frame && show && !dead) frame = requestAnimationFrame(draw);
  };
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    if (!show) return;
    const busy = show.render(dt);
    if (told) setNews(told);
    told = undefined;
    const marks = show.markers();
    // The nearest stand lowest in the picture. A name that would lie over another waits behind it.
    const pins = ([...layer.children] as HTMLElement[])
      .map((pin) => ({ pin, at: marks[pin.dataset.id as SightId] }))
      .sort((a, b) => (b.at?.y ?? 0) - (a.at?.y ?? 0));
    const shown: { x: number; y: number }[] = [],
      wide = canvas.clientWidth;
    for (const { pin, at } of pins) {
      const free = at && !shown.some(({ x, y }) => Math.abs(x - at.x) < 104 && Math.abs(y - at.y) < 30);
      pin.style.visibility = free ? 'visible' : 'hidden';
      if (!free) continue;
      shown.push(at);
      pin.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      // A name at the edge moves in, and its stem stays on the spot.
      const half = 4 * pin.textContent.length + 18;
      const inward = Math.max(0, half - at.x) - Math.max(0, at.x + half - wide);
      pin.style.setProperty('--in', `${Math.max(14 - half, Math.min(half - 14, inward)).toFixed(1)}px`);
    }
    if (busy) wake();
  }
  function start() {
    import('~/engine/carrier/show')
      .then(({ carrierShow }) => {
        if (dead) return;
        show = carrierShow(canvas, craft, wake, (state) => {
          told = state;
        });
        if (import.meta.env.DEV) Object.assign(window, { carrier: show });
        const first = spot();
        applied = spotLink(first);
        fit();
        wake();
        return show.open(first.craft ? 'craft' : first.deck, first.craft);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!dead) setBroken(true);
      });
  }
  /** Tells the camera which part of the picture the panel leaves free. */
  function fit() {
    if (!show || !panel) return;
    const all = page.getBoundingClientRect(),
      own = panel.getBoundingClientRect();
    if (own.width > all.width * 0.7 || (inside() && !spot().craft)) show.cover(0, all.bottom - own.top);
    else show.cover(own.width * (inside() ? 1 : 0.6), 0);
  }
  const go = (to: ReturnType<typeof spot>) => navigate(spotLink(to), { scroll: false });
  const step = (by: number) => {
    const { craft: id } = spot();
    const at = id ? craft.indexOf(id) + by : by > 0 ? 0 : craft.length - 1;
    go({ deck: 'gallery', craft: craft[(at + craft.length) % craft.length] });
  };
  function back() {
    const { craft: id, deck } = spot();
    if (flying() && id) show?.toCraft(id);
    else if (id) go({ deck: 'gallery' });
    else if (deck === 'gallery') go({ deck: 'ship' });
    else if (news().sight) show?.toShip();
  }
  const launch = () => {
    const { craft: id } = spot();
    if (id && ready()) show?.launch(id);
  };

  // The scene goes where the address says.
  createEffect(
    () => ({ to: spot(), go: ready() }),
    ({ to, go }) => {
      const key = spotLink(to);
      if (!show || !go || key === applied) return;
      applied = key;
      if (to.craft) show.toCraft(to.craft);
      else if (to.deck === 'gallery') show.toGallery();
      else show.toShip();
    },
  );
  onSettled(() => {
    fetchOutlines();
    start();
    const watch = new ResizeObserver(() => {
      fit();
      wake();
    });
    watch.observe(page);
    watch.observe(panel);
    const keys = (event: KeyboardEvent) => {
      const on = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || on.matches('input, select, textarea')) return;
      const key = event.key.toLowerCase();
      if (key === 'escape') back();
      // On the picture itself the arrows turn the camera.
      else if (key === 'arrowleft' && on !== canvas && inside()) step(-1);
      else if (key === 'arrowright' && on !== canvas && inside()) step(1);
      else if (key === 'l' && spot().craft) launch();
      else if (key === ' ' && flying() && !on.matches('button, a')) show?.play(!news().playing);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', keys);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener('keydown', keys);
      show?.dispose();
    };
  });

  const heading = createMemo(() => plan()?.name ?? (inside() ? 'The gallery' : 'Simurgh'));
  const under = createMemo(() => {
    const p = plan();
    if (p) return p.kind;
    return inside() ? `One of each craft she carries, at true size` : `Fleet carrier, ${n(metres)} m. Our own design`;
  });
  return (
    <main
      class="cv"
      ref={page}
      data-deck={spot().deck}
      data-craft={spot().craft ? 'yes' : 'no'}
      data-trip={flying() ? 'yes' : 'no'}
    >
      <canvas
        ref={canvas}
        tabindex={0}
        aria-label={`${heading()}. Drag or use the arrow keys to look round, and scroll or pinch to come closer.`}
        onClick={(event) => {
          const id = show?.pick(event.offsetX, event.offsetY);
          if (id && id !== spot().craft) go({ deck: 'gallery', craft: id });
        }}
      />
      {/* The same places are buttons in the panel, for the keyboard and a screen reader. */}
      <div class="cv-pins" ref={layer} aria-hidden="true">
        <Show
          when={inside()}
          fallback={
            <For each={sights}>
              {(s) => (
                <button type="button" tabindex={-1} data-id={s.id} onClick={() => show?.toShip(s.id)}>
                  <span>{s.name}</span>
                </button>
              )}
            </For>
          }
        >
          <For each={craft}>
            {(id) => (
              <button type="button" tabindex={-1} data-id={id} onClick={() => go({ deck: 'gallery', craft: id })}>
                <span>{craftPlans[id].name}</span>
              </button>
            )}
          </For>
        </Show>
      </div>

      <header class="cv-top">
        <Show
          when={inside()}
          fallback={
            <a class="cv-back" href={entryLink('simurgh')}>
              <Glyph name="book" size={17} /> <span>Encyclopedia</span>
            </a>
          }
        >
          <button type="button" class="cv-back" onClick={back}>
            <Glyph name="left" size={17} /> <span>{flying() ? 'To her stand' : plan() ? 'Gallery' : 'Outside'}</span>
          </button>
        </Show>
        <div>
          <h1>{heading()}</h1>
          <p>{under()}</p>
        </div>
      </header>

      <Show when={!news().seen || broken() || (inside() && !lit())}>
        <div class="cv-wait" role="status">
          <Silhouette id={spot().craft ?? 'simurgh'} />
          <Show
            when={!broken()}
            fallback={
              <p>
                The ship did not load.{' '}
                <button type="button" onClick={() => window.location.reload()}>
                  <Glyph name="reset" size={15} /> Try again
                </button>
              </p>
            }
          >
            <p>{inside() ? 'Lighting the gallery…' : 'Bringing her in…'}</p>
            <i style={{ '--done': String(news().built) }} />
          </Show>
        </div>
      </Show>

      <div class="cv-panel" ref={panel}>
        <Show when={flying() && plan()}>
          <div class="cv-trip">
            <p aria-live="polite">{news().phase ? saying[news().phase!] : ''}</p>
            <div class="cv-play">
              <button
                type="button"
                class="cv-round"
                aria-label={news().playing ? 'Pause' : 'Play'}
                onClick={() => show?.play(!news().playing)}
              >
                <Show when={news().playing} fallback={<b class="cv-go" />}>
                  <b class="cv-hold" />
                </Show>
              </button>
              <div class="cv-line">
                <input
                  type="range"
                  min="0"
                  max={news().end}
                  step="0.1"
                  value={news().seconds}
                  aria-label="Time in the flight"
                  aria-valuetext={`${clock(news().seconds)} of ${clock(news().end)}, ${news().phase}`}
                  onInput={(event) => show?.seek(event.currentTarget.valueAsNumber)}
                />
                <ol aria-hidden="true">
                  <For each={phases}>
                    {(name) => (
                      <li
                        data-now={news().phase === name ? 'yes' : 'no'}
                        style={{ left: `${(100 * (news().starts?.[name] ?? 0)) / (news().end || 1)}%` }}
                      />
                    )}
                  </For>
                </ol>
              </div>
              <span class="cv-time">{clock(news().seconds)}</span>
            </div>
            <div class="cv-row">
              <For each={['Catapult', 'Pass', 'Recovery', 'Lift'] as const}>
                {(name) => (
                  <button
                    type="button"
                    aria-pressed={news().phase === name ? 'true' : 'false'}
                    onClick={() => {
                      show?.seek((news().starts?.[name] ?? 0) + 0.1);
                      show?.play(true);
                    }}
                  >
                    {name}
                  </button>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={!flying() && plan()}>
          {(p) => (
            <section class="cv-card" aria-label={p().name}>
              <p class="cv-role">{p().role}</p>
              <dl>
                <div>
                  <dt>Length</dt>
                  <dd>{n(p().metres)} m</dd>
                </div>
                <Show when={size()}>
                  {(m) => (
                    <>
                      <div>
                        <dt>Across</dt>
                        <dd>{n(m().span)} m</dd>
                      </div>
                      <div>
                        <dt>Height</dt>
                        <dd>{n(m().height)} m</dd>
                      </div>
                      <div>
                        <dt>Aboard</dt>
                        <dd>{carried[bandOf(m())]}</dd>
                      </div>
                    </>
                  )}
                </Show>
              </dl>
              <div class="cv-do">
                <button type="button" class="cv-main" disabled={!ready()} onClick={launch}>
                  <Glyph name="rocket" size={17} /> Launch her
                </button>
                <button
                  type="button"
                  aria-pressed={news().raised ? 'true' : 'false'}
                  disabled={!ready()}
                  onClick={() => show?.raise(!news().raised)}
                >
                  <Glyph name={news().raised ? 'reverse' : 'up'} size={17} />{' '}
                  {news().raised ? 'Set her down' : 'Look under her'}
                </button>
                <Show when={news().turns !== false}>
                  <button
                    type="button"
                    aria-pressed={news().turning && !news().raised ? 'true' : 'false'}
                    disabled={!ready() || news().raised}
                    onClick={() => show?.turn(!news().turning)}
                  >
                    <Glyph name="orbit" size={17} /> Turntable
                  </button>
                </Show>
              </div>
              <Show when={news().demo}>
                {(modules) => (
                  <div class="cv-demo" role="group" aria-label="Weapons bays">
                    <button type="button" onClick={() => show?.demo()?.doors(true)}>
                      Open the bays
                    </button>
                    <button type="button" onClick={() => show?.demo()?.doors(false)}>
                      Shut them
                    </button>
                    <For each={modules()}>
                      {(part) => (
                        <button type="button" onClick={() => show?.demo()?.choose(part.id)}>
                          {part.name}
                        </button>
                      )}
                    </For>
                  </div>
                )}
              </Show>
              <p class="cv-note">
                <Show when={size()}>
                  {(m) => (
                    <>
                      {fitsTube(m())
                        ? `On duty she leaves by one of the ${2 * tubes.side} tubes. From here she takes the catapult. `
                        : 'She is too broad for a tube, so she takes the catapult. '}
                    </>
                  )}
                </Show>
                <Show when={p().sources.length} fallback="Her hull and her length are our own design.">
                  <>
                    Ryk Brown’s own page on her:{' '}
                    <For each={p().sources}>
                      {(source, i) => (
                        <>
                          {i() ? ', ' : ''}
                          <a href={source.url} target="_blank" rel="noopener">
                            {source.title}
                          </a>
                        </>
                      )}
                    </For>
                    . {lengths[p().basis]} The model is ours.
                  </>
                </Show>{' '}
                <a href={entryLink(p().id)}>More in the encyclopedia</a>
              </p>
            </section>
          )}
        </Show>

        <Show when={!inside()}>
          <section class="cv-card cv-ship" aria-label="Simurgh">
            <p class="cv-role" aria-live="polite">
              {sight()?.text ??
                'Small craft come home over her stern and leave by her bow. Nothing on her deck ever meets anything else.'}
            </p>
            <div class="cv-do">
              <button type="button" class="cv-main" onClick={() => go({ deck: 'gallery' })}>
                <Glyph name="right" size={17} /> Into the gallery
              </button>
            </div>
            <div class="cv-row" role="group" aria-label="Look at">
              <button type="button" aria-pressed={news().sight ? 'false' : 'true'} onClick={() => show?.toShip()}>
                Whole ship
              </button>
              <For each={sights}>
                {(s) => (
                  <button
                    type="button"
                    aria-pressed={news().sight === s.id ? 'true' : 'false'}
                    onClick={() => show?.toShip(s.id)}
                  >
                    {s.name}
                  </button>
                )}
              </For>
            </div>
          </section>
        </Show>

        <Show when={inside() && !flying()}>
          <nav class="cv-pick" aria-label="Craft in the gallery">
            <For each={craft}>
              {(id) => (
                <button
                  type="button"
                  aria-current={spot().craft === id ? 'true' : undefined}
                  onClick={() => go({ deck: 'gallery', craft: id })}
                >
                  {/* All of them at one scale. */}
                  <span style={{ width: `${(100 * craftPlans[id].metres) / longest}%` }}>
                    <Silhouette id={id} />
                  </span>
                  <b>{craftPlans[id].name}</b>
                  <small>{n(craftPlans[id].metres)} m</small>
                </button>
              )}
            </For>
          </nav>
        </Show>
      </div>
    </main>
  );
}
