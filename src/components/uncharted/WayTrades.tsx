import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { mooredAt, wayStation, type WayStation } from '~/lib/uncharted/anchorages';
import { papersFor } from '~/lib/uncharted/company';
import { lineOf } from '~/lib/uncharted/company-books';
import { freePods } from '~/lib/uncharted/goods';
import { giveBack, handIn, offers, PRIZE, PRIZE_AFTER, takeTrial, trialAt, TRIALS_MOST } from '~/lib/uncharted/labs';
import { whereIs } from '~/lib/uncharted/lines';
import { hullClasses, hullPicture, uses, type OldShip } from '~/lib/uncharted/old-hulls';
import {
  buyShip, collectFleet, fleetPay, perDay, plans, rebuild, resale, scrap, scrapValue, sellShip, shipsFor, shipWord, stageOf, tows, waitingAt, type ShipOffer,
} from '~/lib/uncharted/old-ships';
import { freightOf } from '~/lib/uncharted/port-kit';
import { cr, daysOf, type Game } from '~/lib/uncharted/types';
import { forSale, handTo, restockDays, takeFrom, wanted, type Line } from '~/lib/uncharted/way-trade';
import { leaving } from '~/lib/uncharted/way-station';
import { openAbout } from './company-open';
import { CounterOrder, ReturnOrder } from './CounterTools';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { ShipTrim } from './ShipTrim';
import './way-trades.css';
import './company.css';

// What some way stations do besides filling tanks: a counter for a few goods, a
// laboratory with errands, old ships for sale, and a works that makes something
// of them. Each is one page of the Buoy board.

interface TradeProps { deck: DeckFrame; ui: Ui; stop: WayStation }
const podsOf = (n: number) => (n === 1 ? '1 pod' : n + ' pods');
/** What is left to spend here once the fuel for the way to a port is put by. */
function Spare(props: { game: Game; stop: WayStation; fuel: number }) {
  const on = createMemo(() => leaving(props.game, props.stop, props.fuel));
  return (
    <Show when={on().kept}>
      <p class="uc-way-kept"><Icon name="fuel" size={15} /> {cr(Math.min(on().kept, props.game.purse))} stays in the purse for the fuel to {on().port}.</p>
    </Show>
  );
}

export function WayTrade(props: TradeProps) {
  const { game, act, fuel } = usePlay(() => props.deck, () => props.ui);
  const sells = createMemo(() => forSale(game(), props.stop, fuel()));
  const buys = createMemo(() => wanted(game(), props.stop));
  const take = (line: Line, pods: number) => {
    const stop = props.stop, aboard = fuel();
    act((g) => takeFrom(g, stop, aboard, line.goods, pods));
  };
  const hand = (line: Line, pods: number) => {
    const stop = props.stop;
    act((g) => handTo(g, stop, line.goods, pods));
  };
  const why = (line: Line, selling: boolean) =>
    !line.left ? 'In ' + daysOf(restockDays(game())) + ' again' : line.most ? undefined : selling ? 'None aboard' : freePods(game()) ? 'Low funds' : 'Hold is full';
  const list = (lines: () => Line[], selling: boolean) => (
    <For each={lines()} keyed={(line) => line.goods}>{(line) =>
      <article class="uc-way-line" data-sell={selling} aria-label={line().name}>
        <img src={freightOf(line().goods).small} alt="" />
        <div>
          <strong>{line().name}</strong>
          <small>{line().why} · {line().left ? (selling ? 'takes ' : '') + podsOf(line().left) + (selling ? ' more' : ' left') : selling ? 'has enough' : 'sold out'}{line().own ? ' · ' + line().own + ' aboard' : ''}</small>
        </div>
        <b>{cr(line().price)}</b>
        <Show when={line().most} fallback={<em>{why(line(), selling)}</em>}>
          <div class="uc-way-deal">
            <button class="uc-counter-action" data-quiet aria-label={(selling ? 'Sell' : 'Buy') + ' 1 pod of ' + line().name}
              onClick={() => (selling ? hand : take)(line(), 1)}>{selling ? 'Sell' : 'Buy'} 1</button>
            <Show when={line().most > 1}>
              <button class="uc-counter-action" aria-label={(selling ? 'Sell ' : 'Buy ') + line().most + ' pods of ' + line().name}
                onClick={() => (selling ? hand : take)(line(), line().most)}>{selling ? 'Sell' : 'Buy'} {line().most} <b>{cr(line().most * line().price)}</b></button>
            </Show>
          </div>
        </Show>
      </article>
    }</For>
  );
  return (
    <div class="uc-way-page">
      <Show when={sells().length}>
        <h3 class="uc-notes-title">They have</h3>
        {list(sells, false)}
      </Show>
      <Show when={buys().length}>
        <h3 class="uc-notes-title">They want</h3>
        {list(buys, true)}
      </Show>
      <p class="uc-hint">One price for everybody, and so many pods in ten days. {podsOf(freePods(game()))} free in the hold.</p>
      <Show when={sells().length}><Spare game={game()} stop={props.stop} fuel={fuel()} /></Show>
    </div>
  );
}

export function WayLab(props: TradeProps) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const held = createMemo(() => (game().trials ?? []).map((trial) => ({ trial, ...trialAt(game(), trial, props.stop) })).sort((a, b) => Number(b.here) - Number(a.here)));
  const open = createMemo(() => offers(game(), props.stop));
  const done = () => game().science?.done ?? 0;
  const off = (pods: number) =>
    held().length >= TRIALS_MOST ? 'You have ' + TRIALS_MOST + ' aboard already' : pods > freePods(game()) ? 'Needs room for ' + podsOf(pods) : undefined;
  return (
    <div class="uc-way-page">
      <p class="uc-way-lead"><Icon name="lab" size={18} /> They look into {props.stop.lab}, and have no ship of their own.</p>
      <Show when={held().length}>
        <h3 class="uc-notes-title">Aboard</h3>
        <For each={held()} keyed={(row) => row.trial.id}>{(row) => <>
          <Show when={row().here} fallback={
            <div class="uc-trial" data-late={row().late}>
              <Icon name="lab" size={22} />
              <span>{row().trial.name}<small>{row().word} · {podsOf(row().trial.pods)}</small></span>
              <b>{cr(row().pay)}</b>
            </div>
          }>
            <CounterOrder icon="lab" label={'Hand in: ' + row().trial.name} meant note={podsOf(row().trial.pods) + (row().late ? ' · late, half the pay' : ' · all in one piece')}
              price={row().pay} onOrder={() => { const stop = props.stop, { id } = row().trial; act((g) => handIn(g, stop, id)); }} />
          </Show>
        </>}</For>
      </Show>
      <h3 class="uc-notes-title">To be flown</h3>
      <For each={open()} keyed={(offer) => offer.id} fallback={<p class="uc-hint">Both are with somebody by now. They think of new ones every two weeks.</p>}>{(offer) =>
        <CounterOrder icon={offer().to ? 'convoy' : 'clock'} label={offer().name} off={off(offer().pods)} price={offer().pay}
          note={podsOf(offer().pods) + ' · ' + (offer().to ? 'to ' + wayStation(offer().to)!.name + ' within ' + daysOf(offer().days) : 'keep it aboard for ' + daysOf(offer().days) + ', then to any laboratory')}
          onOrder={() => { const stop = props.stop, { id } = offer(); act((g) => takeTrial(g, stop, id)); }} />
      }</For>
      <Show when={!game().science?.prize}>
        <div class="uc-way-prize">
          <span>A share of the prize<small>{Math.min(done(), PRIZE_AFTER)} of {PRIZE_AFTER} experiments handed in</small></span>
          <b>{cr(PRIZE)}</b>
          <div class="uc-level"><i style={{ width: Math.min(100, (100 * done()) / PRIZE_AFTER) + '%' }} /></div>
        </div>
      </Show>
      <Show when={held().some((row) => !row.here)}>
        <details class="uc-reports">
          <summary>Give one back</summary>
          <For each={held().filter((row) => !row.here)} keyed={(row) => row.trial.id}>{(row) =>
            <CounterOrder icon="lab" label={row().trial.name} note={podsOf(row().trial.pods) + ' ashore, and no pay'}
              onOrder={() => { const stop = props.stop, { id } = row().trial; act((g) => giveBack(g, stop, id)); }} />
          }</For>
        </details>
      </Show>
    </div>
  );
}

/** How much of her is sound, as a bar. */
function Sound(props: { value: number }) {
  return (
    <div class="uc-sound-bar" data-poor={props.value < 50}>
      <small>Sound</small>
      <div class="uc-level" role="meter" aria-label="Sound" aria-valuemin={0} aria-valuemax={100} aria-valuenow={props.value}><i style={{ width: props.value + '%' }} /></div>
      <small>{props.value}%</small>
    </div>
  );
}

export function WayDealer(props: TradeProps) {
  const { game, act, fuel } = usePlay(() => props.deck, () => props.ui);
  const dealer = () => props.stop.dealer!;
  const lot = createMemo(() => shipsFor(game(), props.stop));
  const [picked, pick] = createSignal<string>();
  const [works, setWorks] = createSignal<string>();
  const ours = createMemo(() => (game().oldShips ?? []).filter((ship) => stageOf(game(), ship) === 'working'));
  const spare = createMemo(() => leaving(game(), props.stop, fuel()).spare);
  const papers = createMemo(() => papersFor(game()));
  const full = () => (game().oldShips?.length ?? 0) >= papers();
  const card = (offer: () => ShipOffer) => {
    const kind = () => hullClasses[offer().hull];
    const ways = createMemo(() => tows(game(), props.stop, offer().hull));
    const way = () => ways().find((tow) => tow.works === works()) ?? ways()[0];
    const jobs = createMemo(() => plans(offer(), wayStation(way().works)!));
    const cost = () => offer().price + way().fee;
    return (
      <article class="uc-oldship" data-open={picked() === offer().id}>
        <button class="uc-oldship-head" aria-expanded={picked() === offer().id ? 'true' : 'false'} onClick={() => pick((now) => (now === offer().id ? undefined : offer().id))}>
          <img src={hullPicture(offer().hull)} alt={kind().name + ', a ' + kind().was} />
          <span><small>{kind().name} · {kind().was} · {kind().metres + '\u00a0m'}</small><strong>{offer().name}</strong></span>
          <b>{cr(offer().price)}</b>
        </button>
        <Show when={picked() === offer().id}>
          <div class="uc-oldship-body">
            <p>“{offer().lore}”</p>
            <Sound value={offer().sound} />
            <div class="uc-oldship-uses">
              <small>What can be made of her at {way().name}</small>
              <For each={jobs()} keyed={(job) => job.id}>{(job) =>
                <span><b>{job().name}</b> {cr(job().price)} of work · then {cr(job().earns)} a day</span>
              }</For>
            </div>
            <Show when={game().company && kind().trim}>
              <div class="uc-oldship-uses"><small>On a line of ours, where a Mule is 1. {kind().suits}</small></div>
              <ShipTrim ship={offer()} />
            </Show>
            <div class="uc-lot-size" role="group" aria-label="Where she is towed">
              <For each={ways()} keyed={(tow) => tow.works}>{(tow) =>
                <button aria-pressed={way().works === tow().works ? 'true' : 'false'} onClick={() => { setWorks(tow().works); }}>{tow().name}<small>{daysOf(tow().days)} · {cr(tow().fee)}</small></button>
              }</For>
            </div>
            <CounterOrder icon="deed" label={'Buy ' + offer().name} note={'With the tow to ' + way().name} price={cost()}
              off={full() ? 'Papers for ' + papers() + ' ships, and no more' : cost() > spare() ? cr(cost() - spare()) + ' short' + (spare() < game().purse ? ', with the fuel put by' : '') : undefined}
              onOrder={() => { const stop = props.stop, aboard = fuel(), { id } = offer(), to = way().works; if (act((g) => buyShip(g, stop, aboard, id, to))) pick(undefined); }} />
          </div>
        </Show>
      </article>
    );
  };
  return (
    <div class="uc-way-page">
      <p class="uc-way-lead"><Icon name="hull" size={18} /><span><b>{dealer().name}</b> “{dealer().word}”</span></p>
      <For each={lot()} keyed={(offer) => offer.id} fallback={<p class="uc-hint">All sold. There is a new row every month.</p>}>{card}</For>
      <Show when={ours().length}>
        <details class="uc-reports">
          <summary>Sell one of ours · {ours().length}</summary>
          <For each={ours()} keyed={(ship) => ship.id}>{(ship) =>
            <ReturnOrder label={'Sell ' + ship().name} price={resale(ship())} off={lineOf(game(), ship().id) ? ship().name + ' flies a line for us. Take her off it first.' : undefined} note={uses[ship().use!].name + ', earns ' + cr(perDay(ship())) + ' a day'}
              onConfirm={() => { const stop = props.stop, { id } = ship(); act((g) => sellShip(g, stop, id)); }} />
          }</For>
        </details>
      </Show>
      <p class="uc-hint">None of them flies. A tug takes her to a hull works, and there you say what is made of her. From then on she earns, and pays out at any port or way station.</p>
      <Spare game={game()} stop={props.stop} fuel={fuel()} />
    </div>
  );
}

export function WayWorks(props: TradeProps) {
  const { game, act, fuel } = usePlay(() => props.deck, () => props.ui);
  const waiting = createMemo(() => waitingAt(game(), props.stop));
  const busy = createMemo(() => (game().oldShips ?? []).filter((ship) => ship.works === props.stop.id && ['tow', 'works'].includes(stageOf(game(), ship))));
  const spare = createMemo(() => leaving(game(), props.stop, fuel()).spare);
  return (
    <div class="uc-way-page">
      <Show when={!waiting().length}>
        <p class="uc-way-lead"><Icon name="bench" size={18} />
          {busy().length ? 'Nothing here waits for an order.' : 'Bring them an old ship, and they make something of her. The dealers at Dust Roads and Mothball Row have plenty, and so have the camps at Jupiter.'}</p>
      </Show>
      <For each={waiting()} keyed={(ship) => ship.id}>{(ship) =>
        <article class="uc-oldship" data-open>
          <div class="uc-oldship-head">
            <img src={hullPicture(ship().hull)} alt="" />
            <span><small>{hullClasses[ship().hull].name} · {hullClasses[ship().hull].metres} m</small><strong>{ship().name}</strong></span>
          </div>
          <div class="uc-oldship-body">
            <Sound value={ship().sound} />
            <For each={plans(ship(), props.stop)} keyed={(plan) => plan.id}>{(plan) =>
              <button class="uc-plan" disabled={plan().price > spare()} onClick={() => {
                const stop = props.stop, aboard = fuel(), { id } = ship(), use = plan().id;
                act((g) => rebuild(g, stop, aboard, id, use));
              }}>
                <img src={hullPicture(ship().hull, plan().id)} alt="" />
                <span><strong>{plan().name}</strong><small>{plan().does}</small>
                  <small>{daysOf(plan().days)} in the slip · then <em>{cr(plan().earns)} a day</em></small>
                  <Show when={plan().perk}><small data-perk>{plan().perk}</small></Show>
                  <Show when={plan().price > spare()}><small data-warn>{cr(plan().price - spare())} short</small></Show></span>
                <b>{cr(plan().price)}</b>
              </button>
            }</For>
            <ReturnOrder label="Scrap her" price={scrapValue(ship())} note="Or sell her for the steel." onConfirm={() => { const stop = props.stop, { id } = ship(); act((g) => scrap(g, stop, id)); }} />
          </div>
        </article>
      }</For>
      <Show when={busy().length}>
        <h3 class="uc-notes-title">In the slip and on the way</h3>
        <For each={busy()} keyed={(ship) => ship.id}>{(ship) => <ShipRow game={game()} ship={ship()} />}</For>
      </Show>
      <Show when={waiting().length}><Spare game={game()} stop={props.stop} fuel={fuel()} /></Show>
    </div>
  );
}

function ShipRow(props: { game: Game; ship: OldShip; open?: () => void }) {
  const line = () => lineOf(props.game, props.ship.id);
  const done = () => stageOf(props.game, props.ship) === 'working';
  return (
    <div class="uc-oldship-row" data-stage={stageOf(props.game, props.ship)}>
      <img src={hullPicture(props.ship.hull, done() ? props.ship.use : undefined)} alt="" />
      <span><strong>{props.ship.name}</strong><small>{line() ? 'Flies a line. ' + whereIs(props.game, line()!).text : shipWord(props.game, props.ship)}</small></span>
      <Show when={line() && props.open}><button class="uc-co-to" aria-label={'The line of ' + props.ship.name} onClick={() => props.open?.()}><Icon name="lines" size={16} />Her line</button></Show>
    </div>
  );
}

/** Every old ship she has papers for, and what they have earned, for the Status board. */
export function FleetCard(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, last } = usePlay(() => props.deck, () => props.ui);
  const ships = () => game().oldShips ?? [];
  const due = createMemo(() => fleetPay(game()));
  const berthed = () => game().inPort && (!!game().call || !!mooredAt(game()));
  return (
    <Show when={ships().length}>
      <section class="uc-old-fleet" aria-label="Our old ships">
        <header><small>Our old ships</small><span>{ships().length} of {papersFor(game())}</span></header>
        <For each={ships()} keyed={(ship) => ship.id}>{(ship) => <ShipRow game={game()} ship={ship()} open={() => openAbout(props.ui, game(), ship().id)} />}</For>
        <Show when={due().cr}>
          <button class="uc-deal" disabled={!berthed()} title={berthed() ? undefined : 'Paid at our next berth, at a port or a way station.'} onClick={() => { if (act(collectFleet)) props.deck.tell(last()); }}>
            {berthed() ? 'Collect ' : 'Earned so far: '}{cr(due().cr)}
          </button>
        </Show>
      </section>
    </Show>
  );
}
