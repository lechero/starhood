import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';

import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatNumber } from '~/lib/astro/format';
import type { StarSystem } from '~/lib/astro/types';
import { type Control, FLIGHT_RATES, MAX_THRUST, launchable } from '~/lib/flight/controls';
import './flight.css';

const inputs = [
  ['left', 'Yaw left', 'A', 'left'],
  ['right', 'Yaw right', 'D', 'right'],
  ['pitchUp', 'Pitch up', 'I', 'up'],
  ['pitchDown', 'Pitch down', 'K', 'reverse'],
  ['rollLeft', 'Roll left', 'Q', 'reset'],
  ['rollRight', 'Roll right', 'E', 'clockwise'],
  ['reverse', 'Reverse', 'S', 'reverse'],
  ['thrust', 'Thrust', 'W', 'up'],
] as const;
const keys = new Map<string, Control>(inputs.map(([control, , key]) => ['Key' + key, control]));
const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';
function duration(seconds: number) {
  const pad = (n: number) => String(Math.floor(n) % 60).padStart(2, '0');
  return [Math.floor(seconds / 3600), pad(seconds / 60), pad(seconds)].join(':');
}

export function FlightDeck(props: {
  system: StarSystem;
  status: FlightSnapshot;
  controls: FlightControls;
  onZoom: (factor: number) => void;
  onExit: () => void;
  onSystems: () => void;
}) {
  const sites = createMemo(() => props.system.bodies.filter(launchable));
  const reference = createMemo(() => sites().find((b) => b.id === props.status.reference));
  const active = () => !props.status.paused && !props.status.impact;
  const engine = () =>
    props.status.impact
      ? 'Impact'
      : props.status.paused
        ? 'Paused'
        : props.status.burn > 0
          ? 'Thrust'
          : props.status.burn < 0
            ? 'Reverse'
            : 'Coasting';
  const [detail, setDetail] = createSignal(false);
  const moon = () => props.status.moon;
  const planning = () => moon()?.planning;
  const toggleCamera = () => props.controls.camera(props.status.camera === 'chase' ? 'orbit' : 'chase');
  const targetMoon = () => {
    if (props.status.reference !== 'earth' || props.status.impact) return;
    if (moon()) props.controls.cancelPlan(false);
    else {
      setDetail(false);
      props.controls.planMoon(3);
    }
  };

  onSettled(() => {
    const listeners = new AbortController();
    const opts = { signal: listeners.signal };
    const release = () => props.controls.release();
    window.addEventListener('blur', release, opts);
    document.addEventListener('visibilitychange', release, opts);
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLSelectElement) return;
        const key = keys.get(event.code);
        if (key) {
          event.preventDefault();
          if (!event.repeat) props.controls.hold(key, true);
        } else if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
          event.preventDefault();
          if (!event.repeat) props.controls.pause();
        } else if (!event.repeat) {
          if (event.code === 'KeyP') props.controls.togglePrograde();
          if (event.code === 'KeyR') props.controls.restart();
          if (event.code === 'KeyC') toggleCamera();
          if (event.code === 'KeyM') targetMoon();
          if (event.code === 'Escape') {
            if (planning()) props.controls.cancelPlan(false);
            else if (detail()) setDetail(false);
            else props.onExit();
          }
        }
      },
      opts,
    );
    window.addEventListener(
      'keyup',
      (event) => {
        const key = keys.get(event.code);
        if (key) props.controls.hold(key, false);
      },
      opts,
    );
    return () => listeners.abort();
  });

  return (
    <div class="sh-hud sh-flight">
      <button type="button" class="sh-mode sh-exit" aria-label="Exit flight" onClick={() => props.onExit()}>
        <Glyph name="left" /> <span>Exit flight</span>
      </button>
      <section class="panel sh-telemetry" aria-label="Flight telemetry">
        <div class="sh-site">
          <label class="sh-select">
            <span class="sh-sphere" data-id={reference()?.id} style={{ '--planet': reference()?.color }} />
            <span>
              {reference()?.name} {moon()?.plan ? '→ Moon' : props.status.apoapsis === null ? 'escape' : 'orbit'}
            </span>
            <Glyph name="down" size={14} />
            <select
              aria-label="Launch in a new orbit"
              value={props.status.reference}
              onChange={(e) => {
                props.controls.restart(e.currentTarget.value);
                e.currentTarget.blur();
              }}
            >
              <For each={sites()}>{(b) => <option value={b.id}>Launch at {b.name}</option>}</For>
            </select>
          </label>
          <button
            type="button"
            aria-label="Flight details"
            aria-expanded={detail() ? 'true' : 'false'}
            onClick={() => setDetail(!detail())}
          >
            <Glyph name={detail() ? 'minus' : 'plus'} size={16} />
          </button>
        </div>
        <button type="button" class="sh-readout" onClick={() => setDetail(!detail())}>
          <span title="Altitude">{km(props.status.altitude)}</span>
          <span title="Relative speed">{props.status.speed.toFixed(2)} km/s</span>
        </button>
        <div class="sh-flight-state">
          <span>{engine()}</span>
          <span class="tabular">T+{duration(props.status.elapsed)}</span>
        </div>
        <Show when={detail()}>
          <dl>
            <div>
              <dt>Yaw</dt>
              <dd>{Math.round(props.status.heading) % 360}°</dd>
            </div>
            <div>
              <dt>Pitch</dt>
              <dd>{Math.round(props.status.pitch)}°</dd>
            </div>
            <div>
              <dt>Roll</dt>
              <dd>{Math.round(props.status.roll)}°</dd>
            </div>
            <div title="Estimated highest altitude">
              <dt>Apoapsis</dt>
              <dd>{props.status.apoapsis === null ? 'Escape' : km(props.status.apoapsis)}</dd>
            </div>
            <div title="Estimated lowest altitude">
              <dt>Periapsis</dt>
              <dd>{km(props.status.periapsis)}</dd>
            </div>
          </dl>
          <div class="sh-legend">
            <span>
              <i />
              Flown path
            </span>
            <span style={{ color: props.status.forecast.impact ? '#ff8971' : 'var(--color-accent)' }}>
              <i />
              Coast · {duration(props.status.forecast.seconds)}
            </span>
          </div>
        </Show>
      </section>

      <div class="panel sh-flight-time">
        <button
          type="button"
          class="sh-play"
          disabled={!!props.status.impact || planning()}
          onClick={() => props.controls.pause()}
          title="Pause or resume (Space)"
          aria-label={props.status.paused ? 'Resume flight' : 'Pause flight'}
        >
          <Show when={props.status.paused} fallback={<PauseIcon />}>
            <PlayIcon />
          </Show>
        </button>
        <label class="sh-select">
          <span>{props.status.rate}×</span>
          <Glyph name="down" size={14} />
          <select
            aria-label="Flight speed"
            disabled={planning()}
            value={props.status.rate}
            onChange={(e) => {
              props.controls.setRate(Number(e.currentTarget.value));
              e.currentTarget.blur();
            }}
          >
            <For each={FLIGHT_RATES}>{(rate) => <option value={rate}>{rate}×</option>}</For>
          </select>
        </label>
        <button
          type="button"
          class="sh-icon"
          title="Restart orbit (R)"
          aria-label="Restart orbit"
          onClick={() => props.controls.restart()}
        >
          <Glyph name="reset" />
        </button>
      </div>
      <Show when={props.status.reference === 'earth' && !props.status.impact}>
        <section class="panel sh-lunar" aria-label="Lunar navigation">
          <button type="button" class="sh-target" title="Toggle lunar targeting (M)" onClick={targetMoon}>
            <Glyph name="moon" size={18} />
            {moon() ? 'Moon' : 'Target Moon'}
            <Glyph name={moon() ? 'close' : 'focus'} size={15} />
          </button>
          <Show when={moon()}>
            {(m) => (
              <>
                <div class="sh-range-moon tabular">
                  {props.status.camera === 'flyby' ? km(m().altitude) + ' alt' : km(m().distance)}
                </div>
                <div class="sh-range-rate">
                  {m().closing >= 0 ? 'Closing' : 'Receding'} · {Math.abs(m().closing).toFixed(2)} km/s
                </div>
                <Show when={!m().planning && m().phase === 'tracking'}>
                  <button type="button" class="sh-text-action" onClick={() => props.controls.planMoon(m().days)}>
                    Plan flyby
                  </button>
                </Show>
              </>
            )}
          </Show>
        </section>
      </Show>
      <div class="sh-flight-tools">
        <div class="panel">
          <button
            type="button"
            class="sh-icon"
            title="Orbit view"
            aria-label="Orbit view"
            aria-pressed={props.status.camera === 'orbit' ? 'true' : 'false'}
            onClick={() => props.controls.camera('orbit')}
          >
            <Glyph name="orbit" />
          </button>
          <button
            type="button"
            class="sh-icon"
            title="Chase camera (C)"
            aria-label="Chase camera"
            aria-pressed={props.status.camera === 'chase' ? 'true' : 'false'}
            onClick={toggleCamera}
          >
            <Glyph name="camera" />
          </button>
          <Show when={moon()}>
            <button
              type="button"
              class="sh-icon"
              title="Earth–Moon view"
              aria-label="Earth–Moon view"
              aria-pressed={props.status.camera === 'route' ? 'true' : 'false'}
              onClick={() => props.controls.camera('route')}
            >
              <Glyph name="route" />
            </button>
          </Show>
          <Show when={(moon()?.distance ?? Infinity) < 70000 || props.status.camera === 'flyby'}>
            <button
              type="button"
              class="sh-icon"
              title="Flyby view"
              aria-label="Flyby view"
              aria-pressed={props.status.camera === 'flyby' ? 'true' : 'false'}
              onClick={() => props.controls.camera('flyby')}
            >
              <Glyph name="moon" />
            </button>
          </Show>
          <button
            type="button"
            class="sh-icon"
            title="Explore nearby systems"
            aria-label="Explore nearby systems"
            onClick={() => props.onSystems()}
          >
            <Glyph name="stars" />
          </button>
        </div>
        <div class="panel">
          <button type="button" class="sh-icon" title="Zoom in" aria-label="Zoom in" onClick={() => props.onZoom(0.65)}>
            <Glyph name="plus" />
          </button>
          <button
            type="button"
            class="sh-icon"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => props.onZoom(1 / 0.65)}
          >
            <Glyph name="minus" />
          </button>
        </div>
      </div>
      <Show
        when={props.status.impact}
        fallback={
          <Show when={!planning() && props.status.forecast.impact}>
            <div class="sh-warning panel" role="status">
              Impact with {props.status.forecast.impact} in {duration(props.status.forecast.seconds)}
            </div>
          </Show>
        }
      >
        <div class="sh-crash panel" role="status">
          <h2>Impact with {props.status.impact}</h2>
          <p>Flight time {duration(props.status.elapsed)}</p>
          <button type="button" onClick={() => props.controls.restart()}>
            <Glyph name="reset" /> Relaunch
          </button>
        </div>
      </Show>

      <div class="sh-pilot">
        <Show
          when={planning()}
          fallback={
            <>
              <Show
                when={moon()?.plan}
                fallback={
                  <p class="sh-tip">
                    {props.status.camera === 'chase'
                      ? 'Chase camera'
                      : props.status.camera === 'route'
                        ? 'Earth–Moon view'
                        : props.status.camera === 'flyby'
                          ? 'Flyby view'
                          : 'Orbit view'}{' '}
                    · {props.status.prograde ? 'Prograde lock' : 'Manual'} · Pitch {Math.round(props.status.pitch)}° ·
                    Roll {Math.round(props.status.roll)}°
                  </p>
                }
              >
                {(plan) => (
                  <div class="panel sh-transfer-state">
                    <strong>
                      {moon()?.phase === 'waiting'
                        ? 'Burn in ' + duration(plan().wait)
                        : moon()?.phase === 'arrived'
                          ? 'Flyby reached'
                          : 'Flyby in ' + duration(plan().eta)}
                    </strong>
                    <button type="button" onClick={() => props.controls.cancelPlan(true)}>
                      {moon()?.phase === 'arrived'
                        ? 'Dismiss'
                        : moon()?.phase === 'waiting'
                          ? 'Cancel burn'
                          : 'End guidance'}
                    </button>
                  </div>
                )}
              </Show>
              <div class="sh-controls panel">
                <div class="sh-steering">
                  <For each={inputs}>
                    {(input) => (
                      <HoldButton
                        action={input[0]}
                        label={input[1]}
                        shortcut={input[2]}
                        icon={input[3]}
                        enabled={active()}
                        controls={props.controls}
                      />
                    )}
                  </For>
                </div>
                <div class="sh-throttle">
                  <label>
                    <span>
                      Throttle <b class="tabular">{Math.round(props.status.throttle * 100)}%</b>
                    </span>
                    <input
                      aria-label="Throttle"
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={props.status.throttle * 100}
                      title={`${(props.status.throttle * MAX_THRUST * 1000).toFixed(2)} m/s²`}
                      onInput={(e) => props.controls.setThrottle(Number(e.currentTarget.value))}
                    />
                  </label>
                  <button
                    type="button"
                    title="Point along the direction of travel (P)"
                    aria-pressed={props.status.prograde ? 'true' : 'false'}
                    onClick={() => props.controls.togglePrograde()}
                  >
                    <Glyph name="focus" size={15} />
                    Prograde
                  </button>
                </div>
              </div>
            </>
          }
        >
          <section class="sh-planner panel" aria-label="Moon flyby planner">
            <header>
              <span>
                <Glyph name="route" /> Lunar flyby
              </span>
              <small>Preview · Paused</small>
            </header>
            <div class="sh-days">
              <For each={[2, 3, 4]}>
                {(days) => (
                  <button
                    type="button"
                    aria-pressed={moon()?.days === days ? 'true' : 'false'}
                    onClick={() => props.controls.planMoon(days)}
                  >
                    {days} days
                  </button>
                )}
              </For>
            </div>
            <Show when={moon()?.plan} fallback={<p role="status">{moon()?.error || 'Finding a departure window…'}</p>}>
              {(plan) => (
                <dl>
                  <div>
                    <dt>Burn in</dt>
                    <dd>{duration(plan().wait)}</dd>
                  </div>
                  <div>
                    <dt>Δv</dt>
                    <dd>{plan().deltaV.toFixed(2)} km/s</dd>
                  </div>
                  <div>
                    <dt>Flyby altitude</dt>
                    <dd>{km(plan().altitude)}</dd>
                  </div>
                  <div>
                    <dt>Time to pass</dt>
                    <dd>{duration(plan().eta)}</dd>
                  </div>
                </dl>
              )}
            </Show>
            <p>
              <span class="sh-route-key">Ship</span> · <span class="sh-moon-key">Moon</span> · Instant burn, then
              18,000× coast. Auto-pause at flyby.
            </p>
            <footer>
              <button type="button" onClick={() => props.controls.cancelPlan(true)}>
                Track only
              </button>
              <button type="button" disabled={!moon()?.plan} onClick={() => props.controls.execute()}>
                <Glyph name="rocket" size={16} /> Fly route
              </button>
            </footer>
          </section>
        </Show>
      </div>
    </div>
  );
}

function HoldButton(props: {
  action: Control;
  label: string;
  shortcut: string;
  icon: (typeof inputs)[number][3];
  enabled: boolean;
  controls: FlightControls;
}) {
  const release = () => props.controls.hold(props.action, false);
  return (
    <button
      type="button"
      disabled={!props.enabled}
      data-control={props.action}
      aria-label={props.label}
      aria-keyshortcuts={props.shortcut}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        props.controls.hold(props.action, true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onBlur={release}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          props.controls.hold(props.action, true);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>
        <Glyph name={props.icon} size={16} />
        <kbd>{props.shortcut}</kbd>
      </span>
      {props.label}
    </button>
  );
}
