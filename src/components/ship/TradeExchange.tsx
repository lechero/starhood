import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { stopName, stopSite, routePose } from '~/engine/outposts/route';
import { mines } from '~/lib/flight/ship-belt';
import { callSign, petrels, type Fleet, type Petrel } from '~/lib/flight/ship-dispatch';
import {
  buyers,
  suppliers,
  sources,
  podKg,
  capacity,
  type Market,
  type Source,
  type TradeRoute,
} from '~/lib/flight/ship-freight';
import {
  account,
  assignedPods,
  marketAt,
  offerFor,
  portQuote,
  shiftMs,
  type Contract,
} from '~/lib/flight/ship-economy';
import {
  assetName,
  equipment,
  partsFor,
  performanceAt,
  priceFor,
  rank,
  type Asset,
  type Purchase,
} from '~/lib/flight/ship-upgrades';
import { cr, countdown, type ShuttleControls } from './FreightPanel';
import { manifest } from '~/lib/flight/ship-traffic';
import './exchange.css';

const tabs = ['Markets', 'Contracts', 'Upgrades', 'Ledger'] as const;
const assets: Asset[] = ['aurora', ...petrels, ...mines.map((m) => m.id)];
const worlds = { gateway: 'Earth', selene: 'Moon', ares: 'Mars' };
const kg = (n: number) => n.toLocaleString('en-US') + ' kg';
const signed = (n: number) => (n > 0 ? '+' : '') + n;
const spread = (bid: number, base: number) => Math.round((100 * (bid - base)) / base);
type Desk = {
  bid?: Pick<TradeRoute, 'port' | 'source'>;
  shuttle: ShuttleControls;
  start?: Asset;
  buy: (p: Purchase) => boolean;
  sign: (terms: Contract, accept: boolean) => boolean;
  dispatch: (route: TradeRoute, id: Petrel) => boolean;
  watch: (id: Petrel) => void;
  close: () => void;
};
type Orders = {
  fleet: Fleet;
  hold?: string;
  dispatch: Desk['dispatch'];
};
function World(props: { name: string }) {
  const image = () =>
    props.name === 'Earth'
      ? '/bluemarble-2048.webp'
      : props.name === 'Moon'
        ? '/moon-overview.webp'
        : '/worlds/' + props.name.toLowerCase() + '-small.webp';
  return <i class="ex-world" aria-hidden="true" style={{ 'background-image': 'url(' + image() + ')' }} />;
}

function Send(props: Orders & { source: Source; port: Market; remaining: number }) {
  // Use two equal trips for a six- or eight-pod order. Odd partial
  // orders above capacity can be finished by the sister shuttle.
  const runs = () => (props.remaining > capacity && props.remaining % 2 === 0 ? 2 : 1);
  const pods = () => Math.min(capacity, props.remaining / runs());
  const route = (): TradeRoute => ({
    mode: 'trade',
    source: props.source,
    port: props.port,
    own: false,
    runs: runs(),
    pods: pods(),
  });
  return (
    <div class="ex-send">
      <small>
        Dispatch · {runs()} × {kg(pods() * podKg)}
      </small>
      <div>
        <For each={petrels}>
          {(id) => {
            const ship = () => props.fleet.shuttles[id];
            const ready = () => !ship().job && !ship().cargo && ship().at === 'aurora';
            return (
              <button
                class="ex-primary"
                disabled={!!props.hold || !ready()}
                onClick={() => props.dispatch(route(), id)}
              >
                <Glyph name="rocket" size={15} />
                {callSign(id)}
                {!ready() ? ' · Busy' : ''}
              </button>
            );
          }}
        </For>
      </div>
      <Show when={props.hold}>
        <p>{props.hold}</p>
      </Show>
    </div>
  );
}

function Markets(props: Orders & Pick<Desk, 'bid'>) {
  let detail!: HTMLElement;
  const [source, pick] = createSignal<Source>(() => props.bid?.source ?? 'driver');
  const [port, choose] = createSignal<Market>(() => props.bid?.port ?? 'selene');
  const arrival = () => manifest(port(), props.fleet.exchange.shift);
  const data = () => marketAt(props.fleet, source(), port());
  const scale = () => Math.max(data().demand, data().supply);
  const quote = () => portQuote(props.fleet, { source: source(), pods: capacity, own: false }, port());
  const gap = () => data().demand - data().supply;
  return (
    <div class="ex-market">
      <section>
        <h3>
          Port bids <span>cr / kg</span>
        </h3>
        <p>Choose a bid to plan a shipment. Percentages compare each bid with the port’s base price.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Commodity</th>
              <For each={buyers}>
                {(p) => (
                  <th scope="col">
                    <World name={worlds[p]} />
                    {worlds[p]}
                    <small>{stopName(p).split(' ')[0]}</small>
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={sources}>
              {(s) => (
                <tr>
                  <th scope="row">
                    {suppliers[s].goods}
                    <span>{stopName(s)}</span>
                  </th>
                  <For each={buyers}>
                    {(p) => {
                      const m = () => marketAt(props.fleet, s, p);
                      const delta = () => spread(m().bid, m().base);
                      return (
                        <td>
                          <button
                            aria-pressed={p === port() && s === source() ? 'true' : 'false'}
                            aria-label={suppliers[s].goods + ' at ' + stopName(p) + ', ' + m().bid + ' cr/kg'}
                            onClick={() => {
                              pick(s);
                              choose(p);
                              if (matchMedia('(max-width:780px)').matches) detail.scrollIntoView({ block: 'nearest' });
                            }}
                          >
                            {m().bid}
                            <span data-trend={Math.sign(delta())}>{signed(delta())}%</span>
                          </button>
                        </td>
                      );
                    }}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </section>
      <section class="ex-detail" ref={(el) => (detail = el)}>
        <div class="ex-banner">
          <World name={worlds[port()]} />
          <small>{stopName(port())}</small>
          <h3>{suppliers[source()].goods}</h3>
          <strong>
            {data().bid} <span>cr / kg</span>
          </strong>
        </div>
        <div class="ex-details">
          <div class="ex-pair">
            <b>Supply</b>
            {kg(data().supply)}
          </div>
          <div class="ex-track">
            <i style={{ width: (100 * data().supply) / scale() + '%' }} />
          </div>
          <div class="ex-pair">
            <b>Demand</b>
            {kg(data().demand)}
          </div>
          <div class="ex-track ex-demand">
            <i style={{ width: (100 * data().demand) / scale() + '%' }} />
          </div>
          <p>
            {gap() === 0 ? 'Balanced' : kg(Math.abs(gap())) + (gap() > 0 ? ' short' : ' surplus')} ·{' '}
            {kg(data().inbound)} unloading
          </p>
          <Show when={data().emergency}>
            <p class="ex-emergency">Distress call · {kg(data().emergency)} extra demand</p>
          </Show>
          <Show when={data().landed}>
            <p class="ex-landed">Freighter delivered {kg(data().landed)} this shift.</p>
          </Show>
          <Show when={arrival().source === source()}>
            <p class="ex-inbound">Inbound freighter · {kg(arrival().kg)} due next market update.</p>
          </Show>
          <div class="ex-pair ex-divider">
            <b>{stopName(source())}</b>
            <span>{stopSite(source())?.world}</span>
          </div>
          <div class="ex-pair">
            <b>Supplier fee</b>−{cr(quote().fee)}
          </div>
          <div class="ex-pair">
            <b>Estimated net</b>
            <strong>+{cr(quote().net)}</strong>
          </div>
          <div class="ex-pair">
            <b>Bid after {kg(capacity * podKg)}</b>≈ {marketAt(props.fleet, source(), port(), capacity * podKg).bid}{' '}
            cr/kg
          </div>
          <Send
            fleet={props.fleet}
            hold={props.hold}
            dispatch={props.dispatch}
            source={source()}
            port={port()}
            remaining={capacity}
          />
          <p>
            The bid locks at unload. The supplier takes its fee at sale. This port uses {kg(data().consumption)} per
            update.
          </p>
        </div>
      </section>
    </div>
  );
}

function Contracts(props: Orders & { sign: Desk['sign'] }) {
  const [cancel, ask] = createSignal<Market>();
  return (
    <section>
      <h3>
        Delivery contracts <span>{props.fleet.exchange.completed} completed</span>
      </h3>
      <p>
        Accept before delivery. Both Petrels can contribute on any route. Earn the bonus on top of sales at the final
        unload.
      </p>
      <div class="ex-offers">
        <For each={buyers}>
          {(p) => {
            const offer = () => offerFor(props.fleet, p);
            const active = () => props.fleet.exchange.contracts.some((c) => c.port === p);
            const assigned = () => assignedPods(props.fleet, offer());
            const remaining = () => offer().pods - offer().delivered - assigned();
            return (
              <article>
                <div class="ex-banner">
                  <World name={worlds[p]} />
                  <small>
                    {worlds[p]} · {active() ? 'Accepted' : 'Available'}
                  </small>
                  <h4>{stopName(p)}</h4>
                  <strong>+{cr(offer().bonus)}</strong>
                </div>
                <div class="ex-details">
                  <h4>
                    {kg(offer().pods * podKg)} · {suppliers[offer().source].goods}
                  </h4>
                  <p>From {stopName(offer().source)}</p>
                  <div class="ex-pair">
                    <b>Delivered</b>
                    {kg(offer().delivered * podKg)} / {kg(offer().pods * podKg)}
                  </div>
                  <div class="ex-track">
                    <i style={{ width: (100 * offer().delivered) / offer().pods + '%' }} />
                  </div>
                  <Show
                    when={active()}
                    fallback={
                      <button
                        class="ex-primary"
                        onClick={() => {
                          ask(undefined);
                          props.sign(offer(), true);
                        }}
                      >
                        Accept contract
                      </button>
                    }
                  >
                    <Show when={assigned() > 0}>
                      <div class="ex-pair">
                        <b>Assigned</b>
                        {kg(assigned() * podKg)}
                      </div>
                    </Show>
                    <Show when={remaining() > 0} fallback={<p>Fully assigned. Track the Petrels below.</p>}>
                      <Send
                        fleet={props.fleet}
                        hold={props.hold}
                        dispatch={props.dispatch}
                        source={offer().source}
                        port={p}
                        remaining={remaining()}
                      />
                    </Show>
                    <Show
                      when={cancel() === p}
                      fallback={
                        <button class="ex-link" onClick={() => ask(p)}>
                          Cancel contract
                        </button>
                      }
                    >
                      <p>Lose progress? Active routes will continue.</p>
                      <div class="ex-pair">
                        <button onClick={() => ask(undefined)}>Keep</button>
                        <button
                          onClick={() => {
                            props.sign(offer(), false);
                            ask(undefined);
                          }}
                        >
                          Confirm cancellation
                        </button>
                      </div>
                    </Show>
                  </Show>
                </div>
              </article>
            );
          }}
        </For>
      </div>
      <p>Accepted orders keep their terms until fulfilled or cancelled. Unclaimed orders reflect current shortages.</p>
    </section>
  );
}

function Upgrades(props: { shuttle: ShuttleControls; start?: Asset; balance: number; buy: Desk['buy'] }) {
  const [asset, select] = createSignal<Asset>(() => props.start ?? 'aurora');
  const [review, confirm] = createSignal<Purchase>();
  const parts = createMemo(() => partsFor(asset()));
  return (
    <div class="ex-shop">
      <section>
        <h3>Fleet &amp; facilities</h3>
        <div class="ex-assets">
          <For each={assets}>
            {(a) => (
              <button
                aria-pressed={asset() === a ? 'true' : 'false'}
                onClick={() => {
                  select(a);
                  confirm(undefined);
                }}
              >
                <Show
                  when={typeof a === 'string' && a !== 'aurora'}
                  fallback={<Glyph name={a === 'aurora' ? 'ship' : 'rocket'} size={24} />}
                >
                  <World name={String(a)} />
                </Show>
                <span>
                  {assetName(a)}
                  <small>{a === 'aurora' ? 'Carrier' : typeof a === 'number' ? 'Shuttle' : a + ' · Mine'}</small>
                </span>
                <Glyph name="right" size={16} />
              </button>
            )}
          </For>
        </div>
      </section>
      <section>
        <h3>
          {assetName(asset())} <span>Equipment</span>
        </h3>
        <p>
          Each installation applies immediately to this{' '}
          {typeof asset() === 'number' ? 'shuttle' : asset() === 'aurora' ? 'ship' : 'mining site'}.
        </p>
        <For each={parts()}>
          {(part) => {
            const spec = equipment[part];
            const level = () => rank(props.shuttle.fleet, props.shuttle.mining, asset(), part);
            const price = () => priceFor(part, level());
            const enough = () => price() <= props.balance;
            const reviewing = () =>
              review()?.asset === asset() && review()?.part === part && review()?.level === level();
            return (
              <article class="ex-item">
                <div class="ex-pair">
                  <h4>{spec.name}</h4>
                  <small>Tier {level()} / 2</small>
                </div>
                <p>{spec.description}</p>
                <div class="ex-performance">
                  <For each={[0, 1, 2]}>
                    {(n) => (
                      <div data-installed={n === level()}>
                        <small>{level() === n ? 'Installed' : n === 0 ? 'Stock' : 'Tier ' + n}</small>
                        {performanceAt(asset(), part, n)}
                      </div>
                    )}
                  </For>
                </div>
                <Show when={level() < 2} fallback={<strong>Fully upgraded</strong>}>
                  <Show
                    when={reviewing()}
                    fallback={
                      <div class="ex-pair">
                        <span>{enough() ? 'Tier ' + (level() + 1) : cr(price() - props.balance) + ' short'}</span>
                        <button
                          class="ex-primary"
                          disabled={!enough()}
                          onClick={() => confirm({ asset: asset(), part, level: level() })}
                        >
                          Upgrade · {cr(price())}
                        </button>
                      </div>
                    }
                  >
                    <div class="ex-pair">
                      <b>{cr(props.balance - price())} left</b>
                      <button onClick={() => confirm(undefined)}>Cancel</button>
                      <button
                        class="ex-primary"
                        onClick={() => {
                          props.buy(review()!);
                          confirm(undefined);
                        }}
                      >
                        Install · {cr(price())}
                      </button>
                    </div>
                  </Show>
                </Show>
              </article>
            );
          }}
        </For>
      </section>
    </div>
  );
}

function Ledger(props: { wallet: ReturnType<typeof account>; fleet: Fleet }) {
  return (
    <section>
      <h3>
        Credit ledger <span>Lifetime totals</span>
      </h3>
      <div class="ex-totals">
        <For each={['freight', 'ore', 'rewards', 'spent'] as const}>
          {(key) => (
            <div>
              <small>
                {{ freight: 'Net freight', ore: 'Local mining', rewards: 'Bonuses', spent: 'Upgrades' }[key]}
              </small>
              {key === 'spent' && props.wallet.spent ? '−' : ''}
              {cr(props.wallet[key])}
            </div>
          )}
        </For>
      </div>
      <small>Recent transactions · newest first</small>
      <For
        each={props.fleet.exchange.history}
        fallback={<p>Sell freight or ore to start the ledger. Previous earnings are included in lifetime totals.</p>}
      >
        {(entry) => (
          <div class="ex-entry">
            <small>{entry.kind}</small>
            <span>{entry.text}</span>
            <strong data-trend={Math.sign(entry.change)}>
              {entry.change > 0 ? '+' : ''}
              {cr(entry.change)}
            </strong>
          </div>
        )}
      </For>
    </section>
  );
}

export function TradeExchange(props: Desk) {
  let dialog!: HTMLDialogElement;
  let content!: HTMLDivElement;
  const [tab, go] = createSignal<(typeof tabs)[number]>(() => (props.start === undefined ? 'Markets' : 'Upgrades'));
  const latest = createMemo(() => props.shuttle.fleet.exchange.history[0]);
  const [notice, say] = createSignal(() => {
    const row = latest();
    return row?.kind === 'Bonus'
      ? 'Bonus credited · +' + cr(row.change)
      : row?.kind === 'Sale'
        ? 'Freight sold · +' + cr(row.change)
        : row?.kind === 'Upgrade'
          ? row.text + ' installed.'
          : '';
  });
  const [now, setNow] = createSignal(Date.now());
  const fleet = () => props.shuttle.fleet;
  const wallet = createMemo(() => account(fleet(), props.shuttle.mining));
  const until = () => Math.max(0, Math.ceil((fleet().exchange.nextMs - now()) / 1000));
  onSettled(() => {
    dialog.showModal();
    // A freighter opens its own quote. On phones the bid table takes up
    // most of the sheet, putting the freight details below the fold.
    if (props.bid && matchMedia('(max-width:780px)').matches) {
      content.querySelector('.ex-detail')?.scrollIntoView({ block: 'nearest' });
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  });
  const dispatch: Desk['dispatch'] = (route, id) => {
    const ok = props.dispatch(route, id);
    say(
      ok ? callSign(id) + ' assigned to ' + stopName(route.port) + '.' : 'Unable to dispatch. Check the flight deck.',
    );
    return ok;
  };
  return (
    <dialog ref={(el) => (dialog = el)} aria-labelledby="ex-title" class="ex-console" onClose={() => props.close()}>
      <header>
        <div>
          <small>UES Aurora · CV-01</small>
          <h2 id="ex-title">Trade exchange</h2>
        </div>
        <div class="ex-wallet">
          <small>Available credits</small>
          {cr(wallet().balance)}
        </div>
        <button aria-label="Close exchange" onClick={() => dialog.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <nav aria-label="Trade exchange">
        <For each={tabs}>
          {(name) => (
            <button
              aria-pressed={tab() === name ? 'true' : 'false'}
              onClick={() => {
                go(name);
                say('');
                content.scrollTop = 0;
              }}
            >
              {name}
              <Show when={name === 'Contracts' && fleet().exchange.contracts.length > 0}>
                {' '}
                · {fleet().exchange.contracts.length}
              </Show>
            </button>
          )}
        </For>
        <span title={'Ports consume inventory every ' + shiftMs / 1000 + ' seconds'}>
          Next market update · {countdown(until())}
        </span>
      </nav>
      <div class="ex-content" ref={(el) => (content = el)}>
        <Show when={tab() === 'Markets'}>
          <Markets fleet={fleet()} hold={props.shuttle.hold} dispatch={dispatch} bid={props.bid} />
        </Show>
        <Show when={tab() === 'Contracts'}>
          <Contracts
            fleet={fleet()}
            hold={props.shuttle.hold}
            dispatch={dispatch}
            sign={(c, accept) => {
              const ok = props.sign(c, accept);
              say(
                ok
                  ? stopName(c.port) + (accept ? ' contract accepted.' : ' contract cancelled.')
                  : 'Offer changed. Review the current terms.',
              );
              return ok;
            }}
          />
        </Show>
        <Show when={tab() === 'Upgrades'}>
          <Upgrades
            shuttle={props.shuttle}
            start={props.start}
            balance={wallet().balance}
            buy={(request) => {
              const ok = props.buy(request);
              say(
                ok
                  ? assetName(request.asset) + ' · ' + equipment[request.part].name + ' installed.'
                  : 'Installation unavailable. Check your balance and remaining reserves.',
              );
              return ok;
            }}
          />
        </Show>
        <Show when={tab() === 'Ledger'}>
          <Ledger wallet={wallet()} fleet={fleet()} />
        </Show>
      </div>
      <footer>
        <span role="status">{notice() || 'Petrel operations'}</span>
        <For each={petrels}>
          {(id) => {
            const ship = () => fleet().shuttles[id];
            return (
              <button onClick={() => props.watch(id)}>
                {callSign(id)}
                <span>
                  {ship().job?.paused ? 'Paused' : ship().job ? routePose(ship(), id).phase : stopName(ship().at)}
                </span>
                <Glyph name="right" size={14} />
              </button>
            );
          }}
        </For>
      </footer>
    </dialog>
  );
}
