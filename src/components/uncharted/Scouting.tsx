import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { beltReach, beltReaches, type BeltReach } from '~/lib/flight/belt-reaches';
import { darkAt, stopAt } from '~/lib/uncharted/anchorages';
import { coverWord } from '~/lib/uncharted/belt-chart';
import { beltPlan, stranded, type BeltPlan } from '~/lib/uncharted/belt-plan';
import { clustersAt, contactWord, covered, lookIcons, looking, lookHold, looks, startLook, stopLook, type ClusterRow } from '~/lib/uncharted/belt-scout';
import { buyTip, chartHold, chartOffers, relief, reliefQuote, sellChart, settledBy, tipHere, workedBy } from '~/lib/uncharted/belt-trade';
import type { ClusterId } from '~/lib/uncharted/clusters';
import { farReach, farReaches } from '~/lib/flight/far-reaches';
import { cometsOpen, farOpen } from '~/lib/uncharted/far-ground';

import { portStop } from '~/lib/uncharted/port-clock';
import { survey, surveyHold, unseen } from '~/lib/uncharted/prospecting';
import { DAY, HOUR, cr, daysOf, lookKinds, type Did, type Game, type LookKind } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { left, span, tonnes } from '~/lib/uncharted/readings';
import { CometList, Depot } from './Comets';
import './scouting.css';

// Scouting the long belt, the same beside the Belt view and on the Belt board:
// what is known of a reach, the crossing to it, and what can be done there.

interface ReachProps { deck: DeckFrame; ui: Ui; reach: BeltReach }

/** How much of a reach has been looked at, as a bar and a word. */
export function Cover(props: { share: number }) {
  return <span class="sc-cover" style={{ '--share': Math.round(props.share * 100) + '%' }}><i /><b>{coverWord(props.share)}</b></span>;
}

/** The days, the tonnes, and how she gets away again. */
export function PlanCard(props: { plan: BeltPlan; onCourse: () => void; quiet?: boolean }) {
  return (
    <section class="sc-plan" data-hold={!!props.plan.hold} aria-label={'The way to ' + props.plan.name}>
      <dl>
        <div><dt>There in</dt><dd>{span(Math.ceil(props.plan.days) * DAY)}</dd></div>
        <div><dt>Fuel at {props.plan.drive} g</dt><dd>{tonnes(props.plan.fuelKg, 'up')}</dd></div>
        <div><dt>{props.plan.on ? 'Next fuel' : 'Fuel there'}</dt><dd>{props.plan.on ? props.plan.on.name + ', ' + span(Math.ceil(props.plan.on.days) * DAY) : 'Yes'}</dd></div>
      </dl>
      <Show when={props.plan.hold}><p class="sc-hold">{props.plan.hold}</p></Show>
      <button class="uc-go" data-quiet={props.quiet || !!props.plan.hold} onClick={() => props.onCourse()}><Glyph name="route" size={17} />{props.plan.hold ? 'See the course' : 'Set course'}</button>
    </section>
  );
}

export function ReachCard(props: ReachProps) {
  const { game, act, now, fuel, last, skipAhead, pour } = usePlay(() => props.deck, () => props.ui);
  const here = () => !!game().inPort && game().world === props.reach.id;
  const share = createMemo(() => covered(game(), props.reach.id));
  const plan = createMemo(() => (here() || !game().inPort ? undefined : beltPlan(game(), props.reach.id, fuel())));
  const rows = createMemo(() => clustersAt(game(), props.reach.id).filter((c) => c.state !== 'unknown'));
  const look = () => (here() ? looking(game()) : undefined);
  const stop = () => stopAt(game(), props.reach.id);
  const owner = createMemo(() => settledBy(game(), props.reach.id));
  const tip = createMemo(() => (here() ? tipHere(game()) : undefined));
  const stuck = createMemo(() => (here() ? stranded(game(), fuel()) : undefined));
  const [said, setSaid] = createSignal<{ text: string; at: number }>();
  const run = (move: (g: Game) => Did) => {
    const made = act(move, true);
    setSaid({ text: last(), at: now() });
    if (!made && last()) props.deck.tell(last());
  };
  /** What came out of the last look stands here for a day. */
  const news = createMemo(() => {
    const line = said(), note = game().log[0];
    if (here() && note && now() - note.at < 6 * 3_600 && note.at > (line?.at ?? -1) && /is done|Seen in passing/.test(note.text)) return note.text;
    return line && now() - line.at < 600 ? line.text : '';
  });
  const ahead = () => {
    const running = look();
    if (running) skipAhead(running.until - now(), portStop(game()), undefined, 5);
  };
  const waiting = () => (here() && !look() && game().busy && game().busy!.until > now() ? game().busy : undefined);
  /** One reason that closes all three keys is said once. */
  const lookHolds = createMemo(() => lookKinds.map((kind) => (here() ? lookHold(game(), kind) : undefined)));
  const allHeld = () => (lookHolds().every((hold) => hold && hold === lookHolds()[0]) ? lookHolds()[0] : undefined);
  return (
    <div class="sc-reach" style={{ '--ink': props.reach.color }}>
      <p class="sc-where"><b>Known so far</b><Cover share={share()} /></p>
      <p class="sc-note">{props.reach.note}</p>
      <Show when={stop()} fallback={
        <Show when={!farReach(props.reach.id) || !game().belt?.tenders[props.reach.id]}><p class="sc-dark"><Icon name="fuel" size={16} />{owner() ? 'No fuel yet. A tender of ' + owner()!.name + ' is here in ' + daysOf(owner()!.days) + '.' : 'Buoys only. No fuel, no stores, nobody to ask.'}</p></Show>
      }>{(at) => <p class="sc-dark" data-lit><Icon name="fuel" size={16} />{at().role} · fuel {cr(at().fuelPerTonne)} a tonne</p>}</Show>
      <Show when={news()}><p class="uc-told" aria-live="polite">{news()}</p></Show>
      <Show when={plan()}>{(p) => <PlanCard plan={p()} onCourse={() => { const { drive } = p(); props.ui.setBoard(undefined); props.deck.course(props.reach.id, undefined, drive); }} />}</Show>

      <Show when={farReach(props.reach.id)}>{(far) => <Depot deck={props.deck} ui={props.ui} reach={far().id} run={run} />}</Show>

      <Show when={stuck()}>{(short) =>
        <section class="sc-plan" data-hold>
          <p class="sc-hold">She cannot reach any pump from here. {short().to} is {tonnes(short().kg)} away.</p>
          <button class="uc-go" onClick={() => pour(short().kg, (g, kg) => relief(g, kg))}><Icon name="fuel" size={17} />Call a relief tender · {cr(reliefQuote(game(), short().kg).cr)}, {daysOf(reliefQuote(game(), short().kg).days)}</button>
        </section>
      }</Show>
      <Show when={waiting()}>{(busy) =>
        <button class="uc-go" onClick={() => skipAhead(busy().until - now())}><Icon name="clock" size={17} />{busy().what} · {left(busy().until - now())}</button>
      }</Show>

      <Show when={here()}>
        <h3>Look from here</h3>
        <Show when={look()} fallback={
          <Show when={!allHeld()} fallback={<p class="uc-hint">{allHeld()}</p>}>
            <div class="sc-looks">
              <For each={lookKinds}>{(kind, i) =>
                <LookKey kind={kind} hold={lookHolds()[i()]} done={game().belt?.looks[props.reach.id]?.[kind] ?? 0} onLook={() => run((g) => startLook(g, kind))} />
              }</For>
            </div>
          </Show>
        }>{(running) =>
          <section class="sc-running">
            <p><b>{looks[running().kind].name}</b><span>{left(running().until - now())} to go</span></p>
            <progress max="1" value={Math.min(1, (now() - running().since) / (running().until - running().since))} aria-label="Done so far" />
            <div><button class="uc-go" onClick={ahead}><Glyph name="forward" size={16} />Skip ahead</button><button class="uc-deal" onClick={() => run(stopLook)}>Call it off</button></div>
          </section>
        }</Show>
      </Show>

      <Show when={rows().length}>
        <h3>Clusters here</h3>
        <ul class="sc-clusters">
          <For each={rows()} keyed={(row) => row.id}>{(row) => <Cluster row={row()} here={here()} deck={props.deck} ui={props.ui} run={run} />}</For>
        </ul>
      </Show>
      <Show when={!rows().length && !here()}><p class="uc-hint">Nothing on the chart here. Somebody has to go and look.</p></Show>
      <Show when={tip()}>{(t) =>
        <section class="sc-tip">
          <p><b>{t().who[0].toUpperCase() + t().who.slice(1)}</b> saw something out there once, and could be persuaded to remember it.</p>
          <button class="uc-deal" disabled={game().purse < t().cr} onClick={() => run(buyTip)}>Buy a round · {cr(t().cr)}</button>
        </section>
      }</Show>
    </div>
  );
}

function LookKey(props: { kind: LookKind; hold?: string; done: number; onLook: () => void }) {
  return (
    <button class="sc-look" data-kind={props.kind} aria-disabled={props.hold ? 'true' : 'false'} title={props.hold} onClick={() => { if (!props.hold) props.onLook(); }}>
      <Icon name={lookIcons[props.kind]} size={22} />
      <span><b>{looks[props.kind].name}</b><small>{props.hold ?? looks[props.kind].does}</small></span>
      <em>{span(looks[props.kind].hours * HOUR)}<Show when={props.done}><small>{props.done}× done</small></Show></em>
    </button>
  );
}

export function Cluster(props: { row: ClusterRow; here: boolean; deck: DeckFrame; ui: Ui; run: (move: (g: Game) => Did) => void }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const [open, setOpen] = createSignal(false);
  const id = () => props.row.id as ClusterId;
  const worked = createMemo(() => workedBy(game(), id()));
  const offers = createMemo(() => (open() ? chartOffers(game(), id()) : []));
  const sells = createMemo(() => props.row.own && !chartHold(game(), id()));
  const left = createMemo(() => unseen(game(), id()));
  const hold = createMemo(() => (props.here ? surveyHold(game(), id()) : undefined));
  return (
    <li data-state={props.row.state} data-row={id()}>
      <div class="sc-line">
        <span>
          <b>{props.row.state === 'contact' ? 'Contact' : props.row.state === 'dust' ? 'Dust' : props.row.region.name}</b>
          <small>{props.row.state === 'contact' ? contactWord(props.row.region) : props.row.state === 'dust' ? 'Bearing ' + props.row.region.bearing + '°. Nothing there but glitter.' :
            props.row.region.rocks + ' rocks · ' + props.row.region.risk + (worked() ? ' · ' + worked()!.name : '')}</small>
        </span>
        <Show when={props.row.state === 'contact'}><meter min="0" max="1" value={props.row.sure} title={Math.round(props.row.sure * 100) + '% sure'} /></Show>
        <Show when={props.row.state === 'chart' && props.here}>
          <button class="uc-deal" disabled={!!hold()} title={hold()} onClick={() => { const cluster = id(); props.run((g) => survey(g, cluster)); }}>{left() ? 'Survey · ' + span(props.row.region.hours * HOUR) : 'All seen'}</button>
        </Show>
      </div>
      <Show when={props.row.state === 'chart'}><p>{props.row.region.word}</p></Show>
      <Show when={props.here && props.row.state === 'chart' && left() && hold()}><p class="uc-why">{hold()}</p></Show>
      <Show when={sells()}>
        <button class="sc-sell" aria-expanded={open() ? 'true' : 'false'} onClick={() => setOpen((on) => !on)}>Sell the chart <Glyph name="down" size={12} /></button>
        <Show when={open()}>
          <ul class="sc-offers">
            <For each={offers()}>{(offer) =>
              <li>
                <span><b>{offer.name}</b><small>{offer.to === 'register' ? 'Everybody can read it. The rocks stay free to file.' : 'Takes the rocks that are not on our plot yet.' + (offer.tender ? ' A fuel tender comes out here.' : '')}</small></span>
                <button class="uc-deal" onClick={() => { const cluster = id(), { to } = offer; setOpen(false); props.run((g) => sellChart(g, cluster, to)); }}>{cr(offer.cr)}</button>
              </li>
            }</For>
          </ul>
        </Show>
      </Show>
    </li>
  );
}

/** The choice at Ceres: with the belt, or against it. */
export function TwoWays(props: { deck: DeckFrame; ui: Ui; pick: (id: string) => void }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  const ways = createMemo(() => (['ahead-30', 'astern-30'] as const).map((id) => ({ reach: beltReach(id)!, plan: game().inPort ? beltPlan(game(), id, fuel()) : undefined })));
  return (
    <div class="sc-ways">
      <For each={ways()} keyed={(way) => way.reach.id}>{(way) =>
        <button style={{ '--ink': way().reach.arm === 'ahead' ? '#efe9da' : '#f1b97c' }} onClick={() => props.pick(way().reach.id)}>
          <Glyph name={way().reach.arm === 'ahead' ? 'right' : 'left'} size={18} />
          <b>{way().reach.arm === 'ahead' ? 'Ahead' : 'Astern'}</b>
          <small>{way().reach.arm === 'ahead' ? 'Prograde, the way Ceres runs' : 'Retrograde, where she came from'}</small>
          <em>{way().reach.name}{way().plan ? ' · ' + span(Math.ceil(way().plan!.days) * DAY) : ''}</em>
        </button>
      }</For>
    </div>
  );
}

const several = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
/** What is known of a reach, in a few words. */
function charted(rows: ClusterRow[]) {
  const on = rows.filter((c) => c.state === 'chart').length, maybe = rows.filter((c) => c.state === 'contact').length;
  return [on && several(on, 'cluster'), maybe && several(maybe, 'contact')].filter(Boolean).join(', ') || 'nobody has looked';
}
/** Every reach in the order one comes to them, as the board lists them. */
export function ReachList(props: { deck: DeckFrame; ui: Ui; pick: (id: string) => void }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const arms = [
    { name: 'Ahead of Ceres', list: beltReaches.filter((r) => r.arm === 'ahead') },
    { name: 'Behind Ceres', list: beltReaches.filter((r) => r.arm === 'astern') },
    { name: 'Opposite Ceres', list: beltReaches.filter((r) => r.arm === 'opposite') },
  ];
  const all = createMemo(() => (farOpen(game()) ? [...arms, { name: 'Past Neptune', list: farReaches }] : arms));
  return (
    <>
    <For each={all()}>{(arm) => <>
      <h3>{arm.name}</h3>
      <ul class="sc-list">
        <For each={arm.list}>{(reach) => {
          const known = createMemo(() => clustersAt(game(), reach.id));
          return (
            <li style={{ '--ink': reach.color }} data-here={game().inPort && game().world === reach.id}>
              <button onClick={() => props.pick(reach.id)}>
                <i>{'au' in reach ? Math.round(reach.au) + ' AU' : Math.abs(reach.turn) + '°'}</i>
                <span><b>{reach.name}</b><small>{darkAt(game(), reach.id) ? 'No fuel' : 'Fuel ' + cr(stopAt(game(), reach.id)!.fuelPerTonne)} · {charted(known())}</small></span>
                <Cover share={covered(game(), reach.id)} />
              </button>
            </li>
          );
        }}</For>
      </ul>
    </>}</For>
    <Show when={cometsOpen(game())}><CometList deck={props.deck} ui={props.ui} pick={props.pick} /></Show>
    </>
  );
}
