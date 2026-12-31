import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { unixMsFromJd } from '~/lib/astro/time';
import { earthFrame, type Course, type Order, type Result } from '~/lib/flight/navigation';
import { bestIndex, intervals, measure, refine, windowQuote, type Goal } from '~/lib/uncharted/launch-windows';
import { cr, DAY, type Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './launch-windows.css';

const dates = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});
const span = (seconds: number) => duration(seconds).replace(/ 0[smh]$/, '');
const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';
const goals = [
  { key: 'cost', label: 'Cheapest' },
  { key: 'arrival', label: 'Earliest' },
  { key: 'fuel', label: 'Least fuel' },
] as const;

export function LaunchWindows(props: {
  game: Game; order: Order; course: Course; origin?: string; target?: string; due?: number;
  inspect: (candidate: Course) => () => void;
  close: () => void; apply: (delay: number) => void;
}) {
  const [range, setRange] = createSignal<number[]>();
  const [focus, setFocus] = createSignal<number>();
  const [metric, setMetric] = createSignal<Goal>();
  const [results, setResults] = createSignal<Result[]>([]);
  const [failed, setFailed] = createSignal(false);
  const start = () => props.order.state.elapsed;
  const stamp = (t: number) => dates.format(unixMsFromJd(props.order.epoch) + t * 1000).replace(',', '');
  const baseline = createMemo(() => windowQuote(props.game, props.course, props.course, props.due));
  const goal = () => metric() ?? (baseline().cost === undefined ? 'fuel' : 'cost');
  const times = createMemo(() => range() ?? intervals(earthFrame(props.course) ? 1 : 30));
  const end = () => times().length - 1;
  const step = () => times()[1] - times()[0];

  // Use one planner for the whole scan. A new range, target or closing the
  // sheet cancels outstanding calculations and drops the previous paths.
  createEffect(() => ({ order: props.order, times: times() }), scan => {
    setResults([]);
    setFailed(false);
    let active = true;
    let worker: Worker | undefined;
    try {
      worker = new Worker(new URL('../../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
      let completed = 0;
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        if (!active) return;
        setResults(prev => [...prev, data]);
        if (++completed === scan.times.length) worker?.terminate();
      };
      worker.onerror = () => { if (active) setFailed(true); };
      for (const delay of scan.times) worker.postMessage({ ...scan.order, delay });
    } catch {
      setFailed(true);
    }
    return () => { active = false; worker?.terminate(); };
  });

  const candidate = (i: number) => {
    const row = results()[i];
    return row && 'course' in row ? row.course : undefined;
  };
  const quotes = createMemo(() => times().map((_, i) => {
    const leg = candidate(i);
    return leg && windowQuote(props.game, props.course, leg, props.due);
  }));
  const best = createMemo(() => bestIndex(quotes(), goal()));
  const recommendation = (key: Goal) => {
    const index = bestIndex(quotes(), key);
    if (index === undefined) return done() ? '—' : '…';
    const q = quotes()[index]!;
    return key === 'cost' ? cr(q.cost!) : key === 'fuel' ? kg(q.fuelUsed) : span(q.arrival - start());
  };
  const selected = () => focus() ?? best() ?? Math.max(0, quotes().findIndex(Boolean));
  createEffect(() => candidate(selected()), leg => leg && props.inspect(leg));
  const pick = () => quotes()[selected()];
  const done = () => results().length === times().length;
  const error = () => {
    const row = results()[selected()];
    return row && 'error' in row ? row.error : undefined;
  };
  const closer = createMemo(() => refine(times(), selected()));
  const search = (next: number[]) => { setFocus(undefined); setRange(next); };
  const values = createMemo(() => quotes().map(q => q && measure(q, goal())));
  const marks = createMemo(() => {
    const known = values().filter(v => v !== undefined);
    const low = Math.min(...known), high = Math.max(...known);
    return values().map((v, i) => ({
      x: 100 * i / end(),
      y: v === undefined ? 50 : high === low ? 50 : 86 - (v - low) / (high - low) * 72,
      invalid: v === undefined, warn: !!quotes()[i]?.late || !!quotes()[i]?.blocked,
    }));
  });
  const line = createMemo(() => marks().map(({ x, y, invalid }, i, all) =>
    invalid ? '' : (!i || all[i - 1].invalid ? 'M' : 'L') + x + ' ' + y).join(''));
  const value = (n: number) => goal() === 'arrival' ? span(n - start()) : goal() === 'fuel' ? kg(n) : cr(n);
  const delta = () => {
    const q = pick();
    if (!q) return '';
    const diff = measure(q, goal())! - measure(baseline(), goal())!;
    if (!Math.round(diff)) return 'Same as plotted';
    const amount = Math.abs(diff);
    if (goal() === 'arrival') return span(amount) + (diff < 0 ? ' earlier' : ' later');
    return value(amount) + (diff < 0 ? ' less' : ' more');
  };
  const label = () => {
    const q = pick();
    if (!q) return stamp(start() + times()[selected()]) + ' · ' + (error() ?? 'Checking');
    return stamp(q.departure) + ' UTC · ' + value(measure(q, goal())!) + (q.late ? ' · late' : '');
  };
  return <>
    <div class="uc-course-body uc-launch-scan" aria-label="Departure windows" role="group">
      <div class="uc-scan-title">
        <Glyph name="calendar" size={16} /><strong>{props.origin} → {props.target}</strong>
        <b>{props.order.drive} G</b><span>{results().length}/{times().length}</span>
      </div>
      <div class="uc-horizons" role="group" aria-label="Look ahead">
        <For each={[1, 7, 30, 90]}>{days =>
          <button aria-pressed={!times()[0] && times()[end()] === days * DAY ? 'true' : 'false'}
            onClick={() => search(intervals(days))}>{days === 1 ? '24 h' : days + ' d'}</button>
        }</For>
        <button disabled={!closer()} aria-label="Refine around selected window" onClick={() => search(closer()!)}>
          <Glyph name="focus" size={14} />Refine
        </button>
      </div>
      <div class="uc-goals" role="group" aria-label="Find best window">
        <For each={goals}>{g =>
          <button aria-label={g.label} aria-pressed={goal() === g.key ? 'true' : 'false'} disabled={g.key === 'cost' && baseline().cost === undefined}
            onClick={() => { setMetric(g.key); setFocus(undefined); }}>
            {g.label}<b>{recommendation(g.key)}</b>
          </button>
        }</For>
      </div>
      <div class="uc-window-chart">
        <div class="uc-window-scale">
          <span>{goal() === 'arrival' ? 'Wait + flight' : goal() === 'fuel' ? 'Fuel used' : 'Trip cost'}</span>
          <b>{values()[selected()] === undefined ? '—' : value(values()[selected()]!)}</b>
          <span>{delta()}</span>
        </div>
        <div class="uc-window-plot">
          <span style={{ left: (100 * selected() / end()) + '%' }} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={line()} fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke" />
          </svg>
          <For each={marks()} keyed={false}>{(mark, i) =>
            <i style={{ left: mark().x + '%', top: mark().y + '%' }} data-selected={selected() === i}
              data-warn={mark().warn} data-best={best() === i} data-missing={mark().invalid} data-error={!!results()[i] && mark().invalid} />
          }</For>
          <input type="range" min="0" max={end()} step="1" value={selected()} aria-label="Departure slot"
            aria-valuetext={label()} onInput={e => setFocus(e.currentTarget.valueAsNumber)} />
        </div>
        <div class="uc-window-axis">
          <span>{times()[0] ? '+' + span(times()[0]) : 'Now'}</span>
          <span>{span(step())} steps</span>
          <span>+{span(times()[end()])}</span>
        </div>
      </div>
      <div class="uc-scan-detail">
        <Show when={pick()}>{q => <>
          <div class="uc-window-facts">
            <span><Glyph name="clock" size={13} />{q().wait ? span(q().wait) : 'Now'}</span>
            <span><Glyph name="rocket" size={13} />{span(q().seconds)}</span>
            <span><Icon name="fuel" size={14} />{kg(q().fuelUsed)}</span>
          </div>
          <Show when={q().expenses}>{expenses =>
            <details>
              <summary>Estimated cost <b>{cr(q().cost!)}</b></summary>
              <div>Fuel {cr(expenses().fuel)} · Stores {cr(expenses().provisions)}</div>
              <div>Flight wages {cr(expenses().wages)} · Wait {cr(q().waiting)}</div>
            </details>
          }</Show>
        </>}</Show>
        <Show when={failed()}><span>Search interrupted. Select a range to retry.</span></Show>
        <Show when={done() && best() === undefined}><span>No eligible window in this sample.</span></Show>
      </div>
    </div>
    <div class="uc-window-pick" aria-live="polite">
      <Show when={pick()} fallback={<span>{error() ?? (failed() ? 'Search interrupted.' : 'Calculating transfer…')}</span>}>{q => <>
        <div class="uc-window-dates">
          <span>Depart<b>{stamp(q().departure)}</b></span>
          <span>UTC<Glyph name="right" size={15}/></span>
          <span>Arrive<b>{stamp(q().arrival)}</b></span>
        </div>
        <Show when={q().blocked || q().margin !== undefined}>
          <div class="uc-window-outcome" data-warn={q().late || !!q().blocked}>
            <span>{q().blocked ?? 'Job deadline'}</span>
            <Show when={q().margin !== undefined}><b>{span(Math.abs(q().margin!))} {q().late ? 'late' : 'spare'}</b></Show>
          </div>
        </Show>
      </>}</Show>
    </div>
    <div class="uc-course-keys uc-window-actions">
      <button onClick={() => props.close()}><Glyph name="left"/>Back</button>
      <button class="uc-launch" disabled={!pick() || !!pick()?.blocked} onClick={() => props.apply(times()[selected()])}>
        <Glyph name="route"/>{pick()?.late ? 'Plot late arrival' : 'Use window'}
      </button>
    </div>
  </>;
}
