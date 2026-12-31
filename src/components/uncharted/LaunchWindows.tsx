import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { unixMsFromJd } from '~/lib/astro/time';
import { earthFrame, type Course, type Order, type Result } from '~/lib/flight/navigation';
import { bestIndex, departureSequence, intervals, measure, refine, windowQuote, type Goal } from '~/lib/uncharted/launch-windows';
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
  const done = () => results().length === times().length;
  const best = createMemo(() => bestIndex(quotes(), goal()));
  const recommendation = (key: Goal) => {
    const index = bestIndex(quotes(), key);
    if (index === undefined) return done() ? '—' : '…';
    const q = quotes()[index]!;
    return key === 'cost' ? cr(q.cost!) : key === 'fuel' ? kg(q.fuelUsed) : span(q.arrival - start());
  };
  // Don't move the route with every worker reply. A pilot's pick wins
  // even when a better result comes in at the end of a scan.
  const selected = () => focus() ?? (done() ? best() : undefined) ?? Math.max(0, quotes().findIndex(Boolean));
  createEffect(() => candidate(selected()), leg => leg && props.inspect(leg));
  const pick = () => quotes()[selected()];
  const error = () => {
    const row = results()[selected()];
    return row && 'error' in row ? row.error : undefined;
  };
  const closer = createMemo(() => refine(times(), selected()));
  const search = (next: number[]) => { setFocus(undefined); setRange(next); };
  const values = createMemo(() => quotes().map(q => q && measure(q, goal())));
  const sequence = createMemo(() => departureSequence(times(), done() ? quotes() : []));
  let sheet!: HTMLDivElement;
  let timeline!: HTMLDivElement;
  createEffect(() => sequence().indexOf(selected()), index => {
    const button = timeline.children[index] as HTMLButtonElement | undefined;
    if (!button) return;
    // Rotation moves scrolling between the entire sheet and just the list.
    // Keep the highlighted time beside its preview in either layout.
    const reveal = () => {
      const list = timeline.clientHeight < timeline.scrollHeight ? timeline : sheet;
      const top = button.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (top < 0 || top + button.offsetHeight > list.clientHeight)
        list.scrollTop += top - (list.clientHeight - button.offsetHeight) / 2;
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(timeline);
    observer.observe(sheet);
    return () => observer.disconnect();
  });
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
  const slot = (i: number) => stamp(quotes()[i]?.departure ?? (start() + times()[i]));
  const outcome = (i: number) => {
    const q = quotes()[i];
    if (!q) return results()[i] ? 'No route' : failed() ? 'Unavailable' : 'Checking…';
    if (q.blocked) return 'Locked';
    if (q.late) return 'Late';
    return done() && best() === i ? 'Best' : '';
  };
  const metricLabel = () => goal() === 'arrival' ? 'Wait + flight' : goal() === 'fuel' ? 'Fuel used' : 'Trip cost';
  const amount = (i: number) => values()[i] === undefined ? '—' : value(values()[i]!);
  return <>
    <div class="uc-course-body uc-launch-scan" aria-label="Departure windows" role="group" ref={sheet}>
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
      <div class="uc-window-axis">
        <span>Departure · UTC</span><span>{span(step())} steps</span><span>{metricLabel()}</span>
      </div>
      <div class="uc-timeline" role="group" aria-label="Preview a departure" ref={timeline}>
        <For each={sequence()}>{(i, index) => {
          const quote = () => quotes()[i];
          return (
            <button disabled={!results()[i]} aria-pressed={selected() === i ? 'true' : 'false'}
              aria-label={`Preview departure ${slot(i)} UTC · ${metricLabel()} ${amount(i)} ${outcome(i)}`.trim()}
              data-warn={!!quote()?.blocked || quote()?.late || !!results()[i] && !quote()}
              data-best={done() && best() === i} onClick={() => setFocus(i)}
              onKeyDown={e => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                e.preventDefault();
                e.stopPropagation();
                const next = index() + (e.key === 'ArrowDown' ? 1 : -1);
                if (!results()[sequence()[next]]) return;
                setFocus(sequence()[next]);
                (timeline.children[next] as HTMLButtonElement).focus();
              }}>
              <i aria-hidden="true" />
              <time>{slot(i)}</time>
              <span>{outcome(i)}</span>
              <b>{amount(i)}</b>
            </button>
          );
        }}</For>
      </div>
      <div class="uc-scan-detail">
        <Show when={pick()}>{q => <>
          <div class="uc-window-scale">
            <span><Glyph name="route" size={14} />Preview</span>
            <b>{amount(selected())}</b>
            <span>{delta()}</span>
          </div>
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
