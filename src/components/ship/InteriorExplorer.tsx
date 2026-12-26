import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { DispatchPanel, TrafficBoard } from './DispatchPanel';
import type { ShuttleControls } from './FreightPanel';
import { ZoomButton, ZoomNotice } from './ZoomNotice';
import type { ZoomHint } from '~/engine/ship-zoom';
import { Glyph } from '~/components/ui/icons';
import type { DeckStatus } from '~/engine/ship-ports';
import { decks, equipment, stations, type Action } from '~/engine/aurora/interior/layout';
import {
  choices,
  parentOf,
  findRoom,
  engineering,
  engineeringSpace,
  flightGallery,
  type InteriorFocus,
} from '~/engine/aurora/interior/navigation';
import { instruments } from '~/engine/aurora/interior/telemetry';
import type { InteriorFrame, interiorView } from '~/engine/aurora/interior/view';
import { deckLoad, flightLabel, type Flights } from '~/engine/aurora/sortie';
import type { Distribution } from '~/lib/flight/aurora/grid';
import { manifest, systems, type SystemId } from '~/lib/flight/aurora/manifest';
import { weapons, type Weapon } from '~/engine/aurora/exercise';
import { battery, circuitAt } from '~/engine/aurora/systems';
import { playhead } from '~/lib/flight/playback';

const stack = { level: 'stack' } as const,
  bridge = { level: 'bridge' } as const;
const roomCount = decks.reduce((count, d) => count + d.rooms.length, 0);
const directory = decks
  .flatMap((deck, i) =>
    choices({ level: 'deck', deck: i }).map((entry) => ({ ...entry, code: deck.id + ' · ' + entry.code })),
  )
  .concat(choices(bridge).map((entry) => ({ ...entry, code: 'A · ' + entry.code })));
const actions: Record<Action, string> = {
  navigation: 'Open navigation',
  tactical: 'Open tactical',
  solar: 'View inner solar',
  speed: 'Inspect velocity',
  course: 'Review course',
  wing: 'Launch fighters',
  shuttle: 'Launch shuttles',
  drill: 'Run weapons drill',
  bays: 'Inspect exterior bays',
  preview: 'Preview course',
};
type InteriorProps = {
  focus: InteriorFocus;
  shuttle: ShuttleControls;
  dispatchOpen: boolean;
  setDispatchOpen: (open: boolean) => void;
  status: DeckStatus;
  flights: Flights;
  launchable: boolean;
  grid: Distribution;
  showSystems: (id: SystemId) => void;
  go: (target?: InteriorFocus) => void;
  act: (action: Action, weapon?: Weapon) => void;
  mount: (render?: InteriorFrame) => void;
  wake: () => void;
  seek: (fraction: number) => void;
};
const accent = (value: number) => '#' + value.toString(16);
export function InteriorExplorer(props: InteriorProps) {
  let canvas!: HTMLCanvasElement;
  let directoryList!: HTMLDivElement;
  let controls: ReturnType<typeof interiorView> | undefined;
  const [hint, setHint] = createSignal<ZoomHint>();
  const [query, setQuery] = createSignal('');
  const [hover, setHover] = createSignal<number>();
  const [open, setOpen] = createSignal(true);
  const [labels, setLabels] = createSignal(true);
  const [failed, setFailed] = createSignal(false);
  const f = () => props.focus;
  const deck = createMemo(() => {
    const v = f();
    return 'deck' in v ? decks[v.deck] : decks[0];
  });
  const room = createMemo(() => {
    const v = f();
    return v.level === 'room' ? deck().rooms[v.room] : undefined;
  });
  const station = createMemo(() => {
    const v = f();
    return v.level === 'station' ? stations[v.station] : undefined;
  });
  const load = createMemo(() => deckLoad(props.flights), {
    equals: (a, b) =>
      a.eagles === b.eagles &&
      a.out === b.out &&
      a.petrels === b.petrels &&
      a.leadEagle === b.leadEagle &&
      a.leadPetrel === b.leadPetrel,
  });
  const circuit = () => circuitAt(f());
  const feed = () => props.grid.rows[circuit()];
  const linked = createMemo(() => systems.filter((id) => manifest[id].room === room()?.name && id !== circuit()));
  const data = createMemo(() => instruments(props.status, load(), props.grid));
  const duty = () => room() ?? station();
  const onBridge = () => f().level === 'bridge' || !!station();
  const wide = () => f().level === 'stack';
  const selected = () => {
    const v = f();
    return v.level === 'room' ? v.room : v.level === 'station' ? v.station : -1;
  };
  const items = createMemo(() => {
    const q = query().trim().toLowerCase();
    return q ? directory.filter((r) => (r.name + ' ' + r.code).toLowerCase().includes(q)) : choices(f());
  });
  const title = () => duty()?.name ?? (wide() ? 'Aurora' : onBridge() ? 'Bridge' : deck().name);
  const caption = () =>
    wide()
      ? decks.length + ' decks · ' + roomCount + ' compartments'
      : onBridge()
        ? 'Crown · ' + stations.length + ' stations'
        : deck().purpose;
  const metrics = () =>
    station()?.code === 'SYS'
      ? data().power
      : station()?.code.startsWith('COM')
        ? data().communications
        : data().metrics[duty()?.action ?? 'preview'];
  const action = () => duty()?.action;
  const roomWeapons = createMemo(() =>
    weapons.filter((w) => battery[w] === circuit() && (action() !== 'drill' || w === 'Flak')),
  );
  const actionName = (a: Action) =>
    a === 'wing' || a === 'shuttle'
      ? flightLabel(props.flights, a === 'wing' ? 'eagles' : 'petrels')
      : a === 'preview' && props.status.previewPlaying
        ? 'Pause preview'
        : actions[a];
  const can = (a: Action) =>
    a === 'wing' || a === 'shuttle'
      ? props.launchable
      : a === 'course' || a === 'preview'
        ? !!props.status.course
        : true;
  const command = (): Action =>
    action() === 'preview' && !props.status.planning ? 'navigation' : (action() ?? 'navigation');
  function activate() {
    if (!feed().online || station()?.code === 'SYS') {
      props.showSystems(circuit());
      return;
    }
    if (action() && can(command())) props.act(command());
  }
  function highlight(i?: number) {
    setHover(i);
    props.wake();
  }
  function go(target?: InteriorFocus) {
    setQuery('');
    setHover(undefined);
    props.go(target);
    if (target) {
      canvas.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        if (!directoryList?.isConnected) return;
        const row = directoryList.querySelector('[aria-current=true]');
        if (row) row.scrollIntoView({ block: 'nearest' });
        else directoryList.scrollTop = 0;
      });
    }
  }
  onSettled(() => {
    let dead = false;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('dialog')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (props.dispatchOpen) props.setDispatchOpen(false);
        else if (query()) setQuery('');
        else go(parentOf(f()));
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (e.key === 'Home') controls?.reset();
      if (e.target !== canvas && ['=', '+', '-'].includes(e.key))
        controls?.zoom(e.key === '-' ? 'out' : 'in', e.repeat);
    };
    window.addEventListener('keydown', key);
    canvas.focus({ preventScroll: true });
    import('~/engine/aurora/interior/view')
      .then(({ interiorView }) => {
        if (dead) return;
        controls = interiorView(
          canvas,
          () => ({
            focus: f(),
            labels: labels(),
            highlight: hover(),
            data: data(),
            open: open(),
            flights: props.flights,
          }),
          go,
          activate,
          props.wake,
          setHint,
        );
        props.mount(controls.render);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      window.removeEventListener('keydown', key);
      props.mount(undefined);
      controls?.dispose();
    };
  });

  return (
    <section
      class="ai-shell"
      aria-label="Aurora interiors"
      style={{ '--deck-accent': accent(wide() ? decks[0].color : (station()?.color ?? deck().color)) }}
    >
      <header class="ai-header">
        <button class="ai-back" aria-label="Back one level" onClick={() => go(parentOf(f()))}>
          <Glyph name="left" />
        </button>
        <nav aria-label="Interior location">
          <button onClick={() => go()}>Aurora</button>
          <button aria-label="Decks" aria-current={wide() ? 'page' : undefined} onClick={() => go(stack)}>
            Decks
          </button>
          <Show when={!wide()}>
            <button
              aria-current={f().level === 'deck' ? 'page' : undefined}
              onClick={() => go({ level: 'deck', deck: decks.indexOf(deck()) })}
            >
              Deck {deck().id}
            </button>
          </Show>
          <Show when={onBridge()}>
            <button aria-current={f().level === 'bridge' ? 'page' : undefined} onClick={() => go(bridge)}>
              Bridge
            </button>
          </Show>
          <Show when={duty()}>
            <strong>{title()}</strong>
          </Show>
        </nav>
        <span class="ai-clock">
          {props.status.preview ? 'Preview' : data().phase} · {data().utc}
        </span>
        <button class="ai-exit" aria-label="Return to ship" onClick={() => go()}>
          <Glyph name="close" />
          <span>Exit to ship</span>
        </button>
      </header>
      <div class="ai-scene">
        <canvas
          tabindex="0"
          ref={(el) => (canvas = el)}
          aria-label={
            title() + '. Drag to look around. Scroll or pinch to zoom. Select a location or use the directory.'
          }
        />
        <Show when={failed()}>
          <p role="alert">Couldn’t load the interior view. Return to the ship and try again.</p>
        </Show>
        <div class="ai-stamp">
          <i />
          {station()
            ? 'Station view'
            : wide()
              ? open()
                ? 'Hull cutaway'
                : 'Exterior'
              : onBridge()
                ? 'Command center'
                : room()
                  ? engineeringSpace(f())
                    ? 'Propulsion plant'
                    : 'Compartment view'
                  : 'Deck plan'}
        </div>
        <Show when={wide()}>
          <div class="ai-mode" role="group" aria-label="Hull display">
            <For each={['Cutaway', 'Exterior']}>
              {(mode) => (
                <button
                  aria-pressed={open() === (mode === 'Cutaway') ? 'true' : 'false'}
                  onClick={() => {
                    setOpen(mode === 'Cutaway');
                    props.wake();
                  }}
                >
                  {mode}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={props.dispatchOpen}>
          <TrafficBoard shuttle={props.shuttle} />
        </Show>
        <ZoomNotice hint={hint()} />
        <div class="ai-tools" role="group" aria-label="Interior camera">
          <ZoomButton direction="out" zoom={(direction) => controls?.zoom(direction)} />
          <ZoomButton direction="in" zoom={(direction) => controls?.zoom(direction)} />
          <button title="Reset view" aria-label="Reset view" onClick={() => controls?.reset()}>
            <Glyph name="focus" />
          </button>
          <Show when={!station()}>
            <button title="Top down" aria-label="Top down" onClick={() => controls?.top()}>
              <Glyph name="layers" />
            </button>
          </Show>
          <Show when={!duty() || engineeringSpace(f())}>
            <button
              aria-pressed={labels() ? 'true' : 'false'}
              onClick={() => {
                setLabels(!labels());
                props.wake();
              }}
            >
              Labels
            </button>
          </Show>
        </div>
        <Show when={!station()}>
          <button
            class="ai-bridge"
            onClick={() => go(f().level === 'bridge' ? { level: 'station', station: 0 } : bridge)}
          >
            <Glyph name="ship" size={16} /> {onBridge() ? 'Captain’s view' : 'Go to bridge'}
          </button>
        </Show>
      </div>
      <aside class="ai-index" hidden={props.dispatchOpen} aria-label="Ship directory">
        <div class="ai-info">
          <small>
            {engineeringSpace(f())
              ? 'Engineering'
              : wide()
                ? 'UES Aurora · CV-01'
                : (station()?.code ?? (room() ? equipment[room()!.fitting] : 'Deck ' + deck().id))}
          </small>
          <h2>{title()}</h2>
          <p>{duty()?.purpose ?? caption()}</p>
          <Show when={!query() && (onBridge() || deck().id === 'F' || action() === 'shuttle')}>
            <button class="ai-jump pf-open" onClick={() => props.setDispatchOpen(true)}>
              <Glyph name="layers" size={16} /> Trade routes &amp; cargo <Glyph name="right" size={14} />
            </button>
          </Show>
          <Show when={!query()}>
            <button
              class="ai-system"
              data-fault={!feed().online || feed().health < 100}
              aria-label="Manage ship systems"
              onClick={() => props.showSystems(circuit())}
            >
              <span>{duty() ? manifest[circuit()].name : 'Ship systems'}</span>
              <b>
                {duty()
                  ? (feed().online ? Math.floor(feed().health) + '%' : feed().status) + ' · ' + feed().power + ' PU'
                  : props.grid.used + ' / ' + props.grid.capacity + ' PU'}
              </b>
              <Glyph name="right" size={13} />
            </button>
          </Show>
          <Show when={!query() && linked().length}>
            <div class="ai-links">
              <For each={linked()}>
                {(id) => (
                  <button onClick={() => props.showSystems(id)}>
                    {manifest[id].name} ·{' '}
                    {props.grid.rows[id].online
                      ? Math.floor(props.grid.rows[id].health) + '%'
                      : props.grid.rows[id].status}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <Show when={room()?.name === 'Main engineering' && !query()}>
            <div class="ai-plant-controls">
              <For each={['Reactor', 'Drive']}>
                {(kind) => (
                  <div>
                    <span>{kind}s</span>
                    <For each={[1, 2, 3, 4]}>
                      {(n) => (
                        <button aria-label={'Inspect ' + kind + ' ' + n} onClick={() => go(findRoom(kind + ' ' + n))}>
                          {n}
                        </button>
                      )}
                    </For>
                  </div>
                )}
              </For>
            </div>
          </Show>
          <Show when={wide() && !query()}>
            <div class="ai-hubs">
              <button onClick={() => go(bridge)}>
                <Glyph name="compass" size={16} />
                Bridge
              </button>
              <button onClick={() => go(engineering)}>
                <Glyph name="orbit" size={16} />
                Engineering
              </button>
              <button onClick={() => go(flightGallery)}>
                <Glyph name="ship" size={16} />
                Hangars
              </button>
            </div>
          </Show>
          <Show
            when={
              !query() &&
              ((!!engineeringSpace(f()) && room()?.name !== 'Main engineering') || station()?.code === 'SYS')
            }
          >
            <button class="ai-jump" onClick={() => go(engineering)}>
              <Glyph name="orbit" size={16} />
              Main engineering
              <Glyph name="right" size={14} />
            </button>
          </Show>
          <Show when={duty() && !query()}>
            <For each={feed().online ? roomWeapons() : []}>
              {(weapon) => (
                <button class="ai-jump" onClick={() => props.act('drill', weapon)}>
                  <Glyph name="radar" size={16} /> Run{' '}
                  {
                    {
                      Flak: 'flak',
                      Plasma: 'plasma',
                      Missiles: 'missile',
                      Torpedoes: 'torpedo',
                      Defense: 'point defense',
                      Railguns: 'railgun',
                    }[weapon]
                  }{' '}
                  drill <Glyph name="right" size={14} />
                </button>
              )}
            </For>
            <Show when={action()}>
              <dl>
                <For each={metrics()} keyed={false}>
                  {(pair) => (
                    <div>
                      <dt>{pair()[0]}</dt>
                      <dd>{pair()[1]}</dd>
                    </div>
                  )}
                </For>
              </dl>
              <Show when={action() === 'preview' && props.status.planning && props.status.course}>
                {(course) => (
                  <label class="ai-scrub">
                    Course preview
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step=".001"
                      value={playhead(course(), props.status.state.elapsed)}
                      onInput={(e) => props.seek(e.currentTarget.valueAsNumber)}
                    />
                  </label>
                )}
              </Show>
              <button class="ai-action" disabled={!can(command())} onClick={activate}>
                {!feed().online
                  ? 'Check power'
                  : station()?.code === 'SYS'
                    ? 'Open power grid'
                    : can(command())
                      ? actionName(command())
                      : command() === 'wing' || command() === 'shuttle'
                        ? 'Secured for transit'
                        : 'No course plotted'}{' '}
                <Glyph name="right" size={16} />
              </button>
            </Show>
          </Show>
        </div>
        <div class="ai-search">
          <Glyph name="radar" size={16} />
          <input
            aria-label="Find a compartment or station"
            placeholder="Find room or station"
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value);
              directoryList.scrollTop = 0;
              highlight();
            }}
          />
          <Show when={query()}>
            <button aria-label="Clear search" onClick={() => setQuery('')}>
              <Glyph name="close" size={14} />
            </button>
          </Show>
        </div>
        <div class="ai-list" ref={(el) => (directoryList = el)} onPointerLeave={() => highlight()}>
          <For each={items()} fallback={<p>No matching rooms or stations.</p>}>
            {(item, index) => (
              <button
                onPointerEnter={() => {
                  if (!query()) highlight(index());
                }}
                aria-current={!query() && selected() === index() ? 'true' : undefined}
                onClick={() => go(item.target)}
                style={{
                  '--row-accent':
                    item.target.level === 'deck' ? accent(decks[item.target.deck].color) : 'var(--deck-accent)',
                }}
              >
                <b>{item.code}</b>
                <span>
                  {item.name}
                  <Show when={item.target.level === 'deck'}>
                    <small>{item.target.level === 'deck' && decks[item.target.deck].purpose}</small>
                  </Show>
                </span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
        </div>
        <div class="ai-strip" aria-label="Switch deck">
          <For each={decks}>
            {(d, i) => (
              <button
                aria-label={'Deck ' + d.id + ' · ' + d.name}
                aria-pressed={!wide() && d === deck() ? 'true' : 'false'}
                onClick={() => go({ level: 'deck', deck: i() })}
              >
                {d.id}
              </button>
            )}
          </For>
        </div>
      </aside>
      <Show when={props.dispatchOpen}>
        <aside class="ai-index pf-office" aria-label="Petrel dispatch">
          <div class="ai-info">
            <button class="pf-back" onClick={() => props.setDispatchOpen(false)}>
              <Glyph name="left" size={14} />
              {title()}
            </button>
            <h2>Petrel dispatch</h2>
          </div>
          <DispatchPanel
            shuttle={props.shuttle}
            elapsed={props.status.state.elapsed}
            initial="tranquility"
            bridge
            startHold={deck().id === 'F'}
          />
        </aside>
      </Show>
    </section>
  );
}
