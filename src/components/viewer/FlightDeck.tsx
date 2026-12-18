import { For, Show, createMemo, onSettled } from 'solid-js';

import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatNumber } from '~/lib/astro/format';
import type { StarSystem } from '~/lib/astro/types';
import { type Control, FLIGHT_RATES, MAX_THRUST, launchable } from '~/lib/flight/simulation';
import './flight.css';

const keys: Partial<Record<string, Control>> = { KeyW: 'thrust', KeyS: 'reverse', KeyA: 'left', KeyD: 'right' };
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
}) {
  const sites = createMemo(() => props.system.bodies.filter(launchable));
  const reference = createMemo(() => sites().find((b) => b.id === props.status.reference));
  const active = () => !props.status.paused && !props.status.impact;
  const engine = () => (props.status.burn > 0 ? 'Thrust' : props.status.burn < 0 ? 'Reverse' : 'Coasting');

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
        const key = keys[event.code];
        if (key) {
          event.preventDefault();
          if (!event.repeat) props.controls.hold(key, true);
        } else if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
          event.preventDefault();
          if (!event.repeat) props.controls.pause();
        } else if (!event.repeat) {
          if (event.code === 'KeyP') props.controls.togglePrograde();
          if (event.code === 'KeyR') props.controls.restart();
          if (event.code === 'Escape') props.onExit();
        }
      },
      opts,
    );
    window.addEventListener(
      'keyup',
      (event) => {
        const key = keys[event.code];
        if (key) props.controls.hold(key, false);
      },
      opts,
    );
    return () => listeners.abort();
  });

  return (
    <div class="sh-hud sh-flight">
      <button type="button" class="sh-mode sh-exit" onClick={() => props.onExit()}>
        <Glyph name="left" /> Exit flight
      </button>
      <section class="panel sh-telemetry" aria-label="Flight telemetry">
        <label class="sh-select">
          <span class="sh-sphere" data-id={reference()?.id} style={{ '--planet': reference()?.color }} />
          <span class="mr-auto">
            {reference()?.name} {props.status.apoapsis === null ? 'escape' : 'orbit'}
          </span>
          <Glyph name="down" />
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
        <div class="sh-flight-state">
          <span>{props.status.impact ? 'Impact' : props.status.paused ? 'Paused' : engine()}</span>
          <span class="tabular">T+{duration(props.status.elapsed)}</span>
        </div>
        <dl>
          <div>
            <dt>Altitude</dt>
            <dd>{km(props.status.altitude)}</dd>
          </div>
          <div>
            <dt>Speed</dt>
            <dd>{props.status.speed.toFixed(2)} km/s</dd>
          </div>
          <div>
            <dt>Heading</dt>
            <dd>{Math.round(props.status.heading) % 360}°</dd>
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
            <i /> Flown path
          </span>
          <span style={{ color: props.status.forecast.impact ? '#ff8971' : 'var(--color-accent)' }}>
            <i /> Coast · {duration(props.status.forecast.seconds)}
          </span>
        </div>
      </section>

      <div class="panel sh-flight-time">
        <button
          type="button"
          class="sh-play"
          disabled={!!props.status.impact}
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
            value={props.status.rate}
            onChange={(e) => {
              props.controls.setRate(Number(e.currentTarget.value));
              e.currentTarget.blur();
            }}
          >
            <For each={FLIGHT_RATES}>{(rate) => <option value={rate}>{rate}×</option>}</For>
          </select>
        </label>
        <span class="sh-divider" />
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
      <div class="panel sh-camera">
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
        <button
          type="button"
          class="sh-icon"
          title="Follow ship"
          aria-label="Follow ship"
          aria-pressed={props.status.following ? 'true' : 'false'}
          onClick={() => props.controls.follow()}
        >
          <Glyph name="focus" />
        </button>
      </div>
      <Show
        when={props.status.impact}
        fallback={
          <Show when={props.status.forecast.impact}>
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
        <p class="sh-tip">
          <Show when={props.status.prograde} fallback="Manual heading · Press P to point along your velocity">
            Hold W to raise your orbit or S to slow down. A and D turn the ship.
          </Show>
        </p>
        <div class="sh-controls panel">
          <div class="sh-steering">
            <HoldButton
              action="left"
              icon="left"
              label="Left"
              shortcut="A"
              enabled={active()}
              controls={props.controls}
            />
            <HoldButton
              action="right"
              icon="right"
              label="Right"
              shortcut="D"
              enabled={active()}
              controls={props.controls}
            />
            <HoldButton
              action="reverse"
              icon="reverse"
              label="Reverse"
              shortcut="S"
              enabled={active()}
              controls={props.controls}
            />
            <HoldButton
              action="thrust"
              icon="up"
              label="Thrust"
              shortcut="W"
              enabled={active()}
              controls={props.controls}
            />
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
                onInput={(e) => props.controls.setThrottle(Number(e.currentTarget.value) / 100)}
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
      </div>
    </div>
  );
}

function HoldButton(props: {
  action: Control;
  label: string;
  shortcut: string;
  icon: 'left' | 'right' | 'up' | 'reverse';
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
