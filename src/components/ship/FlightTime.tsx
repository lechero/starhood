import { For, Show, createMemo } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { ShipSession } from '~/engine/ship-session';
import { unixMsFromJd } from '~/lib/astro/time';
import { shipRates, stepRate } from '~/lib/flight/ship-playback';

export { duration } from '~/lib/astro/format';

export function rateLabel(value: number) {
  if (!value) return 'Auto';
  if (value === 1) return 'Real time';
  const unit = value >= 86400 ? 86400 : value >= 3600 ? 3600 : value >= 60 ? 60 : 1;
  const amount = value / unit;
  return Number(amount.toPrecision(3)) + (unit === 1 ? '×' : unit === 60 ? ' min/s' : unit === 3600 ? ' h/s' : ' d/s');
}

export function RateSelect(props: {
  value: number;
  change: (rate: number) => void;
  rates?: readonly number[];
  label?: string;
  preview?: boolean;
}) {
  return (
    <select
      aria-label={props.label ?? (props.preview ? 'Preview time scale' : 'Time acceleration')}
      value={props.value}
      onChange={(e) => props.change(Number(e.currentTarget.value))}
    >
      <For each={props.rates ?? shipRates}>{(rate) => <option value={rate}>{rateLabel(rate)}</option>}</For>
    </select>
  );
}

/** The rate with a step slower and a step faster either side of it. The
 * reading opens the whole list. From Auto a step takes the fixed rate next
 * to the one the clock is running at. */
export function TimeScale(props: {
  value: number;
  change: (rate: number) => void;
  rates?: readonly number[];
  label?: string;
  preview?: boolean;
  /** What to show for the rate, where its plain name says too little. */
  reading?: string;
  /** The rate the clock is running at now, which on Auto is not the one chosen. */
  running?: number;
}) {
  const next = (direction: 1 | -1) => stepRate(props.rates ?? shipRates, props.value, direction, props.running);
  const step = (direction: 1 | -1) => {
    const rate = next(direction);
    if (rate !== undefined) props.change(rate);
  };
  return (
    <div class="ts" data-auto={!props.value}>
      <button
        class="ts-step"
        aria-label="Slower"
        title="Slower · ,"
        disabled={next(-1) === undefined}
        onClick={() => step(-1)}
      >
        <Glyph name="slower" size={16} />
      </button>
      <span class="ts-reading">
        {props.reading ?? rateLabel(props.value)} <Glyph name="down" size={12} />
        <RateSelect label={props.label} rates={props.rates} preview={props.preview} value={props.value} change={props.change} />
      </span>
      <button
        class="ts-step"
        aria-label="Faster"
        title="Faster · ."
        disabled={next(1) === undefined}
        onClick={() => step(1)}
      >
        <Glyph name="faster" size={16} />
      </button>
    </div>
  );
}

export function FlightTime(props: {
  status: ReturnType<ShipSession['snapshot']>;
  rates?: readonly number[];
  cinematic: boolean;
  fleet?: boolean;
  preview: boolean;
  setRate: (value: number) => void;
  compact?: boolean;
  owner?: string;
  expanded?: boolean;
  expand?: () => void;
  toggleOrbit: () => void;
  toggleFlight?: () => void;
}) {
  const atPort = () => !props.preview && (props.status.phase === 'parked' || props.status.phase === 'arrived');
  const running = () => (props.preview ? props.status.previewPlaying : !props.status.paused);
  const flight = () => !atPort() && !props.fleet && props.toggleFlight;
  const holds = () => atPort() || !!props.fleet || !!flight();
  // One handler for every phase: what it stops is decided when it is pressed.
  const toggle = () => (flight() || props.toggleOrbit)();
  const controlLabel = () => {
    if (flight()) return (running() ? 'Pause ' : 'Resume ') + (props.preview ? 'preview' : 'flight');
    if (props.fleet) return running() ? 'Pause fleet' : 'Resume fleet';
    return running() ? 'Pause orbit' : 'Run orbit';
  };
  const hint = () => {
    if (flight()) return controlLabel();
    if (props.fleet) return 'Pause or resume the fleet and voyage together';
    if (running()) return 'Hold the clock. The station stops on its orbit.';
    return props.status.planning
      ? 'Run the clock and follow the station round. The plotted course is dropped: plot again to freeze a new departure.'
      : 'Run the clock and follow the station around its host.';
  };
  const rate = () => (props.preview ? props.status.previewRate : props.status.rate);
  const auto = () => (props.rates ?? shipRates).includes(0);
  // A battle keeps a clock of its own, which no signal slows.
  const slowed = () => !props.preview && auto() && props.status.slowedFrom !== undefined;
  const second = createMemo(() => Math.floor(unixMsFromJd(props.status.jd) / 1000));
  const utc = createMemo(() => new Date(second() * 1000).toISOString());
  const scale = () => {
    if (rate()) return rateLabel(rate());
    if (!running()) return atPort() ? 'Auto · 1×' : 'Auto';
    return atPort() ? 'Real time' : rateLabel(props.status.effectiveRate);
  };
  const state = () => {
    if (!running()) return holds() ? 'Paused' : 'Clock held';
    if (props.preview) return 'Preview';
    if (slowed()) return 'Slowed · signal';
    if (rate()) return 'Time scale';
    return props.cinematic && !atPort() ? 'Cinematic' : 'Auto';
  };
  return (
    <div
      class="sd-time"
      role="group"
      aria-label="Flight clock"
      data-running={running()}
      data-held={!running()}
      data-slowed={slowed()}
    >
      <Show when={holds()}>
        <button class="sd-hold" onClick={toggle} aria-label={controlLabel()} title={hint() + ' · Space'}>
          {running() ? <PauseIcon /> : <PlayIcon />} <span>{running() ? 'Pause' : 'Resume'}</span>
        </button>
      </Show>
      <Show when={props.compact}>
        <button class="am-clock" aria-label="Flight clock settings" title={(props.owner ?? 'Flight') + ' · ' + state() + ' · ' + scale()}
          aria-expanded={props.expanded ? 'true' : 'false'} onClick={() => props.expand?.()}>
          <b>{props.owner}</b>
          <span>{utc().slice(11, 19)}</span>
          <small>{running() ? scale() : 'Paused'} <Glyph name="down" size={12} /></small>
        </button>
      </Show>
      <Show when={!props.compact || props.expanded}>
        <div class="sd-clock-settings">
          <time datetime={utc()} title={utc().slice(0, 10) + ' · Simulation time in UTC'}>
            <small>
              <span>{utc().slice(0, 10)} · </span>UTC
            </small>
            {utc().slice(11, 19)}
          </time>
          <div class="sd-rate">
            <small>{props.compact && props.owner ? props.owner + ' · ' : ''}{state()}</small>
            <TimeScale
              rates={props.rates}
              preview={props.preview}
              value={rate()}
              reading={scale()}
              running={props.status.effectiveRate}
              change={props.setRate}
            />
          </div>
          <Show when={auto()}>
            <button
              class="sd-auto"
              aria-pressed={rate() ? 'false' : 'true'}
              title={
                slowed() && !props.status.slowedFrom
                  ? 'A signal slowed the clock. Auto runs on at once.'
                  : 'Auto shows any flight in half a minute, and runs in real time in port'
              }
              onClick={() => props.setRate(0)}
            >
              Auto
            </button>
          </Show>
        </div>
      </Show>
    </div>
  );
}
