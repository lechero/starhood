import { For, Show, createMemo, createSignal } from 'solid-js';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph } from '~/components/ui/icons';
import { lineOf } from '~/lib/uncharted/company-books';
import { standings, type Convoy, type Guard, type Line, type Standing } from '~/lib/uncharted/company-types';
import { convoysHere, giveUpLead, takeHold, takeLead, WAITS } from '~/lib/uncharted/convoy-lead';
import { convoyWhere, couldJoin, guardConvoy, guardHold, joinTheConvoy, leadConvoy, leaveTheConvoy, nameConvoy, standingOrder, trustConvoy, worstLeg } from '~/lib/uncharted/convoy-orders';
import { carries, placeName } from '~/lib/uncharted/lines';
import { goodsNames } from '~/lib/uncharted/goods';
import { hullPicture } from '~/lib/uncharted/old-hulls';
import { nameOf } from '~/lib/uncharted/powers';
import { dateAt } from '~/lib/uncharted/readings';
import { answerRaid, called, cargoWorth, convoyOf, CONVOY_MOST, guards, patrolOn, raidAsked, raidCounsel, raidOdds, raidWords, shipsIn, TAKES } from '~/lib/uncharted/tanker-convoy';
import { cr, type Did, type Game, type GoodsId, type TownId } from '~/lib/uncharted/types';
import { AskCard, Ways, type Way } from './AskCard';
import { Sure } from './CompanyKeys';
import { Icon } from './icons';
import './company.css';
import './fuel.css';

/** What she has aboard, the most first, and no more of it than fits in two lines. */
function holds(line: Line) {
  const all = new Map<GoodsId, number>();
  for (const { goods, pods } of line.cargo) all.set(goods, (all.get(goods) ?? 0) + pods);
  const list = [...all].filter(([, pods]) => pods > 0).sort((a, b) => b[1] - a[1]);
  return list.length ? list.slice(0, 2).map(([goods, pods]) => pods + ' ' + goodsNames[goods].toLowerCase()).join(', ') + (list.length > 2 ? ' and more' : '') : 'Empty';
}
type Run = (move: (game: Game) => Did) => void;
const percent = (share: number) => (share > 0 && share < 0.01 ? 'under 1%' : Math.round(share * 100) + '%');

/** The three answers to raiders beside a convoy, with what each costs. The first is the one Pip would give. */
function waysOf(game: Game, convoy: Convoy, answer: Run): Way[] {
  const o = raidOdds(game, convoy);
  if (!o) return [];
  const ships = shipsIn(game, convoy).filter((s) => lineOf(game, s.id)?.cargo.some((c) => c.pods > 0)).length;
  const loss = 'about ' + cr(Math.round((cargoWorth(game, convoy) * TAKES) / Math.max(1, ships) / 10) * 10), act = (how: Standing) => () => { const { id } = convoy; answer((g) => answerRaid(g, id, how)); };
  const all: Record<Standing, Way> = {
    pay: { key: 'pay', icon: () => <Icon name="purse" size={18} />, run: act('pay'), title: o.canPay ? 'Pay ' + cr(o.toll) : 'Pay · the account is short', note: o.canPay ? 'Out of the account. They leave, and everything stays aboard.' : 'They want ' + cr(o.toll) + '. She would have to run for it.' },
    run: { key: 'run', icon: () => <Glyph name="rocket" size={18} />, run: act('run'), title: 'Run · ' + percent(o.run) + ' to get clear', note: 'Caught: half of what one of them carries, ' + loss + '.' },
    fight: { key: 'fight', icon: () => <DeckIcon name="fire" size={18} />, run: act('fight'), title: 'Fight · ' + percent(o.fight) + ' to win', note: 'Win: salvage, and two quiet months. Lose: ' + loss + ', and a ship that needs the yard.' },
  };
  return raidCounsel(game, convoy).map((how) => all[how]);
}
function Odds(props: { game: Game; convoy: Convoy }) {
  const odds = createMemo(() => raidOdds(props.game, props.convoy));
  return (
    <Show when={odds()}>{(o) =>
      <details class="uc-odds">
        <summary>What makes the odds <Glyph name="down" size={16} /></summary>
        <div><Sums title="Run" odds={o().run} parts={o().runParts} /><Sums title="Fight" odds={o().fight} parts={o().fightParts} /></div>
      </details>
    }</Show>
  );
}
function Sums(props: { title: string; odds: number; parts: readonly [string, number][] }) {
  return (
    <section>
      <h3>{props.title} <b>{percent(props.odds)}</b></h3>
      <ul><For each={props.parts}>{([what, points]) => <li><span>{what}</span><b>{points > 0 ? '+' : ''}{points}</b></li>}</For></ul>
    </section>
  );
}

/** A convoy of ours has somebody alongside, and her captain asks. It can wait three days. */
export function TankerRaid(props: { game: Game; answer: Run; later: () => void }) {
  return (
    <Show when={raidAsked(props.game)}>{(convoy) =>
      <AskCard alert label="Raiders at our convoy" topic={called(convoy())} title={raidWords(convoy())} leave={() => props.later()}>
        <p>{convoy().ships.length} ships of ours are out there, and we are not. Their captain waits for a word until {dateAt(props.game, convoy().raid!.until)}. After that {standingWords[convoy().standing]}</p>
        <Ways ways={waysOf(props.game, convoy(), props.answer)} />
        <div class="uc-raid-end">
          <Odds game={props.game} convoy={convoy()} />
          <button class="uc-counter-action" data-quiet onClick={() => props.later()}>Answer later, on the Lines page</button>
        </div>
      </AskCard>
    }</Show>
  );
}
const standingWords: Record<Standing, string> = { pay: 'they pay, if the account has it.', run: 'they run.', fight: 'they fight.' };
const standingNames: Record<Standing, string> = { pay: 'Pay', run: 'Run', fight: 'Fight' };

/** The convoy a ship flies in, on her card: who is in it, who flies beside it, and what it does when raiders come. */
export function ConvoyOrders(props: { game: Game; ship: string; run: Run }) {
  const convoy = createMemo(() => convoyOf(props.game, props.ship));
  return (
    <Show when={convoy()} fallback={<Gather {...props} />}>{(convoy) => <Flock game={props.game} convoy={convoy()} run={props.run} />}</Show>
  );
}
/** Who could fly with her. */
function Gather(props: { game: Game; ship: string; run: Run; more?: boolean }) {
  const [open, setOpen] = createSignal(false);
  const others = createMemo(() => couldJoin(props.game, props.ship));
  return (
    <>
      <button class="uc-counter-action" data-quiet aria-expanded={open() ? 'true' : 'false'} onClick={() => setOpen((on) => !on)}><Icon name="convoy" size={17} /><span>{props.more ? 'One more ship' : 'Make a convoy of her'}</span></button>
      <Show when={open()}>
        <div class="uc-flock">
          <p>{props.more ? 'She gives up her own loop for theirs.' : 'Two ships or more fly her loop together, leave together, and share one escort. Each that comes along gives up her own loop for it.'}</p>
          <ul>
            <For each={others()} keyed={(s) => s.id} fallback={<li><span>No other ship of ours can come<small>A liner keeps her timetable, and the rest have work.</small></span></li>}>{(ship) =>
              <li>
                <img src={hullPicture(ship().hull, ship().use)} alt="" />
                <span>{ship().name}<small>{carries(ship())} pods · {lineOf(props.game, ship().id) ? 'on a line of her own' : 'for hire'}</small></span>
                <button class="uc-counter-action" onClick={() => { const { id } = ship(), lead = props.ship; setOpen(false); props.run((game) => joinTheConvoy(game, lead, id)); }}>Come along</button>
              </li>
            }</For>
          </ul>
        </div>
      </Show>
    </>
  );
}
function Flock(props: { game: Game; convoy: Convoy; run: Run }) {
  const ships = createMemo(() => shipsIn(props.game, props.convoy));
  const worst = createMemo(() => worstLeg(props.game, props.convoy.ships[0]));
  const patrol = createMemo(() => { const line = lineOf(props.game, props.convoy.ships[0]); return line && patrolOn(props.game, line.stops.map((s) => s.at)); });
  const [naming, name] = createSignal(false);
  const [draft, setDraft] = createSignal('');
  const beside: readonly (Guard | undefined)[] = [undefined, 'cutter', 'patrol'];
  const order = (move: (game: Game, id: string) => Did) => { const { id } = props.convoy; props.run((game) => move(game, id)); };
  return (
    <section class="uc-flock" data-alarm={!!props.convoy.raid?.asked} aria-label={called(props.convoy)}>
      <header>
        <h4>{called(props.convoy)}</h4>
        <small>{props.convoy.legs} legs together{props.convoy.held ? ', ' + props.convoy.held + ' raids that took nothing' : ''}{props.convoy.lost ? ', ' + props.convoy.lost + ' pods lost' : ''}</small>
      </header>
      <Show when={props.convoy.raid?.asked} fallback={<p>{convoyWhere(props.game, props.convoy)}</p>}>
        <p data-warn>{raidWords(props.convoy)} They wait until {dateAt(props.game, props.convoy.raid!.until)}.</p>
        <Ways ways={waysOf(props.game, props.convoy, props.run)} />
        <Odds game={props.game} convoy={props.convoy} />
      </Show>
      <ul>
        <For each={ships()} keyed={(s) => s.id}>{(ship, i) =>
          <li>
            <img src={hullPicture(ship().hull, ship().use)} alt="" />
            <span>{ship().name}<small>{i() ? '' : 'In front · '}{holds(lineOf(props.game, ship().id)!)}</small></span>
            <div>
              <Show when={i()}><button class="uc-counter-action" data-quiet onClick={() => { const { id } = ship(); order((game, convoy) => leadConvoy(game, convoy, id)); }}>To the front</button></Show>
              <button class="uc-counter-action" data-quiet onClick={() => { const { id } = ship(); props.run((game) => leaveTheConvoy(game, id)); }} aria-label={ship().name + ' leaves the convoy'}>Leave</button>
            </div>
          </li>
        }</For>
      </ul>
      <div class="uc-fuel-choice" role="group" aria-label="Who flies beside them">
        <span>Who flies beside them</span>
        <div class="uc-co-chips">
          <For each={beside}>{(guard) =>
            <button class="uc-co-chip" aria-pressed={props.convoy.guard === guard ? 'true' : 'false'} disabled={!!guardHold(props.game, props.convoy, guard)} onClick={() => order((game, id) => guardConvoy(game, id, guard))}>
              {guard === 'patrol' && patrol() ? 'A patrol of ' + nameOf(patrol()!) : guard ? guards[guard].name + (guards[guard].day ? ' · ' + cr(guards[guard].day) + ' a day' : '') : 'Nobody'}
            </button>
          }</For>
        </div>
        <p>{props.convoy.guard ? guards[props.convoy.guard].word : 'It costs nothing until somebody comes.'}{guardHold(props.game, props.convoy, 'patrol') ? ' ' + guardHold(props.game, props.convoy, 'patrol') : ''}</p>
        <Show when={worst()}>{(leg) => <p data-warn={leg().risk > 0.12}>{leg().risk > 0 ? 'The worst leg is ' + placeName(props.game, leg().from) + ' to ' + placeName(props.game, leg().to) + ': raiders on ' + percent(leg().risk) + ' of the trips, with what is aboard now. Fuel draws them.' : 'No raiders on this loop, as they fly now.'}</p>}</Show>
      </div>
      <div class="uc-fuel-choice" role="group" aria-label="When raiders come and we do not answer">
        <span>When raiders come and we do not answer</span>
        <div class="uc-co-chips">
          <For each={standings}>{(how) => <button class="uc-co-chip" aria-pressed={props.convoy.standing === how ? 'true' : 'false'} onClick={() => order((game, id) => standingOrder(game, id, how))}>{standingNames[how]}</button>}</For>
          <button class="uc-co-chip" aria-pressed={props.convoy.trust ? 'true' : 'false'} onClick={() => { const on = !props.convoy.trust; order((game, id) => trustConvoy(game, id, on)); }}>Do not ask us at all</button>
        </div>
      </div>
      <Show when={props.convoy.ships.length < CONVOY_MOST}><Gather game={props.game} ship={props.convoy.ships[0]} run={props.run} more /></Show>
      <Show when={naming()} fallback={<button class="uc-co-rename" onClick={() => { setDraft(''); name(true); }}><Icon name="deed" size={16} />Another name</button>}>
        <form class="uc-co-name" data-row onSubmit={(event) => { event.preventDefault(); const to = draft(); order((game, id) => nameConvoy(game, id, to)); name(false); }}>
          <label><span>What they are called</span><input ref={(field) => { requestAnimationFrame(() => field.focus({ preventScroll: true })); }} value={draft()} maxlength="24" placeholder={props.convoy.name} autocomplete="off" onInput={(event) => setDraft(event.currentTarget.value)} /></label>
          <button class="uc-counter-action" disabled={!draft().trim()}>Save</button>
          <button type="button" class="uc-counter-action" data-quiet onClick={() => name(false)}>Keep</button>
        </form>
      </Show>
    </section>
  );
}

/** Our own convoys at this port, in the convoy office: she can fly in front of one. */
export function OwnConvoys(props: { game: Game; town: TownId; run: Run }) {
  const here = createMemo(() => convoysHere(props.game, props.town));
  return (
    <For each={here()} keyed={(c) => c.id}>{(convoy) => {
      const hold = createMemo(() => takeHold(props.game, convoy()));
      return (
        <section class="uc-flock" aria-label={called(convoy())}>
          <header><h4>{called(convoy())}</h4><small>Ours · {convoy().ships.length} ships for {placeName(props.game, convoy().lane!.to)}</small></header>
          <p>{convoy().ours ? 'They wait for us until ' + dateAt(props.game, convoy().ours!.until) + '. Set a course for ' + placeName(props.game, convoy().lane!.to) + ', and they burn when we do.' : 'They cast off on ' + dateAt(props.game, convoy().lane!.left) + '. If ' + props.game.name + ' flies in front they wait up to ' + WAITS + ' days for her. Nobody pays us for it, but raiders ask us first, and not them.'}</p>
          <Show when={convoy().ours} fallback={<>
            <button class="uc-counter-action" disabled={!!hold()} onClick={() => { const { id } = convoy(); props.run((game) => takeLead(game, id)); }}><Icon name="convoy" size={17} />Fly in front of them</button>
            <Show when={hold()}>{(why) => <p data-warn>{why()}</p>}</Show>
          </>}>
            <Sure label="Let them go by themselves" ask="They cast off without us." yes="Let them go" onYes={() => { const { id } = convoy(); props.run((game) => giveUpLead(game, id)); }} />
          </Show>
        </section>
      );
    }}</For>
  );
}
