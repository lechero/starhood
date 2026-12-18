import { For, Show, createEffect, createMemo, createSignal, onCleanup, onSettled } from 'solid-js';

import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { NavigationChart } from '~/engine/chart';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatJd, formatNumber } from '~/lib/astro/format';
import { SECONDS_PER_DAY } from '~/lib/astro/constants';
import { DRIVE_SETTINGS, FLIGHT_RATES, G } from '~/lib/flight/controls';
import { norm, type Course } from '~/lib/flight/navigation';
import './flight.css';

const views = [
  ['course', 'route', 'Course'],
  ['system', 'orbit', 'System'],
  ['orbit', 'focus', '3D'],
  ['chase', 'camera', 'Chase'],
] as const;
const phases = {
  parked: 'Parked',
  waiting: 'Departure wait',
  accelerating: 'Accelerating',
  flipping: 'Flipping',
  braking: 'Braking',
  arrived: 'Velocity matched',
};
const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';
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
const turnAt = (p: Course) => fractionAt(p, (p.flip + p.brake) / 2);

export function FlightDeck(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  onZoom: (factor: number) => void;
  onExit: () => void;
  onSystems: () => void;
}) {
  const s = () => props.status;
  const [detail, setDetail] = createSignal(false);
  const [picker, setPicker] = createSignal(false);
  const [wide, setWide] = createSignal(false);
  const view = () => (s().camera === 'map' ? (wide() ? 'system' : 'course') : s().camera);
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
  const remaining = () => (course()?.arrival ?? 0) - s().state.elapsed;
  const progress = () => {
    const p = course();
    return p ? fractionAt(p, s().state.elapsed) : 0;
  };
  const dismiss = () => {
    setPicker(false);
    setDetail(false);
  };
  const plan = (id: string, drive = s().drive) => {
    dismiss();
    setWide(false);
    props.controls.plan(id, drive);
  };
  const next = () => plan(s().reference === 'earth' ? 'moon' : 'earth');
  const selectView = (mode: (typeof views)[number][0]) => {
    dismiss();
    setWide(mode === 'system');
    props.controls.camera(mode === 'system' || mode === 'course' ? 'map' : mode);
  };
  const changeDestination = () => {
    if (!s().planning) {
      if (arrived()) next();
      else plan(s().target);
    }
    setDetail(false);
    setPicker(!picker());
  };
  const selectOnChart = (id: string) => plan(id);
  const browseSystems = () => props.onSystems();
  const widen = () => setWide(true);
  let canvas!: HTMLCanvasElement;
  let chart: NavigationChart | undefined;
  const zoom = (factor: number) => {
    if (s().camera === 'map') chart?.zoomBy(factor);
    else props.onZoom(1 / factor);
  };
  createEffect(
    () => [props.status, wide()] as const,
    ([status, system]) => {
      chart ??= new NavigationChart(canvas, selectOnChart, widen, browseSystems);
      chart.update(status, system);
    },
  );
  onCleanup(() => chart?.dispose());
  onSettled(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target instanceof HTMLSelectElement)
        return;
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        props.controls.pause();
      } else if (event.code === 'Escape') {
        if (detail() || picker()) dismiss();
        else if (s().planning && s().phase !== 'parked') props.controls.discard();
        else props.onExit();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  return (
    <div class="sh-hud sh-flight">
      <canvas
        ref={(el) => (canvas = el)}
        class="nav-chart"
        hidden={s().camera !== 'map'}
        aria-label="Navigation map. Cyan shows acceleration, amber shows braking. Choose a destination from the map or the toolbar."
        onPointerDown={dismiss}
      />
      <header class="nav-top">
        <button type="button" class="nav-exit panel" aria-label="Exit flight" onClick={() => props.onExit()}>
          <Glyph name="left" /> <span>Explorer</span>
        </button>
        <nav class="panel nav-views" aria-label="Navigation views">
          <For each={views}>
            {([mode, icon, name]) => (
              <button type="button" aria-pressed={view() === mode ? 'true' : 'false'} onClick={() => selectView(mode)}>
                <Glyph name={icon} size={16} /> {name}
              </button>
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
        <div class="nav-kicker">
          <i class={{ live: !s().paused }} />
          {s().planning
            ? 'Planning · Paused'
            : arrived()
              ? 'Arrived · Paused'
              : (s().paused ? 'Paused · ' : '') + phases[s().phase]}
        </div>
        <h2>
          {s().planning && s().phase !== 'parked' && s().phase !== 'arrived' ? 'Ship' : origin().name}{' '}
          <Glyph name="right" size={20} /> {target().name}
        </h2>
        <button
          type="button"
          class="nav-more"
          onClick={() => {
            setDetail(!detail());
            setPicker(false);
          }}
          aria-expanded={detail() ? 'true' : 'false'}
          aria-label="Flight details"
        >
          {arrived() ? 'Velocity matched' : km(s().range)} <Glyph name={detail() ? 'minus' : 'plus'} size={15} />
        </button>
      </section>

      <label class="sh-select nav-warp panel">
        <Glyph name="forward" size={15} />
        {s().rate ? formatNumber(s().rate) + '×' : 'Auto'}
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
          <For each={FLIGHT_RATES}>{(rate) => <option value={rate}>{formatNumber(rate)}×</option>}</For>
        </select>
      </label>

      <div class="nav-zoom panel">
        <button type="button" class="sh-icon" title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.6)}>
          <Glyph name="plus" />
        </button>
        <button type="button" class="sh-icon" title="Zoom out" aria-label="Zoom out" onClick={() => zoom(1 / 1.6)}>
          <Glyph name="minus" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title="Fit view"
          aria-label="Fit view"
          onClick={() => (s().camera === 'map' ? chart?.fit() : props.controls.camera(s().camera))}
        >
          <Glyph name="expand" />
        </button>
      </div>

      <Show when={detail()}>
        <section class="nav-detail panel" aria-label="Flight telemetry">
          <header>
            Flight details
            <button type="button" class="sh-icon" aria-label="Close details" onClick={dismiss}>
              <Glyph name="close" />
            </button>
          </header>
          <dl>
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
                    <dt>Accelerate</dt>
                    <dd>{(norm(p().outbound) / G).toFixed(2)} G</dd>
                  </div>
                  <div>
                    <dt>Brake</dt>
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
                    <dd>{speed(p().spinSpeed)}</dd>
                  </div>
                  <div>
                    <dt>Station longitude</dt>
                    <dd>{p().longitude}°</dd>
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
            Match a high station rotating with {target().name}. Both burns use the main engine, with a 60-second
            unpowered turn between them.
          </p>
          <button
            type="button"
            class="nav-action"
            onClick={() => {
              dismiss();
              props.controls.restart();
            }}
          >
            <Glyph name="reset" size={15} /> Restart from launch
          </button>
        </section>
      </Show>

      <div class="nav-dock">
        <Show when={picker()}>
          <section class="nav-picker panel" aria-label="Destinations">
            <header>
              Choose destination
              <button type="button" class="sh-icon" aria-label="Close destinations" onClick={dismiss}>
                <Glyph name="close" />
              </button>
            </header>
            <For each={candidates()}>
              {(id) => {
                const result = () => s().options[id];
                const eta = () => {
                  const r = result();
                  return !r ? '…' : 'course' in r ? duration(r.course.arrival - s().now) : 'Blocked';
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
        <section class="nav-order panel" aria-label="Course orders">
          <Show when={s().preview}>
            {(phase) => (
              <button
                type="button"
                class="nav-preview panel"
                aria-label="Reset preview"
                onClick={() => props.controls.scrub(0)}
              >
                Preview +{duration(s().state.elapsed - s().now)} · {phases[phase()]} <Glyph name="close" size={14} />
              </button>
            )}
          </Show>
          <Show when={course()} fallback={<p role="status">{s().error || 'Calculating course…'}</p>}>
            {(p) => (
              <div class="nav-timeline">
                <div class="nav-phases">
                  <Show when={p().departure > p().samples[0].elapsed}>
                    <span>Wait {duration(p().departure - p().samples[0].elapsed)}</span>
                  </Show>
                  <span>
                    Accelerate <b>{duration(p().flip - p().departure)}</b>
                  </span>
                  <span>
                    Flip <b>1m</b>
                  </span>
                  <span>
                    Brake <b>{duration(p().arrival - p().brake)}</b>
                  </span>
                </div>
                <div
                  class="nav-track"
                  style={{ '--wait': fractionAt(p(), p().departure) * 100 + '%', '--turn': turnAt(p()) * 100 + '%' }}
                >
                  <i style={{ width: progress() * 100 + '%' }} />
                  <Show when={s().planning && s().camera === 'map'}>
                    <input
                      type="range"
                      min="0"
                      max="1000"
                      value={Math.round(1000 * progress())}
                      title="Drag to preview the trip"
                      aria-label="Preview course"
                      aria-valuetext={duration(s().state.elapsed - s().now)}
                      onInput={(e) => {
                        setPicker(false);
                        const value = e.currentTarget.valueAsNumber / 1000;
                        const turn = turnAt(p());
                        props.controls.scrub(Math.abs(value - turn) < 0.00051 ? turn : value);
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
                    <small>{arrived() ? 'Station speed' : 'Drive'}</small>
                    {arrived() ? speed(s().relativeSpeed) : s().burn.toFixed(2) + ' G'}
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
              <div class="nav-drive" role="group" aria-label="Drive limit" title="Maximum sustained thrust">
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
            <Show when={!arrived()}>
              <div class="nav-metric">
                <small>{s().planning ? 'Trip time' : 'Remaining'}</small>
                {course() ? duration(course()!.arrival - s().now) : '—'}
              </div>
            </Show>
            <Show
              when={s().planning}
              fallback={
                <Show
                  when={!arrived()}
                  fallback={
                    <button type="button" class="nav-primary" onClick={changeDestination}>
                      Plan next trip <Glyph name="right" size={16} />
                    </button>
                  }
                >
                  <button type="button" class="nav-action" onClick={() => plan(s().target)}>
                    <Glyph name="route" size={16} /> Replan
                  </button>
                  <button type="button" class="nav-primary" onClick={() => props.controls.pause()}>
                    {s().paused ? <PlayIcon /> : <PauseIcon />}
                    {s().paused ? 'Resume' : 'Pause'}
                  </button>
                </Show>
              }
            >
              <Show when={s().phase !== 'parked'}>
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
                class="nav-primary"
                disabled={!course()}
                onClick={() => {
                  dismiss();
                  props.controls.execute();
                }}
              >
                Execute course <Glyph name="right" size={16} />
              </button>
            </Show>
          </div>
        </section>
      </div>
    </div>
  );
}
