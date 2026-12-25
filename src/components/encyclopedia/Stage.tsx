import { For, Show, createEffect, createMemo, createSignal, onSettled, useContext } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { auroraMetres } from '~/engine/canon-fleet';
import { capitals, craft, isCraft } from '~/engine/capital-table';
import { dockingOptions } from '~/engine/docking';
import { entryOf, type Entry } from '~/engine/encyclopedia';
import type { Inspection, encyclopediaView } from '~/engine/encyclopedia-view';
import { exforceFleet } from '~/engine/exforce-fleet';
import { loading, salvoDuration, type Offer, type StageView } from '~/engine/exhibit';
import { inspectionLabel, inspectionViews } from '~/engine/fleet-inspection';
import { berthNames } from '~/lib/flight/ship-docking';
import { Silhouette } from './EntryIcon';
import { ReadingContext } from './reading';

const lineup = craft.map((c) => c.name).join(', ') + ' and Petrel at matching scale.';
// Starhood's ships that have a hull to dock with. Bases and platforms stay home.
const ours = [
  { id: 'starhood:aurora', name: 'UES Aurora', metres: auroraMetres },
  ...capitals
    .filter((c) => !c.unit && !isCraft(c.hull) && c.span <= 3000 && !/station/i.test(c.name))
    .map((c) => ({ id: `starhood:${c.hull}`, name: c.name, metres: c.span })),
];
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
  }));
  const [playing, play] = createSignal(false);
  const [offer, setOffer] = createSignal<Offer>(loading);
  const capital = createMemo(() => ('capital' in props.entry.source ? props.entry.source.capital : undefined));
  const port = createMemo(() => ('port' in props.entry.source ? props.entry.source.port : undefined));
  const book = createMemo(() => ('exforce' in props.entry.source ? props.entry.source.exforce : undefined));
  const views = createMemo((): { detail: StageView; label: string }[] => {
    const ship = capital();
    return ship ? inspectionViews(ship).map((detail) => ({ detail, label: inspectionLabel(ship, detail) })) : offer().views;
  });
  const turns = () => !port() && !('site' in props.entry.source) && ['Hull', 'Battery', 'Bays'].includes(inspection().detail);
  // Any ship of the books may lie beside another, if the reader may know her.
  const mates = createMemo(() =>
    exforceFleet.filter((ship) => ship.id !== book()?.id && reading.open({ book: entryOf(ship.id)?.book })),
  );
  // Whoever may come to dock. One collar fits every clamp, so Starhood's own
  // ships are welcome as well.
  const guests = createMemo(() => {
    const { ships, craft: small } = offer().takes;
    const from = (category: 'Ships' | 'Small craft') => mates().filter((ship) => ship.category === category);
    return [
      { name: 'Ships', ships: ships ? from('Ships') : [] },
      { name: 'Small craft', ships: small ? from('Small craft') : [] },
      { name: 'Ships of Starhood', ships: ships ? ours : [] },
    ].filter((group) => group.ships.length);
  });
  let canvas!: HTMLCanvasElement;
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
  function setDetail(detail: StageView) {
    const autoplay = detail === 'Weapons' && !still();
    play(autoplay);
    patch({ detail, spin: false, seconds: autoplay ? 0 : 0.71, track: false, close: false, test: 'idle', approach: 1 });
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
        view = encyclopediaView(canvas, inspection, (o) => setOffer(o), wake);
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
      wake();
    },
  );
  onSettled(() => {
    start();
    const keys = (event: KeyboardEvent) => {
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
  const caption = createMemo(() => {
    const { detail } = inspection();
    if (detail === 'Weapons') return offer().weapon;
    if (detail === 'Docking') return offer().dock;
    if (detail !== 'Scale') return '';
    const ship = capital();
    if (ship) return isCraft(ship.hull) ? lineup : 'UES Aurora shown alongside at the same scale.';
    return book() && book()!.metres < 130 && !inspection().beside ? 'Beside an Eagle fighter, 17 m, and a person.' : '';
  });
  return (
    <section class="en-stage" aria-label="3D model viewer">
      <canvas
        tabindex={0}
        ref={canvas}
        aria-label={props.entry.name + ' · Drag to orbit and scroll to zoom'}
        onPointerDown={() => patch({ spin: false })}
      />
      <Show when={offer().status !== 'ready'}>
        <div class="en-wait" role="status">
          <Silhouette id={props.entry.id} />
          <p>
            <Show
              when={offer().status === 'failed'}
              fallback={
                <>
                  <i aria-hidden="true" /> {'species' in props.entry.source ? 'Carving the figure…' : 'Bringing it in…'}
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
          <For each={offer().shots}>
            {(name, i) => (
              <button
                type="button"
                aria-pressed={inspection().shot === i() ? 'true' : 'false'}
                onClick={() => patch({ shot: i(), spin: false })}
              >
                {name}
              </button>
            )}
          </For>
        </div>
        <Show when={offer().looks.length > 1 && !['Weapons', 'Docking', 'Scale'].includes(inspection().detail)}>
          <div class="en-views en-looks" aria-label="Looks" role="group">
            <For each={offer().looks}>
              {(look, i) => (
                <button
                  type="button"
                  aria-pressed={(inspection().look || offer().looks[0].id) === look.id ? 'true' : 'false'}
                  onClick={() => patch({ look: i() ? look.id : '', detail: 'Hull' })}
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
              type="button"
              aria-pressed={inspection().close ? 'true' : 'false'}
              onClick={() => patch({ close: !inspection().close })}
            >
              Hardpoint
            </button>
          </div>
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
        <Show when={book() && inspection().detail === 'Scale'}>
          <label class="en-play">
            Beside{' '}
            <select value={inspection().beside} onChange={(e) => patch({ beside: e.currentTarget.value })}>
              <option value="">{book()!.metres < 130 ? 'An Eagle fighter' : 'UES Aurora'}</option>
              <Show when={book()!.metres < 130}>
                <option value="aurora">UES Aurora</option>
              </Show>
              <For each={mates()}>
                {(ship) => (
                  <option value={ship.id}>
                    {ship.name} · {ship.metres.toLocaleString('en-US')} m
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
        <Show when={book() && inspection().detail === 'Docking'}>
          <label class="en-play">
            Dock{' '}
            <select onChange={(e) => patch({ beside: e.currentTarget.value, approach: 1 })}>
              <For each={guests()} keyed={(group) => group.name}>
                {(group) => (
                  <optgroup label={group().name}>
                    <For each={group().ships}>
                      {(ship) => (
                        <option value={ship.id} selected={ship.id === (inspection().beside || offer().guest)}>
                          {ship.name} · {ship.metres.toLocaleString('en-US')} m
                        </option>
                      )}
                    </For>
                  </optgroup>
                )}
              </For>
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
    </section>
  );
}
