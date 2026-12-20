import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { stopName, routePose, stopSite } from '~/engine/outposts/route';
import { callSign, freeSlots, inventory, petrels, type Petrel, type Request } from '~/lib/flight/ship-dispatch';
import {
  buyers,
  capacity,
  durationOf,
  holdCapacity,
  isSource,
  isTransfer,
  podKg,
  saleTotal,
  sources,
  rowLength,
  sameLot,
  suppliers,
  type Lot,
  type Market,
  type Source,
  type Stop,
  type TradeRoute,
} from '~/lib/flight/ship-freight';
import { account, bestPort, portQuote, routeEstimate, serviceSpeed } from '~/lib/flight/ship-economy';
import { cr, FreightPanel, type ShuttleControls } from './FreightPanel';

const mass = (pods: number) => (pods * podKg).toLocaleString('en-US') + ' kg';
const goods = (item: Lot) => suppliers[item.source].goods + (item.own ? ' · own' : '');
function itinerary(r: TradeRoute) {
  return [
    r.mode === 'deliver' ? 'F deck' : stopName(r.source),
    r.mode === 'collect' ? 'F deck' : stopName(r.port),
  ].join(' → ');
}

type Controls = { shuttle: ShuttleControls; send: (o: Request | TradeRoute) => void };
function Routes(props: Controls & { initial: Stop }) {
  const [mode, setMode] = createSignal<TradeRoute['mode']>('trade');
  const [source, pick] = createSignal<Source>(() => (isSource(props.initial) ? props.initial : 'tranquility'));
  const rows = createMemo(() => inventory(props.shuttle.fleet).filter((l) => l.available > 0));
  const [stock, select] = createSignal<string>();
  const key = (item: Lot) => item.source + (item.own ? '-own' : '');
  const stored = createMemo(() => rows().find((l) => key(l) === stock()) ?? rows()[0]);
  const delivery = () => mode() === 'deliver';
  const collect = () => mode() === 'collect';
  const lot = createMemo(() => (delivery() ? stored() : { source: source(), own: false }), {
    equals: (a, b) => (a && b ? sameLot(a, b) : a === b),
  });
  const [selection, bid] = createSignal<{ source: Source; market: Market }>();
  const product = () => lot()?.source ?? source();
  const port = () =>
    selection()?.source === product() ? selection()!.market : bestPort(props.shuttle.fleet, product());
  const limit = createMemo(() =>
    Math.min(capacity, collect() ? freeSlots(props.shuttle.fleet) : delivery() ? (stored()?.available ?? 0) : capacity),
  );
  const [qty, size] = createSignal(() => limit());
  const [runs, repeat] = createSignal(1);
  const count = () => Math.min(qty(), limit());
  const maximum = () =>
    Math.min(
      5,
      Math.floor(
        (collect() ? freeSlots(props.shuttle.fleet) : delivery() ? (stored()?.available ?? 0) : 5 * capacity) /
          Math.max(1, count()),
      ),
    );
  const trips = () => Math.min(runs(), maximum());
  const route = (): TradeRoute => ({
    mode: mode(),
    source: lot()?.source ?? source(),
    own: !!lot()?.own,
    port: port(),
    pods: count(),
    runs: trips(),
  });
  const profit = () => routeEstimate(props.shuttle.fleet, route(), port(), trips());
  return (
    <div class="pf-plan">
      <label>
        Route type
        <select
          value={mode()}
          onChange={(e) => {
            setMode(e.currentTarget.value as TradeRoute['mode']);
            select(undefined);
            repeat(1);
          }}
        >
          <option value="trade">Trade · supplier to port</option>
          <option value="collect">Collect · supplier to Aurora</option>
          <option value="deliver">Deliver · Aurora to port</option>
        </select>
      </label>
      <Show
        when={delivery()}
        fallback={
          <label>
            Pick up
            <select value={source()} onChange={(e) => pick(e.currentTarget.value as Source)}>
              <For each={sources}>
                {(s) => (
                  <option value={s}>
                    {stopName(s)} · {suppliers[s].goods}
                  </option>
                )}
              </For>
            </select>
          </label>
        }
      >
        <Show when={rows().length} fallback={<p>Collect goods first. All storage slots are empty or reserved.</p>}>
          <label>
            From cargo hold
            <select value={stored() ? key(stored()!) : ''} onChange={(e) => select(e.currentTarget.value)}>
              <For each={rows()} keyed={false}>
                {(l) => (
                  <option value={key(l())}>
                    {goods(l())} · {mass(l().available)}
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
      </Show>
      <Show when={collect() && !limit()}>
        <p>The hold is full or reserved. Deliver stock to a port to free space.</p>
      </Show>
      <Show when={lot() && limit() > 0}>
        <Show when={!collect()}>
          <div class="pf-bids">
            <small>Choose a port · net per run</small>
            <For each={buyers}>
              {(p) => (
                <button
                  aria-pressed={p === port() ? 'true' : 'false'}
                  onClick={() => bid({ market: p, source: product() })}
                >
                  {stopName(p)} <span>{cr(portQuote(props.shuttle.fleet, route(), p).net)}</span>
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="pf-columns">
          <label>
            Per run
            <select value={count()} onChange={(e) => size(Number(e.currentTarget.value))}>
              <For each={Array.from({ length: limit() }, (_, i) => i + 1)}>
                {(n) => <option value={n}>{mass(n)}</option>}
              </For>
            </select>
          </label>
          <label>
            Runs
            <select value={trips()} onChange={(e) => repeat(Number(e.currentTarget.value))}>
              <For each={Array.from({ length: maximum() }, (_, i) => i + 1)}>
                {(n) => <option value={n}>{n}</option>}
              </For>
            </select>
          </label>
        </div>
        <p>
          {itinerary(route())} · {goods(route())}. Returns to Aurora after each run.{' '}
          {!collect() && 'Estimated net. Each bid locks at unload.'}
        </p>
        <button class="pf-action" disabled={!!props.shuttle.hold} onClick={() => props.send(route())}>
          Start route <span>{collect() ? mass(count() * trips()) : '≈ +' + cr(profit())}</span>
        </button>
      </Show>
    </div>
  );
}

function Hold(props: Controls) {
  const fleet = () => props.shuttle.fleet;
  const rows = createMemo(() => inventory(fleet()));
  const f = () => props.shuttle.state;
  const stored = () => fleet().hold.filter(Boolean).length;
  const free = () => freeSlots(fleet());
  const ready = () => f().at === 'aurora' && !f().job && !props.shuttle.hold;
  const [amount, choose] = createSignal(capacity);
  const slots = () => fleet().shuttles.flatMap((s) => (isTransfer(s.job?.order) ? s.job.order.slots : []));
  return (
    <div class="pf-plan">
      <div class="pf-balance">
        <strong>F deck</strong>
        <strong>
          {mass(stored())} / {mass(holdCapacity)}
        </strong>
      </div>
      <div class="pf-grid" aria-label="Hold occupancy">
        <For each={fleet().hold} keyed={false}>
          {(item, i) => (
            <i
              title={'Hold ' + (1 + Math.floor(i / rowLength)) + ' · ' + (item() ? goods(item()!) : 'Empty')}
              data-booked={slots().includes(i)}
              style={{ background: item() ? '#' + stopSite(item()!.source)!.color.toString(16) : undefined }}
            />
          )}
        </For>
      </div>
      <p>
        {mass(free())} free · {mass(holdCapacity - stored() - free())} inbound · {slots().length} in transfer
      </p>
      <Show when={ready()} fallback={<p>Secure {callSign(props.shuttle.id)} aboard Aurora to transfer cargo.</p>}>
        <label>
          Up to
          <select value={amount()} onChange={(e) => choose(Number(e.currentTarget.value))}>
            <For each={[1, 2, 3, 4]}>
              {(n) => (
                <option value={n}>
                  {n} × {podKg} kg
                </option>
              )}
            </For>
          </select>
        </label>
        <Show when={f().cargo}>
          {(l) => {
            const n = () => Math.min(l().pods, free(), amount());
            return (
              <button class="pf-action" disabled={!n()} onClick={() => props.send({ kind: 'stow', ...l(), pods: n() })}>
                {n() ? 'Unload ' + goods(l()) : 'No free slots'} <span>{mass(n())}</span>
              </button>
            );
          }}
        </Show>
      </Show>
      <For
        each={rows()}
        keyed={false}
        fallback={<p>Collect cargo at a base or mine and unload it here. Either Petrel can take it to market.</p>}
      >
        {(l) => {
          const n = () => Math.min(capacity - (f().cargo?.pods ?? 0), l().available, amount());
          return (
            <div class="pf-stock">
              <div>
                <strong>{goods(l())}</strong>
                <span>{mass(l().pods)}</span>
              </div>
              <Show when={ready() && n() > 0 && (!f().cargo || sameLot(f().cargo!, l()))}>
                <button
                  class="pf-other"
                  onClick={() => props.send({ kind: 'withdraw', source: l().source, own: l().own, pods: n() })}
                >
                  Load {callSign(props.shuttle.id)} <span>{mass(n())}</span>
                </button>
              </Show>
            </div>
          );
        }}
      </For>
    </div>
  );
}

export function TrafficBoard(props: { shuttle: ShuttleControls }) {
  return (
    <div class="pf-traffic" aria-label="Mission tracking">
      <For each={petrels}>
        {(id) => {
          const f = () => props.shuttle.fleet.shuttles[id];
          const leg = () => {
            const state = f(),
              o = state.job?.order;
            if (!o) return stopName(state.at);
            if (o.kind === 'fly') return stopName(state.at) + ' → ' + stopName(o.to);
            return stopName(state.at) + ' · ' + mass(o.pods);
          };
          return (
            <button
              aria-label={'Track ' + callSign(id)}
              aria-pressed={props.shuttle.id === id ? 'true' : 'false'}
              onClick={() => props.shuttle.select(id)}
            >
              <b>PT–0{id + 1}</b>
              <span>{leg()}</span>
              <strong>{f().job?.paused ? 'Paused' : routePose(f(), id).phase}</strong>
              <time>
                {f().job
                  ? Math.ceil(
                      (durationOf(f().job!.order) - f().job!.time) /
                        serviceSpeed(props.shuttle.fleet.exchange, id, f().job!.order),
                    ) + ' s'
                  : '—'}
              </time>
              <i style={{ width: f().job ? (100 * f().job!.time) / durationOf(f().job!.order) + '%' : '0%' }} />
            </button>
          );
        }}
      </For>
    </div>
  );
}

export function PetrelTabs(props: { shuttle: ShuttleControls; select: (id: Petrel) => void }) {
  return (
    <div class="pf-tabs" role="group" aria-label="Select shuttle">
      <For each={petrels}>
        {(id) => {
          const f = () => props.shuttle.fleet.shuttles[id];
          const dest = () => {
            const o = f().job?.order;
            return o?.kind === 'fly' ? o.to : f().at;
          };
          return (
            <button
              aria-pressed={props.shuttle.id === id ? 'true' : 'false'}
              aria-label={callSign(id)}
              onClick={() => props.select(id)}
            >
              <strong>
                {callSign(id)} <span>{mass(f().cargo?.pods ?? 0)}</span>
              </strong>
              <span>
                {f().job?.paused ? 'Paused · ' : f().job?.order.kind === 'fly' ? '→ ' : ''}
                {stopName(dest())}
              </span>
              <progress max={1} value={f().job ? f().job!.time / durationOf(f().job!.order) : 0} />
            </button>
          );
        }}
      </For>
    </div>
  );
}

export function DispatchPanel(props: {
  shuttle: ShuttleControls;
  elapsed: number;
  initial: Stop;
  bridge?: boolean;
  startHold?: boolean;
}) {
  const flight = () => props.shuttle.state;
  const [choice, setTab] = createSignal<string>();
  const tab = () =>
    choice() ??
    (props.startHold
      ? 'Cargo hold'
      : props.bridge && !flight().job && !flight().cargo && flight().at === 'aurora'
        ? 'Routes'
        : 'Flight');
  function send(order: Request | TradeRoute) {
    props.shuttle.order(order);
    setTab('Flight');
  }
  const route = () => flight().route;
  const live = () => tab() === 'Flight' || (tab() === 'Routes' && !!flight().job);
  return (
    <div class="pf-dispatch">
      <PetrelTabs
        shuttle={props.shuttle}
        select={(id) => {
          props.shuttle.select(id);
          if (props.shuttle.fleet.shuttles[id].job && tab() !== 'Cargo hold') {
            setTab('Flight');
            if (!props.bridge) props.shuttle.inspect(false);
          }
        }}
      />
      <button class="pf-other" aria-haspopup="dialog" onClick={() => props.shuttle.exchange()}>
        Trade &amp; upgrades <span>{cr(account(props.shuttle.fleet, props.shuttle.mining).balance)}</span>
      </button>
      <div class="ai-strip pf-nav">
        <For each={['Flight', 'Routes', 'Cargo hold'] as const}>
          {(name) => (
            <button
              aria-pressed={tab() === name ? 'true' : 'false'}
              onClick={() => {
                setTab(name);
                if (!props.bridge) props.shuttle.inspect(name === 'Cargo hold');
              }}
            >
              {name}
            </button>
          )}
        </For>
      </div>
      <button class="jb-link" onClick={() => props.shuttle.jobs()}>
        <Glyph name="jobs" /> {props.shuttle.mission ?? 'Station job board'} <Glyph name="right" />
      </button>
      <Show when={props.bridge}>
        <button class="pf-other" onClick={() => props.shuttle.inspect(tab() === 'Cargo hold')}>
          {tab() === 'Cargo hold' ? 'Inspect cargo hold' : 'Watch ' + callSign(props.shuttle.id)}{' '}
          <Glyph name="right" size={14} />
        </button>
      </Show>
      <Show when={!flight().job && flight().at === 'aurora' && flight().receipt}>
        {(r) => (
          <div class="pf-line pf-summary">
            <strong>Last sale · +{cr(saleTotal(r()))}</strong>
            <span>
              {mass(r().pods)} · {goods(r())} · {stopName(r().port)}
            </span>
          </div>
        )}
      </Show>
      <Show when={route()}>
        {(r) => (
          <div class="pf-line">
            <strong>{itinerary(r())}</strong>
            <span>
              {mass(r().pods)} · {r().runs} {r().runs === 1 ? 'run' : 'runs'} left · {routePose(flight()).phase}
            </span>
          </div>
        )}
      </Show>
      <Show when={!live() && props.shuttle.hold}>
        <p role="status">{props.shuttle.hold}</p>
      </Show>
      <Show
        when={live()}
        fallback={
          <Show
            when={tab() === 'Cargo hold'}
            fallback={
              <Show
                when={flight().at === 'aurora' && !flight().cargo}
                fallback={<p>Return to Aurora and empty the shuttle before assigning a new route.</p>}
              >
                <Routes shuttle={props.shuttle} initial={props.initial} send={send} />
              </Show>
            }
          >
            <Hold shuttle={props.shuttle} send={send} />
          </Show>
        }
      >
        <For each={[props.shuttle.id]}>
          {() => <FreightPanel shuttle={props.shuttle} elapsed={props.elapsed} initial={props.initial} />}
        </For>
      </Show>
    </div>
  );
}
