import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { flightRates, timeCompression } from '~/engine/aurora/flight-physics';
import { sites, inOrbit, type Site } from '~/engine/outposts/catalog';
import { atPort, stopName, stopSite, routePose } from '~/engine/outposts/route';
import { callSign, reserved, sister, type Fleet, type Petrel, type Request } from '~/lib/flight/ship-dispatch';
import type { Asset } from '~/lib/flight/ship-upgrades';
import { bestPort, portQuote, account, serviceSpeed } from '~/lib/flight/ship-economy';
import type { Mining } from '~/lib/flight/ship-mining';
import {
  clearanceTime,
  awaitingClearance,
  isMarket,
  isSource,
  availablePods,
  capacity,
  podKg,
  suppliers,
  saleTotal,
  buyers,
  durationOf,
  type Freight,
  type Stop,
  type TradeRoute,
} from '~/lib/flight/ship-freight';

export type ShuttleControls = {
  jobs: (site?: Site) => void;
  // The local cargo jobs, where a view of them is at hand.
  cargo?: () => void;
  mission?: string;
  fleet: Fleet;
  exchange: (asset?: Asset) => void;
  id: Petrel;
  select: (id: Petrel) => void;
  holdView: boolean;
  inspect: (hold: boolean) => void;
  state: Freight;
  mining: Mining;
  piloting: boolean;
  secured: boolean;
  hold?: string;
  rate: number;
  order: (order: Request | TradeRoute) => void;
  playback: (action: 'toggle' | 'finish' | 'clearance' | 'recall' | 'stop') => void;
  speed: (rate: number) => void;
  show: (value: boolean) => void;
};
const routeDestination = (f: Freight) => (f.job?.order.kind === 'fly' ? f.job.order.to : undefined);
export const cr = (n: number) => n.toLocaleString('en-US') + ' cr';
export const countdown = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
export function FreightPanel(props: { shuttle: ShuttleControls; elapsed: number; initial: Stop }) {
  const f = createMemo(() => props.shuttle.state);
  const cargo = () => f().cargo;
  const source = () => {
    const id = f().at;
    return isSource(id) ? id : undefined;
  };
  const market = () => {
    const id = f().at;
    return isMarket(id) ? id : undefined;
  };
  const product = () => {
    const id = source();
    return id ? suppliers[id] : undefined;
  };
  const held = () => cargo()?.pods ?? 0;
  const free = () => capacity - held();
  const maximum = () => (market() ? held() : free());
  const [quantity, choose] = createSignal(() => Math.max(1, maximum()));
  const count = () => Math.min(quantity(), maximum());
  // Keep the pilot's explicit choice through market shifts until this leg or lot changes.
  const leg = createMemo(() => [props.shuttle.id, f().at, cargo()?.source, props.initial].join('/'));
  const [choice, chooseStop] = createSignal<{ leg: string; to: Stop }>();
  const setDestination = (to: Stop) => chooseStop({ leg: leg(), to });
  const destination = createMemo<Stop>(() => {
    if (choice()?.leg === leg()) return choice()!.to;
    const port = cargo() ? bestPort(props.shuttle.fleet, cargo()!.source) : undefined;
    if (port && port !== f().at) return port;
    if (f().at !== props.initial) return props.initial;
    return f().at === 'tranquility' ? 'gateway' : 'tranquility';
  });
  const sameSource = () => !cargo() || source() === cargo()?.source;
  const stock = createMemo(() => {
    const id = source();
    return id
      ? Math.max(
          0,
          Math.min(
            free(),
            availablePods(props.shuttle.mining, id, props.elapsed) -
              reserved(props.shuttle.fleet.shuttles[sister(props.shuttle.id)], id),
          ),
        )
      : 0;
  });
  const sale = () => {
    const lot = cargo(),
      id = market();
    return lot && id ? portQuote(props.shuttle.fleet, { ...lot, pods: count() }, id) : undefined;
  };
  const address = (id: Stop) => {
    const label = stopSite(id)?.world ?? 'Home';
    return label[0].toUpperCase() + label.slice(1);
  };
  const fly = (to: Stop) => props.shuttle.order({ kind: 'fly', to });
  const receipt = () => f().receipt;
  const mode = () => routePose(f()).phase;
  const credit = () => account(props.shuttle.fleet, props.shuttle.mining).balance;
  const flying = () => f().job?.order.kind === 'fly';
  const displaySeconds = (time: number) => (time * (flying() ? timeCompression : 1)) / speed();
  const speed = () => serviceSpeed(props.shuttle.fleet.exchange, props.shuttle.id, f().job!.order);
  return (
    <div class="pf-panel">
      <div class="pf-balance">
        <strong>
          {held() * podKg} / {capacity * podKg} kg
        </strong>
        <div class="pf-hold" aria-label="Cargo pods">
          <For each={[1, 2, 3, 4]}>{(n) => <i data-full={held() >= n} />}</For>
        </div>
        <strong>{cr(credit())}</strong>
      </div>
      <Show when={cargo()}>
        {(lot) => (
          <div class="pf-goods">
            {suppliers[lot().source].goods} · {lot().own ? 'Own stock' : 'Consignment'} · {lot().pods} × {podKg} kg
          </div>
        )}
      </Show>
      <Show when={props.shuttle.hold}>
        <p role="status">{props.shuttle.hold} Close this view to manage Aurora.</p>
      </Show>
      <Show when={f().haul}>
        <p role="status">
          {callSign(props.shuttle.id)} is moving cargo between the stations of this world. It comes home when the job is
          done.
        </p>
        <Show when={props.shuttle.cargo}>
          <button class="pf-action" onClick={() => props.shuttle.cargo?.()}>
            Local cargo jobs <Glyph name="right" size={16} />
          </button>
        </Show>
      </Show>
      <Show
        when={f().job}
        fallback={
          <Show when={!f().haul}>
            <Show when={receipt() && receipt()!.port === f().at}>
              <p role="status" class="pf-paid">
                Sold {receipt()!.pods * podKg} kg of {suppliers[receipt()!.source].goods.toLowerCase()} · +
                {cr(saleTotal(receipt()!))}
              </p>
            </Show>
            <Show when={(source() && free() > 0 && sameSource()) || sale()}>
              <div class="pf-quantity">
                <span>{source() ? product()?.goods : 'Sell cargo'}</span>
                <button aria-label="Remove one pod" disabled={count() <= 1} onClick={() => choose(count() - 1)}>
                  <Glyph name="minus" size={14} />
                </button>
                <strong>{count() * podKg} kg</strong>
                <button aria-label="Add one pod" disabled={count() >= maximum()} onClick={() => choose(count() + 1)}>
                  <Glyph name="plus" size={14} />
                </button>
              </div>
              <Show when={product()}>
                {(item) => (
                  <>
                    <Show when={!cargo()?.own}>
                      <p>No upfront cost. The supplier takes {cr(item().cost)} per kg at sale.</p>
                      <button
                        class="pf-action"
                        disabled={!!props.shuttle.hold}
                        onClick={() => props.shuttle.order({ kind: 'load', pods: count(), own: false })}
                      >
                        Load {count() * podKg} kg <Glyph name="layers" size={16} />
                      </button>
                    </Show>
                    <Show when={stock() > 0 && (!cargo() || cargo()?.own)}>
                      <button
                        class="pf-other"
                        disabled={!!props.shuttle.hold}
                        onClick={() =>
                          props.shuttle.order({ kind: 'load', pods: Math.min(count(), stock()), own: true })
                        }
                      >
                        Load {Math.min(count(), stock()) * podKg} kg from your rig
                      </button>
                    </Show>
                    <Show when={cargo()?.own && !stock()}>
                      <p>Your rig has less than one full pod available.</p>
                    </Show>
                  </>
                )}
              </Show>
              <Show when={sale()}>
                {(q) => (
                  <>
                    <p>
                      Bid {cr(q().bid)}/kg · {cr(q().gross)} gross · {cr(q().fee)} supplier fee
                    </p>
                    <button
                      class="pf-action"
                      disabled={!!props.shuttle.hold}
                      onClick={() => props.shuttle.order({ kind: 'sell', pods: count() })}
                    >
                      Sell {q().kg} kg <span>+{cr(q().net)}</span>
                    </button>
                  </>
                )}
              </Show>
            </Show>
            <Show when={market() && !cargo() && !receipt()}>
              <p>This port buys freight. Fly to a mine or moonbase to collect your first load.</p>
            </Show>
            <Show when={source() && cargo() && !sameSource()}>
              <p>Sell your current lot before taking another product.</p>
            </Show>
            <Show when={cargo()}>
              {(lot) => (
                <div class="pf-bids">
                  <small>Port bids · net for entire hold</small>
                  <For each={buyers}>
                    {(port) => (
                      <button
                        aria-pressed={destination() === port ? 'true' : 'false'}
                        disabled={f().at === port}
                        onClick={() => setDestination(port)}
                      >
                        {stopName(port)} <span>{cr(portQuote(props.shuttle.fleet, lot(), port).net)}</span>
                      </button>
                    )}
                  </For>
                </div>
              )}
            </Show>
            <label class="pf-route">
              Flight destination
              <select
                aria-label="Flight destination"
                value={destination()}
                onChange={(e) => setDestination(e.currentTarget.value as Stop)}
              >
                <Show when={f().at !== 'aurora'}>
                  <option value="aurora">Aurora · Recover</option>
                </Show>
                <For each={[false, true]}>
                  {(orbital) => (
                    <optgroup label={orbital ? 'Ports · sell' : 'Bases & mines · load'}>
                      <For each={sites.filter((s) => inOrbit(s) === orbital)}>
                        {(s) => (
                          <option disabled={s.id === f().at} value={s.id}>
                            {s.name} · {address(s.id)}
                          </option>
                        )}
                      </For>
                    </optgroup>
                  )}
                </For>
              </select>
            </label>
            <button
              class="pf-action"
              disabled={!!props.shuttle.hold || destination() === f().at}
              onClick={() => fly(destination())}
            >
              {destination() === 'aurora'
                ? 'Return to Aurora'
                : f().at === 'aurora'
                  ? 'Launch ' + callSign(props.shuttle.id)
                  : 'Fly to ' + stopName(destination())}{' '}
              <Glyph name="rocket" size={16} />
            </button>
            <Show when={f().at !== 'aurora' && destination() !== 'aurora'}>
              <button class="pf-other" disabled={!!props.shuttle.hold} onClick={() => fly('aurora')}>
                Return to Aurora <Glyph name="ship" size={16} />
              </button>
            </Show>
            <Show when={f().at === 'aurora'}>
              <p>Use Routes for automatic runs or Cargo hold to move pods between shuttles.</p>
            </Show>
          </Show>
        }
      >
        {(job) => (
          <div class="pf-job">
            <div>
              <strong>{awaitingClearance(f()) ? 'Holding above berth' : job().paused ? 'Paused' : mode()}</strong>
              <time>
                {displaySeconds(job().time).toFixed(1)} / {+displaySeconds(durationOf(job().order)).toFixed(1)}s
              </time>
            </div>
            <Show when={job().bid}>
              <p>Locked bid · {job().bid} cr/kg</p>
            </Show>
            <progress value={job().time} max={durationOf(job().order)} aria-label="Shuttle progress" />
            <div>
              <button
                aria-label={job().paused ? 'Resume shuttle' : 'Pause shuttle'}
                onClick={() => props.shuttle.playback('toggle')}
              >
                {job().paused ? <PlayIcon /> : <PauseIcon />}
              </button>
              <For each={flying() ? [...flightRates, 18, 36] : [1, 3, 6]}>
                {(rate) => (
                  <button
                    aria-pressed={props.shuttle.rate === rate ? 'true' : 'false'}
                    onClick={() => props.shuttle.speed(rate)}
                  >
                    {flying() && rate === 1 ? 'Real time' : rate + '×'}
                  </button>
                )}
              </For>
              <button onClick={() => props.shuttle.playback('finish')}>Finish</button>
            </div>
            <Show when={job().order.kind === 'fly' && job().time < clearanceTime}>
              <label class="pf-clear">
                <input type="checkbox" checked={!!job().manual} onChange={() => props.shuttle.playback('clearance')} />{' '}
                Hold for landing clearance
              </label>
            </Show>
            <Show when={awaitingClearance(f())}>
              <button class="pf-action" onClick={() => props.shuttle.playback('toggle')}>
                {atPort(routePose(f()).at)
                  ? 'Dock at port'
                  : routePose(f()).at === 'aurora'
                    ? 'Recover aboard Aurora'
                    : 'Land on pad 0' + (props.shuttle.id + 2)}{' '}
                <Glyph name="focus" size={16} />
              </button>
            </Show>
            <Show when={f().route}>
              <button class="pf-other" onClick={() => props.shuttle.playback('stop')}>
                End route after this step
              </button>
            </Show>
            <Show when={job().order.kind === 'fly' ? routeDestination(f()) !== 'aurora' : f().at !== 'aurora'}>
              <button class="pf-other" onClick={() => props.shuttle.playback(f().recall ? 'stop' : 'recall')}>
                {f().recall ? 'Cancel recall' : 'Recall after this step'}
                <Glyph name="ship" size={16} />
              </button>
            </Show>
            <p>
              {f().recall
                ? 'Returning with any cargo after this step.'
                : 'Missions continue across ship views. Both Petrels must be aboard before departure.'}
            </p>
          </div>
        )}
      </Show>
    </div>
  );
}
