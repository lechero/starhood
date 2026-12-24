import { For, Show, createMemo } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { ShipSession } from '~/engine/ship-session';
import { unixMsFromJd } from '~/lib/astro/time';
import { shipRates } from '~/lib/flight/ship-playback';

export function duration(seconds: number) {
  const t = Math.max(0, Math.round(seconds));
  const m = Math.floor(t / 60),
    h = Math.floor(m / 60);
  if (h >= 48) return Math.floor(h / 24) + 'd ' + (h % 24) + 'h';
  if (h) return h + 'h ' + (m % 60) + 'm';
  return m ? m + 'm ' + (t % 60) + 's' : t + 's';
}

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
  preview?: boolean;
}) {
  return (
    <select
      aria-label={props.preview ? 'Preview time scale' : 'Time acceleration'}
      value={props.value}
      onChange={(e) => props.change(Number(e.currentTarget.value))}
    >
      <For each={props.rates ?? shipRates}>{(rate) => <option value={rate}>{rateLabel(rate)}</option>}</For>
    </select>
  );
}

export function FlightTime(props: {
  status: ReturnType<ShipSession['snapshot']>;
  rates?: readonly number[];
  cinematic: boolean;
  fleet?: boolean;
  preview: boolean;
  setRate: (value: number) => void;
  toggleOrbit: () => void;
  toggleFlight?: () => void;
}) {
  const atPort = () => !props.preview && (props.status.phase === 'parked' || props.status.phase === 'arrived');
  const running = () => (props.preview ? props.status.previewPlaying : !props.status.paused);
  const flight = () => !atPort() && !props.fleet && props.toggleFlight;
  const controlLabel = () => {
    if (flight()) return (running() ? 'Pause ' : 'Resume ') + (props.preview ? 'preview' : 'flight');
    if (props.fleet) return running() ? 'Pause fleet' : 'Resume fleet';
    return running() ? 'Pause orbit' : 'Run orbit';
  };
  const rate = () => (props.preview ? props.status.previewRate : props.status.rate);
  const second = createMemo(() => Math.floor(unixMsFromJd(props.status.jd) / 1000));
  const utc = createMemo(() => new Date(second() * 1000).toISOString());
  const scale = () => {
    if (rate()) return rateLabel(rate());
    if (!running()) return atPort() ? 'Auto · 1×' : 'Auto';
    return atPort() ? 'Real time' : rateLabel(props.status.effectiveRate);
  };
  return (
    <div class="sd-time" role="group" aria-label="Flight clock" data-running={running()}>
      <time datetime={utc()} title={utc().slice(0, 10) + ' · Simulation time in UTC'}>
        <small>
          <span>{utc().slice(0, 10)} · </span>UTC
        </small>
        {utc().slice(11, 19)}
      </time>
      <div class="sd-rate">
        <small>
          {!running()
            ? 'Clock held'
            : props.preview
              ? 'Preview'
              : rate()
                ? 'Fixed'
                : props.cinematic && !atPort()
                  ? 'Cinematic'
                  : 'Time scale'}
        </small>
        <span>
          {scale()} <Glyph name="down" size={12} />
        </span>
        <RateSelect rates={props.rates} preview={props.preview} value={rate()} change={props.setRate} />
      </div>
      <Show when={atPort() || props.fleet || flight()}>
        <button
          onClick={() => (flight() || props.toggleOrbit)()}
          aria-label={controlLabel()}
          title={
            flight()
              ? controlLabel()
              : props.fleet
                ? 'Pause or resume the fleet and voyage together'
                : 'Follow the station around its host. Plot a new course to freeze the departure.'
          }
        >
          {running() ? <PauseIcon /> : <PlayIcon />} <span>{flight() ? controlLabel() : props.fleet ? 'Fleet' : 'Orbit'}</span>
        </button>
      </Show>
    </div>
  );
}
