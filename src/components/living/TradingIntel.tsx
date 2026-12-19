import { createMemo, createSignal, For, Show, onSettled } from 'solid-js';
import { Glyph } from '../ui/icons';
import { HullIcon } from '../viewer/HullView';
import { Commodity } from './IndustryDesk';
import { formatJd, formatRate } from '~/lib/astro/format';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { GOODS, shortage, type Good } from '~/lib/economy/traffic';
import { registry } from '~/lib/flight/registry';
import { CAREER_RATES, type Career } from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { terminalIndex, type Schedule } from '~/lib/world/fleet';
import { marketsFor, loadTonnes, type TradeSave } from '~/lib/world/trading';
import { discoverRoutes, priceSeries, performanceReport, type PricePoint, type Period } from '~/lib/world/intelligence';
import './trading-intel.css';

export type IntelTab = 'Markets' | 'Routes' | 'Performance';
export type IntelStart = { tab: IntelTab; port?: PortId; good?: Good };
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const money = (n: number) => num(n) + ' cr';
const signed = (n: number) => (n > 0 ? '+' : '') + money(n);
const duration = (t: number) => (t >= DAY ? Number((t / DAY).toFixed(1)) + ' d' : Math.ceil(t / 3600) + ' h');
const percent = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(1)) + '%';
const delta = (from: number, to: number) => (from ? percent((to / from - 1) * 100) : '—');
const stateColor = (n: number) => (n < 0 ? 'ti-loss' : n > 0 ? 'ti-gain' : '');

interface Props {
  career: Career;
  index: number;
  start: Required<IntelStart>;
  close: () => void;
  review: (ship: number, schedule?: Schedule) => void;
  speed: (index: number) => void;
  time: number;
}

function PeriodSwitch(props: { period: Period; set: (p: Period) => void }) {
  return (
    <div class="ti-switch" role="group" aria-label="Lookback period">
      <For each={[7, 30] as const}>
        {(n) => (
          <button type="button" aria-pressed={props.period === n ? 'true' : 'false'} onClick={() => props.set(n)}>
            {n}D
          </button>
        )}
      </For>
    </div>
  );
}

function PricePlot(props: { series: ReturnType<typeof priceSeries>; epoch: number; good: Good }) {
  // Use real elapsed time for spacing. A partially observed history starts
  // at the first close rather than extrapolating across missing days.
  const shape = createMemo(() => {
    const { history, forecast } = props.series;
    const points = history.concat(forecast);
    const now = history.at(-1)!;
    const low = Math.min(...points.map((p) => p.value)),
      high = Math.max(...points.map((p) => p.value));
    const pad = Math.max(2, Math.ceil((high - low) * 0.16));
    const min = Math.max(0, low - pad),
      max = high + pad;
    const start = points[0].time,
      end = points.at(-1)!.time;
    const x = (t: number) => 4 + (510 * (t - start)) / (end - start);
    const y = (v: number) => 12 + (180 * (max - v)) / (max - min);
    const line = (list: PricePoint[]) => list.map((p, i) => (i ? 'L' : 'M') + x(p.time) + ' ' + y(p.value)).join(' ');
    return {
      points,
      now,
      low,
      high,
      x,
      y,
      start,
      end,
      observed: line(history),
      future: line([now, ...forecast]),
      split: x(now.time),
      ticks: [
        max,
        Math.round(min + (max - min) * 0.75),
        Math.round((max + min) / 2),
        Math.round(min + (max - min) * 0.25),
        min,
      ],
    };
  });
  const [cursor, point] = createSignal<number | null>(null);
  const selected = () => shape().points[cursor() ?? -1] ?? shape().now;
  const inspect = (e: PointerEvent & { currentTarget: SVGSVGElement }) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 570) / rect.width;
    const s = shape();
    let closest = 0;
    for (const [i, p] of s.points.entries())
      if (Math.abs(s.x(p.time) - x) < Math.abs(s.x(s.points[closest].time) - x)) closest = i;
    point(closest);
  };
  return (
    <div class="ti-plot">
      <div class="ti-key">
        <span>History</span>
        <span>Forecast</span>
        <b>
          {selected().time === shape().now.time ? 'Now' : formatJd(props.epoch + selected().time / DAY).slice(5, 16)} ·{' '}
          {money(selected().value)}/t
        </b>
      </div>
      <svg
        viewBox="0 0 570 220"
        role="img"
        aria-label={props.good + ' spot price history and projected prices in credits per tonne'}
        onPointerMove={inspect}
        onPointerDown={inspect}
        onPointerLeave={() => point(null)}
      >
        <defs>
          <linearGradient id="ti-fill" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="#6ce1ff" stop-opacity=".26" />
            <stop offset="1" stop-color="#6ce1ff" stop-opacity="0" />
          </linearGradient>
        </defs>
        <rect x={shape().split} y="12" width={514 - shape().split} height="180" fill="#ab9dff0b" />
        <For each={shape().ticks} keyed={false}>
          {(v) => (
            <g>
              <line x1="4" x2="514" y1={shape().y(v())} y2={shape().y(v())} stroke="#9ecdf625" />
              <text x="566" y={shape().y(v()) + 4} text-anchor="end">
                {num(v())}
              </text>
            </g>
          )}
        </For>
        <path d={shape().observed + ' L' + shape().split + ' 192 L4 192 Z'} fill="url(#ti-fill)" />
        <path d={shape().observed} fill="none" stroke="#77e4ff" stroke-width="2.6" stroke-linejoin="round" />
        <path
          d={shape().future}
          fill="none"
          stroke="#c6a9ff"
          stroke-width="2.6"
          stroke-dasharray="6 4"
          stroke-linejoin="round"
        />
        <line x1={shape().split} x2={shape().split} y1="12" y2="192" stroke="#99c2ec88" stroke-dasharray="3 4" />
        <line x1={shape().x(selected().time)} x2={shape().x(selected().time)} y1="12" y2="192" stroke="#9eeeff66" />
        <circle
          cx={shape().x(selected().time)}
          cy={shape().y(selected().value)}
          r="5"
          fill="#fff"
          stroke="#2b94be"
          stroke-width="2"
        />
        <Show when={shape().split > 90}>
          <text x="4" y="215">
            {formatJd(props.epoch + shape().start / DAY).slice(0, 10)}
          </text>
        </Show>
        <text x={Math.max(4, shape().split - 12)} y="215">
          Now
        </text>
        <text x="514" y="215" text-anchor="end">
          +7d
        </text>
      </svg>
      <div class="ti-range">
        Low {money(shape().low)} <span>History and outlook</span> High {money(shape().high)}
      </div>
    </div>
  );
}

function Markets(props: {
  save: TradeSave;
  port: PortId;
  good: Good;
  pick: (port: PortId, good: Good) => void;
  routes: () => void;
}) {
  const [period, lookBack] = createSignal<Period>(7);
  const markets = createMemo(() => marketsFor(props.save));
  const options = () => markets()[terminalIndex(props.port)];
  const comparisons = createMemo(() =>
    PORT_IDS.filter((id) => markets()[terminalIndex(id)].some((b) => b.good === props.good))
      .map((id) => ({
        id,
        series: priceSeries(props.save, id, props.good, period()),
      }))
      .sort((a, b) => a.series.spot - b.series.spot),
  );
  const series = () => comparisons().find((r) => r.id === props.port)!.series;
  const first = () => series().history[0];
  const change = () => series().spot - first().value;
  const input = (id: PortId) =>
    props.pick(
      id,
      markets()[terminalIndex(id)].some((b) => b.good === props.good)
        ? props.good
        : markets()[terminalIndex(id)][0].good,
    );
  return (
    <>
      <div class="ti-controls">
        <label>
          Station
          <select aria-label="Station" value={props.port} onChange={(e) => input(e.currentTarget.value as PortId)}>
            <For each={PORT_IDS}>{(id) => <option value={id}>{PORTS[id].name}</option>}</For>
          </select>
        </label>
        <label>
          Commodity
          <select
            aria-label="Commodity"
            value={props.good}
            onChange={(e) => props.pick(props.port, e.currentTarget.value as Good)}
          >
            <For each={options()} keyed={(b) => b.good}>
              {(b) => <option value={b().good}>{b().good}</option>}
            </For>
          </select>
        </label>
        <PeriodSwitch period={period()} set={lookBack} />
      </div>
      <div class="ti-grid">
        <div class="ti-pane">
          <div class="ti-title">
            <Commodity good={props.good} />
            {props.good}
            <small>{PORTS[props.port].name}</small>
          </div>
          <div class="ti-hero">
            {num(series().spot)}
            <small>cr/t</small>
            <Show when={series().history.length > 1}>
              <span class={stateColor(change())}>
                {delta(first().value, series().spot)} · {duration(props.save.time - first().time)}
              </span>
            </Show>
          </div>
          <PricePlot series={series()} good={props.good} epoch={props.save.epoch} />
          <div class="ti-outlook">
            <span>7-day stock</span>
            <b>
              {+series().bin.stock.toFixed(2)} → {+series().endingStock.toFixed(2)} t
            </b>
            <span>{series().due} t due</span>
          </div>
          <div class="ti-metrics">
            <For each={[1, 3, 7]}>
              {(day) => (
                <div>
                  <span>
                    In {day} {day === 1 ? 'day' : 'days'}
                  </span>
                  <strong>
                    {money(series().forecast[day * 4 - 1].value)}
                    <small>/t</small>
                  </strong>
                  <small class={stateColor(series().forecast[day * 4 - 1].value - series().spot)}>
                    {delta(series().spot, series().forecast[day * 4 - 1].value)}
                  </small>
                </div>
              )}
            </For>
          </div>
        </div>
        <div class="ti-pane">
          <div class="ti-title">
            Station prices <small>cr / tonne</small>
          </div>
          <div class="ti-compare ti-caption">
            <span>Station</span>
            <span>Spot</span>
            <span>+7 days</span>
          </div>
          <For each={comparisons()} keyed={(r) => r.id}>
            {(r) => (
              <button
                type="button"
                class="ti-compare"
                aria-pressed={props.port === r().id ? 'true' : 'false'}
                onClick={() => props.pick(r().id, props.good)}
              >
                <span>
                  {PORTS[r().id].name}
                  <small>
                    {r().series.bin.rate > 0
                      ? Math.max(0, Math.floor(r().series.bin.stock - r().series.bin.target)) + ' t surplus'
                      : shortage(r().series.bin) + ' t short'}
                  </small>
                </span>
                <b>{num(r().series.spot)}</b>
                <b class="ti-purple">{num(r().series.forecast.at(-1)!.value)}</b>
              </button>
            )}
          </For>
          <div class="ti-split ti-stock">
            <span>
              In stock <b>{+series().bin.stock.toFixed(2)} t</b>
            </span>
            <span>
              Inbound <b>{series().bin.inbound} t</b>
            </span>
          </div>
          <button type="button" class="lv-button lv-primary ti-grow" onClick={() => props.routes()}>
            Find {props.good.toLowerCase()} routes <Glyph name="right" />
          </button>
        </div>
      </div>
      <p class="ti-note">
        Prices sampled every six hours. Forecasts include scheduled production, shipbuilding and committed deliveries.
        New orders can change the outcome.
      </p>
    </>
  );
}

function Routes(props: Props & { filter?: Good; market: (port: PortId, good: Good) => void }) {
  const [index, choose] = createSignal(() => props.index);
  const [origin, from] = createSignal<PortId | 'all' | 'dock'>(() => (props.filter ? 'all' : 'dock'));
  const [goods, filter] = createSignal<Good | 'all'>(() => props.filter ?? 'all');
  const [reserve, keep] = createSignal(0);
  const [drive, thrust] = createSignal<Schedule['drive']>(1);
  const [sort, rank] = createSignal<'perDay' | 'profit'>('perDay');
  const [selected, select] = createSignal('');
  const ship = () => props.career.ships[index()];
  const state = () => props.career.trade!.fleet[index()];
  const source = () => (origin() === 'dock' ? ship().dockedAt : origin() === 'all' ? null : (origin() as PortId));
  const quotes = createMemo(() =>
    discoverRoutes(props.career.trade!, ship().class, props.career.credits, source(), reserve(), drive()),
  );
  const rows = createMemo(() => {
    const cargo = goods(),
      metric = sort();
    return quotes()
      .filter((r) => cargo === 'all' || cargo === r.good)
      .sort((a, b) => b[metric] - a[metric]);
  });
  const key = (r: ReturnType<typeof discoverRoutes>[number]) => r.from + '/' + r.to + '/' + r.good;
  const pick = () => rows().find((r) => key(r) === selected()) ?? rows()[0];
  const issue = () => {
    if (state().service) return 'Remove the current route to assign a new one.';
    if (state().shuttle) return 'Release this ship from its outpost first.';
    if (!ship().dockedAt) return 'Dock before assigning a route.';
    if (ship().dockedAt !== pick()?.from) return 'Move this ship to ' + PORTS[pick().from].name + ' to start here.';
    if (state().cargo.length) return 'Sell remaining cargo before assigning a route.';
    return '';
  };
  return (
    <>
      <div class="ti-controls ti-route-controls">
        <label>
          Ship
          <select
            value={index()}
            onChange={(e) => {
              choose(Number(e.currentTarget.value));
              from('dock');
              select('');
            }}
          >
            <For each={props.career.ships} keyed={(s) => s.id}>
              {(s, i) => <option value={i()}>{s().name}</option>}
            </For>
          </select>
        </label>
        <label>
          Origin
          <select
            value={origin()}
            onChange={(e) => {
              from(e.currentTarget.value as PortId | 'all' | 'dock');
              select('');
            }}
          >
            <option value="dock">
              {ship().dockedAt ? 'Dock · ' + PORTS[ship().dockedAt!].name : 'In flight · All'}
            </option>
            <option value="all">All stations</option>
            <For each={PORT_IDS}>{(id) => <option value={id}>{PORTS[id].name}</option>}</For>
          </select>
        </label>
        <label>
          Cargo
          <select
            value={goods()}
            onChange={(e) => {
              filter(e.currentTarget.value as Good | 'all');
              select('');
            }}
          >
            <option value="all">All cargo</option>
            <For each={GOODS}>{(g) => <option value={g}>{g}</option>}</For>
          </select>
        </label>
        <label>
          Keep in cash (cr)
          <input
            type="number"
            min="0"
            step="1"
            value={reserve()}
            onInput={(e) => keep(e.currentTarget.valueAsNumber)}
          />
        </label>
        <label>
          Drive
          <select value={drive()} onChange={(e) => thrust(Number(e.currentTarget.value) as Schedule['drive'])}>
            <For each={[1, 2, 3]}>{(n) => <option value={n}>{n} G</option>}</For>
          </select>
        </label>
      </div>
      <div class="ti-grid ti-opportunities">
        <div class="ti-pane">
          <div class="ti-title">
            Profitable legs <small>{rows().length}</small>
            <div class="ti-switch" role="group" aria-label="Rank routes">
              <button
                type="button"
                aria-pressed={sort() === 'perDay' ? 'true' : 'false'}
                onClick={() => {
                  rank('perDay');
                  select('');
                }}
              >
                Per day
              </button>
              <button
                type="button"
                aria-pressed={sort() === 'profit' ? 'true' : 'false'}
                onClick={() => {
                  rank('profit');
                  select('');
                }}
              >
                Per trip
              </button>
            </div>
          </div>
          <Show when={!rows().length}>
            <div class="ti-empty">
              <strong>
                {!Number.isSafeInteger(reserve()) || reserve() < 0
                  ? 'Set a whole, nonnegative cash reserve.'
                  : reserve() >= props.career.credits
                    ? 'No credits available after reserve.'
                    : 'No profitable loads match these filters.'}
              </strong>
              <button
                type="button"
                class="lv-link"
                onClick={() => {
                  from('all');
                  filter('all');
                  keep(0);
                }}
              >
                Search all stations without a reserve
              </button>
            </div>
          </Show>
          <div class="ti-scroll">
            <For each={rows()} keyed={key}>
              {(r) => (
                <button
                  class="ti-leg"
                  type="button"
                  aria-pressed={key(pick()) === key(r()) ? 'true' : 'false'}
                  onClick={() => select(key(r()))}
                >
                  <Commodity good={r().good} />
                  <span>
                    {PORTS[r().from].name} → {PORTS[r().to].name}
                    <small>
                      {r().tonnes} t {r().good} · ≈ {duration(r().seconds)}
                    </small>
                  </span>
                  <b class="ti-gain">
                    {signed(r()[sort()])}
                    <small>{sort() === 'profit' ? 'per leg' : 'per day'}</small>
                  </b>
                </button>
              )}
            </For>
          </div>
        </div>
        <Show when={pick()}>
          {(r) => (
            <div class="ti-pane ti-quote">
              <div class="ti-title">
                <Commodity good={r().good} />
                {r().good} <small>{r().tonnes} t</small>
              </div>
              <div class="ti-hero ti-gain">{signed(r().profit)}</div>
              <span class="ti-caption">Estimated outbound profit</span>
              <dl>
                <dt>Hold used</dt>
                <dd>
                  {r().tonnes} / {registry[ship().class].hold} t
                </dd>
                <dt>Load · {PORTS[r().from].name}</dt>
                <dd>{money(r().cost)}</dd>
                <dt>Sell · {PORTS[r().to].name}</dt>
                <dd>{money(r().revenue)}</dd>
                <dt>Return on cargo</dt>
                <dd>{percent((r().profit * 100) / r().cost)}</dd>
                <dt>Flight time</dt>
                <dd>≈ {duration(r().seconds)}</dd>
                <dt>Return cargo</dt>
                <dd>{r().schedule.stops[1].load === 'auto' ? 'Auto' : 'Empty'}</dd>
              </dl>
              <button type="button" class="lv-link" onClick={() => props.market(r().to, r().good)}>
                View buyer forecast ↗
              </button>
              <Show
                when={issue()}
                fallback={
                  <button
                    type="button"
                    class="lv-button lv-primary ti-grow"
                    onClick={() => props.review(index(), r().schedule)}
                  >
                    Review route <Glyph name="right" />
                  </button>
                }
              >
                <p class="ti-note">{issue()}</p>
                <button type="button" class="lv-button ti-grow" onClick={() => props.review(index())}>
                  Manage {ship().name} <Glyph name="right" />
                </button>
              </Show>
            </div>
          )}
        </Show>
      </div>
      <p class="ti-note">
        Estimates use today's inventory, the ship’s hold and projected sale prices. Profit per day covers outbound
        flight time only. Crews check fuel, the launch window and prices at dispatch.
      </p>
    </>
  );
}

function Performance(props: Props) {
  const [period, lookBack] = createSignal<Period>(7);
  const trade = () => props.career.trade!;
  const report = createMemo(() => performanceReport(trade(), period()));
  const total = () => report().total;
  const scale = () => Math.max(1, ...report().days.map((d) => Math.abs(d.profit)));
  const [cursor, setDay] = createSignal<number | null>(null);
  const active = () => report().days.find((d) => d.day === cursor()) ?? report().days.at(-1)!;
  const lifeProfit = () => trade().fleet.reduce((n, f) => n + f.profit, 0);
  const state = (i: number) => trade().fleet[i];
  const ship = (i: number) => props.career.ships[i];
  return (
    <>
      <div class="ti-split">
        <div class="ti-title">
          Fleet earnings{' '}
          <small>
            {report().days.length} trading {report().days.length === 1 ? 'day' : 'days'} tracked
          </small>
        </div>
        <PeriodSwitch
          period={period()}
          set={(n) => {
            lookBack(n);
            setDay(null);
          }}
        />
      </div>
      <div class="ti-metrics ti-kpis">
        <div>
          <span>Realized profit</span>
          <strong class={stateColor(total().profit)}>{signed(total().profit)}</strong>
        </div>
        <div>
          <span>Sales revenue</span>
          <strong>{money(total().revenue)}</strong>
        </div>
        <div>
          <span>Cost of sales</span>
          <strong>{money(total().cost)}</strong>
        </div>
        <div>
          <span>Cargo sold</span>
          <strong>{num(total().tonnes)} t</strong>
        </div>
      </div>
      <div class="ti-grid">
        <div class="ti-pane">
          <div class="ti-title">
            Daily profit{' '}
            <small>
              Day {active().day + 1} · {signed(active().profit)}
            </small>
          </div>
          <div class="ti-bars">
            <For each={report().days} keyed={(d) => d.day}>
              {(d) => (
                <button
                  type="button"
                  aria-label={'Day ' + (d().day + 1) + ', ' + signed(d().profit)}
                  aria-pressed={active().day === d().day ? 'true' : 'false'}
                  onPointerEnter={() => setDay(d().day)}
                  onClick={() => setDay(d().day)}
                >
                  <i
                    class={{ loss: d().profit < 0 }}
                    style={{ height: Math.max(1, (Math.abs(d().profit) / scale()) * 48) + '%' }}
                  />
                </button>
              )}
            </For>
            <Show when={!total().sales}>
              <span class="ti-zero">Profit appears when your crews sell cargo.</span>
            </Show>
          </div>
          <div class="ti-range">
            <span>
              {active().sales} {active().sales === 1 ? 'sale' : 'sales'} · {active().tonnes} t
            </span>
            <span>{money(active().revenue)} revenue</span>
          </div>
        </div>
        <div class="ti-pane ti-quote">
          <div class="ti-title">Fleet overview</div>
          <dl>
            <dt>All-time trading profit</dt>
            <dd class={stateColor(lifeProfit())}>{signed(lifeProfit())}</dd>
            <dt>Capital in cargo</dt>
            <dd>{money(total().heldCost)}</dd>
            <dt>In flight</dt>
            <dd>
              {trade().fleet.filter((s) => s.trip || s.shuttle?.flight).length} / {trade().fleet.length}
            </dd>
            <dt>Active routes</dt>
            <dd>{trade().fleet.filter((s) => s.shuttle || (s.service && !s.service.paused)).length}</dd>
          </dl>
        </div>
      </div>
      <div class="ti-pane ti-rankings">
        <div class="ti-board ti-caption">
          <span>Ship · select to manage</span>
          <span>Sold</span>
          <span>Revenue</span>
          <span>Profit</span>
        </div>
        <For each={report().ships} keyed={(s) => s.index}>
          {(s) => (
            <button type="button" class="ti-board" onClick={() => props.review(s().index)}>
              <span>
                <HullIcon
                  design={{ hull: ship(s().index).class, load: loadTonnes(state(s().index).cargo) }}
                  accent={registry[ship(s().index).class].paint}
                />
                <span>
                  {ship(s().index).name}
                  <small>
                    {state(s().index).shuttle
                      ? 'Outpost ' + state(s().index).shuttle!.site
                      : state(s().index).trip
                        ? '→ ' + PORTS[state(s().index).trip!.to].name
                        : ship(s().index).dockedAt
                          ? PORTS[ship(s().index).dockedAt!].name
                          : 'Belt run'}
                    {state(s().index).service?.paused ? ' · Paused' : state(s().index).service ? ' · Auto' : ''}
                  </small>
                </span>
              </span>
              <b>{num(s().tonnes)} t</b>
              <b>{money(s().revenue)}</b>
              <b class={stateColor(s().profit)}>{signed(s().profit)}</b>
            </button>
          )}
        </For>
      </div>
      <p class="ti-note">
        The interval includes the current trading day. Profit is sales less the purchase cost of cargo sold. Ship
        purchases, contracts and unsold cargo are excluded.
      </p>
    </>
  );
}

export function TradingIntel(props: Props) {
  let dialog!: HTMLDialogElement;
  let content!: HTMLDivElement;
  const [tab, setTab] = createSignal(() => props.start.tab);
  const [port, setPort] = createSignal(() => props.start.port);
  const [good, setGood] = createSignal(() => props.start.good);
  const [filter, restrict] = createSignal<Good>();
  const change = (next: IntelTab, focus?: Good) => {
    setTab(next);
    restrict(focus);
    content.scrollTo(0, 0);
  };
  const pick = (p: PortId, g: Good) => {
    setPort(p);
    setGood(g);
  };
  onSettled(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  return (
    <dialog
      class="ti-dialog"
      aria-label="Trading intelligence"
      ref={(el) => {
        dialog = el;
      }}
      onCancel={(e) => {
        e.preventDefault();
        props.close();
      }}
    >
      <header>
        <div class="ti-brand">
          <Glyph name="trends" size={22} />
          <h2>Trading intelligence</h2>
        </div>
        <span class="ti-credit">{money(props.career.credits)}</span>
        <span class="ti-date">{formatJd(props.career.trade!.epoch + props.time / DAY).slice(0, 16)}</span>
        <select
          aria-label="Intelligence clock speed"
          value={props.career.clock.rateIndex}
          onChange={(e) => props.speed(Number(e.currentTarget.value))}
        >
          <For each={CAREER_RATES}>
            {(rate, i) => <option value={i()}>{rate === 1 ? '1×' : formatRate(rate)}</option>}
          </For>
        </select>
        <button type="button" aria-label="Close intelligence" class="sh-icon" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <nav aria-label="Trading intelligence views">
        <For each={['Markets', 'Routes', 'Performance'] as const}>
          {(name) => (
            <button type="button" aria-pressed={tab() === name ? 'true' : 'false'} onClick={() => change(name)}>
              <Glyph name={name === 'Markets' ? 'trends' : name === 'Routes' ? 'route' : 'layers'} />
              {name}
            </button>
          )}
        </For>
      </nav>
      <div
        class="ti-content"
        ref={(el) => {
          content = el;
        }}
      >
        <Show when={tab() === 'Markets'}>
          <Markets
            save={props.career.trade!}
            port={port()}
            good={good()}
            pick={pick}
            routes={() => change('Routes', good())}
          />
        </Show>
        <Show when={tab() === 'Routes'}>
          <Routes
            {...props}
            filter={filter()}
            market={(p, g) => {
              pick(p, g);
              change('Markets');
            }}
          />
        </Show>
        <Show when={tab() === 'Performance'}>
          <Performance {...props} />
        </Show>
      </div>
    </dialog>
  );
}
