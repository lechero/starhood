import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { designFor, designs, facilitiesFor, facilityKey } from '~/engine/facilities';
import { stopName } from '~/engine/outposts/route';
import type { Port } from '~/engine/ship-ports';
import type { ShipSession } from '~/engine/ship-session';
import { assignment, jobKinds, jobRoute, posting, type Offer, type Objective } from '~/lib/flight/ship-jobs';
import { callSign, petrels, type Petrel } from '~/lib/flight/ship-dispatch';
import { away, podKg, quote, suppliers, type TradeRoute } from '~/lib/flight/ship-freight';
import { beltSite } from '~/lib/flight/ship-belt';
import { survey } from '~/lib/flight/ship-mining';
import { cr, type ShuttleControls } from './FreightPanel';

const categories = {
  supply: { name: 'Supply run', icon: 'rocket' },
  courier: { name: 'Courier', icon: 'ship' },
  circuit: { name: 'Supply chain', icon: 'route' },
  mining: { name: 'Mining', icon: 'industry' },
} as const;
const world = (id: string) => id[0].toUpperCase() + id.slice(1);
const terrain = (id: string) =>
  'url(' +
  (id === 'earth' ? '/bluemarble-2048.png' : id === 'moon' ? '/moon-overview.webp' : '/worlds/' + id + '-small.webp') +
  ')';
function title(offer: Offer) {
  const end = offer.steps.at(-1)!;
  switch (end.kind) {
    case 'trade':
      return suppliers[end.source].goods + ' run';
    case 'deliver':
      return end.source === 'shackleton' ? 'Polar lifeline' : 'Harvest convoy';
    case 'mine':
      return world(end.world) + ' extraction';
    default:
      return world(end.world) + ' express';
  }
}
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
  shipyard: 'hull assembly plans',
  drydock: 'engine repair records',
  terminal: 'customs manifests',
  habitat: 'crew rotations',
  mining: 'assay results',
  relay: 'navigation corrections',
  research: 'telescope observations',
  foundry: 'alloy specifications',
  depot: 'fuel allocations',
};
function brief(offer: Offer, issuer: Port) {
  const last = offer.steps.at(-1)!;
  if (last.kind === 'trade') {
    const profit = quote({ ...last, own: false }, last.port).net;
    return (
      stopName(last.port) +
      ' needs a fresh shipment. Send a Petrel to earn ' +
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
  status: ReturnType<ShipSession['snapshot']>;
  shuttle: ShuttleControls;
  canLaunch: boolean;
  preview: boolean;
  action: (action: Offer | 'claim' | 'abandon') => void;
  plot: (id: string) => void;
  mine: () => void;
  fly: (id: Petrel, route?: TradeRoute) => void;
  close: () => void;
}) {
  let dialog!: HTMLDialogElement;
  const [port, choose] = createSignal<Port>(() => props.initial);
  const jobs = createMemo(() => props.status.jobs);
  const active = createMemo(() => assignment(jobs()));
  const [tracking, track] = createSignal(() => !!active());
  const [confirm, ask] = createSignal(false);
  const [paid, receipt] = createSignal(0);
  const [selected, select] = createSignal<Offer['kind']>('supply');
  const offers = createMemo(() => jobKinds.map((kind) => posting(jobs(), port(), kind)));
  const current = () => (tracking() ? active() : undefined);
  const offer = () => current() ?? offers().find((o) => o.kind === selected())!;
  const issuer = createMemo(() => {
    const { id, slot } = offer().issuer;
    return facilitiesFor(id).find((p) => p.slot === slot) ?? port();
  });
  const stations = createMemo(() => facilitiesFor(port().id));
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
    props.action(offer());
    showActive(true);
  }
  function claim() {
    const reward = offer().reward;
    props.action('claim');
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
      return { text: 'Plot course to ' + world(host), run: () => props.plot(destination()) };
    }
    if (!step) return { text: 'Accept mission', run: accept };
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
            {issuer().name}
            <Show when={!current()}>
              <Glyph name="down" size={17} />
              <select
                aria-label="Issuing station"
                value={facilityKey(port())}
                onChange={(e) => {
                  choose(stations().find((p) => facilityKey(p) === e.currentTarget.value)!);
                  receipt(0);
                }}
              >
                <For each={stations()}>{(p) => <option value={facilityKey(p)}>{p.name}</option>}</For>
              </select>
            </Show>
          </h2>
          <p>
            {world(issuer().id)} · {designs[designFor(issuer())].name}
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
                  onClick={() => {
                    select(item().kind);
                    receipt(0);
                  }}
                  aria-pressed={selected() === item().kind ? 'true' : 'false'}
                >
                  <Glyph name={categories[item().kind].icon} size={19} />
                  <span>
                    <small>{categories[item().kind].name}</small>
                    {title(item())}
                  </span>
                  <em>
                    {active()?.kind === item().kind &&
                    active()?.issuer.id === item().issuer.id &&
                    active()?.issuer.slot === item().issuer.slot
                      ? 'Active'
                      : cr(item().reward)}
                  </em>
                </button>
              )}
            </For>
          </div>
        </Show>
        <article>
          <div class="jb-pay">
            <small>{current() ? (next() ? 'In progress' : 'Completed') : categories[offer().kind].name}</small>
            <strong>+{cr(offer().reward)}</strong>
          </div>
          <h3>{title(offer())}</h3>
          <p>{brief(offer(), issuer())}</p>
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
