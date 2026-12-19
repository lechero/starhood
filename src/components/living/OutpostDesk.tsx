import { For, Show, createMemo, createSignal } from 'solid-js';
import {
  BUILD_PRICE,
  BUILD_TIME,
  BUYERS,
  DRILL_TIME,
  STORAGE,
  deposit,
  keyOf,
  type Buyer,
  type Outpost,
  type OutpostCommand,
} from '~/lib/world/belt';
import { CAREER_RATES, type Career } from '~/lib/world/career';
import { haulIssue, haulStatus, loadLimit } from '~/lib/world/outposts';
import { PORTS } from '~/lib/world/ports';
import { availableOre, marketsFor, terminalIndex, totalPrice } from '~/lib/world/trading';
import { registry } from '~/lib/flight/registry';
import { Glyph } from '../ui/icons';
import { HullIcon } from '../viewer/HullView';
import './outposts.css';

const eta = (s: number) =>
  s >= 86400
    ? (s / 86400).toFixed(1) + ' d'
    : s >= 3600
      ? (s / 3600).toFixed(1) + ' h'
      : Math.ceil(Math.max(s, 0) / 60) + ' m';
const cash = (n: number) => n.toLocaleString('en-US') + ' cr';

export function OutpostDesk(props: {
  career: Career;
  site: Outpost;
  time: number;
  busy: string;
  message: string;
  submit: (o: OutpostCommand) => void;
  select: (id: string | null) => void;
  track: (i: number) => void;
  rate: (i: number) => void;
  shipyard: () => void;
  inspect: (id: Buyer) => void;
  close: () => void;
}) {
  const save = () => props.career.trade!;
  const site = () => props.site;
  const id = () => keyOf(site());
  const sites = () => save().belt!.outposts!;
  const name = (s: Outpost) => deposit(props.career.id, save().epoch, s.batch, s.index).body.name;
  const [picked, pick] = createSignal('');
  const [buyer, sendTo] = createSignal<Buyer>('terminator');
  const [requested, limit] = createSignal(8);
  const ships = createMemo(() => props.career.ships.map((s, i) => ({ s, i, job: save().fleet[i].shuttle })));
  const idle = createMemo(() => ships().filter(({ i }) => !haulIssue(props.career, i, save().fleet[i])));
  const assigned = createMemo(() => ships().filter(({ job }) => job?.site === id()));
  const available = () => availableOre(site(), save().fleet);
  const ship = () => idle().find(({ s }) => s.id === picked()) ?? idle()[0];
  const cap = () => (ship() ? Math.min(loadLimit(ship().s), available()) : 0);
  const amount = () => Math.min(cap(), requested());
  const bins = createMemo(() => marketsFor(save()));
  const quote = (p: Buyer) =>
    totalPrice(
      bins()[terminalIndex(p)].find((b) => b.good === 'Ore')!,
      'sell',
      amount(),
    );
  const loading = () => props.time < site().ready;
  const full = () => site().stock === STORAGE;
  const inFlight = () => site().initial - site().remaining - site().stock - site().sold;
  const status = () =>
    loading() ? 'Construction' : !site().remaining ? 'Depleted' : full() ? 'Storage full' : 'Extracting';
  const etaNext = () =>
    loading()
      ? 'Online in ' + eta(site().ready - props.time)
      : site().next
        ? 'Next tonne in ' + eta(site().next! - props.time)
        : full()
          ? 'Waiting for pickup'
          : 'Drill offline';
  const fast = () => props.career.clock.rateIndex === CAREER_RATES.length - 1;
  return (
    <section class="panel lv-card lv-desk belt-desk outpost-desk" aria-label="Mining outposts">
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">Belt · Outpost {id()}</p>
          <h2>{name(site())}</h2>
        </div>
        <button type="button" class="lv-link" onClick={() => props.select(null)}>
          ← Survey
        </button>
        <button type="button" class="sh-icon" aria-label="Close outposts" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <Show when={sites().length > 1}>
        <select
          aria-label="Select outpost"
          class="lv-route-select"
          value={id()}
          onChange={(e) => props.select(e.currentTarget.value)}
        >
          <For each={sites()} keyed={false}>
            {(s) => (
              <option value={keyOf(s())}>
                {name(s())} · {keyOf(s())} · {s().stock} t ready
              </option>
            )}
          </For>
        </select>
      </Show>
      <div class="outpost-rig">
        <div class="lv-net">
          <strong>{status()}</strong>
          <span>{etaNext()}</span>
        </div>
        <Show when={loading() || site().next}>
          <progress
            aria-label="Drill cycle"
            max={loading() ? BUILD_TIME : DRILL_TIME}
            value={loading() ? BUILD_TIME - site().ready + props.time : DRILL_TIME - site().next! + props.time}
          />
        </Show>
        <div class="outpost-meter">
          <span>
            Reserve<b>{site().remaining} t</b>
          </span>
          <span>
            Storage
            <b>
              {site().stock}/{STORAGE} t
            </b>
          </span>
          <span>
            In transit<b>{inFlight()} t</b>
          </span>
        </div>
      </div>
      <div class="lv-net">
        <span>{site().sold} t sold</span>
        <b>{cash(site().revenue)} revenue</b>
      </div>
      <div class="lv-net">
        <span>Net after build cost</span>
        <span>{cash(site().revenue - BUILD_PRICE)}</span>
      </div>
      <Show when={props.message || props.busy}>
        <p class="lv-result" role="status">
          {props.busy || props.message}
        </p>
      </Show>
      <div class="lv-net">
        <h3>Hauling fleet · {assigned().length}</h3>
        <button class="lv-link" type="button" onClick={() => props.rate(fast() ? 2 : CAREER_RATES.length - 1)}>
          {fast() ? 'Slow to 1 h/s' : 'Fast forward · 7 d/s'}
        </button>
      </div>
      <For each={assigned()} keyed={(item) => item.s.id}>
        {(item) => (
          <Show when={item().job}>
            {(job) => (
              <div class="outpost-hauler">
                <button
                  type="button"
                  class="outpost-track"
                  onClick={() => props.track(item().i)}
                  aria-label={'Track ' + item().s.name}
                >
                  <HullIcon
                    design={{ hull: item().s.class, load: job().phase === 'delivery' ? job().lot : 0 }}
                    accent={registry[item().s.class].paint}
                  />
                  <span>
                    <strong>{item().s.name} ↗</strong>
                    <small>
                      {haulStatus(job())} · {eta(job().next - props.time)}
                    </small>
                  </span>
                  <b>{job().lot || job().limit} t</b>
                </button>
                <div class="lv-net">
                  <button type="button" class="lv-link" onClick={() => props.inspect(job().buyer)}>
                    {PORTS[job().buyer].name} ↗
                  </button>
                  <button
                    type="button"
                    class="lv-link"
                    disabled={!!props.busy}
                    onClick={() =>
                      props.submit({ kind: 'outpost', action: job().stop ? 'repeat' : 'release', shipId: item().s.id })
                    }
                  >
                    {job().stop ? 'Keep hauling' : job().phase === 'berth' ? 'Release ship' : 'Stop after sale'}
                  </button>
                </div>
                <Show when={job().stop}>
                  <small>Returning to manual control after this sale.</small>
                </Show>
              </div>
            )}
          </Show>
        )}
      </For>
      <Show
        when={available() > 0}
        fallback={
          <Show
            when={!assigned().length}
            fallback={
              <p class="lv-note">All remaining ore is assigned. Ships return to manual control after the last sale.</p>
            }
          >
            <button
              type="button"
              class="lv-button"
              disabled={!!props.busy}
              onClick={() => props.submit({ kind: 'outpost', action: 'retire', site: id() })}
            >
              Retire depleted outpost
            </button>
          </Show>
        }
      >
        <h3>Assign ship · {available()} t unassigned</h3>
        <Show
          when={ship()}
          fallback={
            <>
              <p class="lv-note">
                No idle carriers. Empty a Courier, Hauler or Bulk freighter and finish its trade route or convoy duty.
              </p>
              <button type="button" class="lv-button" onClick={() => props.shipyard()}>
                Open shipyard ↗
              </button>
            </>
          }
        >
          <select
            class="lv-route-select"
            aria-label="Ore carrier"
            value={ship()?.s.id}
            onChange={(e) => pick(e.currentTarget.value)}
          >
            <For each={idle()} keyed={(item) => item.s.id}>
              {(item) => (
                <option value={item().s.id}>
                  {item().s.name} · {item().s.class} · {PORTS[item().s.dockedAt!].name}
                </option>
              )}
            </For>
          </select>
          <label class="belt-goal">
            Pickup size · {amount()} t
            <input
              type="range"
              min="1"
              max={cap()}
              value={amount()}
              onInput={(e) => limit(Number(e.currentTarget.value))}
            />
          </label>
          <div class="belt-buyers">
            <For each={BUYERS}>
              {(p) => (
                <button type="button" aria-pressed={buyer() === p ? 'true' : 'false'} onClick={() => sendTo(p)}>
                  <span>{PORTS[p].name}</span>
                  <b>{cash(quote(p))}</b>
                </button>
              )}
            </For>
          </div>
          <p class="lv-note">
            Current bids for {amount()} t. The crew refuels at each stop and sells at the arrival price. Trips repeat
            until the claim runs dry.
          </p>
          <button
            type="button"
            class="lv-button lv-primary"
            disabled={!!props.busy || !amount()}
            onClick={() =>
              props.submit({
                kind: 'outpost',
                action: 'assign',
                site: id(),
                shipId: ship().s.id,
                buyer: buyer(),
                limit: amount(),
              })
            }
          >
            Start hauling · {ship()?.s.name}
          </button>
        </Show>
      </Show>
    </section>
  );
}
