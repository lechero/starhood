import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { designFor, designs, facilitiesFor, facilityKey, stationOf } from '~/engine/facilities';
import { stopName } from '~/engine/outposts/route';
import type { ShipSession } from '~/engine/ship-session';
import { AU_KM } from '~/lib/astro/constants';
import { callSign, petrels, type Fleet, type Petrel } from '~/lib/flight/ship-dispatch';
import { account, shiftMs } from '~/lib/flight/ship-economy';
import { buyIssue, loadable, materialAt, partIssue, sellIssue } from '~/lib/flight/ship-estate';
import { idle, podKg, suppliers, type TradeRoute } from '~/lib/flight/ship-freight';
import {
  haulBoard,
  haulCraft,
  haulFix,
  haulIssue,
  planHaul,
  worldOf,
  type Haul,
  type HaulCraft,
  type HaulOffer,
  type HaulOrder,
  type HaulTerms,
} from '~/lib/flight/ship-hauls';
import {
  binOf,
  buyPrice,
  CONTROL,
  dividendOf,
  holdingAt,
  inControl,
  incomeOf,
  maxStationTier,
  oreOf,
  oreRate,
  partBill,
  parts,
  sellPrice,
  stationParts,
  takingsOf,
  worthOf,
  type StationPart,
} from '~/lib/flight/ship-holdings';
import {
  beltFields,
  capacity,
  craftSpecs,
  fieldKinds,
  fieldPosition,
  fieldStatus,
  gatherFix,
  gatherIssue,
  inbound,
  materialIds,
  materials,
  quoteGathering,
  ready,
  siteHaul,
  siteLeft,
  siteProven,
  stored,
  type Craft,
  type GatherOrder,
  type Material,
} from '~/lib/flight/ship-industry';
import { assignment, jobRoute, jobTitle } from '~/lib/flight/ship-jobs';
import type { Mining } from '~/lib/flight/ship-mining';
import { localSites, siteOf, type LocalSite } from '~/lib/flight/ship-sites';
import { EconomyView, type EconomyDesk } from './EconomyView';
import { RateSelect } from './FlightTime';
import { countdown, cr } from './FreightPanel';
import { Meter, statusNames, stretch, Swatch, type IndustryTab } from './IndustryBoard';
import { ManagePlot } from './ManagePlot';
import './manage.css';

export const manageTabs = ['Ledger', 'Production', 'Resources', 'Cargo jobs', 'Stations'] as const;
export type ManageTab = (typeof manageTabs)[number];
export type ManageStart = { tab?: ManageTab; station?: string; site?: string };
// What the board has in hand, for the chart that draws it: the view it is
// on, the station picked and the two ends of the posting on the table.
export type ManagePick = { tab: ManageTab; station?: string; route?: { from?: string; to: string } };
export type ManageDesk = {
  status: ReturnType<ShipSession['snapshot']>;
  fleet: Fleet;
  mining: Mining;
  start?: ManageStart;
  // Docked in the deck beside the chart, not a dialog over it.
  docked?: boolean;
  // What stands at the head of a docked board: the switch between the boards.
  lead?: JSX.Element;
  // The deck's chart shows the stations of this world, so the board draws no plot of its own for them.
  charted?: boolean;
  onPick?: (pick: ManagePick) => void;
  // Put the stations of this world on the deck's chart.
  showChart?: () => void;
  // The chart of this world's sites, when it can be opened.
  sites?: () => void;
  // Why no craft can launch, and why no Petrel can.
  launchHold?: string;
  shuttleHold?: string;
  collect: (order: GatherOrder) => boolean;
  keep: (run: number, on: boolean) => boolean;
  haul: (order: HaulOrder) => boolean;
  drop: (id: string) => boolean;
  trade: (station: string, points: number) => boolean;
  build: (station: string, part: StationPart) => boolean;
  load: (station: string) => boolean;
  // A Petrel's part of the mission in hand.
  send: (id: Petrel, route: TradeRoute) => boolean;
  rig: () => void;
  jobs: () => void;
  industry: (tab: IndustryTab, field?: number) => void;
  // Her bays and what they work with. The flight's own clock comes with the status.
  works: Omit<EconomyDesk, 'industry' | 'epoch' | 'elapsed'>;
  setRate: (rate: number) => void;
  toggleClock: () => void;
  close: () => void;
};
// The posting on the table, and the craft picked for it.
type Draft = { id: string; crew: string[] };
type View = { desk: ManageDesk; world: string; now: number; say: (text: string) => void };

const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';
const title = (id: string) => (id === 'moon' ? 'the Moon' : id[0].toUpperCase() + id.slice(1));
const lower = (id: Material) => materials[id].name.toLowerCase();
const place = (key?: string) => (key ? stationOf(key)!.name : 'Aurora');
const leg = (t: HaulTerms) => place(t.from) + ' → ' + place(t.to);

// ── Resources ───────────────────────────────────────────────────────────
function SiteCard(props: View & { site: LocalSite; keep: boolean; picked: boolean; pick: () => void }) {
  const industry = () => props.desk.status.industry;
  const elapsed = () => props.desk.status.voyage.elapsed;
  const proven = () => siteProven(industry(), props.site);
  const craft = (): Craft => (proven() ? 'harvester' : 'scout');
  const issue = () => props.desk.launchHold ?? gatherIssue(industry(), props.site, craft(), elapsed());
  const quote = () => quoteGathering(industry(), props.site, craft());
  const working = () => industry().local.runs.filter((run) => run.site === props.site.id).length;
  function send() {
    const kind = craft();
    const ok = props.desk.collect({ craft: kind, site: props.site.id, repeat: kind === 'harvester' && props.keep });
    props.say(
      ok
        ? craftSpecs[kind].name + ' away to ' + props.site.name + '.'
        : 'Unable to launch. ' + (issue() ?? 'Check the flight deck.'),
    );
  }
  return (
    <article class="mg-ground" data-picked={props.picked} data-proven={proven()} onClick={() => props.pick()}>
      <div class="ib-pair">
        <strong>
          <Swatch material={props.site.material} /> {props.site.name}
        </strong>
        <span>{proven() ? materials[props.site.material].name : 'Not surveyed'}</span>
      </div>
      <p>{props.site.note}</p>
      <Show when={proven()}>
        <Meter
          value={siteLeft(industry(), props.site, elapsed())}
          of={props.site.reserve}
          tone={materials[props.site.material].color}
        />
      </Show>
      <div class="ib-pair">
        <span>
          <Show when={proven()} fallback={'A scout has it proven in ' + stretch(quote().leg + quote().work)}>
            {kg(siteHaul(industry(), props.site, elapsed()))} a run · {stretch(quote().total)}
            <br />
            {kg(siteLeft(industry(), props.site, elapsed()))} there · +{props.site.renew} a day
          </Show>
        </span>
        <button class="ib-primary" disabled={!!issue()} onClick={send}>
          <Glyph name={craft() === 'scout' ? 'radar' : 'rocket'} size={14} />
          {craft() === 'scout' ? 'Send scout' : 'Send harvester'}
        </button>
      </div>
      <Show
        when={working()}
        fallback={
          <Show when={issue()}>
            <em class="ib-why">{issue()}</em>
          </Show>
        }
      >
        <em class="mg-busy">{working() === 1 ? 'One craft on it' : working() + ' craft on it'}</em>
      </Show>
    </article>
  );
}

function Bunkers(props: { desk: ManageDesk }) {
  const industry = () => props.desk.status.industry;
  return (
    <section>
      <h4>
        Bunkers
        <span>
          {kg(stored(industry()))} of {kg(capacity(industry()))}
          <Show when={inbound(industry())}> · {kg(inbound(industry()))} inbound</Show>
        </span>
      </h4>
      <div class="mg-stock">
        <For each={materialIds}>
          {(id) => (
            <div>
              <Swatch material={id} /> {materials[id].name}
              <b>{kg(industry().stores[id])}</b>
            </div>
          )}
        </For>
      </div>
      <button class="mg-link" onClick={() => props.desk.industry('Fabrication')}>
        Put it to work in the fabricator bays <Glyph name="right" size={14} />
      </button>
    </section>
  );
}

/** Craft out from here, or still on their way home from the last world. */
function CraftAway(props: { desk: ManageDesk }) {
  const local = () => props.desk.status.industry.local.runs;
  return (
    <Show when={local().length}>
      <section>
        <h4>Craft away</h4>
        <For each={local()} keyed={false}>
          {(run, index) => {
            const fix = () => gatherFix(run(), props.desk.status.voyage.elapsed);
            const site = () => siteOf(run().site)!;
            return (
              <div class="ib-sortie" data-craft={run().craft}>
                <div class="ib-pair">
                  <strong>
                    {craftSpecs[run().craft].name} · {site().name}
                  </strong>
                  <span>
                    {fix().phase === 'working'
                      ? run().craft === 'scout'
                        ? 'Surveying'
                        : 'Loading'
                      : fix().phase === 'outbound'
                        ? 'Outbound'
                        : 'Homing'}
                  </span>
                </div>
                <Meter value={fix().total - fix().home} of={fix().total} />
                <div class="ib-pair">
                  <span>
                    Home in {stretch(fix().home)}
                    <Show when={run().kg}>
                      {' '}
                      · {kg(run().kg!)} {lower(site().material)}
                    </Show>
                  </span>
                  <Show when={run().craft === 'harvester' && site().world === props.desk.status.here}>
                    <button
                      aria-pressed={run().repeat ? 'true' : 'false'}
                      title="Go out again on the same run until Aurora leaves or the site is worked out"
                      onClick={() => props.desk.keep(index, !run().repeat)}
                    >
                      <Glyph name="clockwise" size={13} /> Standing order
                    </button>
                  </Show>
                </div>
              </div>
            );
          }}
        </For>
      </section>
    </Show>
  );
}

function BeltFields(props: { desk: ManageDesk }) {
  const voyage = () => props.desk.status.voyage;
  const fields = createMemo(() => beltFields(voyage().epoch));
  const near = createMemo(() => {
    const [x, y, z] = voyage().position;
    return fields()
      .map((field) => {
        const [a, b, c] = fieldPosition(field, voyage().epoch, voyage().elapsed);
        return { field, km: Math.hypot(a - x, b - y, c - z), status: fieldStatus(props.desk.status.industry, field) };
      })
      .filter((row) => row.status !== 'barren' && row.status !== 'spent')
      .sort((a, b) => a.km - b.km)
      .slice(0, 3);
  });
  return (
    <section class="ib-fields">
      <h4>Nearest belt fields</h4>
      <For each={near()} keyed={false}>
        {(row) => (
          <button data-status={row().status} onClick={() => props.desk.industry('Prospecting', row().field.index)}>
            <i class="ib-gem" style={{ '--tone': fieldKinds[row().field.kind].color }} />
            <strong>{row().field.name}</strong>
            <span>{statusNames[row().status]}</span>
            <em>{(row().km / AU_KM).toFixed(2)} AU</em>
          </button>
        )}
      </For>
    </section>
  );
}

function Resources(props: View & { site?: string; pickSite: (id: string) => void }) {
  const [keep, setKeep] = createSignal(true);
  const industry = () => props.desk.status.industry;
  const mine = () => props.desk.status.mine;
  // Her own stations with ore to give, or a line that will have some.
  const stores = createMemo(() =>
    Object.entries(props.desk.fleet.exchange.holdings)
      .filter(([key, h]) => stationOf(key)?.id === props.world && inControl(h) && (h.stock > 0 || h.tiers.plant > 0))
      .map(([key, holding]) => ({ key, holding })),
  );
  return (
    <>
      <section>
        <h4>
          Sites
          <span>
            {ready(industry(), 'harvester')}/{industry().craft.harvester} harvesters · {ready(industry(), 'scout')}/
            {industry().craft.scout} scouts aboard
          </span>
        </h4>
        <For each={localSites(props.world)}>
          {(site) => (
            <SiteCard
              {...props}
              site={site}
              keep={keep()}
              picked={props.site === site.id}
              pick={() => props.pickSite(site.id)}
            />
          )}
        </For>
        <label class="ib-check">
          <input type="checkbox" checked={keep()} onChange={(event) => setKeep(event.currentTarget.checked)} />
          Keep harvesters running while Aurora is here
        </label>
      </section>
      <CraftAway desk={props.desk} />
      <Show when={mine()}>
        {(rig) => (
          <section>
            <h4>
              Mining rig<span>{rig().active ? 'Running' : 'Idle'}</span>
            </h4>
            <Meter value={rig().stored} of={rig().capacity} />
            <div class="ib-pair">
              <span>
                {kg(rig().stored)} of {rig().site.ore.toLowerCase()} in the bin
              </span>
              <button onClick={() => props.desk.rig()}>Manage rig</button>
            </div>
          </section>
        )}
      </Show>
      <Show when={stores().length}>
        <section>
          <h4>Station stores</h4>
          <For each={stores()} keyed={false}>
            {(row) => <Store desk={props.desk} say={props.say} station={row().key} name={stationOf(row().key)!.name} />}
          </For>
        </section>
      </Show>
      <Bunkers desk={props.desk} />
      <BeltFields desk={props.desk} />
    </>
  );
}

function Store(props: { desk: ManageDesk; say: (text: string) => void; station: string; name: string }) {
  const h = () => holdingAt(props.desk.fleet.exchange.holdings, props.station);
  const ore = () => oreOf(props.station);
  const take = () => loadable({ fleet: props.desk.fleet, industry: props.desk.status.industry }, props.station);
  return (
    <div class="ib-stock">
      <div class="ib-pair">
        <strong>
          <Swatch material={ore()} /> {props.name}
        </strong>
        <span>
          {kg(h().stock)} of {kg(binOf(h()))} · +{oreRate(props.station, h().tiers.plant)} kg a shift
        </span>
      </div>
      <Meter value={h().stock} of={binOf(h())} tone={materials[ore()].color} />
      <button
        disabled={!take()}
        onClick={() => {
          const load = take(),
            text = kg(load) + ' ' + lower(ore()) + ' loaded into the bunkers.';
          props.say(props.desk.load(props.station) ? text : 'Unable to load.');
        }}
      >
        {take() ? 'Load ' + kg(take()) + ' aboard' : h().stock ? 'Bunkers full' : 'Nothing put by yet'}
      </button>
    </div>
  );
}

// ── Cargo jobs ──────────────────────────────────────────────────────────
function HaulRow(props: { desk: ManageDesk; run: Haul; now: number; say: (text: string) => void }) {
  const fix = () => haulFix(props.run, props.now);
  const crew = () =>
    haulCraft(props.desk.fleet, worldOf(props.run.id))
      .filter((c) => props.run.crew.includes(c.id))
      .map((c) => c.name)
      .join(', ');
  return (
    <div class="ib-sortie">
      <div class="ib-pair">
        <strong>
          {kg(props.run.terms.pods * podKg)} {props.run.terms.goods.toLowerCase()}
        </strong>
        <span>{cr(props.run.terms.pay - props.run.fee)}</span>
      </div>
      <div class="ib-pair">
        <span>{leg(props.run.terms)}</span>
        <span>
          {fix().phase} · {countdown(fix().left)}
        </span>
      </div>
      <Meter value={fix().progress} of={1} />
      <div class="ib-pair">
        <span>{crew()}</span>
        <button
          onClick={() => {
            const material = props.run.terms.material;
            props.say(
              props.desk.drop(props.run.id)
                ? 'Job called off. ' + (material ? 'The material is back in the bunkers.' : 'The craft are free.')
                : 'Unable to call it off. The bunkers have no room for the material.',
            );
          }}
        >
          Call off
        </button>
      </div>
    </div>
  );
}

function Postings(
  props: View & { craft: HaulCraft[]; draft?: Draft; choose: (draft?: Draft) => void; offers: HaulOffer[] },
) {
  const crew = () => props.draft?.crew ?? [];
  const why = (c: HaulCraft) => c.busy ?? (c.kind === 'petrel' ? props.desk.shuttleHold : undefined);
  const chosen = () => props.craft.filter((c) => crew().includes(c.id) && !why(c));
  function show(id: string) {
    if (props.draft?.id === id) return props.choose();
    // Start with one craft of her own. The rest are there to add.
    const free = props.craft.filter((c) => !why(c));
    const first = free.find((c) => c.kind !== 'charter') ?? free[0];
    props.choose({ id, crew: first ? [first.id] : [] });
  }
  const toggle = (posting: string, id: string) =>
    props.choose({ id: posting, crew: crew().includes(id) ? crew().filter((c) => c !== id) : [...crew(), id] });
  return (
    <section>
      <h4>
        Postings<span>Moves between stations here</span>
      </h4>
      <For each={props.offers} keyed={false}>
        {(offer) => {
          const terms = () => offer().terms;
          const open = () => props.draft?.id === offer().id;
          const plan = () => planHaul(terms(), chosen());
          const issue = () =>
            haulIssue(
              { fleet: props.desk.fleet, industry: props.desk.status.industry },
              { offer: offer(), crew: chosen().map((c) => c.id) },
            );
          return (
            <article class="mg-post" data-open={open()}>
              <button class="mg-row" aria-expanded={open() ? 'true' : 'false'} onClick={() => show(offer().id)}>
                <span>
                  <strong>
                    <Show when={terms().material}>{(material) => <Swatch material={material()} />}</Show>
                    {kg(terms().pods * podKg)} {terms().goods.toLowerCase()}
                  </strong>
                  <small>
                    {terms().material ? 'Wanted by ' + place(terms().to) + ' · from your bunkers' : leg(terms())}
                  </small>
                </span>
                <b>{cr(terms().pay)}</b>
                <Glyph name="down" size={14} />
              </button>
              <Show when={open()}>
                <div class="mg-crew" role="group" aria-label="Craft for this job">
                  <For each={props.craft} keyed={false}>
                    {(c) => (
                      <button
                        aria-pressed={!why(c()) && crew().includes(c().id) ? 'true' : 'false'}
                        disabled={!!why(c())}
                        title={why(c())}
                        onClick={() => toggle(offer().id, c().id)}
                      >
                        <Glyph name={c().kind === 'petrel' ? 'rocket' : 'ship'} size={14} />
                        <span>
                          {c().name}
                          <small>
                            {c().busy ??
                              kg(c().pods * podKg) + ' a trip' + (c().cut ? ', ' + 100 * c().cut + '% fee' : '')}
                          </small>
                        </span>
                      </button>
                    )}
                  </For>
                </div>
                <Show when={props.desk.shuttleHold}>
                  <em class="ib-why">Petrels held. {props.desk.shuttleHold}</em>
                </Show>
                <div class="ib-pair">
                  <span>
                    <Show when={plan()} fallback="Choose the craft for this job">
                      {(p) => (
                        <>
                          {p().trips.reduce((a, b) => a + b, 0)}{' '}
                          {p().trips.reduce((a, b) => a + b, 0) === 1 ? 'trip' : 'trips'} · {countdown(p().seconds)} ·{' '}
                          {cr(p().net)} to you
                        </>
                      )}
                    </Show>
                  </span>
                  <button
                    class="ib-primary"
                    disabled={!!issue()}
                    onClick={() => {
                      const names = chosen().map((c) => c.name);
                      const ok = props.desk.haul({ offer: offer(), crew: chosen().map((c) => c.id) });
                      if (ok) props.choose();
                      props.say(
                        ok
                          ? names.join(', ') + ' away on the job.'
                          : 'Unable to dispatch. ' + (issue() ?? 'Try again.'),
                      );
                    }}
                  >
                    <Glyph name="rocket" size={14} /> Dispatch
                  </button>
                </div>
                <Show when={plan() && issue()}>
                  <em class="ib-why">{issue()}</em>
                </Show>
              </Show>
            </article>
          );
        }}
      </For>
    </section>
  );
}

/** The mission from the station job board, if a Petrel can take its next
 * step from here. */
function MissionRow(props: View) {
  const mission = createMemo(() => assignment(props.desk.status.jobs));
  const route = createMemo(() => {
    const step = mission()?.next;
    if (!step || step.kind === 'dock' || step.kind === 'mine' || step.world !== props.world) return;
    return jobRoute(step, mission()!.amount, props.desk.fleet);
  });
  // The Petrel already flying this step. One load needs no second.
  const flying = () => {
    const step = mission()?.next;
    if (!step || step.kind === 'dock' || step.kind === 'mine') return;
    return petrels.find((id) => {
      const out = props.desk.fleet.shuttles[id].route;
      if (out?.source !== step.source) return false;
      return step.kind === 'collect' ? out.mode === 'collect' : out.mode !== 'collect' && out.port === step.port;
    });
  };
  return (
    <section>
      <h4>Station mission</h4>
      <Show when={mission()} fallback={<p>Longer work for Aurora and her Petrels is on the station job board.</p>}>
        {(job) => (
          <>
            <div class="ib-pair">
              <strong>{jobTitle(job())}</strong>
              <span>{cr(job().reward)}</span>
            </div>
            <Show when={route()}>
              {(run) => (
                <div class="mg-crew" role="group" aria-label="Petrel for this mission">
                  <For each={petrels}>
                    {(id) => {
                      const free = () => idle(props.desk.fleet.shuttles[id]) && flying() === undefined;
                      return (
                        <button
                          disabled={!!props.desk.shuttleHold || !free()}
                          title={props.desk.shuttleHold}
                          onClick={() => {
                            const to = stopName(run().source);
                            props.say(
                              props.desk.send(id, run())
                                ? callSign(id) + ' away to ' + to + '.'
                                : 'Unable to dispatch. Check the flight deck.',
                            );
                          }}
                        >
                          <Glyph name="rocket" size={14} />
                          <span>
                            {callSign(id)}
                            <small>
                              {free()
                                ? kg(run().pods * podKg) + ' ' + suppliers[run().source].goods.toLowerCase()
                                : flying() === id
                                  ? 'On this mission'
                                  : flying() === undefined
                                    ? 'Busy'
                                    : 'Not needed'}
                            </small>
                          </span>
                        </button>
                      );
                    }}
                  </For>
                </div>
              )}
            </Show>
          </>
        )}
      </Show>
      <button class="mg-link" onClick={() => props.desk.jobs()}>
        {mission() ? (mission()!.next ? 'View current mission' : 'Claim reward') : 'Station job board'}{' '}
        <Glyph name="right" size={14} />
      </button>
    </section>
  );
}

function CargoJobs(props: View & { offers: HaulOffer[]; draft?: Draft; choose: (draft?: Draft) => void }) {
  const craft = createMemo(() => haulCraft(props.desk.fleet, props.world));
  const runs = () => props.desk.fleet.haulage.runs;
  const near = () => runs().filter((run) => worldOf(run.id) === props.world);
  const far = () => runs().filter((run) => worldOf(run.id) !== props.world);
  return (
    <>
      <section>
        <h4>
          Craft<span>{craft().filter((c) => !c.busy).length} free</span>
        </h4>
        <div class="mg-roll">
          <For each={craft()} keyed={false}>
            {(c) => (
              <div data-busy={!!c().busy}>
                <strong>{c().name}</strong>
                <span>
                  {c().run ? 'Home in ' + countdown(haulFix(c().run!, props.now).left) : (c().busy ?? 'Free')}
                </span>
              </div>
            )}
          </For>
        </div>
        <Show when={!craft().some((c) => c.kind === 'lighter')}>
          <p>Build a lighter bay at a station you control and its lighters fly these jobs with no charter fee.</p>
        </Show>
      </section>
      <Show when={near().length}>
        <section>
          <h4>
            Under way<span>{near().length}</span>
          </h4>
          <For each={near()} keyed={false}>
            {(run) => <HaulRow desk={props.desk} run={run()} now={props.now} say={props.say} />}
          </For>
        </section>
      </Show>
      <Postings {...props} craft={craft()} />
      <MissionRow {...props} />
      <FarHauls desk={props.desk} runs={far()} now={props.now} say={props.say} />
    </>
  );
}
function FarHauls(props: { desk: ManageDesk; runs: Haul[]; now: number; say: (text: string) => void }) {
  return (
    <Show when={props.runs.length}>
      <section>
        <h4>Jobs at other worlds</h4>
        <For each={props.runs} keyed={false}>
          {(run) => <HaulRow desk={props.desk} run={run()} now={props.now} say={props.say} />}
        </For>
      </section>
    </Show>
  );
}

// ── Stations ────────────────────────────────────────────────────────────
const standing = (share: number) =>
  !share ? 'Not held' : share === 100 ? 'Sole owner' : share >= CONTROL ? 'In control' : 'Partner';

function StationDetail(props: View & { station: string }) {
  const fleet = () => props.desk.fleet;
  const h = createMemo(() => holdingAt(fleet().exchange.holdings, props.station));
  const port = () => stationOf(props.station)!;
  const books = () => ({ fleet: fleet(), industry: props.desk.status.industry });
  // The last tenth may be smaller. Never offer a share that is not there.
  const lots = createMemo(() => {
    const left = 100 - h().share;
    const offers = [{ points: Math.min(10, left), text: '+' + Math.min(10, left) + '%' }];
    if (h().share < CONTROL) offers.push({ points: CONTROL - h().share, text: 'To ' + CONTROL + '%' });
    if (left > 10) offers.push({ points: left, text: h().share ? 'Buy the rest' : 'Buy outright' });
    return left ? offers : [];
  });
  const [sale, setSale] = createSignal<string>();
  const selling = () => sale() === props.station;
  const sales = () => {
    const some = Math.min(10, h().share);
    return some < h().share ? [some, h().share] : [h().share];
  };
  function buy(points: number) {
    const price = buyPrice(props.station, h(), points),
      why = buyIssue(fleet(), props.desk.mining, props.station, points);
    const ok = props.desk.trade(props.station, points);
    props.say(ok ? points + '% of ' + port().name + ' bought for ' + cr(price) + '.' : 'Unable to buy. ' + (why ?? ''));
  }
  function sell(points: number) {
    const price = sellPrice(props.station, h(), points),
      why = sellIssue(fleet(), props.station, points);
    const ok = props.desk.trade(props.station, -points);
    if (ok) setSale(undefined);
    props.say(ok ? points + '% of ' + port().name + ' sold for ' + cr(price) + '.' : 'Unable to sell. ' + (why ?? ''));
  }
  return (
    <section class="mg-station-detail">
      <small>
        {designs[designFor(port())].name} · worth {cr(worthOf(props.station, h()))}
      </small>
      <h3>
        {port().name}
        <span data-held={h().share > 0}>{standing(h().share)}</span>
      </h3>
      <p>{designs[designFor(port())].role}</p>
      <dl>
        <div>
          <dt>Your share</dt>
          <dd>{h().share}%</dd>
        </div>
        <div>
          <dt>Takings a shift</dt>
          <dd>{cr(takingsOf(props.station, h()))}</dd>
        </div>
        <div>
          <dt>Your part</dt>
          <dd>{cr(dividendOf(props.station, h()))}</dd>
        </div>
      </dl>
      <div class="mg-share" role="img" aria-label={h().share + '% yours. Control at ' + CONTROL + '%.'}>
        <i style={{ width: h().share + '%' }} />
        <b style={{ left: CONTROL + '%' }} />
      </div>
      <Show when={h().share < 100}>
        <div class="mg-lots">
          <For each={lots()} keyed={false}>
            {(lot) => {
              const why = () => buyIssue(fleet(), props.desk.mining, props.station, lot().points);
              return (
                <button disabled={!!why()} title={why()} onClick={() => buy(lot().points)}>
                  {lot().text}
                  <span>{cr(buyPrice(props.station, h(), lot().points))}</span>
                </button>
              );
            }}
          </For>
        </div>
        <Show when={buyIssue(fleet(), props.desk.mining, props.station, lots()[0]?.points ?? 1)}>
          {(why) => <em class="ib-why">{why()}</em>}
        </Show>
      </Show>
      <Show when={h().share > 0}>
        <Show
          when={selling()}
          fallback={
            <button class="mg-link" onClick={() => setSale(props.station)}>
              Sell a share
            </button>
          }
        >
          <div class="mg-lots" data-sale>
            <For each={sales()} keyed={false}>
              {(points) => {
                const why = () => sellIssue(fleet(), props.station, points());
                return (
                  <button disabled={!!why()} title={why()} onClick={() => sell(points())}>
                    {'Sell ' + (points() === h().share ? 'all ' : '') + points() + '%'}
                    <span>+{cr(sellPrice(props.station, h(), points()))}</span>
                  </button>
                );
              }}
            </For>
            <button onClick={() => setSale(undefined)}>Keep it</button>
          </div>
          <em class="ib-why">
            {sellIssue(fleet(), props.station, h().share) ?? 'A buyer gives 85% of what a share is worth.'}
          </em>
        </Show>
      </Show>
      <h4>Upgrades</h4>
      <For each={parts}>
        {(part) => {
          const level = () => h().tiers[part];
          const full = () => level() >= maxStationTier;
          const bill = () => partBill(props.station, h(), part);
          const issue = () => partIssue(books(), props.desk.mining, props.station, part);
          return (
            <article class="mg-part" data-done={full()}>
              <div class="ib-pair">
                <strong>{stationParts[part].name}</strong>
                <span class="mg-pips" role="img" aria-label={'Level ' + level() + ' of ' + maxStationTier}>
                  <For each={[1, 2, 3]}>{(n) => <i data-on={level() >= n} />}</For>
                </span>
              </div>
              <p>
                {stationParts[part].text}
                <Show when={part === 'plant'}>
                  {' '}
                  {title(port().id)[0].toUpperCase() + title(port().id).slice(1)} gives {lower(oreOf(props.station))}.
                </Show>
              </p>
              <Show when={!full()}>
                <div class="ib-cost">
                  <span data-short={account(fleet(), props.desk.mining).balance < bill().credits}>
                    {cr(bill().credits)}
                  </span>
                  <For each={Object.entries(bill().cost) as [Material, number][]} keyed={false}>
                    {(line) => (
                      <span data-short={materialAt(books(), props.station, line()[0]) < line()[1]}>
                        <Swatch material={line()[0]} /> {line()[1]} kg {lower(line()[0])}
                      </span>
                    )}
                  </For>
                </div>
                <div class="ib-pair">
                  <span class="mg-need">{issue()}</span>
                  <button
                    class="ib-primary"
                    disabled={!!issue()}
                    onClick={() => {
                      const next = level() + 1,
                        why = issue();
                      props.say(
                        props.desk.build(props.station, part)
                          ? stationParts[part].name + ' ' + next + ' built at ' + port().name + '.'
                          : 'Unable to build. ' + (why ?? ''),
                      );
                    }}
                  >
                    <Glyph name="plus" size={14} /> Build {level() + 1}
                  </button>
                </div>
              </Show>
            </article>
          );
        }}
      </For>
      <Show when={inControl(h()) && (h().tiers.plant > 0 || h().stock > 0)}>
        <Store desk={props.desk} say={props.say} station={props.station} name="Ore store" />
      </Show>
    </section>
  );
}

function Estate(props: { desk: ManageDesk; world?: string }) {
  const held = createMemo(() =>
    Object.entries(props.desk.fleet.exchange.holdings)
      .filter(([key, h]) => h.share > 0 && stationOf(key)!.id !== props.world)
      .map(([key, holding]) => ({ key, holding })),
  );
  return (
    <Show when={held().length}>
      <section>
        <h4>{props.world ? 'Held elsewhere' : 'Your stations'}</h4>
        <For each={held()} keyed={false}>
          {(row) => (
            <div class="ib-pair mg-held">
              <strong>{stationOf(row().key)!.name}</strong>
              <span>
                {title(stationOf(row().key)!.id)} · {row().holding.share}% · {cr(dividendOf(row().key, row().holding))}{' '}
                a shift
              </span>
            </div>
          )}
        </For>
      </section>
    </Show>
  );
}

function Stations(props: View & { station: string; pickStation: (key: string) => void }) {
  const rows = createMemo(() =>
    facilitiesFor(props.world).map((port) => {
      const key = facilityKey(port);
      return { key, port, holding: holdingAt(props.desk.fleet.exchange.holdings, key) };
    }),
  );
  return (
    <>
      <StationDetail {...props} />
      <section class="ib-fields mg-list">
        <h4>Stations here</h4>
        <For each={rows()} keyed={false}>
          {(row) => (
            <button
              aria-pressed={props.station === row().key ? 'true' : 'false'}
              data-held={row().holding.share > 0}
              onClick={() => props.pickStation(row().key)}
            >
              <strong>{row().port.name}</strong>
              <span>{designs[designFor(row().port)].name}</span>
              <em>{row().holding.share ? row().holding.share + '% yours' : cr(worthOf(row().key, row().holding))}</em>
            </button>
          )}
        </For>
      </section>
      <Estate desk={props.desk} world={props.world} />
    </>
  );
}

// ── Ledger ──────────────────────────────────────────────────────────────
const signed = (n: number) => (n < 0 ? '−' : '+') + cr(Math.abs(n));
function Ledger(props: { desk: ManageDesk; now: number; turn: (tab: ManageTab, station?: string) => void }) {
  const exchange = () => props.desk.fleet.exchange;
  const industry = () => props.desk.status.industry;
  const books = () => account(props.desk.fleet, props.desk.mining);
  const held = createMemo(() =>
    Object.entries(exchange().holdings)
      .filter(([, holding]) => holding.share > 0)
      .map(([key, holding]) => ({
        key,
        holding,
        port: stationOf(key)!,
        pays: dividendOf(key, holding),
        value: Math.round((worthOf(key, holding) * holding.share) / 100),
      }))
      .sort((a, b) => b.pays - a.pays || b.value - a.value),
  );
  const estate = () => held().reduce((sum, row) => sum + row.value, 0);
  const income = () => incomeOf(exchange().holdings);
  const shiftMinutes = shiftMs / 60_000;
  // Where the money came from and went, each against the largest of them.
  const lines = createMemo(() => {
    const { freight, ore, rewards, spent } = books();
    const rows = [
      { name: 'Freight carried', change: freight },
      { name: 'Ore sold', change: ore },
      { name: 'Contracts, jobs and dividends', change: rewards },
      { name: 'Spent', change: -spent },
    ];
    const most = Math.max(1, ...rows.map((row) => Math.abs(row.change)));
    return rows.map((row) => ({ ...row, part: Math.abs(row.change) / most }));
  });
  const work = createMemo(() => [
    { name: 'Collection runs', count: industry().local.runs.length, tab: 'Resources' as const },
    { name: 'Cargo jobs', count: props.desk.fleet.haulage.runs.length, tab: 'Cargo jobs' as const },
    { name: 'Belt sorties', count: industry().sorties.length },
    { name: 'Bays working', count: industry().bays.filter(Boolean).length, tab: 'Production' as const },
  ]);
  return (
    <>
      <section class="mg-worth">
        <small>Net worth</small>
        <strong>{cr(books().balance + estate())}</strong>
        <dl>
          <div>
            <dt>Account</dt>
            <dd>{cr(books().balance)}</dd>
          </div>
          <div>
            <dt>Stations</dt>
            <dd>{cr(estate())}</dd>
          </div>
          <div>
            <dt>Dividends</dt>
            <dd>
              {signed(income())} <em>every {shiftMinutes} min</em>
            </dd>
          </div>
        </dl>
      </section>
      <section>
        <h4>
          The account <span>{cr(books().balance)}</span>
        </h4>
        <For each={lines()} keyed={false}>
          {(row) => (
            <div class="mg-flow" data-out={row().change < 0}>
              <span>{row().name}</span>
              <b>{row().change ? signed(row().change) : cr(0)}</b>
              <i>
                <u style={{ width: (100 * row().part).toFixed(1) + '%' }} />
              </i>
            </div>
          )}
        </For>
      </section>
      <section>
        <h4>
          Holdings <span>{held().length ? held().length + ' · ' + cr(income()) + ' a shift' : 'None yet'}</span>
        </h4>
        <Show
          when={held().length}
          fallback={
            <>
              <p>
                A share of a station pays a dividend every shift, wherever Aurora is. {CONTROL}% gives you control of
                it, and its yard gangs.
              </p>
              <button class="mg-link" onClick={() => props.turn('Stations')}>
                <Glyph name="station" size={14} /> See the stations here
              </button>
            </>
          }
        >
          <For each={held()} keyed={false}>
            {(row) => (
              <button
                class="mg-holding"
                data-control={inControl(row().holding)}
                disabled={row().port.id !== props.desk.status.here}
                title={
                  row().port.id === props.desk.status.here
                    ? 'Open ' + row().port.name
                    : 'Aurora is not at ' + title(row().port.id)
                }
                onClick={() => props.turn('Stations', row().key)}
              >
                <span>
                  <strong>{row().port.name}</strong>
                  <small>
                    {title(row().port.id)} · {inControl(row().holding) ? 'In control' : 'Partner'}
                  </small>
                </span>
                <span class="mg-share">
                  <i style={{ width: row().holding.share + '%' }} />
                  <b style={{ left: CONTROL + '%' }} />
                </span>
                <em>{row().holding.share}%</em>
                <b>{signed(row().pays)}</b>
              </button>
            )}
          </For>
        </Show>
      </section>
      <section>
        <h4>At work</h4>
        <div class="mg-work">
          <For each={work()} keyed={false}>
            {(row) => (
              <button
                disabled={!row().tab}
                data-busy={row().count > 0}
                onClick={() => row().tab && props.turn(row().tab!)}
              >
                <b>{row().count}</b>
                <span>{row().name}</span>
              </button>
            )}
          </For>
        </div>
        <button class="mg-link" onClick={() => props.desk.industry('Prospecting')}>
          <Glyph name="industry" size={14} /> Open the industry board
        </button>
      </section>
      <section>
        <h4>
          Day book <span>Last {Math.min(exchange().history.length, 8) || 'entries'}</span>
        </h4>
        <Show when={exchange().history.length} fallback={<p>Nothing has gone through the account yet.</p>}>
          <ul class="mg-book">
            <For each={exchange().history.slice(0, 8)} keyed={false}>
              {(entry) => (
                <li data-out={entry().change < 0}>
                  <code>{entry().kind}</code>
                  <span>{entry().text}</span>
                  <b>{signed(entry().change)}</b>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>
    </>
  );
}

// ── The board ───────────────────────────────────────────────────────────
export function ManageBoard(props: ManageDesk) {
  let dialog: HTMLDialogElement | undefined;
  let content!: HTMLDivElement;
  const [tab, go] = createSignal<ManageTab>(() => props.start?.tab ?? (props.docked ? 'Ledger' : 'Resources'));
  const [picked, pick] = createSignal<string | undefined>(() => props.start?.station);
  const [site, pickSite] = createSignal<string | undefined>(() => props.start?.site);
  const [draft, setDraft] = createSignal<Draft>();
  const [now, setNow] = createSignal(Date.now());
  const [notice, setNotice] = createSignal('');
  let fade: ReturnType<typeof setTimeout> | undefined;
  const say = (text: string) => {
    clearTimeout(fade);
    setNotice(text);
    if (text) fade = setTimeout(() => setNotice(''), 8000);
  };
  const here = () => props.status.here;
  const industry = () => props.status.industry;
  const exchange = () => props.fleet.exchange;
  // Her own berth to begin with. She has most business there.
  const station = () => {
    const key = picked();
    if (key && stationOf(key)?.id === here()) return key;
    const berth = props.status.berth;
    return facilityKey(berth && berth.id === here() ? berth : facilitiesFor(here()!)[0]);
  };
  const offers = createMemo(() => (here() ? haulBoard(here()!, props.fleet.haulage, exchange().shift) : []));
  const route = () => {
    const open = tab() === 'Cargo jobs' && offers().find((offer) => offer.id === draft()?.id);
    return open ? { from: open.terms.from, to: open.terms.to } : undefined;
  };
  const income = () => incomeOf(exchange().holdings);
  // A dialog covers the chart and draws its own. Docked, the deck's chart
  // has the stations. The sites are on no chart, so their view keeps the plot.
  const plotted = () => !props.docked || (tab() !== 'Ledger' && (tab() === 'Resources' || !props.charted));
  const jobsOut = () => props.fleet.haulage.runs.length;
  const works = (): EconomyDesk => ({
    ...props.works,
    industry: industry(),
    epoch: props.status.voyage.epoch,
    elapsed: props.status.voyage.elapsed,
  });
  const clock = () => ({
    held: props.status.paused,
    moored: props.status.phase === 'parked' || props.status.phase === 'arrived',
  });
  function turn(name: ManageTab) {
    go(name);
    say('');
    content.scrollTop = 0;
  }
  onSettled(() => {
    dialog?.showModal();
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(tick);
      clearTimeout(fade);
    };
  });
  // The chart beside a docked board draws what the board has in hand.
  createEffect(
    () => ({
      report: props.onPick,
      tab: tab(),
      station: here() && tab() === 'Stations' ? station() : undefined,
      route: route(),
    }),
    ({ report, ...pick }) => {
      report?.(pick);
    },
  );
  function openStation(next: ManageTab, key?: string) {
    if (key) pick(key);
    turn(next);
  }
  // What the board says while no order has just been answered.
  const footnote = () => {
    switch (tab()) {
      case 'Ledger':
        return 'Dividends are paid every shift, wherever Aurora is. Everything else is earned from an orbit.';
      case 'Production':
        return clock().held && industry().bays.some(Boolean)
          ? 'Clock held. The bays wait until it runs.'
          : 'The bays keep the voyage clock, and work for as long as their circuit is live.';
      case 'Resources':
        return clock().held && industry().local.runs.length
          ? 'Clock held. Craft wait until it runs.'
          : 'Collection keeps the voyage clock. Run it fast and craft come home sooner.';
      case 'Cargo jobs':
        return 'Cargo jobs keep the market clock. Give each its own craft and run several at once.';
      default:
        return (
          CONTROL + '% gives you control and the yard gangs. The last level of an upgrade needs sole ownership.'
        );
    }
  };
  const body = () => (
    <>
      <header>
        <div>
          <small>{here() ? 'In orbit of ' + title(here()!) : 'Under way'}</small>
          <h2 id="mg-title">{props.docked ? 'Economy' : 'Manage'}</h2>
        </div>
        <div class="ib-gauges">
          <div>
            <small>Account</small>
            {cr(account(props.fleet, props.mining).balance)}
          </div>
          <div>
            <small>Dividends</small>
            {cr(income())}{' '}
            <span>/ in {countdown(Math.max(0, Math.ceil(((exchange().nextMs ?? now()) - now()) / 1000)))}</span>
          </div>
          <div>
            <small>Bunkers</small>
            {kg(stored(industry()))} <span>/ {kg(capacity(industry()))}</span>
          </div>
        </div>
        <button aria-label="Close manage" onClick={() => (dialog ? dialog.close() : props.close())}>
          <Glyph name="close" />
        </button>
      </header>
      <nav aria-label="Manage">
        <For each={manageTabs}>
          {(name) => (
            <button aria-pressed={tab() === name ? 'true' : 'false'} onClick={() => turn(name)}>
              {name}
              <Show when={name === 'Resources' && industry().local.runs.length > 0}>
                {' '}
                · {industry().local.runs.length}
              </Show>
              <Show when={name === 'Cargo jobs' && jobsOut() > 0}> · {jobsOut()}</Show>
            </button>
          )}
        </For>
        <div class="ib-clock" data-held={clock().held}>
          <span>{clock().held ? 'Clock held' : 'Clock running'}</span>
          <RateSelect value={props.status.rate} change={props.setRate} />
          <Show when={clock().moored}>
            <button onClick={() => props.toggleClock()}>{clock().held ? 'Run' : 'Hold'}</button>
          </Show>
        </div>
      </nav>
      <div class="ib-content" ref={(el) => (content = el)}>
        <Show when={tab() === 'Production'}>
          <EconomyView desk={works()} say={say} open={(tab) => props.industry(tab)} />
        </Show>
        <Show
          when={tab() !== 'Production' && here()}
          fallback={
            <Show when={tab() !== 'Production'}>
              <div class="ib-side mg-away">
                <section>
                  <h3>No world in reach</h3>
                  <p>
                    Sites, cargo jobs and stations are worked from an orbit. Arrive somewhere and they open here. What
                    you own goes on paying while you fly.
                  </p>
                </section>
                <Show when={tab() === 'Ledger'}>
                  <Ledger desk={props} now={now()} turn={openStation} />
                </Show>
                <Show when={tab() === 'Resources'}>
                  <CraftAway desk={props} />
                  <BeltFields desk={props} />
                  <Bunkers desk={props} />
                </Show>
                <Show when={tab() === 'Cargo jobs'}>
                  <FarHauls desk={props} runs={props.fleet.haulage.runs} now={now()} say={say} />
                </Show>
                <Show when={tab() === 'Stations'}>
                  <Estate desk={props} />
                </Show>
              </div>
            </Show>
          }
        >
          {(world) => (
            <div class="ib-prospect mg-view" data-view={tab()}>
              <Show when={plotted()}>
                <ManagePlot
                  world={world()}
                  status={props.status}
                  fleet={props.fleet}
                  now={now()}
                  station={tab() === 'Stations' ? station() : undefined}
                  site={tab() === 'Resources' ? site() : undefined}
                  route={route()}
                  pickStation={(key) => {
                    pick(key);
                    if (tab() !== 'Stations') turn('Stations');
                  }}
                  pickSite={(id) => {
                    if (tab() !== 'Resources') turn('Resources');
                    pickSite(id);
                  }}
                />
              </Show>
              <Show when={props.docked && !plotted() && tab() !== 'Ledger'}>
                <p class="mg-charted">
                  <Glyph name="orbit" size={14} /> The stations are on the chart. Pick one there, or below.
                </p>
              </Show>
              <Show when={props.docked && !props.charted && props.showChart && tab() !== 'Ledger'}>
                <button class="mg-link mg-tochart" onClick={() => props.showChart!()}>
                  <Glyph name="orbit" size={14} /> Show {title(world())}'s stations on the chart
                </button>
              </Show>
              <Show when={props.docked && props.sites && tab() === 'Resources'}>
                <button class="mg-link mg-tochart" onClick={() => props.sites!()}>
                  <Glyph name="focus" size={14} /> Map {title(world())}'s sites
                </button>
              </Show>
              <div class="ib-side">
                <Show when={tab() === 'Ledger'}>
                  <Ledger desk={props} now={now()} turn={openStation} />
                </Show>
                <Show when={tab() === 'Resources'}>
                  <Resources desk={props} world={world()} now={now()} say={say} site={site()} pickSite={pickSite} />
                </Show>
                <Show when={tab() === 'Cargo jobs'}>
                  <CargoJobs
                    desk={props}
                    world={world()}
                    now={now()}
                    say={say}
                    offers={offers()}
                    draft={draft()}
                    choose={setDraft}
                  />
                </Show>
                <Show when={tab() === 'Stations'}>
                  <Stations desk={props} world={world()} now={now()} say={say} station={station()} pickStation={pick} />
                </Show>
              </div>
            </div>
          )}
        </Show>
      </div>
      <footer data-notice={!!notice()}>
        <span role="status">
          {notice() || footnote()}
        </span>
      </footer>
    </>
  );
  return (
    <Show
      when={props.docked}
      fallback={
        <dialog
          ref={(el) => (dialog = el)}
          aria-labelledby="mg-title"
          class="ib-board mg-board"
          onClose={() => props.close()}
        >
          {body()}
        </dialog>
      }
    >
      <section aria-labelledby="mg-title" class="am-board ib-board mg-board mg-dock">
        {props.lead}
        {body()}
      </section>
    </Show>
  );
}
