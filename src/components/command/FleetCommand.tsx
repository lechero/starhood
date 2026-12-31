import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { paths } from '~/router';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { Nightwatch, LIMIT, REINFORCEMENTS, type Theater } from '~/lib/flight/theater';
import { PD_RANGE } from '~/lib/flight/ranges';
import { BATTERIES } from '~/lib/flight/shipyard';
import { HullIcon } from '../viewer/HullView';
import { defaultLayers } from '~/engine/view-layers';
import { LayerControl } from '../viewer/ViewLayers';
import { InterceptPanel } from '../viewer/InterceptPanel';
import { MapScale } from '../viewer/MapScale';
import { FLEET_EDGE, MIN_RANGE, MAX_RANGE } from '~/engine/map-scale';
import { TheaterChart, theaterFit, theaterRadar } from '~/engine/theater-chart';
import './command.css';

const stamp = (t: number) => [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const pct = (n: number) => n + '%';
type Panel = 'brief' | 'report' | 'fleet' | 'log';

function Insignia() {
  return (
    <svg viewBox="0 0 64 68" width="48" height="51" fill="none" aria-hidden="true">
      <path d="M32 2 60 14v29L32 65 4 43V14Z" fill="#192130" stroke="currentColor" stroke-width="2" />
      <path d="M32 8 55 18v23L32 58 9 41V18Z" stroke="currentColor" opacity=".35" />
      <path d="M13 25 27 33 32 14 37 33 51 25 42 39 32 48 22 39Z" fill="currentColor" />
      <path d="M32 30 39 43 32 39 25 43Z" fill="#142137" />
      <path d="m18 16 1 3 3 1-3 1-1 3-1-3-3-1 3-1zm28 0 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="currentColor" />
    </svg>
  );
}

function GroupCards(props: { status: Theater; pick: (i: number, multi: boolean) => void }) {
  return (
    <div class="cmd-cards">
      <For each={props.status.groups} keyed={false}>
        {(group, i) => (
          <button
            type="button"
            class="cmd-unit"
            aria-label={'Select ' + group().name}
            style={{ '--unit': group().color }}
            onClick={(e) => props.pick(i, e.shiftKey)}
            aria-pressed={group().selected ? 'true' : 'false'}
            disabled={!group().alive}
          >
            <span class="cmd-unit-heading">
              <b>0{i + 1}</b>
              <strong>{group().name}</strong>
              <small>
                {!group().alive
                  ? 'Lost'
                  : group().intercept
                    ? 'H' + group().intercept + ' · ' + stamp(group().eta)
                    : group().focus
                      ? '→ H' + group().focus
                      : group().eta
                        ? stamp(group().eta)
                        : group().covering
                          ? 'Covering'
                          : 'On station'}
              </small>
            </span>
            <For each={group().members} keyed={false}>
              {(m) => (
                <span class={['cmd-vessel', { down: !m().hull }]}>
                  <HullIcon design={m().design} accent={group().color} />
                  <span>
                    {m().name} <em>{m().design.hull}</em>
                    <small>
                      {m().hull
                        ? (m().reload ? stamp(m().reload) : m().rounds + ' MSL') +
                          ' · ' +
                          (m().charge
                            ? stamp(m().charge)
                            : m().stock +
                              ' ' +
                              (m().design.battery === 'mac' ? 'MAC' : m().design.battery === 'drone' ? 'WING' : 'TORP'))
                        : 'Disabled'}
                    </small>
                  </span>
                  <span class="cmd-health">
                    {pct(m().hull)}
                    <i>
                      <i style={{ width: pct(m().hull) }} />
                    </i>
                  </span>
                </span>
              )}
            </For>
          </button>
        )}
      </For>
    </div>
  );
}
function Feed(props: { status: Theater; cancel: (order: number) => void }) {
  return (
    <div class="cmd-feed">
      <For each={props.status.orders} keyed={false}>
        {(order) => (
          <div class="cmd-pending">
            S{order().number} · {order().remaining} left · {stamp(order().next)}
            <button
              type="button"
              aria-label={'Cancel salvo ' + order().number}
              onClick={() => props.cancel(order().number)}
            >
              Cancel
            </button>
          </div>
        )}
      </For>
      <For each={props.status.events} keyed={false}>
        {(e) => (
          <div class={{ 'cmd-danger': e().danger }}>
            <time>{stamp(e().time)}</time> {e().message}
          </div>
        )}
      </For>
    </div>
  );
}

export function FleetCommand(props: { open?: boolean; onExit?: () => void }) {
  const [range, setRange] = createSignal(theaterFit);
  let match = new Nightwatch();
  const [s, setStatus] = createSignal(match.snapshot());
  const [panel, setPanel] = createSignal<Panel | null>(null);
  const [speed, setSpeed] = createSignal(45);
  const [plotting, setPlotting] = createSignal(false);
  const [multi, setMulti] = createSignal(false);
  const [layers, setLayers] = createSignal(defaultLayers);
  const primary = () => s().groups.find((g) => g.selected);
  const inbound = () => s().flights.filter((m) => m.incoming).length;
  const won = () => s().result === 'held';
  const refresh = () => {
    const state = match.snapshot();
    setStatus(state);
    if (state.result) {
      setPlotting(false);
      setPanel('report');
    }
  };
  const pick = (i: number, extend: boolean) => {
    match.select(i, extend || multi());
    if (range() > 95000) chart?.fit();
    setPlotting(false);
    refresh();
  };
  const lock = (id: number) => {
    match.lock(id);
    setPlotting(false);
    refresh();
  };
  const all = () => {
    match.all();
    setPlotting(false);
    refresh();
  };
  const cancel = (n: number) => {
    match.cancel(n);
    refresh();
  };
  const pause = () => {
    match.pause();
    refresh();
  };
  const open = (tab: Panel) => {
    match.pause();
    setStatus(match.snapshot());
    setPanel(tab);
    setPlotting(false);
  };
  const toggle = () => {
    match.toggle();
    setPlotting(false);
    refresh();
  };
  const restart = () => {
    match = new Nightwatch();
    setPanel(null);
    setMulti(false);
    setPlotting(false);
    setSpeed(45);
    chart?.fit();
    refresh();
  };
  const hint = () => {
    if (primary()?.intercept) return 'Intercept H' + primary()!.intercept + ' · ' + stamp(primary()!.eta);
    if (plotting()) return 'Tap between the gold rings to move';
    if (s().result) return won() ? 'Relay secured' : 'Mission failed';
    if (!s().target) return 'Select a hostile on the map';
    if (s().disengage) return 'Auto-fire · H' + s().target!.number;
    if (!s().target?.live && s().target?.age) return 'Track lost · pulse for a fix';
    if (s().single && s().waves > 1) return 'One launcher ready · choose 1 wave';
    if (s().blocked) return 'Earth blocks ' + s().blocked + ' direct shot' + (s().blocked === 1 ? '' : 's');
    if (!s().shots && !s().battery) return 'Reloading or empty · switch groups';
    return 'H' + s().target!.number + ' · ' + (s().target!.type ?? 'Pulse fix') + ' locked';
  };
  let canvas!: HTMLCanvasElement;
  let chart: TheaterChart | undefined;
  let dialog!: HTMLDialogElement;
  const mapPick = (type: 'group' | 'contact' | 'relay', id: number, extend: boolean) => {
    if (type === 'group') pick(id, extend);
    else if (type === 'contact') lock(id);
    else open('brief');
  };
  createEffect(
    () => [s(), plotting(), layers()] as const,
    ([status, placing, overlays]) => {
      chart ??= new TheaterChart(
        canvas,
        mapPick,
        (point) => {
          if (match.move(point)) setPlotting(false);
          refresh();
        },
        setRange,
      );
      chart.update(status, placing, overlays);
    },
  );
  createEffect(
    () => panel(),
    (tab) => {
      if (tab) dialog.showModal();
      else dialog.close();
    },
  );
  // A paused or hidden mission holds its orders without keeping a second animation loop alive.
  createEffect(
    () => props.open !== false && s().running,
    (running) => {
      if (!running) return;
      let last = performance.now(),
        frame = 0;
      const run = (time: number) => {
        if (!document.hidden) {
          const advanced = match.advance(Math.min(0.15, (time - last) / 1000) * speed());
          chart?.interpolate(match.stepFraction, advanced);
          if (advanced) refresh();
        }
        last = time;
        frame = requestAnimationFrame(run);
      };
      frame = requestAnimationFrame(run);
      return () => cancelAnimationFrame(frame);
    },
  );
  onSettled(() => {
    const hidden = () => {
      if (document.hidden && s().running) pause();
    };
    const keys = (e: KeyboardEvent) => {
      if (
        props.open === false ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        panel() ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      )
        return;
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault();
        const step = range() > FLEET_EDGE ? 3.5 : 1.75;
        chart?.zoomBy(e.key === '-' ? 1 / step : step);
        return;
      }
      if (e.code === 'Escape') {
        if (s().interceptDraft) {
          match.cancelIntercept();
          refresh();
          return;
        }
        setPlotting(false);
        setMulti(false);
        return;
      }
      if (e.code === 'Space') {
        if (s().interceptDraft) return;
        e.preventDefault();
        toggle();
      }
      if (['1', '2', '3'].includes(e.key)) pick(Number(e.key) - 1, e.shiftKey);
      if (e.key.toLowerCase() === 'a') all();
    };
    window.addEventListener('keydown', keys);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      chart?.dispose();
      window.removeEventListener('keydown', keys);
      document.removeEventListener('visibilitychange', hidden);
    };
  });

  return (
    <main class="fleet-command">
      <header class="cmd-header">
        <a
          href={paths.universe()}
          aria-label="Exit fleet command"
          title="Return to the map"
          onClick={(e) => {
            if (!props.onExit) return;
            e.preventDefault();
            pause();
            setPlotting(false);
            props.onExit();
          }}
        >
          <Glyph name="left" />
        </a>
        <div class="cmd-title">
          <Insignia />
          <div>
            <small>
              Fleet command <span>/ 01</span>
            </small>
            <h1>Nightwatch</h1>
          </div>
        </div>
        <div class="cmd-progress">
          <div>
            <span>Earth orbit</span>
            <strong>Wave {s().wave} / 2</strong>
            <time>T− {stamp(LIMIT - s().now)}</time>
          </div>
          <i>
            <i style={{ width: pct((100 * s().now) / LIMIT) }} />
          </i>
        </div>
        <div class="cmd-clock">
          <button
            type="button"
            title="Mission briefing and restart"
            aria-label="Mission briefing"
            onClick={() => open('brief')}
          >
            <Glyph name="info" />
            <span>Briefing</span>
          </button>
          <label>
            {speed()}× <Glyph name="down" size={14} />
            <select
              aria-label="Command speed"
              value={speed()}
              onChange={(e) => {
                setSpeed(Number(e.currentTarget.value));
                e.currentTarget.blur();
              }}
            >
              <For each={[5, 15, 45, 90, 180]}>{(rate) => <option value={rate}>{rate}×</option>}</For>
            </select>
          </label>
          <button
            class="cmd-start"
            disabled={!!s().interceptDraft}
            type="button"
            aria-label={
              s().result
                ? 'Mission report'
                : s().running
                  ? 'Pause mission'
                  : s().now
                    ? 'Resume mission'
                    : 'Start mission'
            }
            onClick={toggle}
          >
            {s().running ? <PauseIcon /> : <PlayIcon />}
            {s().result ? 'Report' : s().running ? 'Pause' : s().now ? 'Resume' : 'Start'}
          </button>
        </div>
      </header>
      <div class="cmd-objective">
        <div>
          <Glyph name="shield" size={17} />
          <strong>Defend Beacon</strong>
          <span>Keep the relay online for 40 minutes</span>
        </div>
        <b class={{ 'cmd-danger': s().relay < 50 }}>Relay {s().relay}%</b>
        <div class="cmd-relaybar">
          <i style={{ width: pct(s().relay) }} />
        </div>
        <span>{s().covered} covering</span>
        <time>{stamp(LIMIT - s().now)}</time>
      </div>
      <div class="cmd-main">
        <aside class="cmd-roster cmd-box">
          <div class="cmd-head">
            <h2>Task groups</h2>
            <b>{s().surviving} / 6</b>
          </div>
          <GroupCards status={s()} pick={pick} />
          <div class="cmd-select">
            <button type="button" aria-pressed={multi() ? 'true' : 'false'} onClick={() => setMulti(!multi())}>
              <Glyph name="plus" size={15} />
              Multi-select
            </button>
            <button type="button" onClick={all}>
              Select all
            </button>
          </div>
        </aside>

        <div class="cmd-plot">
          <MapScale
            range={range()}
            name={range() <= theaterRadar ? 'Radar' : range() <= FLEET_EDGE ? 'Fleet' : 'System'}
            onChange={(r) => chart?.setRange(r)}
          />
          <div class="cmd-map-status">
            <span class={{ active: s().running }}>
              <i /> {s().running ? 'Live' : s().result ? 'End' : 'Paused'}
            </span>
            <span>{s().wave === 1 ? 'Wave 2 in ' + stamp(REINFORCEMENTS - s().now) : 'Final wave'}</span>
          </div>
          <canvas
            aria-label="Earth orbital theater. Select groups and hostile tracks, or place a waypoint with Move."
            ref={(el) => {
              canvas = el;
            }}
            class={{ plotting: plotting() }}
          />
          <Show when={!plotting() && (s().orders.length || inbound())}>
            <button type="button" class="cmd-tracking" onClick={() => open('log')}>
              {inbound()
                ? inbound() + ' inbound'
                : s().orders.length + ' active salvo' + (s().orders.length > 1 ? 's' : '')}{' '}
              <Glyph name="right" size={13} />
            </button>
          </Show>
          <Show when={plotting()}>
            <button type="button" class="cmd-place" onClick={() => setPlotting(false)}>
              Choose a waypoint <Glyph name="close" size={14} />
            </button>
          </Show>
          <LayerControl value={layers()} onChange={setLayers} />
          <div class="cmd-tools">
            <button
              type="button"
              aria-label="Defense ranges"
              title="Point defense ranges"
              aria-pressed={layers().defense ? 'true' : 'false'}
              onClick={() => setLayers((value) => ({ ...value, defense: !value.defense }))}
            >
              <Glyph name="shield" size={16} />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={range() <= MIN_RANGE}
              onClick={() => chart?.zoomBy(range() > FLEET_EDGE ? 3.5 : 1.75)}
            >
              <Glyph name="plus" size={16} />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              disabled={range() >= MAX_RANGE}
              onClick={() => chart?.zoomBy(range() > FLEET_EDGE ? 1 / 3.5 : 1 / 1.75)}
            >
              <Glyph name="minus" size={16} />
            </button>
            <button type="button" aria-label="Fit theater" onClick={() => chart?.fit()}>
              <Glyph name="expand" size={16} />
            </button>
          </div>
        </div>
        <aside class="cmd-intel cmd-box">
          <div class="cmd-head">
            <h2>Hostile tracks</h2>
            <b>{s().targets.length}</b>
          </div>
          <div class="cmd-targets">
            <Show when={!s().targets.length}>
              <p>Listening for contacts</p>
            </Show>
            <For each={s().targets} keyed={false}>
              {(t) => (
                <button
                  type="button"
                  aria-label={'Target H' + t().number}
                  aria-pressed={t().selected ? 'true' : 'false'}
                  onClick={() => lock(t().number)}
                >
                  <b>
                    <Show when={t().type} fallback="◇">
                      {(hull) => <HullIcon design={{ hull: hull() }} accent="#ff737c" />}
                    </Show>{' '}
                    H{t().number}
                  </b>
                  <span>{t().type ?? 'Last fix'}</span>
                  <small>{t().live ? pct(t().hull!) : stamp(t().age)}</small>
                </button>
              )}
            </For>
          </div>
          <div class="cmd-head cmd-loghead">
            <h2>Combat log</h2>
            <button type="button" aria-label="Expand combat log" onClick={() => open('log')}>
              <Glyph name="expand" size={15} />
            </button>
          </div>
          <Feed status={s()} cancel={cancel} />
        </aside>
      </div>
      <nav class="cmd-mobile" aria-label="Fleet selection">
        <button type="button" aria-label="View task groups" onClick={() => open('fleet')}>
          <Glyph name="rocket" size={15} />
        </button>
        <For each={s().groups} keyed={false}>
          {(g, i) => (
            <button
              type="button"
              disabled={!g().alive}
              aria-label={'Select ' + g().name}
              style={{ '--unit': g().color }}
              aria-pressed={g().selected ? 'true' : 'false'}
              onClick={() => pick(i, false)}
            >
              <span>
                {g().name}
                {g().focus ? ' · H' + g().focus : ''}
              </span>
            </button>
          )}
        </For>
        <button type="button" aria-label="Select all" onClick={all}>
          All
        </button>
      </nav>
      <footer class="cmd-footer">
        <Show
          when={s().interceptDraft}
          fallback={
            <>
              <div class="cmd-focus">
                <small>Commanding</small>
                <strong style={{ color: primary()?.color }}>{s().selected}</strong>
                <span>{hint()}</span>
              </div>
              <div class="cmd-orders">
                <button
                  type="button"
                  aria-label="Plan intercept"
                  class="intercept-trigger"
                  disabled={!!s().result}
                  onClick={() => {
                    setPlotting(false);
                    chart?.fit();
                    match.prepareIntercept();
                    refresh();
                  }}
                >
                  <Glyph name="orbit" /> Intercept
                </button>
                <button
                  type="button"
                  aria-pressed={plotting() ? 'true' : 'false'}
                  disabled={!!s().result}
                  onClick={() => {
                    pause();
                    if (!plotting() && (range() > 80000 || range() <= theaterRadar)) chart?.fit();
                    setPlotting(!plotting());
                  }}
                >
                  <Glyph name="route" />
                  Move
                </button>
                <button
                  type="button"
                  aria-label="Screen relay"
                  title="Move selected groups into defense range of Beacon"
                  disabled={!!s().result}
                  onClick={() => {
                    match.move();
                    setPlotting(false);
                    refresh();
                  }}
                >
                  <Glyph name="shield" />
                  Screen
                </button>
                <button
                  type="button"
                  aria-label="Engage target"
                  title="Keep firing special weapons at the assigned contact"
                  aria-pressed={s().disengage ? 'true' : 'false'}
                  disabled={!!s().result || (!s().target?.live && !s().disengage)}
                  onClick={() => {
                    match.engage();
                    refresh();
                  }}
                >
                  <Glyph name="focus" />
                  {s().disengage ? 'Cease' : 'Engage'}
                </button>
                <button
                  type="button"
                  aria-label="Sensor pulse"
                  title="Use a selected ship's active scan"
                  disabled={!s().scans || !!s().result}
                  onClick={() => {
                    match.pulse();
                    refresh();
                  }}
                >
                  <Glyph name="radar" />
                  Pulse
                </button>
              </div>
              <div class="cmd-fire">
                <div class="cmd-waves">
                  <small>Waves</small>
                  <div>
                    <For each={[1, 2, 3]}>
                      {(n) => (
                        <button
                          type="button"
                          aria-label={n + (n === 1 ? ' wave' : ' waves')}
                          aria-pressed={s().waves === n ? 'true' : 'false'}
                          onClick={() => {
                            match.setWaves(n);
                            refresh();
                          }}
                        >
                          {n}
                        </button>
                      )}
                    </For>
                  </div>
                </div>
                <button
                  type="button"
                  class="cmd-special"
                  aria-label="Fire batteries"
                  disabled={!s().battery || !!s().result}
                  title="Fire available MACs, torpedoes and strike wings with a clear line of sight"
                  onClick={() => {
                    match.batteries();
                    refresh();
                  }}
                >
                  <Glyph name="forward" />
                  Batteries <b>{s().battery}</b>
                </button>
                <button
                  type="button"
                  class="cmd-salvo"
                  aria-label="Fire salvo"
                  disabled={!s().shots || !!s().result}
                  onClick={() => {
                    match.salvo();
                    refresh();
                  }}
                >
                  <Glyph name="rocket" />
                  Salvo <b>×{s().shots}</b>
                </button>
              </div>
            </>
          }
        >
          {(draft) => (
            <InterceptPanel
              number={draft().number}
              separation={draft().separation}
              force={s().selected}
              motion={s().prediction}
              clock={stamp}
              error={draft().error}
              eta={(draft().plan?.arrival ?? s().now) - s().now}
              canObserve={draft().canObserve}
              onObserve={() => {
                const km = draft().separation;
                match.toggle();
                match.advance(10);
                match.pause();
                match.prepareIntercept(km);
                refresh();
              }}
              onPlan={(km) => {
                match.prepareIntercept(km);
                refresh();
              }}
              onCancel={() => {
                match.cancelIntercept();
                refresh();
              }}
              onCommit={() => {
                if (match.commitIntercept()) match.toggle();
                refresh();
              }}
            />
          )}
        </Show>
      </footer>
      <button class="cmd-mobile-log" type="button" aria-label="Expand combat log" onClick={() => open('log')}>
        <Glyph name="panel" size={14} /> <span>{s().events[0]?.message}</span>
        <Glyph name="up" size={14} />
      </button>
      <dialog
        class="cmd-dialog"
        ref={(el) => {
          dialog = el;
        }}
        onCancel={() => setPanel(null)}
      >
        <button class="cmd-close" type="button" aria-label="Close panel" onClick={() => setPanel(null)}>
          <Glyph name="close" />
        </button>
        <Show when={panel() === 'fleet'}>
          <h2>Task groups</h2>
          <button type="button" aria-pressed={multi() ? 'true' : 'false'} onClick={() => setMulti(!multi())}>
            Multi-select
          </button>
          <GroupCards status={s()} pick={pick} />
          <button type="button" class="cmd-start" onClick={() => setPanel(null)}>
            Command {s().selected}
          </button>
        </Show>
        <Show when={panel() === 'log'}>
          <h2>Combat log</h2>
          <Feed status={s()} cancel={cancel} />
        </Show>
        <Show when={panel() === 'brief' || panel() === 'report'}>
          <Insignia />
          <small>Earth orbit / Operation 01</small>
          <h2>
            {s().result
              ? won()
                ? 'Relay secured'
                : s().result === 'lost'
                  ? 'Fleet lost'
                  : 'Relay destroyed'
              : 'Operation Nightwatch'}
          </h2>
          <Show
            when={s().result}
            fallback={
              <div class="cmd-instructions">
                <p>
                  Keep Beacon online for 40 simulated minutes. Raiders attack in two waves, with reinforcements at
                  20:00. Time starts paused.
                </p>
                <h3>Position the fleet</h3>
                <p>
                  Choose groups on the chart or roster. Use Multi-select or Shift to combine them. Screen sends escorts
                  to the relay. Move sets a waypoint in the orbital band. Defense rings show ready batteries within{' '}
                  {PD_RANGE.toLocaleString('en-US')} km.
                </p>
                <h3>Intercept a raider</h3>
                <p>
                  Lock a live track and choose Intercept. Dashed amber shows the estimated path. Choose how close your
                  lead group should pass. All selected groups must reach their stations before the deadline. Replot if
                  the raider turns. Keep a screen near Beacon while you give chase.
                </p>
                <h3>Break the attack</h3>
                <p>
                  Target a red diamond. Use Batteries for one volley of special weapons or Engage to keep firing at that
                  target as weapons recharge. Each group remembers its assignment until you order Cease or destroy its
                  target. Salvo synchronizes missiles from eligible ships. Each wave spends one missile per ship. Open
                  the combat log to cancel pending shots.
                </p>
                <p>
                  Pulse reveals quiet raiders. A fresh fix can guide a missile launch. Wait for a live track to use
                  special weapons. Each ship has one scan for this mission.
                </p>
                <div class="cmd-loadouts">
                  <For each={s().groups} keyed={false}>
                    {(g) => (
                      <div>
                        <b style={{ color: g().color }}>{g().name}</b>
                        <span>
                          {g()
                            .members.map((m) => BATTERIES[m.design.battery].name)
                            .join(' + ')}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
                <p>
                  Space pauses or runs. Keys 1–3 select groups. A selects all. Drag to pan and pinch or scroll to zoom.
                </p>
              </div>
            }
          >
            <div class="cmd-summary">
              <p>
                {won()
                  ? 'Beacon stayed online through both waves.'
                  : 'The link went dark at ' +
                    stamp(s().now) +
                    '. Screen the relay early and coordinate fire across your groups.'}
              </p>
              <div>
                <b>{s().relay}%</b> Relay hull
              </div>
              <div>
                <b>{s().destroyed} / 6</b> Raiders destroyed
              </div>
              <div>
                <b>{s().surviving} / 6</b> Ships saved
              </div>
            </div>
          </Show>
          <div class="cmd-debrief-actions">
            <button type="button" onClick={() => setPanel(null)}>
              Return to chart
            </button>
            <button type="button" class="cmd-start" onClick={restart}>
              <Glyph name="reset" size={15} />
              Restart mission
            </button>
          </div>
        </Show>
      </dialog>
    </main>
  );
}
