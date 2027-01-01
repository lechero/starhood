import { For, Show, createMemo } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { ShipSession } from '~/engine/ship-session';
import { unixMsFromJd } from '~/lib/astro/time';
import type { DeckProfile } from '~/lib/flight/deck-profile';
import { shipRates, stepRate } from '~/lib/flight/ship-playback';
import { useDeckWord } from './deck-words';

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

// The Admiral's chronometer. Its hands show flight time, so the rate is seen
// before it is read: at a minute a second the long hand sweeps, at an hour a
// second it is a blur and the short one sweeps.
const point = (degrees: number, radius: number) => {
  const a = (degrees * Math.PI) / 180;
  return (40 + radius * Math.sin(a)).toFixed(2) + ' ' + (40 - radius * Math.cos(a)).toFixed(2);
};
const ticks = (major: boolean) =>
  Array.from({ length: 12 }, (_, hour) => hour)
    .filter((hour) => (hour % 3 === 0) === major)
    .map((hour) => 'M' + point(hour * 30, major ? 30 : 31.6) + 'L' + point(hour * 30, 34.4))
    .join('');
const minorTicks = ticks(false);
const majorTicks = ticks(true);
/** One notch of the bezel for each fixed rate, over 300° with the gap at the foot. */
function bezel(count: number) {
  const gap = 5;
  const span = (300 - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => {
    const from = -150 + i * (span + gap);
    return 'M' + point(from, 37.6) + 'A37.6 37.6 0 0 1 ' + point(from + span, 37.6);
  });
}
/** A hand turning faster than this many times a second is drawn as a blur. */
const LEGIBLE_TURNS = 0.75;
/** How many of the hands the rate has blurred: the second, the minute, then the hour hand. */
export const blurred = (rate: number) => [60, 3600, 43200].filter((period) => rate > period * LEGIBLE_TURNS).length;

export function ClockFace(props: { ms: number; notches: number; lit: number }) {
  const turn = (period: number) => 'rotate(' + Math.round(((props.ms % period) / period) * 3600) / 10 + ' 40 40)';
  const arcs = createMemo(() => bezel(props.notches));
  return (
    <svg class="am-face" viewBox="0 0 80 80" aria-hidden="true">
      <For each={arcs()}>{(d, i) => <path class="am-notch" data-lit={i() < props.lit} d={d} />}</For>
      <path class="am-ticks" d={minorTicks} />
      <path class="am-ticks" data-major d={majorTicks} />
      <line class="am-hand" data-hand="hour" x1="40" y1="20" x2="40" y2="14.5" transform={turn(43200000)} />
      <line class="am-hand" data-hand="minute" x1="40" y1="20" x2="40" y2="10" transform={turn(3600000)} />
      <line class="am-hand" data-hand="second" x1="40" y1="20" x2="40" y2="8" transform={turn(60000)} />
    </svg>
  );
}

export function DayMarkers(props: { turn: number }) {
  return (
    <svg class="am-day-markers" viewBox="-50 -50 100 100" aria-hidden="true">
      <g transform={`rotate(${props.turn})`}>
        <g transform="translate(0 39)">
          <circle r="10" fill="#281e14" stroke="#996936" />
          <circle r="4" fill="#ffce65" />
          <path d="M0 -7.5v1.6M0 7.5V5.9M-7.5 0h1.6M7.5 0H5.9M-5.3 -5.3l1.2 1.2M5.3 -5.3 4.1 -4.1M-5.3 5.3l1.2 -1.2M5.3 5.3 4.1 4.1"
            stroke="#ffda82" stroke-width="1.5" stroke-linecap="round" />
        </g>
        <g transform={`translate(0 -39) rotate(${-props.turn})`}>
          <circle r="10" fill="#1a1d23" stroke="#787b82" />
          <path d="M6 2A6.4 6.4 0 1 1-2 -6A6.2 6.2 0 0 0 6 2Z" fill="#e3e0da" />
          <circle cx="3.5" cy="-3.5" r="1.2" fill="#f1f0ed" />
        </g>
      </g>
    </svg>
  );
}

/** The rate as a needle on a gauge, for the crown of the dial where a phone has no room for the words. */
function RateGauge(props: { level: number }) {
  return (
    <svg class="am-gauge" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M5.28 17.7A8.2 8.2 0 1 1 18.72 17.7" />
      <path class="am-gauge-marks" d="M12 7.1V8.3M6.9 10.05 7.94 10.65M17.1 10.05 16.06 10.65" />
      <line x1="12" y1="13" x2="12" y2="7.4" style={{ rotate: Math.round(-112 + 224 * props.level) + 'deg' }} />
      <circle cx="12" cy="13" r="1.7" />
    </svg>
  );
}

function speedFace(rate: number, amount: string, unit?: string) {
  if (!rate) return <><RateGauge level={0.65} /><span>{amount}</span></>;
  if (rate === 1) return <><strong>1×</strong><span>{amount}</span></>;
  if (!unit) return <><Glyph name="faster" size={18} /><strong>{amount}</strong></>;
  return <><strong>{amount}</strong><span>{unit}</span></>;
}

function navigateRates(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const forward = event.key === 'ArrowUp' || event.key === 'ArrowRight';
  if (!forward && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  event.stopPropagation();
  // Never wrap a running clock from its slowest rate straight to 50 days/s.
  const next = forward ? event.target.nextElementSibling : event.target.previousElementSibling;
  if (next instanceof HTMLButtonElement) {
    next.focus();
    next.click();
  }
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
  dayClock?: DeckProfile['dayClock'];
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
  const ms = createMemo(() => unixMsFromJd(props.status.jd));
  // Match the nearest second shown ashore, including Julian date roundoff at midnight.
  const second = createMemo(() => props.dayClock ? Math.round(ms() / 1000) : Math.floor(ms() / 1000));
  const clock = createMemo((): ReturnType<NonNullable<DeckProfile['dayClock']>> | { iso: string; label: string; turn: undefined; date?: undefined } => {
    if (props.dayClock) return props.dayClock(second());
    const iso = new Date(second() * 1000).toISOString();
    return { iso, label: iso.slice(11, 19), turn: undefined };
  });
  // A game with its own way to write a date says it beside the clock. Aurora's decks write it in full.
  const stamp = () => clock().date;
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
  const rates = () => props.rates ?? shipRates;
  const fixed = createMemo(() =>
    rates()
      .filter((r) => r > 0)
      .sort((a, b) => a - b),
  );
  // What the clock is making now. On Auto in port that is real time.
  const speed = () => rate() || (atPort() ? 1 : props.status.effectiveRate) || 0;
  const lit = () => {
    const at = running() ? speed() : rate();
    return at ? Math.max(1, fixed().filter((r) => r <= at * 1.001).length) : 0;
  };
  const next = (direction: 1 | -1) => stepRate(rates(), rate(), direction, props.status.effectiveRate);
  const step = (direction: 1 | -1) => {
    const to = next(direction);
    if (to !== undefined) props.setRate(to);
  };
  const fan = () => !!props.dayClock;
  const rateState = () => {
    const owner = props.owner;
    if (!fan()) return (owner ? owner + ' · ' : '') + state();
    if (running() && slowed()) return 'Slowed\nby signal';
    const caption = running() && rate() && !props.preview ? 'Running' : state();
    return owner && owner !== caption ? owner + '\n' + caption : caption;
  };
  // Multipliers sit next to the dial. Minutes, hours and days share the outer arc.
  const innerCount = createMemo(() => rates().filter((r) => r < 60).length);
  const position = (index: number) => {
    const inner = index < innerCount();
    const count = inner ? innerCount() : rates().length - innerCount();
    const slot = inner ? index : index - innerCount();
    const start = inner ? 17 : 0;
    const spread = inner ? 66 : 90;
    const angle = count > 1 ? start + spread * slot / (count - 1) : 45;
    return { '--angle': angle + 'deg', '--index': index };
  };
  const columns = () => (rates().length <= 5 ? rates().length : rates().length % 3 ? 4 : 3);
  const autoHint = () =>
    slowed() && !props.status.slowedFrom
      ? 'A signal slowed the clock. Auto runs on at once.'
      : 'Auto shows any flight in half a minute, and runs in real time in port';
  useDeckWord('speed-fan', () => props.compact && fan());
  const chrono = () => (
    <div
      class="sd-time"
      role="group"
      aria-label="Flight clock"
      data-chrono
      data-speed-fan={fan()}
      data-running={running()}
      data-held={!running()}
      data-slowed={slowed()}
      data-blur={running() ? blurred(speed()) : 0}
    >
      <button
        class="am-clock"
        aria-label="Flight clock settings"
        aria-description={stamp() ? stamp() + ' ' + clock().label : clock().label + ' UTC'}
        title={(props.owner ?? 'Flight') + ' · ' + state() + ' · ' + scale() + ' · ' + (stamp() ?? clock().iso.slice(0, 10))}
        aria-expanded={props.expanded ? 'true' : 'false'}
        onClick={() => props.expand?.()}
      >
        <RateGauge level={fixed().length ? lit() / fixed().length : 0} />
        <b>{props.owner}</b>
        <span>{clock().label}</span>
        <small>
          {running() ? scale() : 'Paused'} <Glyph name="down" size={12} />
        </small>
      </button>
      <button
        class="am-step"
        aria-label="Slower"
        title="Slower · ,"
        disabled={next(-1) === undefined}
        onClick={() => step(-1)}
      >
        <Glyph name="slower" size={17} />
      </button>
      <button
        class="sd-hold am-dial"
        disabled={!holds()}
        onClick={toggle}
        aria-label={holds() ? controlLabel() : 'Clock held'}
        title={holds() ? hint() + ' · Space' : 'The clock is held while a course is plotted'}
      >
        <i class="am-smear" data-hand="minute" />
        <i class="am-smear" data-hand="hour" />
        <ClockFace ms={ms()} notches={fixed().length} lit={lit()} />
        <Show when={props.dayClock}>
          <DayMarkers turn={clock().turn ?? 0} />
        </Show>
        <i class="am-hub">{running() ? <PauseIcon /> : <PlayIcon />}</i>
      </button>
      <button
        class="am-step"
        aria-label="Faster"
        title="Faster · ."
        disabled={next(1) === undefined}
        onClick={() => step(1)}
      >
        <Glyph name="faster" size={17} />
      </button>
      <Show when={props.expanded || fan()}>
        <div class="sd-clock-settings" inert={!props.expanded}>
          <time datetime={clock().iso} title="Simulation time in UTC">
            <small>{stamp() ?? clock().iso.slice(0, 10) + ' · UTC'}</small>
            <Show when={!fan()}>{clock().label}</Show>
          </time>
          <p class="am-rate-state">
            <small>{rateState()}</small>
            <b>{scale()}</b>
          </p>
          <div
            class="am-rates"
            role="radiogroup"
            aria-label={props.preview ? 'Preview time scale' : 'Time acceleration'}
            style={{ '--columns': columns() }}
            onKeyDown={(event) => { if (fan()) navigateRates(event); }}
          >
            <For each={rates()}>
              {(value, index) => {
                const label = rateLabel(value);
                const [amount, unit] = value >= 60 ? label.split(' ') : [label];
                const current = () => rate() === value || (!rates().includes(rate()) && index() === 0);
                return (
                  <button
                    role="radio"
                    aria-label={label}
                    tabindex={fan() && !current() ? -1 : 0}
                    style={fan() ? position(index()) : undefined}
                    data-unit={unit}
                    aria-checked={rate() === value ? 'true' : 'false'}
                    data-auto={!value}
                    data-rate={value}
                    title={value ? label + ' of flight time' : autoHint()}
                    onClick={() => props.setRate(value)}
                  >
                    {fan() ? speedFace(value, amount, unit) : label}
                  </button>
                );
              }}
            </For>
          </div>
        </div>
      </Show>
    </div>
  );
  const classic = () => (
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
      <div class="sd-clock-settings">
        <time datetime={clock().iso} title={clock().iso.slice(0, 10) + ' · Simulation time in UTC'}>
          <small>
            <span>{clock().iso.slice(0, 10)} · </span>UTC
          </small>
          {clock().label}
        </time>
        <div class="sd-rate">
          <small>{state()}</small>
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
            title={autoHint()}
            onClick={() => props.setRate(0)}
          >
            Auto
          </button>
        </Show>
      </div>
    </div>
  );
  return (
    <Show when={props.compact} fallback={classic()}>
      {chrono()}
    </Show>
  );
}
