import { For, Loading, Show, createEffect, createMemo, createSignal, lazy, onSettled, useContext } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { spotLink } from '~/components/carrier/place';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { craft, isCraft } from '~/engine/capital-table';
import { mates, ships, usualMate } from '~/engine/company';
import { isCraftId, readyCraft } from '~/engine/craft/plans';
import { dockingOptions } from '~/engine/docking';
import { entryOf, type Entry } from '~/engine/encyclopedia';
import type { Inspection, encyclopediaView } from '~/engine/encyclopedia-view';
import { loading, type Offer, type StageView } from '~/engine/exhibit';
import { baysOf, inspectionLabel, inspectionViews } from '~/engine/fleet-inspection';
import { canHide } from '~/engine/library';
import { refittable, shipFor } from '~/engine/part-pages';
import { berthNames } from '~/lib/flight/ship-docking';
import { BayControls } from '~/components/ship/BayControls';
import { createBayDesk } from '~/components/ship/bay-desk';
import { partById } from '~/lib/fitting/components';
import { Silhouette } from './EntryIcon';
import { ShipOptions } from './ShipOptions';
import { standing } from './pictures';
import { ReadingContext } from './reading';

// Try parts brings the whole fitting screen, and most readers never open it.
const TryParts = lazy(() => import('./TryParts'));

const lineup = craft.map((c) => c.name).join(', ') + ' and Petrel at matching scale.';
// The longest ship that is worth the try at a dock, in meters.
const longest = 5000;
// A ship that hides is lit at first, so that the reader sees her. One that sleeps is asleep.
const rest = ({ source }: Entry) => ('hull' in source && canHide(source.hull) ? 1 : 0);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The 3D stage. It stays in place while the reader goes from page to page, so
// there is one WebGL context for the whole visit. The code for the models
// loads after the words are on the screen.
export function Stage(props: { entry: Entry }) {
  const reading = useContext(ReadingContext);
  const [inspection, update] = createSignal<Inspection>((): Inspection => ({
    entry: props.entry,
    detail: 'Hull',
    spin: false,
    shot: 0,
    seconds: 0,
    close: false,
    track: false,
    berth: 'arm-a',
    approach: 1,
    test: 'idle',
    look: '',
    beside: '',
    awake: rest(props.entry),
  }));
  const [playing, play] = createSignal(false);
  const [offer, setOffer] = createSignal<Offer>(loading);
  const look = createMemo(() => offer().looks.find((l) => l.id === inspection().look));
  const [trying, tryOn] = createSignal<{ ship?: string; part?: string }>();
  const capital = createMemo(() => ('capital' in props.entry.source ? props.entry.source.capital : undefined));
  const bays = createBayDesk(
    createMemo(() => baysOf(capital())),
    () => wake(),
  );
  const port = createMemo(() => ('port' in props.entry.source ? props.entry.source.port : undefined));
  const views = createMemo((): { detail: StageView; label: string }[] => {
    const ship = capital();
    return ship ? inspectionViews(ship).map((detail) => ({ detail, label: inspectionLabel(ship, detail) })) : offer().views;
  });
  const turns = () => !port() && !('site' in props.entry.source) && ['Hull', 'Battery', 'Bays'].includes(inspection().detail);
  // Any ship may lie beside any other, if the reader may know her.
  const company = createMemo(() => mates(props.entry).filter(reading.open));
  const usual = createMemo(() => usualMate(props.entry));
  // Whoever may come to dock. One collar fits every clamp, so every fleet is welcome.
  const guests = createMemo(() => {
    const { ships: large, craft: small } = offer().takes;
    return ships.filter(
      (s) => s !== props.entry && (s.category === 'Ships' ? large && s.metres! <= longest : small) && reading.open(s),
    );
  });
  // The usual guest may be one that this reader has not met. Then the shortest
  // ship of the same books comes, or the list would name one that is not there.
  function visitor() {
    const chosen = inspection().beside,
      { guest, takes } = offer(),
      open = guests();
    if (open.some(({ id }) => id === (chosen || guest))) return chosen;
    const kin = open
      .filter((s) => s.universe === props.entry.universe && (s.category === 'Ships') === takes.ships)
      .sort((a, b) => a.metres! - b.metres!);
    return (kin[0] ?? open[0])?.id ?? '';
  }
  // The carrier and every craft aboard her stand in her gallery too.
  const navigate = useNavigate();
  const aboard = createMemo(() => {
    const { id } = props.entry;
    if (isCraftId(id) && readyCraft.includes(id)) return spotLink({ deck: 'gallery', craft: id });
    return id === 'simurgh' ? spotLink({ deck: 'gallery' }) : undefined;
  });
  // What the fitting screen opens with from this page.
  const trial = createMemo((): { ship?: string; part?: string } | undefined => {
    const s = props.entry.source;
    if ('part' in s) return shipFor(s.part) && { part: s.part };
    const id = 'capital' in s ? s.capital.hull : 'sol' in s ? s.sol : 'hull' in s ? s.hull : props.entry.id;
    return refittable.some((ship) => ship.id === id) ? { ship: id } : undefined;
  });
  // A sculpted people, cut out of its room, until the figure is there.
  const waiting = createMemo(() => standing(props.entry.id));
  let canvas!: HTMLCanvasElement;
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
      const seconds = Math.min(offer().seconds, inspection().seconds + dt);
      patch({ seconds });
      if (seconds === offer().seconds) play(false);
    }
    if (bays.playing()) bays.tick(dt);
    if (moving || playing() || bays.playing()) wake();
  }
  function patch(values: Partial<Inspection>) {
    update((state) => ({ ...state, ...values }));
    wake();
  }
  function setDetail(detail: StageView) {
    const autoplay = detail === 'Weapons' && !still();
    play(autoplay);
    if (detail === 'Doors') bays.enter(still());
    else bays.leave();
    patch({
      detail,
      spin: false,
      seconds: autoplay ? 0 : 0.71,
      track: false,
      close: false,
      test: 'idle',
      approach: 1,
      beside: detail === 'Docking' ? visitor() : inspection().beside,
      // Nothing fires asleep.
      awake: detail === 'Weapons' ? 1 : inspection().awake,
    });
  }
  // The slow way from one shape to the other.
  function rouse() {
    const from = inspection().awake,
      to = from < 0.5 ? 1 : 0;
    cancelAnimationFrame(rousing);
    if (still()) return patch({ awake: to });
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 5000);
      patch({ awake: from + (to - from) * t * t * (3 - 2 * t) });
      if (t < 1 && !dead) rousing = requestAnimationFrame(step);
    };
    rousing = requestAnimationFrame(step);
  }
  function reset() {
    setDetail('Hull');
    patch({ shot: 0 });
    view?.reset();
  }
  function start() {
    import('~/engine/encyclopedia-view')
      .then(({ encyclopediaView }) => {
        if (dead) return;
        view = encyclopediaView(canvas, () => ({ ...inspection(), bay: bays.show() }), (o) => setOffer(o), wake);
        wake();
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!dead) setOffer({ ...loading, status: 'failed' });
      });
  }
  createEffect(
    () => props.entry,
    () => {
      play(false);
      cancelAnimationFrame(rousing);
      wake();
    },
  );
  onSettled(() => {
    start();
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Home' && event.target === canvas) reset();
      if (event.code === 'Space' && event.target === canvas && inspection().detail === 'Doors') {
        event.preventDefault();
        if (!event.repeat) bays.fire();
      }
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
  // A ship that sleeps or hides goes through the change by hand, in her own words.
  const sleeping = createMemo(() => {
    if (inspection().detail !== 'Hull') return undefined;
    if (offer().sleeps) return { rouse: 'Wake it', rest: 'Let it sleep', from: 'Asleep', to: 'Awake' };
    // What a battle or a coat of paint shows, it shows lit.
    return offer().hides && !inspection().look
      ? { rouse: 'Power up', rest: 'Go dark', from: 'Cold and hidden', to: 'Hot' }
      : undefined;
  });
  const caption = createMemo(() => {
    const { detail } = inspection();
    if (detail === 'Weapons') return offer().weapon;
    if (detail === 'Doors') return partById(bays.desk().module)?.text ?? '';
    if (detail === 'Docking') return offer().dock;
    if (detail === 'Hull') return look()?.text ?? '';
    if (detail !== 'Scale') return '';
    const mate = entryOf(inspection().beside) ?? usual();
    if (mate) return `${mate.name}, ${mate.size}, shown alongside at the same scale.`;
    const ship = capital();
    return ship && isCraft(ship.hull) ? lineup : offer().scale || 'UES Aurora shown alongside at the same scale.';
  });
  return (
    <section class={['en-stage', { 'en-doors': inspection().detail === 'Doors' }]} aria-label="3D model viewer">
      <canvas
        tabindex={0}
        ref={canvas}
        aria-label={props.entry.name + ' · Drag to orbit, and scroll or pinch to zoom'}
        onPointerDown={() => patch({ spin: false })}
      />
      <Show when={offer().status !== 'ready'}>
        <div class="en-wait" role="status">
          <Show when={waiting()} fallback={<Silhouette id={props.entry.id} />}>
            {(picture) => <img class="en-still" src={picture().src} alt="" />}
          </Show>
          <p>
            <Show
              when={offer().status === 'failed'}
              fallback={
                <>
                  <i aria-hidden="true" /> {'species' in props.entry.source || 'figure' in props.entry.source ? 'Carving the figure…' : 'Bringing it in…'}
                </>
              }
            >
              The model did not load.{' '}
              <button
                type="button"
                onClick={() => {
                  setOffer(loading);
                  if (view) view.retry();
                  else start();
                }}
              >
                <Glyph name="reset" size={15} /> Try again
              </button>
            </Show>
          </p>
        </div>
      </Show>
      <div class="en-bar">
        <div class="en-camera" role="group" aria-label="Camera">
          <button type="button" aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
            <Glyph name="minus" />
          </button>
          <button type="button" aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
            <Glyph name="plus" />
          </button>
          <button type="button" aria-label="Fit model" onClick={reset}>
            <Glyph name="focus" />
          </button>
          <Show when={turns()}>
            <button
              type="button"
              aria-pressed={inspection().spin ? 'true' : 'false'}
              onClick={() => patch({ spin: !inspection().spin })}
            >
              <Glyph name="orbit" /> <span>Orbit</span>
            </button>
          </Show>
        </div>
        <div class="en-views" aria-label="Model views" role="group">
          <For each={views()} keyed={(v) => v.detail}>
            {(v) => (
              <button
                type="button"
                aria-pressed={inspection().detail === v().detail ? 'true' : 'false'}
                onClick={() => setDetail(v().detail)}
              >
                {v().label}
              </button>
            )}
          </For>
          <Show when={port()}>
            {(p) => (
              <>
                <button type="button" aria-pressed={inspection().detail === 'Hull' ? 'true' : 'false'} onClick={reset}>
                  Station
                </button>
                <For each={dockingOptions(p())}>
                  {(b) => (
                    <button
                      type="button"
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
        </div>
        {/* A model with other views has its close looks on the first of them. */}
        <Show when={offer().shots.length && (!offer().views.length || inspection().detail === 'Hull')}>
          <div class="en-views" role="group" aria-label="Close looks">
            <For each={offer().shots}>
              {(name, i) => (
                <button
                  type="button"
                  aria-pressed={inspection().shot === i() ? 'true' : 'false'}
                  onClick={() => {
                    cancelAnimationFrame(rousing);
                    // What there is to see close by is there when she is awake.
                    patch({
                      shot: i(),
                      spin: false,
                      awake: (offer().sleeps || offer().hides) && i() ? 1 : inspection().awake,
                      look: look()?.apart ? '' : inspection().look,
                    });
                  }}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={trial()}>
          {(ask) => (
            <div class="en-views" role="group" aria-label="Parts">
              <button type="button" onClick={() => tryOn(ask())}>
                {ask().part ? 'Try it on a ship' : 'Try parts'}
              </button>
            </div>
          )}
        </Show>
        <Show when={aboard()}>
          {(link) => (
            <div class="en-views" role="group" aria-label="Carrier">
              <button type="button" onClick={() => navigate(link())}>
                {props.entry.id === 'simurgh' ? 'Enter her gallery' : 'See her in the gallery'}
              </button>
            </div>
          )}
        </Show>
        <Show when={sleeping()}>
          {(words) => (
          <div class="en-play">
            <button type="button" onClick={rouse}>
              {inspection().awake < 0.5 ? words().rouse : words().rest}
            </button>
            <label>
              {words().from}{' '}
              <input
                aria-label={`From ${words().from.toLowerCase()} to ${words().to.toLowerCase()}`}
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
              {words().to}
            </label>
          </div>
          )}
        </Show>
        <Show when={offer().looks.length > 1 && !['Weapons', 'Doors', 'Docking', 'Scale'].includes(inspection().detail)}>
          <div class="en-views en-looks" aria-label="Looks" role="group">
            <For each={offer().looks}>
              {(look, i) => (
                <button
                  type="button"
                  aria-pressed={(inspection().look || offer().looks[0].id) === look.id ? 'true' : 'false'}
                  onClick={() =>
                    patch({ look: i() ? look.id : '', detail: 'Hull', shot: look.posed ? 0 : inspection().shot })
                  }
                >
                  {look.label}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={inspection().detail === 'Weapons'}>
          <div class="en-play">
            <button
              type="button"
              aria-label={playing() ? 'Pause salvo' : 'Play salvo'}
              onClick={() => {
                if (inspection().seconds >= offer().seconds) patch({ seconds: 0 });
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
              max={offer().seconds}
              step="0.01"
              value={inspection().seconds}
              onInput={(e) => {
                play(false);
                patch({ seconds: e.currentTarget.valueAsNumber });
              }}
            />
            <button
              type="button"
              aria-pressed={inspection().close ? 'true' : 'false'}
              onClick={() => patch({ close: !inspection().close })}
            >
              Hardpoint
            </button>
          </div>
        </Show>
        <Show when={inspection().detail === 'Doors'}>
          <BayControls state={bays} />
        </Show>
        <Show when={port() && inspection().detail === 'Scale'}>
          <label class="en-play">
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
        <Show when={company().length && inspection().detail === 'Scale'}>
          <label class="en-play">
            Beside{' '}
            <select onChange={(e) => patch({ beside: e.currentTarget.value })}>
              <Show when={!usual()}>
                <option value="">The other fighters</option>
              </Show>
              <ShipOptions ships={company()} chosen={inspection().beside || usual()?.id} />
            </select>
          </label>
        </Show>
        <Show when={inspection().detail === 'Docking'}>
          <label class="en-play">
            Dock{' '}
            <select onChange={(e) => patch({ beside: e.currentTarget.value, approach: 1 })}>
              <ShipOptions ships={guests()} chosen={inspection().beside || offer().guest} />
            </select>
          </label>
          <label class="en-play">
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
          <div class="en-views">
            <Show when={inspection().detail === 'Bays'}>
              <button type="button" onClick={() => patch({ track: !inspection().track })}>
                {inspection().track ? 'Return to bay' : 'Follow Falcon'}
              </button>
            </Show>
            <Show when={inspection().detail === 'Hull'}>
              <button
                type="button"
                onClick={() =>
                  patch({
                    test: inspection().test === 'idle' ? 'linked' : inspection().test === 'linked' ? 'isolated' : 'idle',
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
          </div>
        </Show>
        <Show when={caption()}>
          <p>{caption()}</p>
        </Show>
      </div>
      <Show when={trying()}>
        {(what) => (
          <Loading>
            <TryParts {...what()} close={() => tryOn(undefined)} />
          </Loading>
        )}
      </Show>
    </section>
  );
}
