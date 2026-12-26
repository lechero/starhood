import type { escortRoster } from '~/engine/fleet-intercepts';
import type { FleetView } from '~/lib/story/fleet';
import { wingReport } from '~/engine/wing-report';
import type { voyageJob } from '~/engine/voyage-job';
import type { JSX } from '@solidjs/web';
import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { resourceReport } from '~/engine/admiral-operations';
import type { Call, Deed, NextStep, Offer, OfferId, OperationsPicture, Running } from '~/engine/operations-picture';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import type { Course } from '~/lib/flight/navigation';
import { battleKit, materialIds, materials, type Industry } from '~/lib/flight/ship-industry';
import { span } from '~/lib/story/story';
import './operations-board.css';

// The first board of the desk: the one thing to do next, what is already
// under way, and everything that can be started from here.
type Icon = Parameters<typeof Glyph>[0]['name'];
const stepIcon: Record<NextStep['kind'], Icon> = {
  raid: 'shield',
  signal: 'signal',
  fight: 'shield',
  course: 'route',
  flight: 'route',
  order: 'book',
  hunt: 'flag',
  fuel: 'flame',
  open: 'compass',
};
const runningIcon: Record<Running['kind'], Icon> = {
  course: 'route',
  craft: 'rocket',
  cargo: 'station',
  bay: 'industry',
  sweep: 'radar',
  ships: 'fleet',
  drone: 'stars',
};
const offerIcon: Record<OfferId, Icon> = {
  course: 'route',
  refuel: 'flame',
  force: 'fleet',
  assign: 'signal',
  gather: 'rocket',
  haul: 'station',
  fabricate: 'industry',
  hunt: 'flag',
  jobs: 'jobs',
  orders: 'layers',
  battle: 'shield',
};
const kg = (value: number) => Math.round(value).toLocaleString('en-US') + ' kg';
const percent = (n: number) => Math.round(100 * Math.min(1, Math.max(0, n))) + '%';

function CallButton(props: { call: Call; main?: boolean; run: (deed: Deed) => void }) {
  return (
    <button
      class={props.main ? 'op-main' : 'op-other'}
      disabled={!!props.call.hold}
      title={props.call.hold}
      onClick={() => props.run(props.call.deed)}
    >
      {props.call.word}
      <Show when={props.main}>
        <Glyph name="right" size={16} />
      </Show>
    </button>
  );
}

function OfferRow(props: { offer: Offer; run: (deed: Deed) => void }) {
  return (
    <li data-offer={props.offer.id}>
      <button class="op-row" onClick={() => props.run(props.offer.deed)}>
        <i>
          <Glyph name={offerIcon[props.offer.id]} size={16} />
        </i>
        <span>
          <b>{props.offer.name}</b>
          <small>{props.offer.note}</small>
        </span>
        <em>
          {props.offer.word}
          <Glyph name="right" size={13} />
        </em>
      </button>
    </li>
  );
}

export function OperationsBoard(props: {
  picture: OperationsPicture;
  escorts: ReturnType<typeof escortRoster>;
  force?: FleetView['ships'];
  wing: Parameters<typeof wingReport>[0];
  roll: Parameters<typeof wingReport>[2];
  respond?: () => void;
  job?: ReturnType<typeof voyageJob>;
  reviewJob: () => void;
  // Where Aurora lies, or what she is doing.
  where: string;
  run: (deed: Deed) => void;
  industry: Industry;
  fuel: number;
  leg?: Course;
  stores: () => void;
  // Her own rooms, while they can be entered from the view that is up.
  decks?: () => void;
  flightDeck?: () => void;
  lead?: JSX.Element;
  close: () => void;
}) {
  const hangar = createMemo(() => wingReport(props.wing, props.industry, props.roll));
  const stock = createMemo(() => resourceReport(props.industry, props.leg));
  const kit = createMemo(() => battleKit(props.industry));
  const next = () => props.picture.next;
  return (
    <section class="am-board tb op" aria-label="Operations">
      {props.lead}
      <header class="tb-head">
        <div>
          <small>Aurora · {props.where}</small>
          <h2>Operations</h2>
        </div>
        <dl>
          <div>
            <dt>Under way</dt>
            <dd>{props.picture.running.length}</dd>
          </div>
          <div>
            <dt>Fuel</dt>
            <dd>{percent(props.fuel / TANK_CAPACITY)}</dd>
          </div>
        </dl>
        <button class="tb-close" aria-label="Close Operations" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <div class="tb-body op-body">
        <section class="op-next" data-kind={next().kind} aria-label="Do next">
          <small>
            <Glyph name={stepIcon[next().kind]} size={13} /> {next().head}
          </small>
          <b>{next().title}</b>
          <p>{next().say}</p>
          <Show when={next().why}>{(why) => <p class="op-hold">{why()}</p>}</Show>
          <div>
            <CallButton main call={next().call} run={props.run} />
            <Show when={next().other}>{(call) => <CallButton call={call()} run={props.run} />}</Show>
          </div>
        </section>
        <Show when={props.job && next().call.deed.to !== 'jobs' && props.job}>
          {(job) => (
            <button class="op-job" onClick={() => props.reviewJob()}>
              <Glyph name="jobs" size={18} />
              <span>
                <small>{job().active ? 'Active station job' : 'Optional courier job'}</small>
                <strong>{job().name}</strong> · {job().load}
              </span>
              <b>+{job().pay} →</b>
            </button>
          )}
        </Show>
        <Show when={props.picture.running.length}>
          <section>
            <h3>Under way</h3>
            <ul class="op-running">
              <For each={props.picture.running} keyed={(row) => row.id}>
                {(row) => (
                  <li>
                    <button class="op-row" title={'Open ' + row().name} onClick={() => props.run(row().deed)}>
                      <i>
                        <Glyph name={runningIcon[row().kind]} size={15} />
                      </i>
                      <span>
                        <b>{row().name}</b>
                        <small>{row().note}</small>
                      </span>
                      <code>{span(row().left)}</code>
                      <Show when={row().share !== undefined}>
                        <u>
                          <s style={{ width: percent(row().share ?? 0) }} />
                        </u>
                      </Show>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>
        <section>
          <h3>Start an operation</h3>
          <ul class="op-offers">
            <For each={props.picture.open} keyed={(offer) => offer.id}>
              {(offer) => <OfferRow offer={offer()} run={props.run} />}
            </For>
          </ul>
        </section>
        <Show when={props.picture.shut.length}>
          <section>
            <h3>Not now</h3>
            <ul class="op-shut">
              <For each={props.picture.shut} keyed={(offer) => offer.id}>
                {(offer) => (
                  <li>
                    <b>{offer().name}</b>
                    <span>{offer().hold}</span>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>
        <details class="op-watch">
          <summary>Fleet · {props.escorts.filter(v => !v.hold).length} free for intercept</summary>
          <For each={props.escorts} keyed={false}>
            {(v) => <p><b>{v().ship.name}</b><span>{v().hold ?? 'Ready'}{v().left ? ' · ' + span(v().left!) : ''}</span></p>}
          </For>
          <Show when={props.respond}><button onClick={() => props.respond!()}>Threat map →</button></Show>
          <Show when={props.force?.length}>
            <h3>First Command</h3>
            <For each={props.force} keyed={false}>
              {(v) => <p><b>{v().name}</b><span>{v().where}{v().left ? ' · ' + span(v().left!) : ''}{v().hull < 100 ? ' · Hull ' + v().hull + '%' : ''}</span></p>}
            </For>
            <button onClick={() => props.run({to:'story', page:'Task force'})}>Review postings →</button>
          </Show>
        </details>
        <details class="op-watch">
          <summary>{hangar().name} wing · {hangar().ready} ready · {hangar().away} away</summary>
          <p><b>{hangar().returning} recovering · {hangar().lost} vacant</b><span>{hangar().spares} spare · {hangar().building} building</span></p>
          <h3>Parts for one {hangar().name}</h3>
          <For each={hangar().parts} keyed={false}>
            {(p) => <p><b>{p().name}</b><span>{p().have} / {p().need}{p().building ? ' · ' + p().building + ' ordered' : ''}</span></p>}
          </For>
          <button onClick={() => props.run({to:'industry', tab:'Fabrication'})}>Materials &amp; assembly →</button>
        </details>
        <section class="op-ship">
          <h3>Aurora</h3>
          <dl>
            <div>
              <dt>Propellant</dt>
              <dd>
                {kg(props.fuel)}
                <Show when={stock().arrivalFuel !== undefined}>
                  <em> · {percent(stock().arrivalFuel! / TANK_CAPACITY)} on arrival</em>
                </Show>
              </dd>
            </div>
            <div class="op-meter">
              <i style={{ width: percent(props.fuel / TANK_CAPACITY) }} />
            </div>
            <div>
              <dt>Bunkers</dt>
              <dd>
                {kg(stock().aboard)}
                <em>
                  {' '}
                  · {kg(stock().free)} free{stock().inbound ? ' · ' + kg(stock().inbound) + ' inbound' : ''}
                </em>
              </dd>
            </div>
            <div class="op-meter">
              <For each={materialIds}>
                {(id) => (
                  <i
                    title={materials[id].name + ' · ' + kg(props.industry.stores[id])}
                    style={{
                      width: (props.industry.stores[id] / stock().capacity) * 100 + '%',
                      background: materials[id].color,
                    }}
                  />
                )}
              </For>
              <i class="op-inbound" style={{ width: (stock().inbound / stock().capacity) * 100 + '%' }} />
            </div>
            <div>
              <dt>Craft ready</dt>
              <dd>
                {stock().scouts}/{props.industry.craft.scout} scouts
                <em>
                  {' '}
                  · {stock().harvesters}/{props.industry.craft.harvester} harvesters
                </em>
              </dd>
            </div>
            <div>
              <dt>Racks ready</dt>
              <dd>
                {kit().Missiles} missiles<em> · {kit().Torpedoes} torpedoes</em>
              </dd>
            </div>
          </dl>
          <div class="tb-does">
            <button onClick={() => props.stores()}>
              <Glyph name="industry" size={15} /> Stores
            </button>
            <Show when={props.decks}>
              <button onClick={() => props.decks?.()}>
                <Glyph name="layers" size={15} /> Decks
              </button>
            </Show>
            <Show when={props.flightDeck}>
              <button onClick={() => props.flightDeck?.()}>
                <Glyph name="ship" size={15} /> Flight deck
              </button>
            </Show>
          </div>
        </section>
      </div>
    </section>
  );
}
