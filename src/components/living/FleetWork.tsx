import { For, Show, createMemo } from 'solid-js';

import { type Career, formatDays } from '~/lib/world/career';
import {
  type FleetShip,
  type Job,
  type Offer,
  cannotSend,
  emptyBook,
  etaAlong,
  fleetBoard,
  hasBoard,
  title,
} from '~/lib/world/contracts';
import { type ContractCommand, fleetShips } from '~/lib/world/desk';
import { FACTIONS } from '~/lib/world/factions';
import { FACTION_COLOR } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { dateOf, momentOf } from './news';

const money = (n: number) => n.toLocaleString('en-US') + ' cr';
const portName = (id: PortId) => PORTS[id].name;
/** Offers shown for each ship: its best consignments, and a charter if one fits. */
const SHOWN = 3;

/** Where one of the fleet's jobs stands now, naming the ship that flies it. */
export function fleetProgress(job: Job, career: Career, jd: number) {
  const ship = career.ships.find((s) => s.id === job.ship);
  const name = ship?.name ?? 'The ship';
  const { offer } = job;
  if (offer.kind === 'consign')
    return `${name} carries it along her route: due at ${portName(offer.to)} by ${momentOf(offer.deadline)}, ${formatDays(Math.max(0, offer.deadline - jd))} left.`;
  const day = Math.min(offer.days, Math.floor(jd - (job.started ?? jd)) + 1);
  return `${name} on charter at ${portName(offer.port)}: day ${day} of ${offer.days}. Keep her docked: a route or a haul that moves her breaks the charter.`;
}

/**
 * Work for the ships of the captain's fleet, from the board where each one
 * is docked: consignments carried along a ship's trade route, and harbour
 * charters for an idle ship of the hull a company wants.
 */
export function FleetWork(props: {
  career: Career;
  jd: number;
  busy: boolean;
  onCommand: (command: ContractCommand) => void;
  onFocusPort: (id: PortId) => void;
}) {
  const book = () => props.career.contracts ?? emptyBook();
  const ships = createMemo(() => fleetShips(props.career));
  return (
    <>
      <h3>Work for your fleet</h3>
      <Show
        when={ships().length}
        fallback={
          <p class="lv-note">
            Ships you buy at a yard fly work on their own: consignments along their trade routes, and harbour charters
            while they sit idle.
          </p>
        }
      >
        <p class="lv-note">
          Your ships fly safe work on their own; you fly the risky jobs. One job a ship.
        </p>
        <ul class="lv-jobs-list">
          {/* Keyed by id: the career changes every tick, and the rows must not be rebuilt under the pointer. */}
          <For each={ships()} keyed={(s) => s.id}>
            {(ship) => <ShipWork ship={ship()} {...props} book={book()} />}
          </For>
        </ul>
      </Show>
    </>
  );
}

function ShipWork(props: {
  ship: FleetShip;
  career: Career;
  book: ReturnType<typeof emptyBook>;
  jd: number;
  busy: boolean;
  onCommand: (command: ContractCommand) => void;
  onFocusPort: (id: PortId) => void;
}) {
  const job = () => props.book.jobs.find((j) => j.ship === props.ship.id);
  const offers = createMemo(() => {
    const port = props.ship.dockedAt;
    if (!port || job()) return [];
    const open = fleetBoard(port, props.jd).filter(
      (o) => !cannotSend(o, props.book, props.career.standing, props.ship, props.jd),
    );
    const consignments = open.filter((o) => o.kind === 'consign').sort((a, b) => b.pay - a.pay);
    return [...open.filter((o) => o.kind === 'hire'), ...consignments].slice(0, SHOWN);
  });
  /** Why nothing is offered, when nothing is. */
  const idle = () => {
    const port = props.ship.dockedAt;
    if (!port) return 'Under way. Work is signed in port.';
    if (!hasBoard(port) || port === 'pallas-freehold') return `${portName(port)} has no contracts office.`;
    const r = props.ship.route;
    if (r && !r.paused) return 'No consignment on her route makes its deadline right now.';
    return `No charter for a ${props.ship.hull.toLowerCase()} here now. Give her a route to carry consignments.`;
  };
  const terms = (offer: Offer) => {
    if (offer.kind === 'hire')
      return `${offer.days} days working the port for ${FACTIONS[offer.client].short}, ${money(Math.round(offer.pay / offer.days))} a day. She stays docked; leaving early breaks the charter.`;
    const eta = etaAlong(props.ship, offer.to, props.jd);
    return `Along her route: at ${portName(offer.to)} about ${eta ? dateOf(eta) : '?'}, due by ${momentOf(offer.deadline)}.`;
  };
  return (
    <li class="lv-job">
      <div class="lv-job-head">
        <strong>{props.ship.name}</strong>
        <span class="lv-note">
          {props.ship.hull} ·{' '}
          <Show when={props.ship.dockedAt} fallback="under way">
            {(port) => (
              <button type="button" class="lv-link" onClick={() => props.onFocusPort(port())}>
                {portName(port())}
              </button>
            )}
          </Show>
        </span>
      </div>
      <Show
        when={job()}
        fallback={
          <Show when={offers().length} fallback={<p class="lv-job-terms">{idle()}</p>}>
            <ul class="lv-fleet-offers">
              <For each={offers()} keyed={(o) => o.id}>
                {(offer) => (
                  <li>
                    <div class="lv-job-head">
                      <span>{title(offer())}</span>
                      <span class="tabular">{money(offer().pay)}</span>
                    </div>
                    <span class="lv-client">
                      <i class="lv-flag" style={{ background: FACTION_COLOR[offer().client] }} aria-hidden="true" />
                      {FACTIONS[offer().client].name}
                    </span>
                    <p class="lv-job-terms">{terms(offer())}</p>
                    <div class="lv-job-actions">
                      <button
                        type="button"
                        class="lv-button"
                        disabled={props.busy}
                        onClick={() =>
                          props.onCommand({ kind: 'contract', action: 'accept', id: offer().id, ship: props.ship.id })
                        }
                      >
                        Send {props.ship.name}
                      </button>
                    </div>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        }
      >
        {(j) => <p class="lv-job-terms">Busy: {title(j().offer)}. See Your jobs above.</p>}
      </Show>
    </li>
  );
}
