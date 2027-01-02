import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { atWorld, type Site } from '~/engine/outposts/catalog';
import { miningBerth, shiftAt, shiftSeconds, shiftViews, workboats, type ShiftView } from '~/engine/mining-shift';
import { beltSite } from '~/lib/flight/ship-belt';
import { extractionRate, type Survey, type Mining } from '~/lib/flight/ship-mining';
import { baysOf, inspectionLabel, inspectionViews } from '~/engine/fleet-inspection';
import { partById } from '~/lib/fitting/components';
import { BayControls } from './BayControls';
import { createBayDesk } from './bay-desk';
import { arsenal, isArmed, portTiming, portsFor, salvoDuration } from '~/engine/fleet-arsenal';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import { lengthM } from '~/engine/aurora/airframes';
import { approachDistance, assignedDock, canReserve, dockingOptions } from '~/engine/docking';
import { approachSeconds, berthNames, enclosed, type Berth } from '~/lib/flight/ship-docking';
import { EntryLink } from '~/components/ui/EntryLink';
import { designFor, designs, facilitiesFor, facilityKey, supportRadius } from '~/engine/facilities';
import { wingTypes, type Wing } from '~/lib/flight/aurora/grid';
import {
  driveCount,
  type FieldTest,
  fleetFor,
  craft,
  isCraft,
  isHostile,
  type OrbitalContact,
  type Detail,
} from '~/engine/capitals';
import { inferredLength } from '~/engine/canon-fleet';
import type { DeckStatus, Port } from '~/engine/ship-ports';
import type { stationView } from '~/engine/station-view';
import { orderedPosition } from '~/engine/vessel-orders';
import { type Hub, localHub, manifest, rescued, cycleAt, incident } from '~/lib/flight/ship-traffic';
import type { Exchange } from '~/lib/flight/ship-economy';
import { holdingAt } from '~/lib/flight/ship-holdings';
import type { Offer } from '~/lib/flight/ship-jobs';
import { suppliers } from '~/lib/flight/ship-freight';

const lineup = [...craft, { name: 'Petrel', span: lengthM.petrel }]
  .map((c) => c.name + ' ' + c.span + ' m')
  .join(' · ');

export function StationInspector(props: {
  jobs: (port: Port) => void;
  // Shares and upgrades of a station within reach.
  shares?: (port: Port) => void;
  exchange: Exchange;
  mission?: Offer;
  incoming: (hub: Hub) => void;
  port: OrbitalContact;
  visit: (site: Site) => void;
  status: DeckStatus;
  mine?: Survey;
  mining: Mining;
  workboat: ShiftView;
  docking: boolean;
  dockHold?: string;
  wingReady: boolean;
  reserve: (port: Port, berth: Berth) => void;
  manageMine: () => void;
  wing: Wing;
  berthed: boolean;
  secured: boolean;
  equip: (wing: Wing) => void;
  sortie: () => void;
  choose: (port?: OrbitalContact) => void;
  mount: (frame?: InteriorFrame) => void;
  wake: () => void;
}) {
  let canvas!: HTMLCanvasElement;
  let list!: HTMLDivElement;
  let view: ReturnType<typeof stationView> | undefined;
  const [failed, setFailed] = createSignal(false);
  const [detail, setDetail] = createSignal<Detail>(() => (props.docking ? 'Scale' : 'Hull'));
  const port = createMemo(() => ('hull' in props.port ? undefined : props.port));
  const dockView = () => !!port() && detail() === 'Scale';
  const here = () => !!port() && !!props.status.berth && facilityKey(port()!) === facilityKey(props.status.berth);
  const booked = () => (port() ? assignedDock(port()!, props.status.docks) : 'arm-a');
  const [picked, pick] = createSignal<Berth>();
  const berth = () => picked() ?? booked();
  const hold = () => {
    if (here()) return props.dockHold;
    const local = props.status.local;
    if (!props.status.preview && local && port() && facilityKey(local.port) === facilityKey(port()!) && local.range < 4)
      return 'Berth locked during final approach and release.';
  };
  const dockAction = () => {
    if (booked() === berth()) return here() ? 'Docked' : 'Arrival set';
    if (!here()) return 'Set arrival berth';
    return enclosed(berth()) && !props.wingReady ? 'Recover wing & dock' : 'Dock here';
  };
  const [approach, seekApproach] = createSignal(1);
  const [approaching, setApproaching] = createSignal(false);
  const [approachRate, setApproachRate] = createSignal(12);
  function showBerth(value: Berth) {
    pick(value);
    seekApproach(1);
    setApproaching(false);
    props.wake();
  }
  function playApproach() {
    if (approach() === 1) seekApproach(0);
    setApproaching(!approaching());
    props.wake();
  }
  const [test, setTest] = createSignal<FieldTest>('idle');
  function fieldTest(value: FieldTest) {
    setTest(value);
    props.wake();
  }
  const [seconds, setSeconds] = createSignal(0);
  const [playing, setPlaying] = createSignal(false);
  const [close, setClose] = createSignal(false);
  const [track, setTrack] = createSignal(false);
  const [spin, setSpin] = createSignal(false);
  const mine = createMemo(() => ('hull' in props.port ? undefined : miningBerth(props.port)));
  const [shift, setShift] = createSignal<ShiftView>(() => props.workboat);
  const [shiftTime, seekShift] = createSignal(3);
  const [rolling, setRolling] = createSignal(false);
  const clock = createMemo(() => shiftAt(shiftTime()));
  const boat = () => {
    const v = shift();
    return v === 'Plant' || v === 'Yard' ? undefined : workboats[v];
  };
  const rigState = () => {
    const m = props.mine;
    if (!m) return '';
    if (!m.remaining) return 'Deposit exhausted';
    if (m.stopped) return 'Storage full';
    if (!m.active) return 'Rig idle';
    return props.status.paused ? 'Clock held' : 'Extracting';
  };
  const onSite = () => mine()?.slot === 0 && props.mine?.site.id === props.port.id;
  function selectView(v: ShiftView) {
    setDetail('Hull');
    setShift(v);
    view?.reset();
    props.wake();
  }
  function toggleShift() {
    setRolling(!rolling());
    props.wake();
  }
  const capital = () => ('hull' in props.port ? props.port : undefined);
  const bays = createBayDesk(
    createMemo(() => baysOf(capital())),
    () => props.wake(),
  );
  const choose = (port: OrbitalContact) => {
    focus(dockView() && !('hull' in port) ? 'Scale' : 'Hull');
    setShift('Yard');
    view?.reset();
    props.choose(port);
  };
  function focus(value: Detail) {
    setDetail(value);
    pick(undefined);
    seekApproach(1);
    setApproaching(false);
    const active = value === 'Weapons' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSeconds(active ? 0 : 0.71);
    setPlaying(active);
    if (value === 'Doors') bays.enter(matchMedia('(prefers-reduced-motion: reduce)').matches);
    else bays.leave();
    setClose(false);
    setTrack(false);
    setTest('idle');
    setSpin(false);
    props.wake();
  }
  const host = createMemo(() => props.port.id);
  const sites = createMemo(() => capital()?.merchant ? [] : facilitiesFor(host()));
  const fleet = createMemo(() => fleetFor(host(), props.status.merchantFleet));
  const contacts = createMemo(() => (host() === 'earth' ? [...fleet(), ...craft] : fleet()));
  const aircraft = () => {
    const id = capital()?.hull;
    return id && isCraft(id) ? id : undefined;
  };
  // Aurora's bays take three types, and the Falcon has a hangar of her own.
  // Every other craft is shown and has no wing to fit.
  const flown = () => {
    const id = aircraft();
    return id === 'falcon' ? id : wingTypes.find((wing) => wing === id);
  };
  const base = () => capital()?.hull === 'karuzara';
  const battery = createMemo(() => {
    if (capital()?.merchant) return;
    const hull = capital()?.hull;
    if (!hull || !isArmed(hull)) return;
    return { profile: arsenal[hull], ports: portsFor(hull) };
  });
  const launched = createMemo(() => {
    const b = battery(),
      time = seconds();
    return b?.ports.reduce((n, p) => n + portTiming(b.profile, p.order, time).fired, 0) ?? 0;
  });
  function toggle() {
    if (seconds() >= salvoDuration) setSeconds(0);
    setPlaying(!playing());
    props.wake();
  }
  const views = createMemo(() => {
    const ship = capital();
    return ship ? inspectionViews(ship) : [];
  });
  const label = (key: Detail) => inspectionLabel(capital()!, key);
  function fitWing(type: Wing) {
    if (props.secured && props.wing !== type) props.equip(type);
    else props.sortie();
  }
  const slot = () => ('slot' in props.port ? props.port.slot : undefined);
  const hub = createMemo(() => localHub(host()));
  const shipment = createMemo(() => {
    const h = hub();
    if (h && slot() === h.slot + 1) return { hub: h, ...manifest(h.port, props.exchange.shift) };
  });
  const signal = createMemo(() => {
    const h = hub();
    if (!h || slot() !== h.slot) return;
    const a = props.mission;
    if (a?.kind === 'distress' && a.issuer.id === host()) return 'Assigned · ' + incident(h.port, a.revision).title;
    if (rescued(props.exchange, h.port)) return 'All clear · Station jobs';
    return 'SOS · ' + incident(h.port, cycleAt(props.exchange)).title;
  });
  const ownership = () => {
    if ('hull' in props.port) return '';
    const { share } = holdingAt(props.exchange.holdings, facilityKey(props.port));
    return share ? share + '% yours · Upgrades' : 'Buy a share';
  };
  const outer = () => (slot() ?? 0) >= 8;
  const body = () => props.status.bodies.find((site) => site.body.id === host())!.body;
  const altitude = () => {
    const ring = props.status.orbitFor(host());
    const ship = capital();
    // A hull under orders is where the order book has her, not on her chart.
    const ordered = ship && !ship.merchant && orderedPosition(ship.hull, props.status, ring);
    const reach = ordered ? Math.hypot(...ordered.offset) : ring.radius * (ship?.orbit ?? (outer() ? supportRadius : 1));
    return Math.round(reach - body().radiusKm);
  };
  const exit = () => {
    if (capital()?.merchant && history.state?.merchantView) history.back();
    else props.choose();
  };
  onSettled(() => {
    let dead = false;
    // A ship can be opened above a captain's bridge. Back closes just the
    // model, leaving the active service and the docking clamps untouched.
    const initialOpener = capital()?.merchant && document.activeElement;
    const back = () => {
      if (!history.state?.merchantView) props.choose();
    };
    if (capital()?.merchant) {
      if (!history.state?.merchantView) history.pushState({ ...history.state, merchantView: true }, '');
      window.addEventListener('popstate', back);
    }
    setRolling(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('dialog')) return;
      if (e.key === 'Escape') exit();
      if (e.key === 'Home' && e.target === canvas) view?.reset();
      if (e.code === 'Space' && e.target === canvas && dockView()) {
        e.preventDefault();
        if (!e.repeat) playApproach();
      } else if (e.code === 'Space' && e.target === canvas && mine()) {
        e.preventDefault();
        if (!e.repeat) toggleShift();
      }
      if (e.code === 'Space' && e.target === canvas && detail() === 'Weapons') {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
      if (e.code === 'Space' && e.target === canvas && detail() === 'Doors') {
        e.preventDefault();
        if (!e.repeat) bays.fire();
      }
    };
    window.addEventListener('keydown', key);
    canvas.focus({ preventScroll: true });
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    import('~/engine/station-view')
      .then(({ stationView }) => {
        if (dead) return;
        view = stationView(
          canvas,
          () => ({
            port: props.port,
            status: props.status,
            detail: detail(),
            berth: berth(),
            approach: approach(),
            spin: spin(),
            track: track(),
            test: test(),
            seconds: seconds(),
            shift: shift(),
            shiftTime: shiftTime(),
            close: close(),
            bay: bays.show(),
          }),
          props.wake,
        );
        const render = view.render;
        const frame: InteriorFrame = (renderer, dt, reduced) => {
          const moving = render(renderer, Math.min(0.1, dt), reduced);
          if (dockView() && approaching()) {
            const progress = Math.min(1, approach() + (dt * approachRate()) / approachSeconds(berth()));
            seekApproach(progress);
            if (progress === 1) setApproaching(false);
            return true;
          }
          if (mine() && !dockView() && rolling()) {
            seekShift((shiftTime() + dt) % shiftSeconds);
            return true;
          }
          if (bays.playing()) {
            bays.tick(dt);
            return true;
          }
          if (!playing()) return moving;
          const time = Math.min(salvoDuration, seconds() + dt);
          setSeconds(time);
          if (time >= salvoDuration) setPlaying(false);
          return true;
        };
        props.mount(frame);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      window.removeEventListener('popstate', back);
      if (initialOpener instanceof HTMLElement && initialOpener.isConnected) initialOpener.focus({ preventScroll: true });
      window.removeEventListener('keydown', key);
      props.mount();
      view?.dispose();
    };
  });
  return (
    <section
      class="ai-shell ai-facility"
      data-merchant={capital()?.merchant}
      aria-label="Orbital facilities"
      style={{ '--deck-accent': '#' + (capital()?.color ?? 0x80e7ff).toString(16).padStart(6, '0') }}
    >
      <header class="ai-header">
        <nav aria-label="Orbital network">
          <button onClick={exit}>
            <Glyph name="left" /> {capital()?.merchant ? 'Back' : capital() ? 'Fleet' : 'Facilities'}
          </button>
          <strong>{props.port.name}</strong>
        </nav>
        <select
          aria-label="Facility orbit"
          value={host()}
          onChange={(e) => {
            list.scrollTop = 0;
            const id = e.currentTarget.value;
            choose(facilitiesFor(id)[beltSite(id)?.slot ?? 0]);
          }}
        >
          <For each={props.status.bodies.map((s) => s.body)}>{(b) => <option value={b.id}>{b.name}</option>}</For>
        </select>
        <button class="ai-exit" aria-label="Exit facilities" onClick={exit}>
          <Glyph name="close" />
          <span>Exit</span>
        </button>
      </header>
      <div class={['ai-scene', { 'ai-doors': detail() === 'Doors' }]}>
        <canvas
          tabindex={0}
          aria-label={
            detail() === 'Weapons'
              ? 'Weapons range. Drag to rotate, scroll to zoom, space to play or pause.'
              : detail() === 'Doors'
                ? 'Weapons bays. Drag to rotate, scroll to zoom, space to fire or pause.'
              : 'Orbital model. Drag to rotate and scroll to zoom.'
          }
          ref={canvas}
          onPointerDown={() => setSpin(false)}
        />
        <div class="ai-stamp">
          <i />
          {aircraft()
            ? (aircraft() === 'seiiki' ? 'Small craft · ' : 'Fighter hangar · ') +
              (detail() === 'Scale' ? 'Same scale' : label(detail()))
            : body().name + ' · ' + altitude().toLocaleString('en-US') + ' km altitude'}
        </div>
        <Show when={failed()}>
          <p role="alert">Couldn’t load the orbital model. Reopen facilities to retry.</p>
        </Show>
        <div class="ai-tools">
          <button aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
            <Glyph name="minus" />
          </button>
          <button aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
            <Glyph name="plus" />
          </button>
          <button
            aria-label={capital() ? 'Fit ship' : 'Fit station'}
            onClick={() => {
              focus('Hull');
              setShift('Yard');
              view?.reset();
            }}
          >
            <Glyph name="focus" />
          </button>
        </div>
        <Show when={!capital()}>
          <button
            class="ai-bridge"
            aria-pressed={detail() === 'Scale' ? 'true' : 'false'}
            onClick={() => {
              view?.reset();
              focus(detail() === 'Scale' ? 'Hull' : 'Scale');
            }}
          >
            <Glyph name="ship" size={16} />
            {dockView() ? 'Station view' : 'Docking · Show Aurora'}
          </button>
        </Show>
        <Show when={detail() === 'Weapons' && battery()}>
          {(b) => (
            <div class="ai-salvo">
              <div class="ai-radar">
                <strong>{b().profile.name}</strong>
                <span>
                  {b().ports.length} guns · {launched()} fired
                </span>
              </div>
              <div class="ai-playback">
                <button
                  aria-label={playing() ? 'Pause salvo' : seconds() >= salvoDuration ? 'Replay salvo' : 'Play salvo'}
                  onClick={toggle}
                >
                  {seconds() >= salvoDuration ? <Glyph name="reset" /> : playing() ? <PauseIcon /> : <PlayIcon />}
                </button>
                <input
                  aria-label="Salvo time"
                  type="range"
                  min="0"
                  max={salvoDuration}
                  step="0.01"
                  value={seconds()}
                  onInput={(e) => {
                    setPlaying(false);
                    setSeconds(e.currentTarget.valueAsNumber);
                    props.wake();
                  }}
                />
                <time>{seconds().toFixed(1)} s</time>
                <button
                  aria-pressed={close() ? 'true' : 'false'}
                  onClick={() => {
                    setClose(!close());
                    props.wake();
                  }}
                >
                  {close() ? 'Range' : 'Guns'}
                </button>
              </div>
            </div>
          )}
        </Show>
        <Show when={detail() === 'Doors'}>
          <BayControls state={bays}>
            <Show when={partById(bays.desk().module)}>
              {(part) => <EntryLink id={'part/' + part().id} about={part().name} />}
            </Show>
          </BayControls>
        </Show>
        <Show when={base() && detail() === 'Bays'}>
          <button
            class="ai-bridge"
            aria-pressed={track() ? 'true' : 'false'}
            onClick={() => {
              setTrack(!track());
              props.wake();
            }}
          >
            <Glyph name="rocket" size={16} />
            {track() ? 'View hangar' : 'Track Falcon'}
          </button>
        </Show>
        <Show when={capital() && detail() === 'Hull'}>
          <button
            class="ai-bridge"
            aria-pressed={spin() ? 'true' : 'false'}
            onClick={() => {
              setSpin(!spin());
              props.wake();
            }}
          >
            <Glyph name="orbit" size={16} />
            {spin() ? 'Stop orbit' : 'Orbit camera'}
          </button>
        </Show>
      </div>
      <aside class="ai-index">
        <div class="ai-info">
          <small>
            {capital()?.faction ??
              (mine()
                ? mine()?.kind + ' · ' + body().name
                : slot() === null
                  ? 'Launch yard'
                  : outer()
                    ? 'Support orbit'
                    : 'Transfer berth')}
          </small>
          <h2>
            {props.port.name}{' '}
            <Show when={!capital()?.merchant}>
              <EntryLink id={'hull' in props.port ? props.port.hull : facilityKey(props.port)} about={props.port.name} class="ai-entry" />
            </Show>
          </h2>
          <Show when={dockView() && port()}>
            {(site) => (
              <div class="ai-docking">
                <div class="ai-dimensions" role="status">
                  <span>Aurora · 1,477 m</span>
                  <b>
                    {canReserve(site())
                      ? (here() ? 'Docked' : 'Arrival') + ' · ' + berthNames[booked()]
                      : 'Preview only'}
                  </b>
                </div>
                <div class="ai-strip" role="group" aria-label="Docking berths">
                  <For each={dockingOptions(site())}>
                    {(option) => (
                      <button aria-pressed={option === berth() ? 'true' : 'false'} onClick={() => showBerth(option)}>
                        {berthNames[option]}
                      </button>
                    )}
                  </For>
                </div>
                <p>
                  {enclosed(berth())
                    ? 'Reverse entry · Wing secured for yard service.'
                    : 'Port-side transfer · Flight deck clear.'}
                </p>
                <div class="ai-approach">
                  <button onClick={playApproach} aria-label={approaching() ? 'Pause approach' : 'Play approach'}>
                    {approaching() ? <PauseIcon /> : <PlayIcon />} Preview
                  </button>
                  <input
                    aria-label="Docking approach"
                    type="range"
                    min="0"
                    max="1"
                    step="0.001"
                    value={approach()}
                    onInput={(e) => {
                      setApproaching(false);
                      seekApproach(e.currentTarget.valueAsNumber);
                      props.wake();
                    }}
                  />
                  <time>{Math.round(approachDistance(berth(), approach()))} m</time>
                  <button
                    class="ai-dock-rate"
                    aria-label="Real-time docking preview"
                    aria-pressed={approachRate() === 1 ? 'true' : 'false'}
                    onClick={() => setApproachRate(approachRate() === 1 ? 12 : 1)}
                  >
                    {approachRate()}×
                  </button>
                </div>
                <Show when={canReserve(site())}>
                  <button
                    class="ai-action"
                    disabled={!!hold() || booked() === berth()}
                    onClick={() => {
                      showBerth(berth());
                      props.reserve(site(), berth());
                    }}
                  >
                    {dockAction()}
                    <span>{berthNames[berth()]}</span>
                  </button>
                  <Show when={hold()}>
                    <p role="status">{hold()}</p>
                  </Show>
                </Show>
              </div>
            )}
          </Show>
          <Show when={!dockView() && !capital()}>
            <button
              class="jb-link"
              onClick={() => {
                if (!('hull' in props.port)) props.jobs(props.port);
              }}
            >
              <Glyph name={signal() ? 'signal' : 'jobs'} /> {signal() ?? 'Station job board'} <Glyph name="right" />
            </button>
            <Show when={props.shares}>
              <button
                class="jb-link"
                onClick={() => {
                  if (!('hull' in props.port)) props.shares?.(props.port);
                }}
              >
                <Glyph name="station" /> {ownership()} <Glyph name="right" />
              </button>
            </Show>
            <Show when={shipment()}>
              {(cargo) => (
                <button class="jb-link" onClick={() => props.incoming(cargo().hub)}>
                  <Glyph name="ship" /> {cargo().hub.line} · {cargo().kg} kg{' '}
                  {suppliers[cargo().source].goods.toLowerCase()} <Glyph name="right" />
                </button>
              )}
            </Show>
          </Show>
          <Show when={!dockView()}>
            <p>
              {'hull' in props.port
                ? props.port.role
                : mine()
                  ? (boat()?.description ??
                    'Inspect the processing plant or follow a workboat through a 30-second shift.')
                  : designs[designFor(props.port)].role}
            </p>
          </Show>
          <Show when={!dockView() && mine()}>
            {(m) => (
              <div class="ai-mine">
                <div class="ai-strip" role="group" aria-label="Mining cameras">
                  <For each={shiftViews}>
                    {(v) => (
                      <button
                        aria-pressed={detail() !== 'Scale' && shift() === v ? 'true' : 'false'}
                        onClick={() => selectView(v)}
                      >
                        {v}
                      </button>
                    )}
                  </For>
                </div>
                <div class="ai-radar">
                  <strong>
                    {detail() === 'Scale'
                      ? 'Scale comparison'
                      : boat()
                        ? boat()!.name + ' · ' + boat()!.metres + ' m'
                        : m().title}
                  </strong>
                  <span>
                    {shift() === 'Cutter'
                      ? clock().cutterPower > 0
                        ? 'Cutting'
                        : 'Cooling'
                      : shift() === 'Tug'
                        ? 'Tank transfer'
                        : shift() === 'Plant'
                          ? m().site.ore
                          : clock().cargo}
                  </span>
                </div>
                <div class="ai-playback">
                  <button aria-label={rolling() ? 'Pause shift' : 'Play shift'} onClick={toggleShift}>
                    {rolling() ? <PauseIcon /> : <PlayIcon />}
                  </button>
                  <input
                    aria-label="Mining shift time"
                    type="range"
                    min="0"
                    max={shiftSeconds}
                    step=".01"
                    value={shiftTime()}
                    onInput={(e) => {
                      setRolling(false);
                      seekShift(e.currentTarget.valueAsNumber);
                      props.wake();
                    }}
                  />
                  <time>{shiftTime().toFixed(1)} s</time>
                </div>
                <div class="ai-rate">
                  {m().site.ore} ·{' '}
                  {onSite() ? props.mine?.rate : extractionRate(m().site, props.mining[m().site.id]?.drill)} kg/h ·{' '}
                  {m().site.bid} cr/kg
                </div>
                <Show
                  when={onSite()}
                  fallback={
                    <small>
                      Preview · Mine at {m().site.name} {String(m().site.slot + 1).padStart(2, '0')}
                    </small>
                  }
                >
                  <small>Shift preview · {rigState()}</small>
                  <button class="ai-action" onClick={() => props.manageMine()}>
                    Manage mine{' '}
                    <span>
                      {props.mine?.stored.toFixed(1)} / {props.mine?.capacity} kg
                    </span>
                  </button>
                </Show>
              </div>
            )}
          </Show>
          <Show when={capital()}>
            {(ship) => (
              <>
                <div class="ai-dimensions">
                  <span>
                    {ship().merchant ? ship().kind : inferredLength(ship().hull)
                      ? 'Inferred length'
                      : 'Model ' + (base() ? 'span' : ship().hull === 'ton-emora' ? 'diameter' : 'length')}
                  </span>
                  <b>
                    {ship().span < 1000 ? ship().span + ' m' : ship().span / 1000 + ' km'} ·{' '}
                    {aircraft() ? ship().kind : (ship().span / 1477).toFixed(2) + '× Aurora'}
                  </b>
                </div>
                <div class={['ai-strip', { 'ai-six': baysOf(capital()).length > 0 }]} role="group" aria-label="Ship views">
                  <For each={views()}>
                    {(value) => (
                      <button aria-pressed={detail() === value ? 'true' : 'false'} onClick={() => focus(value)}>
                        {label(value)}
                      </button>
                    )}
                  </For>
                </div>
                <Show when={detail() === 'Scale'}>
                  <p class="ai-scale">{aircraft() ? lineup : 'Aurora is below at the same scale.'}</p>
                </Show>
                <Show when={base() && detail() === 'Hull'}>
                  <div class="ai-field">
                    <button
                      class="ai-action ai-outfit"
                      onClick={() => fieldTest(test() === 'idle' ? 'linked' : 'idle')}
                    >
                      {test() === 'idle' ? 'Test jump field' : 'End field test'}
                      <Glyph name="orbit" size={16} />
                    </button>
                    <Show when={test() !== 'idle'}>
                      <div role="status">
                        {test() === 'linked'
                          ? driveCount + ' / ' + driveCount + ' synced · Field stable'
                          : driveCount - 1 + ' / ' + driveCount + ' synced · Field inhibited'}
                      </div>
                      <button class="ai-jump" onClick={() => fieldTest(test() === 'linked' ? 'isolated' : 'linked')}>
                        {test() === 'linked' ? 'Isolate bank 01' : 'Reconnect bank 01'}
                        <Glyph name="right" />
                      </button>
                    </Show>
                  </div>
                </Show>
                <Show when={aircraft() && isHostile(aircraft()!) && detail() !== 'Scale'}>
                  <p class="ai-scale">Hostile type · shown for recognition</p>
                </Show>
                <Show when={aircraft() === 'seiiki' && detail() !== 'Scale'}>
                  <p class="ai-scale">Unarmed yacht · size from the author’s floor area</p>
                </Show>
                <Show when={flown()}>
                  {(type) => (
                    <button
                      class="ai-action ai-outfit"
                      disabled={type() !== 'falcon' && !props.berthed}
                      onClick={() => {
                        const id = type();
                        if (id === 'falcon') {
                          choose(fleet().find((p) => p.hull === 'karuzara')!);
                          focus('Bays');
                        } else fitWing(id);
                      }}
                    >
                      {type() === 'falcon'
                        ? 'Enter Falcon hangar'
                        : !props.berthed
                          ? 'Wing locked in transit'
                          : !props.secured
                            ? props.wing === type()
                              ? 'Recall fighters'
                              : 'Recover wing to refit'
                            : props.wing === type()
                              ? 'Launch fighters'
                              : 'Equip on Aurora'}
                      <Glyph name="right" />
                    </button>
                  )}
                </Show>
                <Show when={base() && detail() !== 'Hull'}>
                  <p class="ai-scale">
                    {
                      {
                        Section: 'Mining galleries · central refit hall',
                        Battery: 'Vigil · Explorer · Wayfarer · open slip',
                        Bays: 'Falcon flight line · separate launch tunnel',
                        Hull: '',
                        Scale: '',
                        Weapons: '',
                        Doors: '',
                      }[detail()]
                    }
                  </p>
                </Show>
              </>
            )}
          </Show>
        </div>
        <div class="ai-list" ref={list} aria-label="Ships and stations">
          <Show when={!capital() && atWorld(host())}>
            {(site) => (
              <button onClick={() => props.visit(site())} style={{ '--row-accent': 'var(--cyan)' }}>
                <b>
                  <Glyph name="radar" size={17} />
                </b>
                <span>
                  Visit {site().name}
                  <small>Bases &amp; ports</small>
                </span>
              </button>
            )}
          </Show>
          <For each={contacts()}>
            {(ship) => (
              <button
                aria-current={capital()?.hull === ship.hull ? 'true' : undefined}
                style={{ '--row-accent': '#' + ship.color.toString(16) }}
                onClick={() => choose(ship)}
              >
                <b>
                  <Glyph
                    name={
                      ship.hull === 'karuzara'
                        ? 'layers'
                        : isCraft(ship.hull)
                          ? 'rocket'
                          : ship.hull === 'ton-emora'
                            ? 'radar'
                            : 'ship'
                    }
                    size={17}
                  />
                </b>
                <span>
                  {ship.name}
                  <small>
                    {ship.faction} · {ship.kind}
                  </small>
                </span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
          <For each={sites()}>
            {(port) => (
              <button
                aria-current={port.slot === slot() ? 'true' : undefined}
                style={{ '--row-accent': '#' + port.color.toString(16).padStart(6, '0') }}
                onClick={() => choose(port)}
              >
                <b>
                  <Glyph name={port.slot === null || (port.slot ?? 0) >= 8 ? 'layers' : 'orbit'} size={17} />
                </b>
                <span>
                  {port.name}
                  <small>{miningBerth(port)?.title ?? designs[designFor(port)].name}</small>
                </span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
        </div>
      </aside>
    </section>
  );
}
