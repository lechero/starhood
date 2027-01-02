import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { designFor, designs, facilitiesFor, facilityKey } from '~/engine/facilities';
import { stopName } from '~/engine/outposts/route';
import { modalBack } from './voyage-history';
import { jobBrief } from '~/engine/voyage-job';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import type { Port } from '~/engine/ship-ports';
import type { ShipSession } from '~/engine/ship-session';
import {
  assignment,
  distressCall,
  jobKinds,
  jobRoute,
  jobTitle,
  posting,
  type Offer,
  type Objective,
} from '~/lib/flight/ship-jobs';
import { incident, localHub, trafficClock } from '~/lib/flight/ship-traffic';
import { callSign, petrels, type Fleet, type Petrel } from '~/lib/flight/ship-dispatch';
import { portQuote } from '~/lib/flight/ship-economy';
import { away, podKg, suppliers, type TradeRoute } from '~/lib/flight/ship-freight';
import { beltSite } from '~/lib/flight/ship-belt';
import { survey } from '~/lib/flight/ship-mining';
import { cr, countdown, type ShuttleControls } from './FreightPanel';

const categories = {
  distress: { name: 'Distress call', icon: 'signal' },
  charter: { name: 'Charter', icon: 'orbit' },
  supply: { name: 'Supply run', icon: 'rocket' },
  courier: { name: 'Courier', icon: 'ship' },
  circuit: { name: 'Supply chain', icon: 'route' },
  mining: { name: 'Mining', icon: 'industry' },
} as const;
const world = (id: string) => id[0].toUpperCase() + id.slice(1);
/** A small map of a world, for a board to show. */
export const worldMap = (id: string) =>
  id === 'earth' ? '/bluemarble-2048.webp' : id === 'moon' ? '/moon-overview.webp' : '/worlds/' + id + '-small.webp';
const terrain = (id: string) => 'url(' + worldMap(id) + ')';
function instruction(step: Objective) {
  if (step.kind === 'dock') return 'Dock Aurora in ' + world(step.world) + ' orbit';
  if (step.kind === 'mine')
    return 'Sell ' + step.kg + ' kg of ' + beltSite(step.world)!.ore.toLowerCase() + ' at the rig';
  const load = step.pods * podKg + ' kg of ' + suppliers[step.source].goods.toLowerCase();
  if (step.kind === 'collect') return 'Stow ' + load + ' from ' + stopName(step.source) + ' on F deck';
  if (step.kind === 'deliver') return 'Deliver ' + load + ' to ' + stopName(step.port);
  return 'Ship ' + load + ' from ' + stopName(step.source) + ' to ' + stopName(step.port);
}
const dispatches = {
  rescue: 'emergency response plans',
  logistics: 'freight manifests',
  shipyard: 'hull assembly plans',
  drydock: 'engine repair records',
  terminal: 'customs manifests',
  habitat: 'crew rotations',
  mining: 'assay results',
  relay: 'navigation corrections',
  research: 'telescope observations',
  foundry: 'alloy specifications',
  depot: 'fuel allocations',
  roadstead: 'mooring lists',
  bunker: 'fuel allocations',
  freeyard: 'keel plans',
  torus: 'crew rotations',
  deepwatch: 'telescope observations',
  raft: 'old registry papers',
  collider: 'detector readings',
  helios: 'flare warnings',
  sunfarm: 'seed lists',
  shiplot: 'old registry papers',
  mothballs: 'inventory of the laid-up fleet',
  hullworks: 'cutting plans',
  buoy: 'clock corrections',
  icehall: 'dose records',
  ferryhead: 'tide tables',
  pumpmast: 'tank readings',
  longdock: 'keel plans',
  lamphouse: 'the log of the lamp',
};
function brief(offer: Offer, issuer: Port, fleet: Fleet) {
  const last = offer.steps.at(-1)!;
  if (offer.kind === 'distress') {
    const hub = localHub(issuer.id)!;
    return (
      hub.rescue +
      ' · ' +
      incident(hub.port, offer.revision).reason +
      ' Send a Petrel to the local terminal for handoff.'
    );
  }
  if (offer.kind === 'charter')
    return 'Supply two markets on one charter. Recover your Petrel before departing. Both sales earn trade profit on top of the charter fee.';
  if (last.kind === 'trade') {
    const profit = portQuote(fleet, { ...last, own: false }, last.port).net;
    return (
      stopName(last.port) +
      ' needs a shipment. At current bids, the full load would earn ' +
      cr(profit) +
      ' in trade profit plus the mission bonus.'
    );
  }
  if (last.kind === 'mine')
    return (
      'The refinery needs a new batch of ' +
      beltSite(last.world)!.ore.toLowerCase() +
      '. Start the rig and sell the output at the local bid.'
    );
  if (last.kind === 'deliver')
    return (
      'Bring a lunar shipment to ' +
      stopName(last.port) +
      '. Petrels handle both ends while Aurora carries the cargo between orbits.'
    );
  return (
    'Carry ' +
    issuer.name +
    '’s ' +
    dispatches[designFor(issuer)] +
    ' to ' +
    world(last.world) +
    '. The receiving station signs for them when Aurora docks.'
  );
}

export function JobBoard(props: {
  initial: Port;
  postingKind?: Offer['kind'];
  signal: boolean;
  now: number;
  status: ReturnType<ShipSession['snapshot']>;
  shuttle: ShuttleControls;
  canLaunch: boolean;
  preview: boolean;
  action: (action: Offer | 'claim' | 'abandon') => boolean;
  plot: (id: string, port: Port, kind: Offer['kind']) => void;
  mine: () => void;
  fly: (id: Petrel, route?: TradeRoute) => void;
  close: () => void;
}) {
  let dialog!: HTMLDialogElement;
  const [port, choose] = createSignal<Port>(() => props.initial);
  const jobs = createMemo(() => props.status.jobs);
  const active = createMemo(() => assignment(jobs()));
  const [tracking, track] = createSignal(
    () => !!active() && (!props.signal || (active()?.kind === 'distress' && active()?.issuer.id === props.initial.id)),
  );
  const [confirm, ask] = createSignal(false);
  const [paid, receipt] = createSignal(0);
  const [expired, setExpired] = createSignal(false);
  const [selected, select] = createSignal<Offer['kind']>(() => (props.postingKind ?? (props.signal ? 'distress' : 'supply')));
  const exchange = createMemo(() => props.shuttle.fleet.exchange);
  const offers = createMemo(() => {
    const standard = jobKinds.map((kind) => posting(jobs(), port(), kind));
    const call = distressCall(port().id, exchange());
    return call ? [call, ...standard] : standard;
  });
  const current = () => (tracking() ? active() : undefined);
  const offer = () => current() ?? offers().find((o) => o.kind === selected()) ?? offers()[0];
  const briefJob = createMemo(() => jobBrief(offer(), current()?.step));
  const issuer = createMemo(() => {
    const { id, slot } = offer().issuer;
    return facilitiesFor(id).find((p) => p.slot === slot) ?? port();
  });
  const stations = createMemo(() => facilitiesFor(port().id));
  const board = () => (current() ? issuer() : port());
  const next = () => current()?.next;
  const destination = () => next()?.world ?? issuer().id;
  const fleet = () => props.shuttle.fleet;
  const berth = () => props.status.berth;
  const completed = () => Object.values(jobs().completed).reduce((sum, n) => sum + n, 0);
  const miningShortage = () => {
    const last = offer().steps.at(-1)!;
    if (last.kind !== 'mine') return false;
    const bin = survey(props.shuttle.mining, beltSite(last.world)!, props.status.fleetTime);
    return bin.remaining + bin.stored < last.kg - (current()?.amount ?? 0);
  };
  function showActive(value: boolean) {
    ask(false);
    receipt(0);
    track(value);
  }
  function accept() {
    if (!props.action(offer())) {
      setExpired(true);
      return;
    }
    setExpired(false);
    showActive(true);
  }
  function claim() {
    const reward = offer().reward;
    if (!props.action('claim')) return;
    select('supply');
    showActive(false);
    receipt(reward);
  }
  function abandon() {
    props.action('abandon');
    showActive(false);
  }
  function route() {
    const step = next();
    if (step && step.kind !== 'dock' && step.kind !== 'mine') return jobRoute(step, current()!.amount, fleet());
  }
  // Planning a route leaves the launch decision on the flight deck.
  const action = createMemo(() => {
    const step = next();
    if (current() && !step) return { text: 'Claim ' + cr(offer().reward), run: claim };
    if (!current() && active()) return { text: 'View current mission', run: () => showActive(true) };
    if (props.preview) return { text: 'Exit preview to continue' };
    if (!props.canLaunch || !berth()) return { text: 'Waiting for docking' };
    if (miningShortage()) return { text: 'Deposit too low for this job' };
    const host = destination();
    const awayId = petrels.find((id) => away(fleet().shuttles[id]));
    if (berth()?.id !== host || step?.kind === 'dock') {
      if (awayId !== undefined) return { text: 'Track ' + callSign(awayId), run: () => props.fly(awayId) };
      return { text: 'Plot course to ' + world(host), run: () => props.plot(destination(), port(), offer().kind) };
    }
    if (!step) return { text: offer().kind === 'distress' ? 'Answer distress call' : 'Accept mission', run: accept };
    if (step.kind === 'mine') return { text: 'Manage mining rig', run: props.mine };
    const busy = petrels.find((id) => {
      const r = fleet().shuttles[id].route;
      return (
        r?.source === step.source &&
        (step.kind === 'collect' ? r.mode === 'collect' : r.mode !== 'collect' && r.port === step.port)
      );
    });
    if (busy !== undefined) return { text: 'Track ' + callSign(busy), run: () => props.fly(busy) };
    if (props.shuttle.hold) return { text: props.shuttle.hold };
    const id = petrels.find((i) => !away(fleet().shuttles[i]) && !fleet().shuttles[i].cargo);
    if (id === undefined || !route())
      return { text: 'Manage cargo and shuttles', run: () => props.fly(awayId ?? props.shuttle.id) };
    return { text: 'Dispatch ' + callSign(id), run: () => props.fly(id, route()) };
  });
  onSettled(() => {
    dialog.showModal();
    return modalBack(dialog, () => dialog.close());
  });
  return (
    <dialog
      class="jb-board"
      aria-label="Station job board"
      ref={(el) => (dialog = el)}
      onClose={() => props.close()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div class="jb-world" style={{ '--terrain': terrain(issuer().id) }} />
        <div class="jb-title">
          <small>
            <Glyph name="jobs" /> Station job board
          </small>
          <h2>
            {board().name}
            <Show when={!current()}>
              <Glyph name="down" size={17} />
              <select
                aria-label="Issuing station"
                value={facilityKey(port())}
                onChange={(e) => {
                  choose(stations().find((p) => facilityKey(p) === e.currentTarget.value)!);
                  select('supply');
                  setExpired(false);
                  receipt(0);
                }}
              >
                <For each={stations()}>{(p) => <option value={facilityKey(p)}>{p.name}</option>}</For>
              </select>
            </Show>
          </h2>
          <p>
            {world(board().id)} · {designs[designFor(board())].name}
          </p>
        </div>
        <button class="jb-close" aria-label="Close job board" onClick={() => dialog.close()}>
          <Glyph name="close" size={20} />
        </button>
      </header>
      <div class="jb-bar">
        <button aria-pressed={!current() ? 'true' : 'false'} onClick={() => showActive(false)}>
          Postings
        </button>
        <button aria-pressed={current() ? 'true' : 'false'} disabled={!active()} onClick={() => showActive(true)}>
          {active() && !active()!.next ? 'Claim reward' : 'My mission'}
        </button>
        <span>
          <b>{completed()} completed · </b>
          {cr(props.status.credits)}
        </span>
      </div>
      <Show when={paid()}>
        <p class="jb-paid" role="status">
          Mission complete · +{cr(paid())} credited
        </p>
      </Show>
      <div class="jb-body">
        <Show when={!current()}>
          <div class="jb-list" role="group" aria-label="Available missions">
            <For each={offers()} keyed={(o) => o.kind}>
              {(item) => (
                <button
                  data-sos={item().kind === 'distress'}
                  onClick={() => {
                    select(item().kind);
                    setExpired(false);
                    receipt(0);
                  }}
                  aria-pressed={offer().kind === item().kind ? 'true' : 'false'}
                >
                  <Glyph name={categories[item().kind].icon} size={19} />
                  <span>
                    <small>{categories[item().kind].name}</small>
                    {jobTitle(item())}
                  </span>
                  <em>
                    {active()?.kind === item().kind &&
                    active()?.issuer.id === item().issuer.id &&
                    active()?.revision === item().revision &&
                    active()?.issuer.slot === item().issuer.slot
                      ? 'Active'
                      : cr(item().reward)}
                  </em>
                </button>
              )}
            </For>
          </div>
        </Show>
        <article data-sos={offer().kind === 'distress'}>
          <div class="jb-pay">
            <small>{current() ? (next() ? 'In progress' : 'Completed') : categories[offer().kind].name}</small>
            <strong>+{cr(offer().reward)}</strong>
          </div>
          <h3>{jobTitle(offer())}</h3>
          <div class="jb-route">
            <b>{issuer().name} → {briefJob().where}</b>
            <span>{briefJob().load} · Fuel {Math.round(100 * props.status.liveFuel / TANK_CAPACITY)}% · {offer().kind === 'distress' && !current() ? 'Timed offer' : 'No deadline'}</span>
          </div>
          <p>{brief(offer(), issuer(), fleet())}</p>
          <Show when={offer().kind === 'distress'}>
            <p class="jb-call">
              <Glyph name="signal" size={16} />{' '}
              {current()
                ? next()
                  ? 'Response assigned · Reward locked'
                  : 'Delivery confirmed · Claim your reward'
                : 'Open for ' +
                  countdown(trafficClock(exchange(), props.now).callSeconds) +
                  ' · Accept to lock the reward'}
            </p>
          </Show>
          <Show when={expired()}>
            <p role="status">Posting changed. Check the latest terms.</p>
          </Show>
          <ol>
            <For each={offer().steps} keyed={false}>
              {(step, i) => (
                <li data-done={i < (current()?.step ?? 0)} data-current={i === current()?.step}>
                  <span>{i < (current()?.step ?? 0) ? '✓' : i + 1}</span>
                  <div>
                    {instruction(step())}
                    <Show when={i === current()?.step && current()?.amount}>
                      <small>{current()!.amount * (step().kind === 'mine' ? 1 : podKg)} kg credited</small>
                    </Show>
                  </div>
                </li>
              )}
            </For>
          </ol>
          <Show when={!current() && issuer().id !== berth()?.id}>
            <p>Dock at any station in {world(issuer().id)} orbit to accept jobs on this network.</p>
          </Show>
          <Show when={current() && next()?.kind === 'dock' && props.status.destination?.port.id === next()?.world}>
            <p>Rendezvous · {props.status.destination?.port.name}</p>
          </Show>
          <Show when={next() && berth() && next()?.kind !== 'dock' && berth()?.id !== next()?.world}>
            <p>Return to {world(next()!.world)} orbit to finish this step.</p>
          </Show>
          <Show
            when={confirm()}
            fallback={
              <footer>
                <Show when={next()}>
                  <button class="jb-alt" onClick={() => ask(true)}>
                    Abandon
                  </button>
                </Show>
                <button class="sd-primary" disabled={!action().run} onClick={() => action().run?.()}>
                  {action().text}{' '}
                  <Show when={action().run}>
                    <Glyph name="right" />
                  </Show>
                </button>
              </footer>
            }
          >
            <p>Abandon this mission? Cargo stays aboard and any Petrel already dispatched will continue its run.</p>
            <footer>
              <button class="jb-alt" onClick={() => ask(false)}>
                Keep mission
              </button>
              <button class="jb-danger" onClick={abandon}>
                Confirm abandonment
              </button>
            </footer>
          </Show>
        </article>
      </div>
    </dialog>
  );
}
