import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '../ui/icons';
import { registry } from '~/lib/flight/registry';
import { HullDrawing } from '../viewer/HullView';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { formatJd } from '~/lib/astro/format';
import { price, transponders, type Good } from '~/lib/economy/traffic';
import { phaseAt } from '~/lib/flight/simulation';
import { fuelAt } from '~/lib/flight/fuel';
import type { Course } from '~/lib/flight/navigation';
import { Propagator, subtract } from '~/lib/flight/propagator';
import { livingSol } from '~/lib/world/system';
import type { Career } from '~/lib/world/career';
import { flightSeconds } from '~/lib/world/security';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import {
  expectedStock,
  inboundFreight,
  loadTonnes,
  marketsFor,
  maximum,
  terminalIndex,
  totalPrice,
  type Command,
  type TradeSave,
} from '~/lib/world/trading';

const money = (n: number) => n.toLocaleString('en-US') + ' cr';
const gain = (n: number) => (n > 0 ? '+' : '') + money(n);
const roster = transponders();
const timeLeft = (seconds: number) => {
  const minutes = Math.max(0, Math.ceil(seconds / 60));
  return minutes >= 1440
    ? Math.floor(minutes / 1440) + 'd ' + Math.floor((minutes % 1440) / 60) + 'h'
    : Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
};
const nextPort = (p: PortId): PortId => (p === 'highport' ? 'shackleton' : 'highport');

interface DeskProps {
  shipIndex: number;
  fleet: () => void;
  intel: (port: PortId, good?: Good) => void;
  career: Career;
  time: number;
  route: PortId | null;
  setRoute: (to: PortId) => void;
  course: Course | null;
  busy: string;
  message: string;
  order: (command: Command) => void;
  close: () => void;
  track: (id: number) => void;
  fast: () => void;
}

function Competition(props: {
  trade: TradeSave;
  to: PortId;
  goods: Good[];
  time: number;
  track: (id: number) => void;
}) {
  const routes = createMemo(() =>
    props.trade.routes
      .filter((r) => r.plan.to === props.to && (!props.goods.length || props.goods.includes(r.good)))
      .sort((a, b) => a.plan.arrival - b.plan.arrival),
  );
  return (
    <div class="lv-competition">
      <strong>
        Inbound rivals <b>{routes().length}</b>
      </strong>
      <For each={routes().slice(0, 3)} keyed={(r) => r.id} fallback={<small>No competing delivery en route</small>}>
        {(r) => (
          <button type="button" onClick={() => props.track(r().id)}>
            <span>{roster[r().id - 1].name} ↗</span>
            <span>
              {r().tonnes} t {r().good}
            </span>
            <span>{timeLeft(r().plan.arrival - props.time)}</span>
          </button>
        )}
      </For>
    </div>
  );
}

export function TradeDesk(props: DeskProps) {
  const trade = () => props.career.trade!;
  const ship = () => props.career.ships[props.shipIndex];
  const state = () => trade().fleet[props.shipIndex];
  const hold = () => registry[ship().class].hold;
  const trip = () => state().trip;
  const cargo = () => state().cargo;
  const bins = createMemo(() => marketsFor(trade()));
  const dock = () => ship().dockedAt ?? trip()!.from;
  const routed = () => {
    const r = state().service;
    return r?.stops[(r.index + 1) % r.stops.length].port;
  };
  const to = () => trip()?.to ?? routed() ?? (props.route && props.route !== dock() ? props.route : nextPort(dock()));
  const market = () => bins()[terminalIndex(dock())];
  const destination = () => bins()[terminalIndex(to())];
  const [expanded, expand] = createSignal(false);
  const [drive, setDrive] = createSignal(1);
  const [coast, setCoast] = createSignal(false);
  const [selected, select] = createSignal<Good | null>(null);
  const [amount, quantity] = createSignal(160);
  const [side, mode] = createSignal<'buy' | 'sell' | null>(null);
  const held = (good: Good) => cargo().find((item) => item.good === good);
  const kind = () => side() ?? (market().some((b) => b.rate < 0 && held(b.good)) ? 'sell' : 'buy');
  const offers = createMemo(() => market().filter((b) => (kind() === 'buy' ? b.rate > 0 : !!held(b.good))));
  const bin = createMemo(
    () =>
      offers().find((b) => b.good === selected()) ??
      offers().find(
        (b) =>
          kind() === 'buy' &&
          destination().some((item) => item.good === b.good && item.rate < 0) &&
          maximum(b, 'buy', cargo(), props.career.credits, hold()) > 0,
      ) ??
      offers()[0],
  );
  const max = () => (bin() ? maximum(bin(), kind(), cargo(), props.career.credits, hold()) : 0);
  const tonnes = () => Math.min(amount(), max());
  const total = () => (bin() ? totalPrice(bin(), kind(), tonnes()) : 0);
  const deal = () => {
    if (!bin() || !tonnes()) return;
    props.order({ shipId: ship().id, kind: kind(), good: bin().good, tonnes: tonnes(), total: total(), port: dock() });
  };
  const manifest = createMemo(() =>
    cargo().length
      ? cargo()
      : !state().service && bin() && kind() === 'buy' && tonnes()
        ? [{ good: bin().good, tonnes: tonnes(), cost: total() }]
        : [],
  );
  const profit = (arrival?: number) => {
    let net = 0;
    for (const item of manifest()) {
      const buyer = destination().find((b) => b.good === item.good);
      if (!buyer) return null;
      const stock = arrival === undefined ? buyer.stock : expectedStock(trade(), to(), buyer, arrival, ship().id);
      net += totalPrice({ ...buyer, stock }, 'sell', item.tonnes) - item.cost;
    }
    return net;
  };
  const estimate = createMemo(() => profit());
  const epoch = createMemo(() => trade().epoch);
  const gravity = createMemo(() => new Propagator(livingSol, epoch()));
  const eta = createMemo(() => {
    const g = gravity();
    g.seek(props.time);
    const pos = (id: PortId) => g.position(3 * g.layout.indexOf(PORTS[id].bodyId));
    const distance = Math.hypot(...subtract(pos(to()), pos(dock())));
    return flightSeconds(distance, drive()) * (coast() ? (distance < 1e6 ? 1.5 : 2) : 1);
  });
  const arrival = createMemo(() => trip()?.arrival ?? props.time + eta());
  const forecast = createMemo(() => profit(arrival()));
  const race = createMemo(() =>
    [...trade().routes, ...inboundFreight(trade(), ship().id)]
      .filter((r) => r.plan.to === to() && manifest().some((m) => m.good === r.good) && r.plan.arrival <= arrival())
      .reduce((n, r) => n + r.tonnes, 0),
  );
  const blocked = () => !!props.busy || !!trip();
  const leg = () => props.course!;
  return (
    <section
      class={['panel lv-card lv-desk', { 'lv-compact': !!trip() && !expanded() }]}
      aria-label="Trade and navigation"
    >
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">
            {trip() ? 'In flight' : 'Docked'} · {ship().name}
          </p>
          <h2>{PORTS[trip() ? to() : dock()].name}</h2>
        </div>
        <button type="button" class="lv-link lv-manage" onClick={() => props.fleet()}>
          Fleet ↗
        </button>
        <Show when={trip()}>
          <button type="button" class="lv-link lv-expand" onClick={() => expand(!expanded())}>
            {expanded() ? 'Compact' : 'Details'}
          </button>
        </Show>
        <button type="button" class="sh-icon" aria-label="Close trade" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <div class="lv-wallet">
        <strong>{money(props.career.credits)}</strong>
        <span>
          {loadTonnes(cargo())} / {hold()} t hold
        </span>
        <div class="lv-hold" aria-hidden="true">
          <For each={[1, 2, 3, 4, 5, 6, 7, 8]}>
            {(n) => <i class={{ filled: n <= Math.ceil((8 * loadTonnes(cargo())) / hold()) }} />}
          </For>
        </div>
      </div>
      <button
        type="button"
        class="ti-launch"
        onClick={() => props.intel(trip() ? to() : dock(), manifest()[0]?.good ?? bin()?.good)}
      >
        <Glyph name="trends" /> Trading intelligence <Glyph name="right" />
      </button>
      <Show when={props.message || props.busy}>
        <p class="lv-result" role="status">
          {props.busy || props.message}
        </p>
      </Show>
      <Show when={state().service}>
        {(route) => (
          <button type="button" class="lv-button" onClick={() => props.fleet()}>
            {route().paused ? 'Route paused' : 'Auto trade'} · Manage route ↗
          </button>
        )}
      </Show>
      <Show
        when={!trip() && !state().service}
        fallback={
          <Show when={props.course}>
            <div class="lv-voyage">
              <HullDrawing
                design={{ hull: ship().class, load: loadTonnes(cargo()) }}
                accent={registry[ship().class].paint}
              />
              <span>
                {phaseAt(leg(), props.time)} · {leg().drive} G
              </span>
              <strong>{timeLeft(leg().arrival - props.time)} to dock</strong>
              <progress
                aria-label="Voyage progress"
                value={Math.max(0, props.time - leg().departure)}
                max={leg().arrival - leg().departure}
              />
              <dl class="lv-facts">
                <dt>Origin</dt>
                <dd>{PORTS[dock()].name}</dd>
                <dt>Arrival</dt>
                <dd>{formatJd(trade().epoch + leg().arrival / DAY).slice(0, 16)}</dd>
                <dt>Drive fuel</dt>
                <dd>{(fuelAt(leg(), props.time) / 1000).toFixed(2)} t</dd>
                <dt>Δv</dt>
                <dd>{leg().deltaV.toFixed(1)} km/s</dd>
              </dl>
              <button
                type="button"
                class="lv-button lv-primary"
                disabled={props.career.clock.rateIndex === 5}
                onClick={() => props.fast()}
              >
                <Glyph name="forward" size={16} />{' '}
                {props.career.clock.rateIndex === 5
                  ? 'Cruising at 7 days/s'
                  : state().service
                    ? 'Speed up fleet · 7 days/s'
                    : 'Fast forward to arrival'}
              </button>
            </div>
          </Show>
        }
      >
        <div class="lv-tabs">
          <For each={['buy', 'sell'] as const}>
            {(k) => (
              <button
                type="button"
                aria-pressed={kind() === k ? 'true' : 'false'}
                onClick={() => {
                  mode(k);
                  select(null);
                  quantity(hold());
                }}
              >
                {k === 'buy' ? 'Buy cargo' : 'Sell cargo'}
              </button>
            )}
          </For>
        </div>
        <div class="lv-offers">
          <For
            each={offers()}
            keyed={(b) => b.good}
            fallback={
              <p class="lv-note">
                {cargo().length ? 'This station does not handle your cargo.' : 'Your hold is empty.'}
              </p>
            }
          >
            {(b) => (
              <button
                type="button"
                aria-pressed={bin()?.good === b().good ? 'true' : 'false'}
                onClick={() => {
                  select(b().good);
                  quantity(hold());
                }}
              >
                <span>
                  {b().good}
                  <small>
                    {kind() === 'buy'
                      ? Math.floor(b().stock - b().target) + ' t for sale'
                      : held(b().good)?.tonnes + ' t aboard'}
                  </small>
                </span>
                <b>{money(totalPrice(b(), kind(), 1))}/t</b>
              </button>
            )}
          </For>
        </div>
        <Show when={bin()}>
          <div class="lv-quantity">
            <button
              type="button"
              class="sh-icon"
              aria-label="One tonne less"
              disabled={tonnes() <= 1}
              onClick={() => quantity(tonnes() - 1)}
            >
              <Glyph name="minus" />
            </button>
            <strong>{tonnes()} t</strong>
            <button
              type="button"
              class="sh-icon"
              aria-label="One tonne more"
              disabled={tonnes() >= max()}
              onClick={() => quantity(tonnes() + 1)}
            >
              <Glyph name="plus" />
            </button>
            <button type="button" class="lv-link" disabled={!max()} onClick={() => quantity(hold())}>
              Max
            </button>
            <button type="button" class="lv-button lv-primary" disabled={!tonnes() || blocked()} onClick={deal}>
              {tonnes()
                ? (kind() === 'buy' ? 'Buy ' : 'Sell ') + money(total())
                : kind() === 'sell'
                  ? 'No space'
                  : loadTonnes(cargo()) === hold()
                    ? 'Hold full'
                    : bin().stock - bin().target < 1
                      ? 'Sold out'
                      : 'No funds'}
            </button>
          </div>
        </Show>
      </Show>
      <Show when={cargo().length}>
        <div class="lv-manifest">
          <For each={cargo()} keyed={(c) => c.good}>
            {(item) => (
              <span>
                {item().tonnes} t {item().good} · {money(item().cost)} paid
              </span>
            )}
          </For>
        </div>
      </Show>
      <Show when={!trip() && !state().service}>
        <h3>Destination</h3>
        <select
          aria-label="Destination"
          class="lv-route-select"
          value={to()}
          onChange={(e) => props.setRoute(e.currentTarget.value as PortId)}
        >
          <For each={PORT_IDS.filter((p) => p !== dock())}>
            {(p) => (
              <option value={p}>
                {PORTS[p].name} · {PORTS[p].bodyId}
              </option>
            )}
          </For>
        </select>
      </Show>
      <div class="lv-prices">
        <div>
          <strong>{PORTS[to()].name}</strong>
          <span>Stock</span>
          <span>Inbound</span>
          <span>cr/t</span>
        </div>
        <For each={destination()} keyed={(b) => b.good}>
          {(b) => (
            <div class={{ highlight: manifest().some((m) => m.good === b().good) }}>
              <span>{b().good}</span>
              <span>{Math.floor(b().stock)} t</span>
              <span>{b().inbound ? b().inbound + ' t' : '–'}</span>
              <span>{price(b())}</span>
            </div>
          )}
        </For>
      </div>
      <Show when={manifest().length}>
        <div class="lv-net">
          <span>{cargo().length ? 'Hold' : 'Preview'} · at current prices</span>
          <b>{estimate() === null ? 'No buyer here' : gain(estimate()!)}</b>
        </div>
        <Show when={forecast() !== null}>
          <div
            class="lv-net"
            title="Estimated profit after scheduled consumption and known deliveries. New orders can change it."
          >
            <span>Est. at arrival {race() ? ' · ' + race() + ' t ahead' : ''}</span>
            <b class={{ loss: forecast()! < 0 }}>{gain(forecast()!)}</b>
          </div>
        </Show>
      </Show>
      <Show when={!trip() && !state().service}>
        <div class="lv-drive">
          <For each={[1, 2, 3]}>
            {(n) => (
              <button type="button" aria-pressed={drive() === n ? 'true' : 'false'} onClick={() => setDrive(n)}>
                {n} G
              </button>
            )}
          </For>
          <button type="button" aria-pressed={coast() ? 'true' : 'false'} onClick={() => setCoast(!coast())}>
            Long coast
          </button>
        </div>
        <Show when={cargo().length && estimate() === null}>
          <p class="lv-warning">This port won’t buy all of your cargo. You’ll keep the unsold goods aboard.</p>
        </Show>
        <button
          type="button"
          class="lv-button lv-primary lv-castoff"
          onClick={() => {
            mode(null);
            select(null);
            quantity(hold());
            expand(false);
            props.order({ shipId: ship().id, kind: 'fly', from: dock(), to: to(), drive: drive(), longCoast: coast() });
          }}
          disabled={blocked()}
        >
          <Glyph name="rocket" size={16} /> Launch {loadTonnes(cargo()) ? loadTonnes(cargo()) + ' t' : 'empty'} · ≈{' '}
          {timeLeft(eta())}
        </button>
      </Show>
      <Competition
        trade={trade()}
        to={to()}
        goods={manifest().map((m) => m.good)}
        time={props.time}
        track={props.track}
      />
      <p class="lv-note">
        Prices move with stock. {state().service ? 'Crew sells on arrival.' : 'Sell after docking.'} Refueling is
        included.
      </p>
    </section>
  );
}
