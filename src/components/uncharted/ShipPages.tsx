import type { JSX } from '@solidjs/web';
import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { BenchAsk, Drawings } from './FabBench';
import { benchHold, benchItem, feed, hoursFor, knownItems, make, metalKg, metals, patch, recipes, stockKg, type ItemId } from '~/lib/uncharted/bench';
import { inertMass } from '~/lib/flight/fuel';
import { captainOf } from '~/lib/uncharted/captains';
import { recall } from '~/lib/uncharted/claims';
import { fightPoints, growthUnit, mateAt, nextStep as nextGrowth, people, runPoints, stationNames, wagesPerDay } from '~/lib/uncharted/crew';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { desk, desks } from '~/lib/uncharted/desks';
import { chinGun, equipment, km } from '~/lib/uncharted/equipment';
import { engineWord, roundsWord } from '~/lib/uncharted/engine-desk';
import { fares } from '~/lib/uncharted/fares';
import { massOf } from '~/lib/uncharted/game';
import { goodsNames, ownPods, usedPods } from '~/lib/uncharted/goods';
import { humCard } from '~/lib/uncharted/hum';
import { cruiseBank, runQuiet, shine } from '~/lib/uncharted/hunt';
import { board as jobsAt, forHere, freeCabins, nextStep, payOf } from '~/lib/uncharted/jobs';
import { podWords, stowage } from '~/lib/uncharted/pods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { errandName } from '~/lib/uncharted/prospecting';
import { deskOf, many, pagesOf, type PageId } from '~/lib/uncharted/ship-desks';
import { flying } from '~/lib/uncharted/shuttle-roster';
import { chapterOf, leaveStory, orders } from '~/lib/uncharted/story';
import { chapters, type Order } from '~/lib/uncharted/story-script';
import { engineHeat } from '~/lib/uncharted/thermal';
import { placeName, towns } from '~/lib/uncharted/towns';
import { HOUR, cr, equipmentIds, type Did, type Game, type GoodsId, type PlaceId, type Station } from '~/lib/uncharted/types';
import { figure, lines, sheet, tierOf, valueOf, type Dept } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import { BoardBlank } from './BoardHead';
import { CounterOrder } from './CounterTools';
import { CourseKey } from './CourseKey';
import { HailCard } from './Hails';
import { Supply } from './Harbour';
import { Icon, type IconName } from './icons';
import { usePlay, type Ui } from './play';
import { Pips } from './ShipDesk';
import { ShipStatus } from './ShipStatus';
import { dateAt, left, span, tank, tonnes } from '~/lib/uncharted/readings';

// What lies on each of the ship's desks. Every officer looks after the refits
// of their own department, so those stand at the foot of their own page.

/** What the pages share: the move with its answer, and the ways to another page or ashore. */
export interface PageProps {
  deck: DeckFrame;
  ui: Ui;
  /** Make a move. The answer is spoken at the head of the desk. */
  run: (move: (game: Game) => Did) => void;
  open: (page: PageId) => void;
  ashore: (place?: PlaceId) => void;
}

function Page(props: { children: JSX.Element }) {
  return <div class="uc-scroll uc-own-page"><div class="uc-office uc-counter">{props.children}</div></div>;
}
/** A card with a picture, a name, a figure and a bar, as the harbour office has for fuel and stores. */
function Gauge(props: { part: string; icon: IconName; name: string; note: string; reading: string; value: number; max: number; children?: JSX.Element }) {
  return (
    <section class="uc-supply" data-part={props.part}>
      <header>
        <Icon name={props.icon} size={26} />
        <div><h3>{props.name}</h3><small>{props.note}</small></div>
        <strong>{props.reading}</strong>
      </header>
      <div class="uc-level" role="meter" aria-label={props.name} aria-valuetext={props.reading} aria-valuemin={0} aria-valuemax={props.max} aria-valuenow={Math.min(props.max, props.value)}>
        <i style={{ width: Math.min(100, (100 * props.value) / props.max) + '%' }} />
      </div>
      {props.children}
    </section>
  );
}
function Cells(props: { cells: readonly (readonly [icon: IconName, name: string, value: string, low?: boolean])[] }) {
  return (
    <dl class="uc-own-cells">
      <For each={props.cells} keyed={false}>
        {(cell) => <div data-low={cell()[3]}><dt><Icon name={cell()[0]} size={16} />{cell()[1]}</dt><dd>{cell()[2]}</dd></div>}
      </For>
    </dl>
  );
}

/** What the yards have done for a department, and where the next of it is fitted. */
function Refits(props: { game: Game; dept: Dept; ashore: (place: PlaceId) => void }) {
  const own = createMemo(() => Object.values(lines).filter((line) => line.dept === props.dept));
  const yard = () => !!props.game.call && towns[props.game.call.town].places.includes('yard');
  return (
    <section class="uc-supply uc-own-refits" data-part="refits">
      <header><Icon name="yard" size={22} /><div><h3>Refits</h3><small>Three tiers each, fitted at a yard</small></div></header>
      <ul class="uc-lines">
        <For each={own()}>
          {(line) => (
            <li title={line.word}>
              <span>
                <b>{line.name}</b>
                <small>{tierOf(props.game, line.id) ? line.seen[tierOf(props.game, line.id) - 1] : 'as she was built'}</small>
              </span>
              <Pips n={tierOf(props.game, line.id)} of={3} label="Tier" />
              <em>{figure(line, valueOf(props.game, line.id))}</em>
            </li>
          )}
        </For>
      </ul>
      <Show when={yard()} fallback={<p class="uc-hint">Highport and Phobos Yard fit all three tiers, Shackleton two. The outfitter at Occator fits the first for Operations and Engineering.</p>}>
        <button class="uc-counter-action" onClick={() => props.ashore('yard')}><Icon name="yard" size={18} />{placeName(towns[props.game.call!.town], 'yard')}</button>
      </Show>
    </section>
  );
}

/** What whoever works here is worth to the ship, or what the empty desk costs her. */
function Watch(props: { game: Game; station: Station; ashore: (place: PlaceId) => void }) {
  const mate = () => mateAt(props.game, props.station);
  const bar = () => !!props.game.call && towns[props.game.call.town].places.includes('bar');
  return (
    <section class="uc-supply uc-own-watch" data-part="watch" data-empty={!mate()}>
      <header>
        <Icon name="crew" size={22} />
        <div><h3>{mate() ? 'What ' + mate()!.name.split(' ')[0] + ' brings' : 'Nobody has this desk'}</h3></div>
      </header>
      <p>{desk(props.game, props.station).effect}</p>
      <Show when={!mate() && bar()}>
        <button class="uc-counter-action" onClick={() => props.ashore('bar')}><Icon name="bar" size={18} />Look for somebody in the bar</button>
      </Show>
    </section>
  );
}

// ── Helm ───────────────────────────────────────────────────────────────

export function HelmPage(props: PageProps & { where: string }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  const flying = () => !game().inPort && !!props.deck.status().course;
  const off = () => props.deck.helm.ready() ? undefined : props.deck.preview() ? 'Leave the preview first' : 'Not at this moment';
  const leave = (then: () => void) => () => { props.ui.setBoard(undefined); then(); };
  return (
    <Page>
      <section class="uc-supply" data-part="fuel">
        <Supply name="Fuel" rate={props.where} value={fuel()} max={s().tankKg} reading={tank(fuel(), s().tankKg)} />
        <Cells cells={[
          ['route', 'Drive', s().drives.at(-1)! + ' g'],
          ['mass', 'Mass now', tonnes(inertMass(massOf(game())) + fuel())],
          ['away', 'To get clear', '+' + runPoints(game())],
        ]} />
        <div class="uc-own-keys">
          <CounterOrder icon="route" meant label={flying() ? 'See our course' : 'Plot a course'} note={flying() ? 'Where we are on it, and what is left' : 'Every port, and what it takes to get there'}
            onOrder={leave(() => flying() ? props.deck.change('course') : props.deck.destinations())} />
          <CounterOrder icon="wheel" label="Take the helm" note="Fly her by hand · H" off={off()} onOrder={leave(() => props.deck.helm.take())} />
        </div>
      </section>
      <Watch game={game()} station="helm" ashore={props.ashore} />
      <Refits game={game()} dept="Helm" ashore={props.ashore} />
    </Page>
  );
}

// ── Tactical ───────────────────────────────────────────────────────────

export function TacticalPage(props: PageProps) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  const heat = createMemo(() => engineHeat(props.deck.status().course ?? undefined, s().plume, now()));
  const reach = () => Math.round(shine(game(), cruiseBank(game()), false, heat()) / 100) * 100;
  const fitted = createMemo(() => equipmentIds.filter((id) => id !== 'rail' && game().equipment?.[id]));
  const points = createMemo((): [string, number][] => [...fightPoints(game(), s().hullPoints), ['Getting clear instead', runPoints(game())]]);
  return (
    <Page>
      <Gauge part="hull" icon="hull" name="Hull" note={game().hull < s().hullPoints ? 'Worn. A yard mends it, or a patch plate' : 'Sound'} reading={game().hull + ' / ' + s().hullPoints} value={game().hull} max={s().hullPoints}>
        <Show when={game().bench.patches && game().hull < s().hullPoints}>
          <CounterOrder icon="bench" label="Fit a patch plate" note={game().bench.patches + ' aboard'} onOrder={() => props.run(patch)} />
        </Show>
      </Gauge>
      <section class="uc-supply" data-part="fight">
        <header><Icon name="shield" size={24} /><div><h3>In a fight</h3><small>{chinGun(game()).label} · {km(chinGun(game()).km)}</small></div></header>
        <Cells cells={[
          ['rounds', 'Ammo packs', String(game().bench.belts), !game().bench.belts],
          ['echo', 'Decoys', String(game().bench.decoys), !game().bench.decoys],
          ['missile', 'Salvos', game().equipment?.rack ? String(game().salvos ?? 0) : 'No cells', !!game().equipment?.rack && !game().salvos],
        ]} />
        <ul class="uc-own-points">
          <For each={points()}>{([what, n]) => <li><span>{what}</span><b data-sign={n < 0 ? 'out' : 'in'}>{n < 0 ? '−' + -n : '+' + n}</b></li>}</For>
        </ul>
        <button class="uc-counter-action" onClick={() => props.open('bench')}><Icon name="bench" size={18} />Make more at the bench</button>
      </section>
      <section class="uc-supply" data-part="heat">
        <header><Icon name="echo" size={24} /><div><h3>Our heat</h3><small>How far off a stranger sees us</small></div><strong>{km(reach())}</strong></header>
        <CounterOrder icon="unseen" label={game().quiet ? 'Back to normal running' : 'Run quiet'} off={game().inPort ? 'An order for the crossing, not for a berth' : undefined}
          note={game().quiet ? 'The stores last as long as usual again' : 'Fewer raiders find us, and the stores go a quarter faster'} onOrder={() => props.run(runQuiet)} />
      </section>
      <Show when={fitted().length}>
        <section class="uc-supply">
          <header><Icon name="yard" size={24} /><div><h3>Fitted</h3><small>{fitted().length} of {equipmentIds.length - 1} systems</small></div></header>
          <ul class="uc-lines">
            <For each={fitted()}>{(id) => <li title={equipment[id].detail}><span><b>{equipment[id].name}</b><small>{equipment[id].performance}</small></span></li>}</For>
          </ul>
        </section>
      </Show>
      <Watch game={game()} station="tactical" ashore={props.ashore} />
      <Refits game={game()} dept="Tactical" ashore={props.ashore} />
    </Page>
  );
}

// ── Engineering ────────────────────────────────────────────────────────

export function ShipPage(props: PageProps) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  return (
    <Page>
      <CounterOrder icon="engine" meant={!!humCard(game())} label={'Go aft · ' + engineWord(game(), now())} note={roundsWord(game())} onOrder={() => props.ui.setBoard('engine')} />
      <ShipStatus deck={props.deck} ui={props.ui} />
      <Show when={game().bench.patches && game().hull < sheet(game()).hullPoints}>
        <CounterOrder icon="hull" meant label="Fit a patch plate" note={game().bench.patches + ' aboard'} onOrder={() => props.run(patch)} />
      </Show>
      <Watch game={game()} station="engineer" ashore={props.ashore} />
    </Page>
  );
}

const made: Record<ItemId, (game: Game) => number> = {
  patch: (g) => g.bench.patches, decoy: (g) => g.bench.decoys, belt: (g) => g.bench.belts, missiles: (g) => g.salvos ?? 0,
  plating: () => 0, harvester: (g) => g.craft.filter((craft) => craft.kind === 'harvester').length,
  crates: (g) => g.fab?.kits?.crates ?? 0, eyes: (g) => g.fab?.kits?.eyes ?? 0, boat: (g) => g.craft.filter((craft) => craft.kind === 'wren').length,
};
const drawnAs: Record<ItemId, IconName> = { patch: 'hull', decoy: 'echo', belt: 'rounds', missiles: 'missile', plating: 'shield', harvester: 'lander', crates: 'pod', eyes: 'radar', boat: 'lander' };

export function BenchPage(props: PageProps) {
  const { game, now, passTime } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  const ends = () => Math.max(...game().bench.queue.map((work) => work.until));
  return (
    <Page>
      <Gauge part="bunker" icon="metal" name="Bunker" note={Math.round(metalKg(game())) + ' kg of it metal'} reading={Math.round(stockKg(game())) + ' / ' + s().bunkerKg + ' kg'} value={stockKg(game())} max={s().bunkerKg}>
        <For each={[...metals, 'basalt', 'pgm'] as GoodsId[]}>
          {(goods) => (
            <Show when={ownPods(game(), goods)}>
              <button class="uc-counter-action" onClick={() => props.run((g) => feed(g, goods, 1))}><Icon name="pod" size={18} />Strike down a pod of {goodsNames[goods].toLowerCase()}</button>
            </Show>
          )}
        </For>
      </Gauge>
      <section class="uc-supply" data-part="bench">
        <header><Icon name="bench" size={24} /><div><h3>On the bench</h3><small>{s().lines} {s().lines === 1 ? 'line' : 'lines'} · tooling {s().tooling}</small></div>
          <strong>{game().bench.queue.length ? left(ends() - now()) : 'Free'}</strong></header>
        <Show when={game().bench.queue.length}>
          <ul class="uc-own-points"><For each={game().bench.queue}>{(work) => <li><span>{benchItem(game(), work.item)}</span><b>{left(work.until - now())}</b></li>}</For></ul>
          <Show when={game().inPort}>
            <button class="uc-go" data-skip onClick={() => passTime(ends() - now() + 1)}><Icon name="clock" size={18} />Skip ahead</button>
          </Show>
        </Show>
        <BenchAsk game={game()} run={props.run} />
        <ul class="uc-recipes">
          <For each={knownItems(game())}>
            {(id) => (
              <li data-held={!!benchHold(game(), id)}>
                <i><Icon name={drawnAs[id]} size={22} /><Show when={made[id](game())}>{(n) => <em title="Aboard">{n()}</em>}</Show></i>
                <span>
                  <b>{recipes[id].name}</b>
                  <small>{recipes[id].does}</small>
                  <small>{recipes[id].metal} kg metal{recipes[id].basalt ? ' · ' + recipes[id].basalt + ' kg basalt' : ''} · {span(hoursFor(game(), id) * HOUR)}</small>
                  <Show when={benchHold(game(), id)}>{(why) => <small class="uc-why">{why()}</small>}</Show>
                </span>
                <button class="uc-counter-action" aria-label={'Make ' + recipes[id].name.toLowerCase()} disabled={!!benchHold(game(), id)} onClick={() => props.run((g) => make(g, id))}>Make</button>
              </li>
            )}
          </For>
        </ul>
      </section>
      <Drawings game={game()} run={props.run} />
      <Refits game={game()} dept="Engineering" ashore={props.ashore} />
    </Page>
  );
}

// ── Operations ─────────────────────────────────────────────────────────

export function HoldPage(props: PageProps & { work: boolean }) {
  const { game, now, passTime } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  const stowed = createMemo(() => stowage(game().hold, tierOf(game(), 'hold')));
  return (
    <Page>
      <Gauge part="hold" icon="pod" name="Hold" note={s().pods - usedPods(game()) + ' pods free'} reading={usedPods(game()) + ' / ' + s().pods} value={usedPods(game())} max={s().pods}>
        <Show when={game().hold.length}>
          <ul class="uc-own-lots">
            <For each={game().hold}>
              {(lot, i) => (
                <li>
                  <img src={freightOf(lot.goods).small} alt="" width="48" height="48" loading="lazy" />
                  <span>
                    <b>{game().trials?.find((trial) => trial.id === lot.job)?.name ?? goodsNames[lot.goods]}</b>
                    <small>{lot.job?.startsWith('trial/') ? 'An experiment: not ours to sell' : lot.job ? 'For a job: not ours to sell' : lot.cost ? 'Ours · cost ' + cr(lot.cost) : 'Ours · dug'}</small>
                    <small>{podWords(stowed()[i()] ?? [])}</small>
                  </span>
                  <strong>{lot.pods} {lot.pods === 1 ? 'pod' : 'pods'}</strong>
                </li>
              )}
            </For>
          </ul>
        </Show>
        <Show when={game().call && towns[game().call!.town].places.includes('exchange')}>
          <button class="uc-counter-action" onClick={() => props.ashore('exchange')}><Icon name="exchange" size={18} />{placeName(towns[game().call!.town], 'exchange')}</button>
        </Show>
      </Gauge>
      <section class="uc-supply" data-part="craft">
        <header><Icon name="cradle" size={24} /><div><h3>Cradles</h3><small>What hangs under the stern</small></div><strong>{game().craft.length} / {s().cradles}</strong></header>
        <ul class="uc-craft">
          <For each={game().craft}>
            {(craft, i) => (
              <li>
                <Icon name="wren" size={22} />
                <span>
                  <b>{craft.name}</b>
                  <small>{flying(game(), i()) ? 'On a paid shuttle run' : craft.away ? 'Out at ' + errandName(craft.away) + ' · back in ' + left(craft.away.until - now()) : craft.pack ? 'In the cradle, drill pack fitted' : 'In the cradle'}</small>
                </span>
                <Show when={craft.away}>
                  {(away) => <>
                    <Show when={game().inPort}><button class="uc-deal" onClick={() => passTime(away().until - now() + 1)}>Skip ahead</button></Show>
                    <button class="uc-deal" onClick={() => { const cradle = i(); props.run((g) => recall(g, cradle)); }}>Recall</button>
                  </>}
                </Show>
              </li>
            )}
          </For>
          <For each={Array.from({ length: Math.max(0, s().cradles - game().craft.length) }, (_, i) => i)}>
            {() => <li class="uc-empty"><Icon name="cradle" size={22} /><span><b>Empty cradle</b><small>Room for a craft of 25 m. Shackleton and the yards sell them.</small></span></li>}
          </For>
        </ul>
        <Show when={props.work}>
          <button class="uc-counter-action" onClick={() => props.open('earn')}><Icon name="wren" size={18} />Send a shuttle to work</button>
        </Show>
      </section>
      <Watch game={game()} station="operations" ashore={props.ashore} />
      <Refits game={game()} dept="Operations" ashore={props.ashore} />
    </Page>
  );
}

export function JobsPage(props: PageProps & { work: boolean }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const town = () => game().call?.town;
  const postings = createMemo(() => town() ? jobsAt(game(), town()!).length : 0);
  const s = () => sheet(game());
  return (
    <Page>
      <HailCard deck={props.deck} ui={props.ui} />
      <Show when={game().jobs.length}>
        <Cells cells={[
          ['jobs', 'Jobs', game().jobs.length + ' / 3'],
          ['cabins', 'Cabins', s().cabins - freeCabins(game()) + ' / ' + s().cabins],
          ['purse', 'Worth', cr(game().jobs.reduce((sum, job) => sum + payOf(game(), job), 0))],
        ]} />
      </Show>
      <div class="uc-jobs">
        <For each={game().jobs} fallback={
          <BoardBlank icon="jobs" title="No jobs in hand" text={town() ? many(postings(), 'job') + ' posted at ' + towns[town()!].name + '. Each pays when you deliver.' : 'Each job pays when you deliver. We’ll look for work at the next port.'}>
            <Show when={town()}>{(here) =>
              <button class="uc-go" onClick={() => props.ashore('jobs')}><Icon name="jobs" size={20} />{placeName(towns[here()], 'jobs')}</button>
            }</Show>
            <Show when={props.work}>
              <button class="uc-go" data-quiet onClick={() => props.open('earn')}><Icon name="wren" size={18} />Shuttle runs</button>
            </Show>
          </BoardBlank>
        }>
          {(job) => (
            <article>
              <header><b>{job.title}</b><em>{cr(payOf(game(), job))}</em></header>
              <Show when={captainOf(job.recipient)} fallback={
                <small>{job.client} · {job.id.startsWith('fleet-') ? 'Deliver to ' : towns[job.from].name + ' to '}{towns[job.to].name}</small>
              }>
                {(recipient) => <small>Captain {recipient().name} · {towns[job.to].worldName} orbit</small>}
              </Show>
              <p class="uc-sums">{nextStep(game(), job)}</p>
              <Show when={job.loaded && (job.recipient || job.to !== town())}><CourseKey target={job.recipient ?? job.to} deck={props.deck} ui={props.ui} /></Show>
              <Show when={job.party}><small>They ask: {fares[job.party!].asks.toLowerCase()}.</small></Show>
            </article>
          )}
        </For>
      </div>
      <Show when={game().jobs.length ? town() : undefined}>
        {(here) => (
          <button class="uc-go" onClick={() => props.ashore('jobs')}>
            <Icon name="jobs" size={20} /> {forHere(game()).length ? 'Hand over at ' + towns[here()].name : placeName(towns[here()], 'jobs') + ' at ' + towns[here()].name}
          </button>
        )}
      </Show>
    </Page>
  );
}

// ── Crew quarters ──────────────────────────────────────────────────────

export function CrewPage(props: PageProps) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  /** The desk somebody runs. A hire without one has none to go to. */
  const own = (station: Station) => (['helm', 'tactical', 'engineer', 'operations'] as const).find((id) => id === station);
  return (
    <Page>
      <Cells cells={[
        ['cabin', 'Bunks', game().crew.length + ' / ' + s().bunks],
        ['purse', 'Wages a day', cr(wagesPerDay(game()))],
        ['clock', 'Owed', cr(game().owed), Math.round(game().owed) > game().purse],
      ]} />
      <Show when={game().short}><p class="uc-ready" data-held>Short rations: every skill counts one lower until the next port.</p></Show>
      <Show when={game().dose}><p class="uc-ready" data-held>A dose from Jupiter: every skill counts one lower until a port away from it. A storm shelter keeps it out.</p></Show>
      <For each={game().crew}>
        {(mate) => (
          <article class="uc-shipmate uc-own-mate" data-part={mate.id}>
            <header>
              <Portrait id={mate.id} size={64} label={mate.name} />
              <div>
                <strong>{mate.name}</strong>
                <small>{stationNames[mate.station]} · {cr(mate.wage)} a day</small>
                <Pips n={mate.skill} of={5} label="Skill" />
              </div>
              <Show when={own(mate.station)}>{(id) =>
                <button class="uc-counter-action" data-quiet aria-label={'To ' + mate.name.split(' ')[0] + '’s desk'} onClick={() => props.open(pagesOf[deskOf(pagesOf[id()][0])][0])}>Desk</button>
              }</Show>
            </header>
            <p class="uc-effect">{desk(game(), mate.station).effect}</p>
            <details class="uc-more-of">
              <summary>More about {mate.name.split(' ')[0]}</summary>
              <Show when={people[mate.id]?.trait}><p class="uc-effect">{people[mate.id]!.trait}.</p></Show>
              <p>{people[mate.id]?.was}</p>
              <Show when={people[mate.id]?.wants}><small>Would like: {lines[people[mate.id]!.wants!].name.toLowerCase()}</small></Show>
              <Show when={nextGrowth(mate)}>
                <small>{Math.floor(mate.work).toLocaleString('en-GB')} of {nextGrowth(mate)!.toLocaleString('en-GB')} {growthUnit[mate.station]} to the next point</small>
              </Show>
            </details>
          </article>
        )}
      </For>
      <For each={desks(game()).filter((d) => d.empty)}>{(d) => <p class="uc-hint">{d.effect}</p>}</For>
      <p class="uc-hint">A free bunk takes a shuttle pilot, a prospector, a steward or a gunner. People looking for a berth sit in the bar of each port.</p>
    </Page>
  );
}

export function StoryPage(props: PageProps & { go: (order: Order) => void }) {
  const { game, change } = usePlay(() => props.deck, () => props.ui);
  const [leaving, setLeaving] = createSignal(false);
  return (
    <Page>
      <Show when={chapterOf(game())} fallback={<p class="uc-hint">You left the story. Everything else is as it was: the purse, the crew, the claims.</p>}>
        {(chapter) => <>
          <section class="uc-supply uc-own-chapter">
            <header><Icon name="story" size={24} /><div><h3>{chapter().title}</h3><small>Chapter {chapter().n} of {chapters.length} · {chapter().where}</small></div></header>
            <p class="uc-card-text">{chapter().card}</p>
            <ul class="uc-orders">
              <For each={orders(game())}>
                {(order) => (
                  <li data-done={order.done} data-skipped={order.skipped}>
                    <button onClick={() => props.go(order)} disabled={order.done || order.skipped}>
                      <i />
                      <span><b>{order.text}</b><small>{order.skipped ? 'No longer asked for' : order.hint}</small></span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
          <p class="uc-hint">{chapters.map((c) => c.n + ' ' + c.title).join(' · ')}</p>
          <Show when={leaving()} fallback={<button class="uc-deal" data-quiet onClick={() => setLeaving(true)}>Leave the story</button>}>
            <p class="uc-hint">Leave the story? The flight, the purse and the claims stay. The orders do not come back.</p>
            <div class="uc-own-pair">
              <button class="uc-counter-action" data-quiet onClick={() => setLeaving(false)}>Stay</button>
              <button class="uc-counter-action" data-dismiss onClick={() => { change(leaveStory); setLeaving(false); }}>Yes, leave it</button>
            </div>
          </Show>
        </>}
      </Show>
    </Page>
  );
}

export function NewsPage(props: PageProps) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const leads = createMemo(() => game().rumours.filter((r) => rumourTarget(r, game().at)));
  return (
    <Page>
      <For each={leads()}>
        {(lead, i) => (
          <section class="uc-supply uc-own-lead" data-part={i() ? undefined : 'heard'}>
            <header><Icon name="echo" size={22} /><div><h3>{lead.source ?? towns[lead.town].name}</h3><small>{dateAt(game(), lead.heard)} · {lead.premium ? 'Private' : lead.lead === 'ship' ? 'Ship' : 'Port'}</small></div></header>
            <p>{lead.text}</p>
            <CourseKey target={rumourTarget(lead, game().at)} deck={props.deck} ui={props.ui} />
          </section>
        )}
      </For>
      <section class="uc-supply" data-part="log">
        <header><Icon name="ledger" size={24} /><div><h3>Ship’s log</h3><small>The last twenty entries</small></div></header>
        <ul class="uc-list uc-log">
          <For each={game().log.slice(0, 20)} fallback={<li>Nothing yet. She has not left the pier.</li>}>
            {(note) => <li><small>{dateAt(game(), note.at)}{note.who ? ' · ' + note.who : ''}</small>{note.text}</li>}
          </For>
        </ul>
      </section>
    </Page>
  );
}
