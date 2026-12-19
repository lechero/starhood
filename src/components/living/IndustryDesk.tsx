import { createMemo, For, Show } from 'solid-js';
import { Glyph } from '../ui/icons';
import { cargoColor, type IndustryView } from '~/engine/industry-layer';
import { GOODS, type Good, type Bin } from '~/lib/economy/traffic';
import { materials } from '~/lib/economy/production';
import { blueprint, type Yard } from '~/lib/world/shipbuilding';
import type { IndustryFilter } from '~/lib/world/industry';
import type { Hull } from '~/lib/world/fleet';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import './industry.css';

const symbols: Record<Good, string> = {
  Water: 'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM8 14q0 3 3 4',
  Food: 'M4 20 15 9M6 17C1 7 13 5 21 3c-1 9-4 19-15 14Z',
  Metals: 'M2 14 8 6h12l2 5-6 7H4Zm0 0h12l6-8m-6 8 2 4',
  Propellant: 'M13 2q2 6-1 10Q9 11 8 7c-8 9 2 17 7 14s7-11-2-19Zm-3 18q-1-3 3-6 3 4 1 7',
  Machinery: 'm12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10M8 5l9 5v4',
  Ore: 'm3 16 4-10 8-3 6 8-3 9-10 1Zm4-10 6 6 8-1m-8 1-5 9',
};
export function Commodity(props: { good: Good }) {
  return (
    <svg
      class="ind-icon"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      stroke={cargoColor[props.good]}
      stroke-width="1.7"
      fill="none"
      stroke-linejoin="round"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d={symbols[props.good]} />
    </svg>
  );
}

const tonnes = (n: number) => Number(n.toFixed(3)) + ' t';
const eta = (s: number) =>
  s > 86400
    ? Math.floor(s / 86400) + 'd ' + Math.floor((s % 86400) / 3600) + 'h'
    : s > 3600
      ? Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'
      : Math.max(1, Math.ceil(s / 60)) + 'm';

interface ViewProps {
  view: IndustryView;
  filter: (good: IndustryFilter) => void;
}

export function IndustryKey(props: ViewProps) {
  const total = createMemo(() => props.view.report.goods.reduce((sum, g) => sum + g.daily, 0));
  return (
    <aside class="ind-key panel" aria-label="Industrial output">
      <p class="lv-kicker">Sol · {props.view.report.stations.length} stations</p>
      <h2>Industrial Sol</h2>
      <div class="ind-table-head">
        <span>Commodity</span>
        <span>t/day</span>
        <span>Short</span>
      </div>
      <For each={props.view.report.goods} keyed={(g) => g.good}>
        {(row) => (
          <button
            type="button"
            class="ind-filter"
            aria-pressed={props.view.good === row().good ? 'true' : 'false'}
            onClick={() => props.filter(props.view.good === row().good ? 'All' : row().good)}
          >
            <span>
              <Commodity good={row().good} />
              {row().good}
            </span>
            <b>{row().daily}</b>
            <em>{row().needed || '–'}</em>
          </button>
        )}
      </For>
      <button
        type="button"
        class="ind-filter"
        aria-pressed={props.view.good === 'All' ? 'true' : 'false'}
        onClick={() => props.filter('All')}
      >
        <span>
          <Glyph name="layers" size={16} />
          All cargo
        </span>
        <b>{total()}</b>
        <em>{props.view.report.goods.reduce((sum, g) => sum + g.needed, 0)}</em>
      </button>
      <div class="ind-legend">
        <span>
          <b>+</b> Output at current rate
        </span>
        <span>
          <em>−</em> Short after inbound cargo
        </span>
        <span>
          <Glyph name="right" size={15} /> Freight in transit
        </span>
      </div>
      <p class="lv-note">Select a commodity to isolate its producers, buyers and shipments.</p>
    </aside>
  );
}

export function YardReadout(props: { yard: Yard; bins: Bin[]; time: number; tick: number; hull?: Hull }) {
  const head = () => props.yard.queue[0];
  const needs = () => materials(props.bins, blueprint(head()).inputs);
  const missing = () =>
    needs()
      .filter((m) => m.missing)
      .map((m) => tonnes(m.missing) + ' ' + m.bin.good)
      .join(', ');
  const etaSeconds = () => props.tick - props.time + (props.yard.remaining - 1) * 21600;
  return (
    <div class="ind-yard">
      <Show when={head()} fallback={<span>Slipway idle · All classes ready</span>}>
        <strong>
          {head()} ·{' '}
          {props.yard.remaining
            ? eta(etaSeconds()) + ' to finish'
            : missing()
              ? 'Waiting for supplies'
              : 'Starts next shift'}
        </strong>
        <Show
          when={props.yard.remaining}
          fallback={<small>{missing() ? 'Needs ' + missing() : 'Materials available'}</small>}
        >
          <progress
            aria-label="Hull assembly"
            max={blueprint(head()).shifts * 21600}
            value={Math.max(0, blueprint(head()).shifts * 21600 - etaSeconds())}
          />
        </Show>
        <Show when={props.yard.queue.length > 1}>
          <small>Queued · {props.yard.queue.slice(1).join(', ')}</small>
        </Show>
      </Show>
      <Show when={props.hull}>
        {(h) => (
          <small>
            {h()} · {blueprint(h()).shifts * 6}h build
            <br />
            {materials(props.bins, blueprint(h()).inputs)
              .map((m) => tonnes(m.tonnes) + ' ' + m.bin.good)
              .join(' · ')}
          </small>
        )}
      </Show>
    </div>
  );
}

interface Props extends ViewProps {
  intel: () => void;
  select: (port: PortId | null) => void;
  onClose: () => void;
  onTrack: (ship: number) => void;
  onTrade: (port: PortId) => void;
  onYard: (port: PortId) => void;
  expanded: boolean;
  expand: () => void;
  time: number;
  tick: number;
  docked: PortId | null;
}

export function IndustryDesk(props: Props) {
  const station = createMemo(() => props.view.report.stations.find((s) => s.id === props.view.port));
  const matches = (g: Good) => props.view.good === 'All' || g === props.view.good;
  const shipments = createMemo(() =>
    props.view.report.flows.filter(
      (f) => matches(f.good) && (!props.view.port || f.plan.from === props.view.port || f.plan.to === props.view.port),
    ),
  );
  const shortages = createMemo(() =>
    props.view.report.stations
      .flatMap((s) =>
        s.deficits
          .filter((d) => matches(d.good) && (!props.view.port || s.id === props.view.port))
          .map((d) => ({ ...d, port: s.id })),
      )
      .sort((a, b) => b.needed - a.needed),
  );
  const lines = createMemo(() =>
    props.view.report.stations.flatMap((s) =>
      s.lines.filter((l) => matches(l.bin.good)).map((l) => ({ ...l, port: s.id })),
    ),
  );
  return (
    <section aria-label="Economy layer" class={['panel lv-card ind-desk', { 'ind-expanded': props.expanded }]}>
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">Industry · shift in {eta(props.tick - props.time)}</p>
          <h2>
            {station() ? PORTS[station()!.id].name : props.view.good === 'All' ? 'Supply network' : props.view.good}
          </h2>
        </div>
        <button type="button" class="lv-link ind-expand" onClick={() => props.expand()}>
          {props.expanded ? 'Map' : 'Details'}
        </button>
        <button type="button" class="sh-icon" aria-label="Close economy" onClick={() => props.onClose()}>
          <Glyph name="close" />
        </button>
      </header>
      <div class="ind-controls">
        <select
          aria-label="Filter commodity"
          class="ind-commodity"
          value={props.view.good}
          onChange={(e) => props.filter(e.currentTarget.value as IndustryFilter)}
        >
          <option value="All">All cargo</option>
          <For each={GOODS}>{(g) => <option value={g}>{g}</option>}</For>
        </select>
        <select
          aria-label="Inspect station"
          value={props.view.port ?? ''}
          onChange={(e) => props.select((e.currentTarget.value || null) as PortId | null)}
        >
          <option value="">All stations</option>
          <For each={PORT_IDS}>{(id) => <option value={id}>{PORTS[id].name}</option>}</For>
        </select>
      </div>
      <div class="ind-body">
        <button type="button" class="ti-launch" onClick={() => props.intel()}>
          <Glyph name="trends" />
          Trading intelligence
          <Glyph name="right" />
        </button>
        <Show
          when={station()}
          fallback={
            <>
              <div class="ind-metrics">
                <div>
                  <b>
                    {lines().filter((l) => l.status === 'running').length}/{lines().length}
                  </b>
                  <span>Lines active</span>
                </div>
                <div>
                  <b>{tonnes(shipments().reduce((n, s) => n + s.tonnes, 0))}</b>
                  <span>In transit</span>
                </div>
                <div>
                  <b>{tonnes(shortages().reduce((n, s) => n + s.needed, 0))}</b>
                  <span>Short</span>
                </div>
              </div>
              <Show when={props.view.good !== 'All' || lines().some((l) => l.status === 'starved')}>
                <h3>{props.view.good === 'All' ? 'Stalled lines' : 'Producers'}</h3>
                <For
                  each={lines().filter((l) => props.view.good !== 'All' || l.status === 'starved')}
                  keyed={(l) => l.port + l.name}
                >
                  {(l) => (
                    <button type="button" class="ind-row" onClick={() => props.select(l().port)}>
                      <Commodity good={l().bin.good} />
                      <span>{PORTS[l().port].name}</span>
                      <b>
                        {l().status === 'running'
                          ? '+' + tonnes(l().output * 4) + '/d'
                          : l().status === 'full'
                            ? 'Storage full'
                            : 'Needs inputs'}
                      </b>
                    </button>
                  )}
                </For>
              </Show>
            </>
          }
        >
          {(s) => (
            <>
              <h3>Production · 6h shifts</h3>
              <For each={s().lines} keyed={(l) => l.name}>
                {(l) => (
                  <div class="ind-line">
                    <strong>
                      {l().name}
                      <b class={{ blocked: l().status !== 'running' }}>
                        {l().status === 'running'
                          ? '+' + tonnes(l().output * 4) + '/day'
                          : l().status === 'full'
                            ? 'Storage full'
                            : 'Paused'}
                      </b>
                    </strong>
                    <span>
                      {l()
                        .inputs.map((i) => tonnes(i.tonnes) + ' ' + i.bin.good)
                        .join(' + ')}{' '}
                      → {tonnes(l().output)} {l().bin.good}
                    </span>
                    <Show when={l().status === 'starved'}>
                      <em>
                        Needs{' '}
                        {l()
                          .inputs.filter((i) => i.missing)
                          .map((i) => tonnes(i.missing) + ' ' + i.bin.good)
                          .join(', ')}
                      </em>
                    </Show>
                  </div>
                )}
              </For>
              <Show when={s().yard}>
                {(yard) => <YardReadout yard={yard()} bins={s().bins} time={props.time} tick={props.tick} />}
              </Show>
              <div class="ind-actions">
                <button type="button" class="lv-button lv-primary" onClick={() => props.onTrade(s().id)}>
                  {!props.docked ? 'View ship' : props.docked === s().id ? 'Trade here' : 'Set destination'}
                </button>
                <Show when={s().yard}>
                  <button type="button" class="lv-button" onClick={() => props.onYard(s().id)}>
                    Shipyard
                  </button>
                </Show>
              </div>
              <div class="ind-inventory">
                <div>
                  <span>Inventory · t</span>
                  <span>Stock</span>
                  <span>Inbound</span>
                  <span>Short</span>
                </div>
                <For each={s().bins} keyed={(b) => b.good}>
                  {(b) => (
                    <div>
                      <span>
                        <Commodity good={b().good} />
                        {b().good}
                      </span>
                      <span>{Number(b().stock.toFixed(2))}</span>
                      <span>{b().inbound || '–'}</span>
                      <em>{s().deficits.find((d) => d.good === b().good)?.needed || '–'}</em>
                    </div>
                  )}
                </For>
              </div>
            </>
          )}
        </Show>
        <h3>Trade flows · {shipments().length}</h3>
        <div class="ind-rows">
          <For
            each={shipments()}
            keyed={(f) => f.ship + '-' + f.good}
            fallback={<p class="lv-note">No matching freight in transit.</p>}
          >
            {(f) => (
              <button type="button" class="ind-row" title="Track shipment" onClick={() => props.onTrack(f().ship)}>
                <Commodity good={f().good} />
                <span>
                  {f().outpost ? 'Outpost ' + f().outpost : PORTS[f().plan.from].name.split(' ')[0]} →{' '}
                  {PORTS[f().plan.to].name.split(' ')[0]}
                  <small>
                    {f().owner ? 'Your fleet · ' : ''}
                    {tonnes(f().tonnes)} {f().good}
                  </small>
                </span>
                <b>{eta(f().plan.arrival - props.time)} ↗</b>
              </button>
            )}
          </For>
        </div>
        <Show when={!station()}>
          <h3>Largest shortages</h3>
          <For
            each={shortages().slice(0, 5)}
            keyed={(d) => d.port + d.good}
            fallback={<p class="lv-note">Inbound cargo covers demand.</p>}
          >
            {(d) => (
              <button type="button" class="ind-row" onClick={() => props.select(d().port)}>
                <Commodity good={d().good} />
                <span>
                  {PORTS[d().port].name}
                  <small>{d().good}</small>
                </span>
                <em>−{tonnes(d().needed)}</em>
              </button>
            )}
          </For>
        </Show>
        <p class="lv-note">
          Shortages account for committed deliveries. Arrows connect current ports. Select a shipment to follow its
          flight.
        </p>
      </div>
    </section>
  );
}
