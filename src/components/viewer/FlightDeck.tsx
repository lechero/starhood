import { For, Show, createEffect, createMemo, createSignal, onCleanup, onSettled } from 'solid-js';

import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { NavigationChart, moonPair } from '~/engine/chart';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatJd, formatNumber } from '~/lib/astro/format';
import { SECONDS_PER_DAY } from '~/lib/astro/constants';
import { DRIVE_SETTINGS, FLIGHT_RATES, G } from '~/lib/flight/controls';
import { TANK_CAPACITY, availableDeltaV, DRY_MASS } from '~/lib/flight/fuel';
import { norm, type Course } from '~/lib/flight/navigation';
import { elapsedAt, playback, playhead } from '~/lib/flight/playback';
import { Shipyard } from './Shipyard';
import { autoRange, zoomRange, ranges } from '~/engine/scope';
import { RadarContacts, sensorMode } from './Radar';
import { CombatDeck } from './CombatDeck';
import { FleetPanel } from './FleetPanel';
import { MissionPanel } from './MissionPanel';
import './flight.css';
import './radar.css';

const views = [
  ['course', 'route', 'Course'],
  ['route', 'dots', 'Route'],
  ['radar', 'radar', 'Radar'],
  ['system', 'orbit', 'System'],
  ['orbit', 'focus', '3D'],
  ['chase', 'camera', 'Chase'],
] as const;
const phases = {
  parked: 'Parked',
  waiting: 'Departure wait',
  accelerating: 'Departure burn',
  coasting: 'Coasting',
  flipping: 'Flipping',
  braking: 'Capture burn',
  arrived: 'Velocity matched',
};
const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';
const percent = (fuel: number) => Math.round((100 * fuel) / TANK_CAPACITY) + '%';
const mass = (fuel: number) => formatNumber(Math.round(fuel)) + ' kg';
const rateText = (rate: number) => (rate >= 86400 ? rate / 86400 + 'd/s' : formatNumber(rate) + '×');
const speed = (n: number) => formatNumber(n, 4) + ' km/s';
function duration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h';
  if (hours) return hours + 'h ' + (minutes % 60) + 'm';
  return minutes ? minutes + 'm ' + (total % 60) + 's' : total + 's';
}

const fractionAt = (p: Course, elapsed: number) =>
  (elapsed - p.samples[0].elapsed) / (p.arrival - p.samples[0].elapsed);

export function FlightDeck(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  onZoom: (factor: number) => void;
  onExit: () => void;
  onSystems: () => void;
}) {
  const s = () => props.status;
  const [yard, setYard] = createSignal(false);
  const refit = () => {
    if (!s().paused) props.controls.pause();
    if (s().previewPlaying) props.controls.togglePreview();
    setYard(true);
  };
  const [roster, setRoster] = createSignal(false);
  const [desktop, setDesktop] = createSignal(false);
  const selected = () => s().ships.find((ship) => ship.id === s().selected)!;
  const launchingFleet = () => s().underway > 0 && !selected().remaining;
  const canCancel = () => s().phase !== 'parked' || s().underway > 0;
  const canRefuel = () => s().phase === 'arrived' && s().liveFuel < TANK_CAPACITY;
  const idle = () => !s().planning && s().phase === 'parked';
  const [detail, setDetail] = createSignal(false);
  const [picker, setPicker] = createSignal(false);
  const [panel, setPanel] = createSignal<'route' | 'sensors' | null>(null);
  const [inspected, setInspected] = createSignal<number | null>(null);
  const detected = () => s().hostiles.filter((track) => track.live).length;
  type Tactical = 'radar' | 'combat' | null;
  const [tactical, changeTactical] = createSignal<Tactical>(null);
  const [manualRange, setRange] = createSignal<number | null>(null);
  const setTactical = (mode: Tactical) => {
    if (tactical() === 'radar' && mode !== 'radar') props.controls.endWatch();
    if (mode === 'radar') setRange(null);
    changeTactical(mode);
  };
  const [closeFormation, setCloseFormation] = createSignal(false);
  const preview = () => !!s().preview || s().appending;
  const fighting = () => !!tactical() && s().camera === 'map' && !preview();
  const radar = () => fighting() && tactical() === 'radar';
  const radius = () => manualRange() ?? autoRange(s().combat.range);
  const zoomRadar = (factor: number) => {
    const fit = autoRange(s().combat.range);
    setRange((previous) => zoomRange(previous ?? fit, factor));
  };
  const canRun = () =>
    s().combat.hull > 0 &&
    (radar() || (s().combat.active && !preview()) || ((s().underway > 0 || s().rallying) && !s().planning));
  const [single, setSingle] = createSignal(false);
  const multi = () => s().appending || (!s().planning && s().route.length > 1);
  const [wide, setWide] = createSignal(false);
  const [sunFrame, setSunFrame] = createSignal(false);
  const focused = () => closeFormation() && !!s().formation && !s().planning && !fighting() && s().camera === 'map';
  const view = () =>
    focused()
      ? 'formation'
      : fighting()
        ? tactical()
        : s().camera === 'map'
          ? wide()
            ? 'system'
            : multi() && !single()
              ? 'route'
              : 'course'
          : s().camera;
  const arrived = () => !s().planning && s().phase === 'arrived';
  const site = (id: string) => s().bodies.find((item) => item.body.id === id)!.body;
  const target = () => site(s().target);
  const origin = () => site(s().course?.origin ?? s().reference);
  const candidates = createMemo(() =>
    s()
      .bodies.map((item) => item.body.id)
      .filter((id) => id !== s().reference),
  );
  const course = () => s().course;
  const canScrub = () => s().planning && s().camera === 'map' && !fighting();
  const inspect = (start: number, end: number) => {
    const p = course();
    if (p && canScrub()) props.controls.scrub(fractionAt(p, (start + end) / 2));
  };
  const remaining = () => (course()?.arrival ?? 0) - s().state.elapsed;
  let cursor: HTMLElement | undefined;
  const progress = (status: FlightSnapshot) => (status.course ? playhead(status.course, status.state.elapsed) : 0);
  // Keep the chart and scrubber on the same display frame. The rest of the
  // HUD only needs the slower telemetry snapshots.
  createEffect(
    () => (s().camera === 'map' ? props.controls : null),
    (controls) =>
      controls?.onMapFrame((status) => {
        chart?.frame(status);
        if (cursor) cursor.style.width = progress(status) * 100 + '%';
      }),
  );
  const dismiss = () => {
    setInspected(null);
    setPanel(null);
    setPicker(false);
    setDetail(false);
    if (!desktop()) setRoster(false);
  };
  const plan = (id: string, drive = s().drive, longCoast = s().longCoast) => {
    if (s().assembling) return;
    dismiss();
    setCloseFormation(false);
    setTactical(null);
    setWide(false);
    props.controls.plan(id, drive, longCoast);
  };
  const append = () => {
    dismiss();
    setTactical(null);
    setWide(false);
    setSingle(false);
    props.controls.append();
    setPicker(true);
  };
  const showPanel = (mode: 'route' | 'sensors') => {
    const open = panel() === mode;
    dismiss();
    if (!open) setPanel(mode);
  };
  const next = () => plan(s().reference === 'earth' ? 'moon' : 'earth');
  const selectView = (mode: (typeof views)[number][0]) => {
    if (mode === 'radar') return enterCombat(undefined, 'radar');
    dismiss();
    setCloseFormation(false);
    setTactical(null);
    setWide(mode === 'system');
    setSingle(mode === 'course');
    props.controls.camera(mode === 'orbit' || mode === 'chase' ? mode : 'map');
  };
  const toggleClock = () => {
    if (radar()) {
      props.controls.watch(s().paused);
      return;
    }
    if (
      !fighting() &&
      s().camera === 'map' &&
      selected().queued &&
      s().underway > (s().formation?.count ?? 1) &&
      !s().planning
    )
      setWide(true);
    props.controls.pause();
  };
  const changeDestination = () => {
    if (!s().planning) {
      if (arrived()) next();
      else plan(s().target);
    }
    setPanel(null);
    setDetail(false);
    if (!desktop()) setRoster(false);
    setPicker(!picker());
  };
  const selectShip = (id: number) => {
    dismiss();
    setRange(null);
    if (s().selected === id && wide()) setWide(false);
    setSingle(false);
    props.controls.selectShip(id);
  };
  const addShip = (site: string) => {
    dismiss();
    setWide(false);
    setTactical(null);
    props.controls.addShip(site);
  };
  const selectOnChart = (id: string) => plan(id);
  const browseSystems = () => props.onSystems();
  const widen = () => {
    setCloseFormation(false);
    setTactical(null);
    setWide(true);
  };
  let canvas!: HTMLCanvasElement;
  let sky!: HTMLCanvasElement;
  let markers!: HTMLDivElement;
  let chart: NavigationChart | undefined;
  const enterCombat = (number?: number, mode: 'combat' | 'radar' = 'combat') => {
    if (preview()) return;
    dismiss();
    setWide(false);
    if (s().camera !== 'map') props.controls.camera('map');
    const chosen = number ?? s().combat.target ?? s().hostiles.find((t) => t.live || t.time === s().fleetTime)?.number;
    if (chosen !== undefined) props.controls.targetHostile(chosen);
    setCloseFormation(false);
    setTactical(mode);
  };
  const inspectContact = (number: number) => {
    dismiss();
    setRange(null);
    props.controls.targetHostile(number);
    if (!fighting()) {
      setPanel('sensors');
      setInspected(number);
    }
  };
  const selectMarker = (id: number, extend: boolean) => {
    if (!preview() && (extend || (fighting() && s().salvo))) {
      if (!fighting()) enterCombat();
      props.controls.editSalvo('member', id);
    } else selectShip(id);
  };
  const locateContact = (number: number) => {
    if (radar()) return inspectContact(number);
    dismiss();
    // Closing a desktop side panel changes the chart projection.
    requestAnimationFrame(() => chart?.locate(number));
  };
  const zoom = (factor: number) => {
    if (radar()) zoomRadar(factor > 1 ? 2 : 0.5);
    else if (s().camera === 'map') chart?.zoomBy(factor);
    else props.onZoom(1 / factor);
  };
  createEffect(
    () =>
      [
        props.status,
        wide(),
        sunFrame(),
        view() === 'route',
        panel(),
        fighting(),
        focused(),
        radar() ? radius() : null,
        roster(),
        detail(),
      ] as const,
    ([status, system, sun, overview, tab, battle, formation, range]) => {
      chart ??= new NavigationChart(
        canvas,
        sky,
        markers,
        selectOnChart,
        selectMarker,
        inspectContact,
        zoomRadar,
        widen,
        browseSystems,
      );
      chart.update(status, system, sun, overview, tab, battle, formation, range);
    },
  );
  onCleanup(() => chart?.dispose());
  onSettled(() => {
    const layout = window.matchMedia('(min-width: 1080px) and (min-height: 680px)');
    const resize = () => {
      setDesktop(layout.matches);
      setRoster(layout.matches);
    };
    resize();
    layout.addEventListener('change', resize);
    const keydown = (event: KeyboardEvent) => {
      if (yard()) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target instanceof HTMLSelectElement)
        return;
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        if (canScrub() && course() && (s().preview || !canRun())) props.controls.togglePreview();
        else toggleClock();
      } else if (event.code === 'Escape') {
        if (panel() || detail() || picker() || (roster() && !desktop())) dismiss();
        else if (s().preview) props.controls.scrub(0);
        else if (fighting()) setTactical(null);
        else if (s().planning && canCancel()) props.controls.discard();
        else props.onExit();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => {
      layout.removeEventListener('change', resize);
      window.removeEventListener('keydown', keydown);
    };
  });

  const formationButton = () => (
    <Show when={s().formation}>
      {(f) => (
        <button
          type="button"
          class="formation-focus"
          aria-pressed={focused() ? 'true' : 'false'}
          aria-label="Formation view"
          disabled={s().planning}
          onClick={() => {
            setWide(false);
            setCloseFormation(!focused());
            if (s().camera !== 'map') props.controls.camera('map');
          }}
        >
          <Glyph name="dots" size={14} />
          <strong>{f().name}</strong> · {f().shape} · {f().count} ships
          <Glyph name="shield" size={14} />
          {s().cover.length ? 'PD +' + s().cover.length : 'No cover'}
        </button>
      )}
    </Show>
  );
  return (
    <div class={['sh-hud sh-flight', { 'is-radar': radar() }]}>
      <canvas ref={(el) => (sky = el)} class="nav-stars" aria-hidden="true" hidden={s().camera !== 'map'} />
      <canvas
        ref={(el) => (canvas = el)}
        class="nav-chart"
        hidden={s().camera !== 'map'}
        aria-label="Navigation map. Tap a friendly ship to select it. Red diamonds mark live hostiles and amber diamonds mark their last known positions. Cyan shows departure, lavender shows coasting and amber shows capture. Choose a destination from the map or the toolbar."
        onPointerDown={dismiss}
      />
      <div class="nav-markers" ref={(el) => (markers = el)} hidden={s().camera !== 'map'} />
      <FleetPanel
        status={props.status}
        open={roster() && !detail()}
        radar={radar()}
        duration={duration}
        onSelect={selectShip}
        onAdd={addShip}
        onForm={(ids, shape, name) => {
          dismiss();
          setWide(false);
          setTactical(null);
          setCloseFormation(true);
          props.controls.form(ids, shape, name);
        }}
        onReshape={(shape) => {
          dismiss();
          setWide(false);
          setTactical(null);
          setCloseFormation(true);
          props.controls.camera('map');
          props.controls.reshape(shape);
        }}
        onSplit={(disband) => {
          dismiss();
          setCloseFormation(false);
          props.controls.split(disband);
        }}
        onCover={() => props.controls.toggleDefense('cover')}
        onRefit={refit}
        onCommand={() => {
          if (!s().paused) props.controls.pause();
          if (s().previewPlaying) props.controls.togglePreview();
        }}
        onRestart={(id) => {
          dismiss();
          props.controls.restart(id);
        }}
        onToggle={() => {
          setPanel(null);
          setRoster(!roster() || detail());
          setPicker(false);
          setDetail(false);
        }}
      />
      <header class="nav-top">
        <button type="button" class="nav-exit panel" aria-label="Exit flight" onClick={() => props.onExit()}>
          <Glyph name="left" /> <span>Explorer</span>
        </button>
        <nav class="panel nav-views" aria-label="Navigation views">
          <For each={views}>
            {([mode, icon, name]) => (
              <Show when={mode !== 'route' || multi()}>
                <button
                  type="button"
                  disabled={mode === 'radar' && preview()}
                  title={
                    mode === 'radar'
                      ? preview()
                        ? 'Reset the preview to use live radar'
                        : 'Center radar on the command ship'
                      : name
                  }
                  aria-pressed={view() === mode ? 'true' : 'false'}
                  onClick={() => selectView(mode)}
                >
                  <Glyph name={icon} size={16} /> {name}
                </button>
              </Show>
            )}
          </For>
        </nav>
        <button
          type="button"
          class="sh-icon panel"
          aria-label="Explore nearby systems"
          title="Explore nearby systems"
          onClick={() => props.onSystems()}
        >
          <Glyph name="stars" />
        </button>
      </header>

      <section class="nav-summary" aria-label="Mission">
        <div class="nav-kicker" style={{ color: selected().colour }}>
          <i class={{ live: !s().paused || s().previewPlaying }} />
          {selected().name} ·{' '}
          {s().preview
            ? phases[s().preview!]
            : fighting()
              ? radar()
                ? sensorMode(s())
                : 'Combat'
              : s().assembling
                ? 'Rendezvous'
                : s().appending
                  ? 'Plan leg ' + (s().legIndex + 1)
                  : s().planning
                    ? 'Planning'
                    : selected().queued
                      ? 'Queued'
                      : arrived()
                        ? 'Arrived'
                        : phases[s().phase]}
        </div>
        <h2>
          <Show
            when={fighting()}
            fallback={
              <Show when={!idle()} fallback={origin().name + ' orbit'}>
                {!s().appending && s().planning && s().phase !== 'parked' && s().phase !== 'arrived'
                  ? 'In transit'
                  : origin().name}{' '}
                <Glyph name="right" size={20} /> {target().name}
              </Show>
            }
          >
            {radar() ? 'Fire control' : s().combat.target ? 'Target H' + s().combat.target : 'Tactical view'}
          </Show>
        </h2>
        <div class="nav-readout">
          <button
            type="button"
            class="nav-more"
            onClick={() => {
              if (!desktop()) setRoster(false);
              setPanel(null);
              setDetail(!detail());
              setPicker(false);
            }}
            aria-expanded={detail() ? 'true' : 'false'}
            aria-label="Flight details"
          >
            {fighting()
              ? 'Hull ' + s().combat.hull + '%'
              : s().assembling
                ? 'Forming up'
                : idle()
                  ? 'Awaiting orders'
                  : arrived()
                    ? 'Velocity matched'
                    : km(s().range)}{' '}
            <Glyph name={detail() ? 'minus' : 'plus'} size={15} />
          </button>
          <Show when={radar()}>
            <button
              type="button"
              class="nav-frame radar-range"
              aria-label="Automatic radar range"
              aria-pressed={manualRange() === null ? 'true' : 'false'}
              onClick={() => setRange(null)}
              title="Fit the locked contact"
            >
              {km(radius())} · {manualRange() === null ? 'Auto' : 'Fit'}
            </button>
          </Show>
          <Show when={view() === 'course' && moonPair(origin().id, s().target)}>
            <button
              type="button"
              class="nav-frame"
              aria-label="Sun frame"
              aria-pressed={sunFrame() ? 'true' : 'false'}
              title="Switch between Earth and Sun reference frames"
              onClick={() => setSunFrame(!sunFrame())}
            >
              {sunFrame() ? 'Sun' : 'Earth'} frame <Glyph name="clockwise" size={12} />
            </button>
          </Show>
        </div>
      </section>

      <div class="fleet-clock">
        <Show
          when={s().preview}
          fallback={
            <>
              <button
                type="button"
                class="fleet-pause panel"
                disabled={!canRun()}
                aria-label={s().paused ? 'Run fleet' : 'Pause fleet'}
                title={s().planning && !canRun() ? 'Queue or execute the plan first' : 'Fleet clock · Space'}
                onClick={toggleClock}
              >
                {s().paused ? <PlayIcon /> : <PauseIcon />}
                <span>{s().paused ? 'Paused' : 'Running'}</span>
              </button>
              <label class="sh-select nav-warp panel">
                <Glyph name="forward" size={15} />
                {s().rate ? rateText(s().rate) : 'Auto'}
                <Glyph name="down" size={14} />
                <select
                  aria-label="Flight speed"
                  value={s().rate}
                  onChange={(event) => {
                    props.controls.setRate(Number(event.currentTarget.value));
                    event.currentTarget.blur();
                  }}
                >
                  <option value="0">Auto · cinematic</option>
                  <For each={FLIGHT_RATES}>{(rate) => <option value={rate}>{rateText(rate)}</option>}</For>
                </select>
              </label>
            </>
          }
        >
          <button
            type="button"
            class="nav-preview panel"
            aria-label="Reset preview"
            title="Reset preview"
            onClick={() => props.controls.scrub(0)}
          >
            Preview +{duration(s().state.elapsed - s().now)} <Glyph name="close" size={14} />
          </button>
        </Show>
      </div>

      <div class="mission-tools panel">
        <Show when={s().route.length > 0}>
          <button
            type="button"
            aria-label="Itinerary"
            aria-expanded={panel() === 'route' ? 'true' : 'false'}
            onClick={() => showPanel('route')}
          >
            <Glyph name="route" size={15} /> Leg {s().legIndex + 1}
            {s().appending && !course() ? '' : '/' + s().route.length}
          </button>
        </Show>
        <button
          type="button"
          aria-label="Sensors"
          class={{ emitting: s().sensors.burn > 0 || s().sensors.broadcasting }}
          title={
            s().sensors.broadcasting ? 'Pulse exposed' : s().sensors.burn ? 'Drive signal visible' : 'Passive sensors'
          }
          aria-expanded={panel() === 'sensors' ? 'true' : 'false'}
          onClick={() => showPanel('sensors')}
        >
          <Glyph name="radar" size={16} /> Sensors
          <Show when={detected()}>
            <b class="alert-live" title="Live hostiles">
              ◆ {detected()}
            </b>
          </Show>
          <Show when={s().hostiles.length > detected()}>
            <b class="alert-fix" title="Last known positions">
              ◇ {s().hostiles.length - detected()}
            </b>
          </Show>
        </button>
        <button
          type="button"
          aria-label="Combat"
          class={['battle-toggle', { incoming: s().combat.missiles.some((m) => m.incoming) }]}
          disabled={preview()}
          aria-pressed={view() === 'combat' ? 'true' : 'false'}
          onClick={() => (view() === 'combat' ? setTactical(null) : enterCombat())}
        >
          <Glyph name="focus" size={16} />
          Combat map
        </button>
      </div>
      <Show when={radar() && desktop() && !panel()}>
        <RadarContacts status={s()} duration={duration} onLock={inspectContact} />
      </Show>
      <Show when={yard()}>
        <Shipyard status={s()} controls={props.controls} close={() => setYard(false)} />
      </Show>
      <Show when={panel()}>
        {(mode) => (
          <MissionPanel
            status={props.status}
            controls={props.controls}
            duration={duration}
            mode={mode()}
            onClose={dismiss}
            inspected={inspected()}
            onLocate={locateContact}
            onTarget={(n) => enterCombat(n, radar() ? 'radar' : 'combat')}
            onRadar={() => enterCombat(undefined, 'radar')}
            onLaunch={() => {
              enterCombat(s().combat.target ?? undefined, radar() ? 'radar' : 'combat');
              props.controls.launchMissile();
            }}
            onAppend={append}
            onOverview={() => selectView('route')}
          />
        )}
      </Show>

      <div class="nav-zoom panel">
        <button
          type="button"
          class="sh-icon"
          title="Zoom in"
          aria-label="Zoom in"
          disabled={radar() && radius() <= ranges[0]}
          onClick={() => zoom(1.6)}
        >
          <Glyph name="plus" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title="Zoom out"
          aria-label="Zoom out"
          disabled={radar() && radius() >= ranges.at(-1)!}
          onClick={() => zoom(1 / 1.6)}
        >
          <Glyph name="minus" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title="Fit view"
          aria-label="Fit view"
          onClick={() =>
            radar() ? setRange(null) : s().camera === 'map' ? chart?.fit(true) : props.controls.camera(s().camera)
          }
        >
          <Glyph name="expand" />
        </button>
      </div>

      <Show when={detail()}>
        <section class="nav-detail panel" aria-label="Flight telemetry">
          <header>
            {selected().name} · Flight details
            <button type="button" class="sh-icon" aria-label="Close details" onClick={dismiss}>
              <Glyph name="close" />
            </button>
          </header>
          <dl>
            <div>
              <dt>Propellant</dt>
              <dd>{mass(s().fuel)}</dd>
            </div>
            <div>
              <dt>Wet mass</dt>
              <dd>{mass(DRY_MASS + s().fuel)}</dd>
            </div>
            <div>
              <dt>Available Δv</dt>
              <dd>{speed(availableDeltaV(s().fuel))}</dd>
            </div>
            <div>
              <dt>Ship speed · Sun</dt>
              <dd>{speed(s().speed)}</dd>
            </div>
            <div>
              <dt>Relative to {target().name}</dt>
              <dd>{speed(s().relativeSpeed)}</dd>
            </div>
            <div>
              <dt>Target altitude</dt>
              <dd>{km(s().altitude)}</dd>
            </div>
            <div>
              <dt>Pitch / yaw / roll</dt>
              <dd>
                {[s().angles.pitch, s().angles.heading, s().angles.roll].map((a) => Math.round(a) + '°').join(' / ')}
              </dd>
            </div>
            <div>
              <dt>Drive now</dt>
              <dd>{s().burn ? s().burn.toFixed(2) + ' G' : 'Off'}</dd>
            </div>
            <Show when={course()}>
              {(p) => (
                <>
                  <div>
                    <dt>Trip fuel</dt>
                    <dd>{mass(p().fuelUsed)}</dd>
                  </div>
                  <div>
                    <dt>Trip Δv</dt>
                    <dd>{speed(p().deltaV)}</dd>
                  </div>
                  <div>
                    <dt>Arrival reserve</dt>
                    <dd>{mass(p().startFuel - p().fuelUsed)}</dd>
                  </div>
                  <div>
                    <dt>Departure burn</dt>
                    <dd>{(norm(p().outbound) / G).toFixed(2)} G</dd>
                  </div>
                  <div>
                    <dt>Capture burn</dt>
                    <dd>{(norm(p().inbound) / G).toFixed(2)} G</dd>
                  </div>
                  <div>
                    <dt>Peak speed · Sun</dt>
                    <dd>{speed(p().peakSpeed)}</dd>
                  </div>
                  <div>
                    <dt>Arrival altitude</dt>
                    <dd>{km(p().altitude)}</dd>
                  </div>
                  <div>
                    <dt>Station speed</dt>
                    <dd>{speed(p().orbitSpeed)}</dd>
                  </div>
                  <div>
                    <dt>Arrival longitude</dt>
                    <dd>{p().longitude.toFixed(1)}°</dd>
                  </div>
                  <div>
                    <dt>Body rotation</dt>
                    <dd>{formatNumber(target().rotationHours!)} h</dd>
                  </div>
                  <div>
                    <dt>Arrival</dt>
                    <dd>{formatJd(s().jd + remaining() / SECONDS_PER_DAY)}</dd>
                  </div>
                </>
              )}
            </Show>
          </dl>
          <p>
            Coast under gravity, turn for 60 seconds with the drive off, then burn to match the station’s orbit. Dashed
            lines trace the origin and destination during the trip.
          </p>
          <button
            type="button"
            class="nav-action"
            onClick={() => {
              dismiss();
              props.controls.restart();
            }}
          >
            <Glyph name="reset" size={15} /> Restart {selected().name}
          </button>
        </section>
      </Show>

      <div class="nav-dock">
        <Show when={!s().combat.hull}>
          <section class="battle-dock panel">
            Fleet disabled{' '}
            <button type="button" class="nav-primary" onClick={() => props.controls.restart()}>
              Restore {selected().name}
            </button>
          </section>
        </Show>
        <Show when={fighting() && s().combat.hull > 0}>
          <CombatDeck
            status={props.status}
            controls={props.controls}
            duration={duration}
            onClose={() => setTactical(null)}
            onRun={toggleClock}
            canRun={canRun()}
            radar={radar()}
            onLock={inspectContact}
          />
        </Show>
        <Show when={picker() && !fighting()}>
          <section class="nav-picker panel" aria-label="Destinations">
            <header>
              Destination · time & fuel
              <button type="button" class="sh-icon" aria-label="Close destinations" onClick={dismiss}>
                <Glyph name="close" />
              </button>
            </header>
            <For each={candidates()}>
              {(id) => {
                const result = () => s().options[id];
                const eta = () => {
                  const r = result();
                  return !r
                    ? '…'
                    : 'course' in r
                      ? duration(r.course.arrival - s().now) + ' · ' + percent(r.course.fuelUsed)
                      : r.error.startsWith('Insufficient')
                        ? 'Low fuel'
                        : 'Blocked';
                };
                return (
                  <button
                    type="button"
                    class="nav-option"
                    aria-pressed={s().target === id ? 'true' : 'false'}
                    aria-label={'Target ' + site(id).name}
                    onClick={() => plan(id)}
                  >
                    <span class="sh-sphere" data-id={id} style={{ '--planet': site(id).color }} />
                    {site(id).name} <small>{eta()}</small>
                  </button>
                );
              }}
            </For>
          </section>
        </Show>
        <Show when={!fighting() && s().assembling > 0}>
          <section class="formation-rally panel" aria-label="Rendezvous">
            {formationButton()}
            <p>Forming up · {duration(s().assembling)} remaining</p>
            <button type="button" class="nav-primary" onClick={toggleClock}>
              {s().paused ? <PlayIcon /> : <PauseIcon />}
              {s().paused ? 'Start formation' : 'Pause formation'}
            </button>
          </section>
        </Show>
        <section
          hidden={fighting() || !s().combat.hull || !!s().assembling}
          class="nav-order panel"
          aria-label="Course orders"
        >
          {formationButton()}
          <div class="nav-fuel">
            <div class="nav-gauge" title={mass(s().fuel) + ' propellant remaining'}>
              <span>
                {s().preview ? 'Preview' : s().appending ? 'Start' : 'Fuel'} <b>{percent(s().fuel)}</b>
              </span>
              <i>
                <b style={{ width: percent(s().fuel) }} />
              </i>
            </div>
            <Show when={course() && !arrived() && !s().appending}>
              <span class="nav-relative" title="Speed relative to the destination">
                {target().name} relative <strong>{s().relativeSpeed.toFixed(2)} km/s</strong>
              </span>
            </Show>
            <Show when={course() && !arrived()}>
              <span class="nav-cost" title="Course delta-v and fuel left at arrival">
                <span>{course()!.deltaV.toFixed(1)} km/s Δv · </span>
                <b>{percent(course()!.startFuel - course()!.fuelUsed)} left</b>
              </span>
            </Show>
            <Show when={s().planning}>
              <button
                type="button"
                class="nav-economy"
                aria-pressed={s().longCoast ? 'true' : 'false'}
                title="Compare a longer coast and its fuel cost"
                onClick={() => plan(s().target, s().drive, !s().longCoast)}
              >
                Long coast
              </button>
            </Show>
            <Show when={s().appending}>
              <button
                type="button"
                class="nav-refuel"
                aria-pressed={s().plannedRefuel ? 'true' : 'false'}
                aria-label={'Refuel at ' + origin().name}
                onClick={() => props.controls.toggleRefuel()}
              >
                {s().plannedRefuel ? '✓ ' : ''}Refuel · {origin().name}
              </button>
            </Show>
            <Show when={!s().planning && !arrived() && !idle()}>
              <button type="button" class="nav-economy add-leg" onClick={append}>
                + Add leg
              </button>
            </Show>
            <Show when={canRefuel()}>
              <button type="button" class="nav-refuel" onClick={() => props.controls.refuel()}>
                Refuel
              </button>
            </Show>
          </div>
          <Show when={s().planning && !s().appending && s().route.length > 1 && s().phase !== 'arrived'}>
            <p>Confirming replaces {s().formation ? 'the fleet’s' : 'this ship’s'} remaining route.</p>
          </Show>
          <Show
            when={course()}
            fallback={
              <Show when={!idle()}>
                <p role="status">{s().error || 'Calculating course…'}</p>
              </Show>
            }
          >
            {(p) => (
              <div class="nav-timeline" data-stage={s().preview || (s().planning ? 'planned' : s().phase)}>
                <Show when={canScrub()}>
                  <button
                    type="button"
                    class="nav-play"
                    aria-label={s().previewPlaying ? 'Pause preview' : 'Play preview'}
                    title={s().previewPlaying ? 'Pause preview' : 'Play preview'}
                    onClick={() => props.controls.togglePreview()}
                  >
                    {s().previewPlaying ? <PauseIcon /> : <PlayIcon />}
                    <span>{s().previewPlaying ? 'Pause' : 'Preview'}</span>
                  </button>
                </Show>
                <div class="nav-phases">
                  <Show when={p().departure > p().samples[0].elapsed}>
                    <span>
                      Wait <b>{duration(p().departure - p().samples[0].elapsed)}</b>
                    </span>
                  </Show>
                  <button
                    type="button"
                    disabled={!canScrub()}
                    aria-label="Preview departure burn"
                    onClick={() => inspect(p().departure, p().cutoff)}
                  >
                    Burn <b>{duration(p().cutoff - p().departure)}</b>
                  </button>
                  <button
                    type="button"
                    disabled={!canScrub()}
                    aria-label="Preview coast"
                    onClick={() => inspect(p().cutoff, p().flip)}
                  >
                    Coast <b>{duration(p().flip - p().cutoff)}</b>
                  </button>
                  <button
                    type="button"
                    disabled={!canScrub()}
                    aria-label="Preview flip"
                    onClick={() => inspect(p().flip, p().brake)}
                  >
                    Flip <b>{duration(p().brake - p().flip)}</b>
                  </button>
                  <button
                    type="button"
                    disabled={!canScrub()}
                    aria-label="Preview capture burn"
                    onClick={() => inspect(p().brake, p().arrival)}
                  >
                    Brake <b>{duration(p().arrival - p().brake)}</b>
                  </button>
                </div>
                <div
                  class="nav-track"
                  style={{
                    '--wait': playhead(p(), p().departure) * 100 + '%',
                    '--cutoff': playhead(p(), p().cutoff) * 100 + '%',
                    '--turn': playhead(p(), p().flip) * 100 + '%',
                    '--brake': playhead(p(), p().brake) * 100 + '%',
                  }}
                >
                  <i ref={(el) => (cursor = el)} style={{ width: progress(s()) * 100 + '%' }} />
                  <Show when={canScrub()}>
                    <input
                      type="range"
                      min="0"
                      max="1000000"
                      value={Math.round(1000000 * progress(s()))}
                      title="Drag to preview the trip"
                      aria-label="Preview course"
                      aria-valuetext={duration(s().state.elapsed - s().now)}
                      onInput={(e) => {
                        setPicker(false);
                        const value = e.currentTarget.valueAsNumber / 1000000;
                        const elapsed = elapsedAt(p(), value * playback(p()).total);
                        props.controls.scrub(fractionAt(p(), elapsed));
                      }}
                    />
                  </Show>
                </div>
              </div>
            )}
          </Show>
          <div class="nav-row">
            <Show
              when={s().planning}
              fallback={
                <>
                  <div class="nav-metric">
                    <small>{arrived() ? 'Altitude' : 'Speed · Sun'}</small>
                    {arrived() ? km(s().altitude) : speed(s().speed)}
                  </div>
                  <div class="nav-metric">
                    <small>{arrived() ? 'Station speed' : selected().queued ? 'Limit' : 'Drive'}</small>
                    {arrived()
                      ? speed(s().relativeSpeed)
                      : selected().queued
                        ? s().drive + ' G'
                        : s().burn.toFixed(2) + ' G'}
                  </div>
                </>
              }
            >
              <button
                type="button"
                class="nav-destination"
                aria-expanded={picker() ? 'true' : 'false'}
                aria-label="Choose destination"
                onClick={changeDestination}
              >
                <span class="sh-sphere" data-id={target().id} style={{ '--planet': target().color }} />
                {target().name} <Glyph name="down" size={15} />
              </button>
              <div
                class="nav-drive"
                role="group"
                aria-label="Drive limit"
                title="Maximum acceleration during each burn"
              >
                <small>Drive</small>
                <For each={DRIVE_SETTINGS}>
                  {(g) => (
                    <button
                      type="button"
                      aria-pressed={g === s().drive ? 'true' : 'false'}
                      onClick={() => plan(s().target, g)}
                    >
                      {g} G
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <Show when={!arrived() && !idle()}>
              <div class="nav-metric">
                <small>{s().planning && !s().preview ? 'Trip time' : 'Remaining'}</small>
                {course() ? duration(remaining()) : '—'}
              </div>
            </Show>
            <Show
              when={s().planning}
              fallback={
                <Show
                  when={!arrived() && !idle()}
                  fallback={
                    <button type="button" class="nav-primary" onClick={changeDestination}>
                      {idle() ? 'Plan trip' : 'Plan next trip'} <Glyph name="right" size={16} />
                    </button>
                  }
                >
                  <button type="button" class="nav-action" onClick={() => plan(s().target)}>
                    <Glyph name="route" size={16} /> Replan
                  </button>
                  <button type="button" class="nav-primary" onClick={toggleClock}>
                    {s().paused ? <PlayIcon /> : <PauseIcon />}
                    {s().paused ? (selected().queued ? 'Start fleet' : 'Resume') : 'Pause'}
                  </button>
                </Show>
              }
            >
              <Show when={canCancel()}>
                <button
                  type="button"
                  class="nav-action"
                  onClick={() => {
                    dismiss();
                    props.controls.discard();
                  }}
                >
                  Cancel
                </button>
              </Show>
              <button
                type="button"
                class="nav-action nav-queue"
                disabled={!course()}
                title="Confirm this order and keep the fleet paused"
                onClick={() => {
                  dismiss();
                  if (s().appending) setSingle(false);
                  props.controls.execute(true);
                }}
              >
                Queue
              </button>
              <button
                type="button"
                class="nav-primary"
                disabled={!course()}
                onClick={() => {
                  dismiss();
                  if (launchingFleet() && s().camera === 'map') setWide(true);
                  if (s().appending) setSingle(false);
                  props.controls.execute();
                }}
              >
                {s().appending ? 'Run route' : launchingFleet() ? 'Launch fleet' : 'Execute course'}{' '}
                <Glyph name="right" size={16} />
              </button>
            </Show>
          </div>
        </section>
      </div>
    </div>
  );
}
