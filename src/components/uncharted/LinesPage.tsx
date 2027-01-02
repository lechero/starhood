import { For, Match, Show, Switch, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { endLine, escortLine, hullName, lineHold, restLine, startLine, VI, viForSale } from '~/lib/uncharted/company';
import { lineOf } from '~/lib/uncharted/company-books';
import type { Plan } from '~/lib/uncharted/company-plans';
import type { Line, Stop } from '~/lib/uncharted/company-types';
import { bestPlans, firstLoop, fleetOf, liesAt, loadsWords, loopOf, loopsToTry, shipState, signed, signOf, standing, stopNames } from '~/lib/uncharted/company-views';
import { aboard, cargoWords, carries, inNet, ESCORT, hauls, shipOf } from '~/lib/uncharted/lines';
import { convoyById, convoyOf, lure } from '~/lib/uncharted/tanker-convoy';
import { hullPicture, uses, type OldShip } from '~/lib/uncharted/old-hulls';
import { perDay, shipWord } from '~/lib/uncharted/old-ships';
import { escortShare } from '~/lib/uncharted/powers-standing';
import { cr, daysOf, type TownId } from '~/lib/uncharted/types';
import { BoardBlank } from './BoardHead';
import { bringUp, Sure } from './CompanyKeys';
import { FuelCard } from './FuelDesk';
import { Icon } from './icons';
import { LineEditor } from './LineEditor';
import { createPlanner } from './line-plans';
import { LineLoop } from './LineLoop';
import { usePlay } from './play';
import { showPart } from './RingMenu';
import { hallWord, isLiner } from '~/lib/uncharted/passengers';
import { Refits } from './Refits';
import type { PageProps } from './ShipPages';
import { ConvoyOrders } from './TankerConvoy';
import { ShipTrim } from './ShipTrim';
import './company.css';

/** Every old ship of ours, and the line she flies. */
export function LinesPage(props: PageProps) {
  let page!: HTMLDivElement;
  const { game } = usePlay(() => props.deck, () => props.ui);
  // By name only: the cards stay where they are while the clock runs, and each reads its own ship.
  const names = createMemo(() => fleetOf(game()).map((row) => row.ship.id).join('|'));
  const ids = createMemo(() => names().split('|').filter(Boolean));
  const at = createMemo(() => standing(game()));
  const [picked, pick] = createSignal<string>();
  // A single ship needs no press to be seen.
  const open = () => picked() ?? (ids().length === 1 ? ids()[0] : '');
  // An alert, a line of news or a pod means one ship: her card opens, and the page goes to it.
  createEffect(() => {
    const aim = props.ui.aim();
    // A convoy is on the card of the ship in front of it, and tanks and contracts are on the card for fuel.
    const means = aim?.startsWith('convoy/') ? convoyById(game(), aim.slice(7))?.ships[0] : aim && /^(supply|tank)\//.test(aim) ? 'fuel' : aim;
    return means && (means === 'fuel' || ids().includes(means)) ? means : undefined;
  }, (aim) => {
    if (!aim) return;
    pick(aim);
    props.ui.setAim(undefined);
    showPart(() => page, aim);
  });
  return (
    <div ref={page} class="uc-scroll uc-own-page">
      <div class="uc-office uc-counter uc-co">
        <Show when={game().company} fallback={
          <BoardBlank icon="lines" title="Lines of our own" text="A line is an old ship of ours that goes round the same few stops for as long as we like. She sells what our rock digs, brings it what it needs, and never asks for orders twice.">
            <button class="uc-go" onClick={() => props.open('company')}><Icon name="company" size={18} />First the company</button>
          </BoardBlank>
        }>
          <Show when={ids().length} fallback={
            <BoardBlank icon="hull" title="No ship yet" text={viForSale(game()) ? VI.name + ' lies for sale at Occator Exchange, and she could fly for us tomorrow. The dealers at the way stations have other hulls, and a hull works makes freighters of them.' : 'The dealers at the way stations sell old hulls, and a hull works makes freighters of them.'}>
              <button class="uc-go" onClick={() => props.open('company')}><Icon name="company" size={18} />To the company</button>
            </BoardBlank>
          }>
            <p class="uc-co-sum"><span><b>{game().company!.lines.length}</b> of {at().lines} lines flown</span><span><b>{ids().length}</b> of {at().papers} ships</span></p>
            <For each={ids()}>{(id) => <ShipCard {...props} id={id} open={open() === id} turn={() => { const on = open() !== id; pick(on ? id : ''); if (on) bringUp(() => page, id); }} go={props.open} />}</For>
          </Show>
          <FuelCard game={game()} run={props.run} open={open() === 'fuel'} turn={() => { const on = open() !== 'fuel'; pick(on ? 'fuel' : ''); if (on) bringUp(() => page, 'fuel'); }} />
        </Show>
      </div>
    </div>
  );
}

function ShipCard(props: Omit<PageProps, 'open'> & { id: string; open: boolean; turn: () => void; go: PageProps['open'] }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const ship = createMemo(() => shipOf(game(), props.id));
  const line = createMemo(() => lineOf(game(), props.id));
  const state = createMemo(() => (ship() ? shipState(game(), ship()!) : 'other'));
  const can = () => state() === 'line' || state() === 'free';
  return (
    <Show when={ship()}>{(ship) => {
      const word = createMemo(() => (line() ? loopOf(game(), line()!).text : state() === 'free' ? 'Flies for others' : shipWord(game(), ship())));
      const share = createMemo(() => (line() ? loopOf(game(), line()!) : undefined));
      const last = () => line()?.last;
      return (
        <article class="uc-supply uc-co-card" data-part={props.id} data-open={props.open && can()} data-state={state()} data-laid={!!line()?.laid}>
          <button class="uc-co-head" disabled={!can()} aria-expanded={can() ? (props.open ? 'true' : 'false') : undefined} onClick={() => props.turn()}>
            <img src={hullPicture(ship().hull, state() === 'busy' && !ship().refit?.until ? undefined : ship().use)} alt="" />
            <span>
              <strong>{ship().name}</strong>
              <small>{hullName(ship())}{can() ? ' · ' + carries(ship()) + (isLiner(ship()) ? ' berths' : ' pods') : ship().use ? ' · ' + uses[ship().use!].name : ''}</small>
              <em>{word()}</em>
            </span>
            <Show when={can()}>
              <b data-sign={line() ? signOf(last()?.cr ?? 0) : 'none'}>
                {line() ? (last() ? signed(last()!.cr) : 'First loop') : cr(perDay(ship()))}
                <Show when={!line() || last()}><small>{last() ? 'in ' + daysOf(last()!.days) : 'a day'}</small></Show>
              </b>
              <Glyph name="down" size={16} />
            </Show>
            <Show when={share()}>{(loop) =>
              <i class="uc-co-leg" aria-hidden="true"><i style={{ transform: `translateX(${(100 * (loop().state === 'loads' ? 0 : loop().share)).toFixed(1)}%)` }} /></i>
            }</Show>
          </button>
          <Show when={props.open && can()}>
            <div class="uc-co-body">
              <Switch>
                <Match when={line()}>{(line) => <OnLine {...props} ship={ship()} line={line()} />}</Match>
                <Match when={state() === 'free'}><ForHire {...props} ship={ship()} /></Match>
              </Switch>
            </div>
          </Show>
        </article>
      );
    }}</Show>
  );
}

/** A ship on her line: the loop, what she carries, what it brings in, and her orders. */
function OnLine(props: Pick<PageProps, 'deck' | 'ui' | 'run'> & { ship: OldShip; line: Line }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const [table, edit] = createSignal<Stop[]>();
  const loop = createMemo(() => loopOf(game(), props.line));
  const id = () => props.ship.id;
  return (
    <>
      <Show when={!table()} fallback={<LineEditor game={game} ship={props.ship} from={table()!} run={props.run} done={() => edit(undefined)} />}>
        <LineLoop stops={loop().stops} at={loop().at} state={loop().state} label={props.ship.name + '. ' + loop().text + '. Her stops: ' + stopNames(game(), props.line.stops).join(', ') + '.'} />
        <dl class="uc-co-facts">
          <div data-wide><dt>Aboard, {isLiner(props.ship) ? (props.line.guests?.n ?? 0) + ' of ' + carries(props.ship) + ' berths' : aboard(props.line) - inNet(props.ship, props.line) + ' of ' + carries(props.ship) + ' pods' + (inNet(props.ship, props.line) ? ', and her net' : '')}</dt><dd>{cargoWords(props.line)}</dd></div>
          <div><dt>The last loop</dt><dd><Show when={props.line.last} fallback="She is on her first">{(last) => <><b data-sign={signOf(last().cr)}>{signed(last().cr)}</b> in {daysOf(last().days)}</>}</Show></dd></div>
          <div><dt>This loop so far</dt><dd><b data-sign={signOf(props.line.sum)}>{signed(props.line.sum)}</b></dd></div>
        </dl>
        <ShipTrim ship={props.ship} />
        <Refits game={game} ship={props.ship} stops={props.line.stops} run={props.run} />
        <ol class="uc-co-stops" aria-label="Her stops">
          <For each={props.line.stops} keyed={false}>{(stop, i) =>
            <li><b>{i + 1}</b><span>{stopNames(game(), [stop()])[0]}<small>{isLiner(props.ship) ? hallWord(game(), stop().at as TownId) : stop().loads.length ? 'Loads: ' + loadsWords(stop().loads) : 'Loads nothing'}</small></span></li>
          }</For>
        </ol>
        <div class="uc-co-orders">
          <button class={props.line.rest ? 'uc-go' : 'uc-counter-action'} onClick={() => { const ship = id(), rest = !props.line.rest; props.run((game) => restLine(game, ship, rest)); }}>
            <Icon name={props.line.rest ? 'away' : 'clock'} size={17} />{props.line.rest ? (props.line.laid ? 'Send her off again' : 'Do not wait after all') : 'Wait at the next stop'}
          </button>
          <button class="uc-counter-action" onClick={() => edit(props.line.stops)}><Icon name="lines" size={17} />Change the stops</button>
          <Show when={!convoyOf(game(), id())}><button class="uc-counter-action" aria-pressed={props.line.escort ? 'true' : 'false'} onClick={() => { const ship = id(), on = !props.line.escort; props.run((game) => escortLine(game, ship, on)); }}>
            <Icon name="shield" size={17} /><span>{props.line.escort ? 'A cutter flies with her' : 'Send a cutter with her'}<small>{props.line.escort ? 'Press to send it home' : (escortShare(game()) ? cr(Math.round(ESCORT * escortShare(game()))) + ' a day' : 'Ironvale asks nothing for it') + (lure(props.line.cargo) > 1 ? ', and raiders think twice' : ', and nobody raids her')}</small></span>
          </button></Show>
          <Sure label="Take her off the line" icon="docking" ask={aboard(props.line) ? 'Her cargo goes for half.' : props.line.guests ? 'Her passengers will not pay.' : 'She is for hire again.'} yes="Take her off" onYes={() => { const ship = id(); props.run((game) => endLine(game, ship)); }} />
        </div>
        <Show when={hauls(props.ship)}><ConvoyOrders game={game()} ship={id()} run={props.run} /></Show>
      </Show>
    </>
  );
}

/** A ship that flies for others: the three lines that would bring in most, and one put together by hand. */
function ForHire(props: Pick<PageProps, 'deck' | 'ui' | 'run'> & { ship: OldShip }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const [plans, setPlans] = createSignal<Plan[]>();
  const [table, edit] = createSignal<Stop[]>();
  const hold = createMemo(() => lineHold(game(), props.ship.id));
  const planner = createPlanner();
  // Reckoned once, when her card is opened. The clock does not ask again.
  onSettled(() => {
    const now = game(), lists = loopsToTry(now, undefined, props.ship);
    if (!lineHold(now, props.ship.id)) planner.reckon(now, props.ship.id, lists, (said) => setPlans(bestPlans(lists, said)));
    return () => planner.stop();
  });
  return (
    <Show when={!hold()} fallback={<p class="uc-hint">{hold()}</p>}>
      <Show when={!table()} fallback={<LineEditor game={game} ship={props.ship} from={table()!} run={props.run} done={(given) => { edit(undefined); if (given) props.ui.setAim(props.ship.id); }} />}>
        <p class="uc-co-lead">For hire she earns <b>{cr(perDay(props.ship))} a day</b>, and lies at {liesAt(game(), props.ship)}. On a line she could bring in:</p>
        <Show when={plans()} fallback={<div class="uc-co-wait" role="status"><i /><i /><i /><span class="uc-co-told">Looking for lines</span></div>}>{(plans) =>
          <div class="uc-co-plans">
            <For each={plans()} fallback={<p class="uc-hint">None of the ports we know makes a line that pays today. A base with something to sell would.</p>}>{(plan) =>
              <button onClick={() => { const { id } = props.ship, { stops } = plan; props.run((game) => startLine(game, id, stops)); props.ui.setAim(id); }}>
                <span>{stopNames(game(), plan.stops).join(' – ')}<small>{daysOf(plan.said.days)} a loop{plan.said.there > 4 ? ', and ' + daysOf(plan.said.there) + ' to get there' : ''}</small></span>
                <b>{cr(plan.said.perDay)}<small>a day</small></b>
                <Glyph name="right" size={16} />
              </button>
            }</For>
          </div>
        }</Show>
        <ShipTrim ship={props.ship} />
        <Refits game={game} ship={props.ship} stops={plans()?.[0]?.stops} run={props.run} />
        <button class="uc-counter-action" data-quiet onClick={() => edit(plans()?.[0]?.stops ?? firstLoop(game(), props.ship))}><Icon name="lines" size={17} />Another line</button>
      </Show>
    </Show>
  );
}
