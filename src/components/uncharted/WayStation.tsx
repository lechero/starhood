import { For, Match, Show, Switch, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { wayPicture, type WayStation } from '~/lib/uncharted/anchorages';
import { daysAboard } from '~/lib/uncharted/harbour';
import { HOUR, cr, daysOf } from '~/lib/uncharted/types';
import { figure, sheet } from '~/lib/uncharted/upgrades';
import {
  buyStopFuel, buyStopStores, lastFill, leaving, refitAtStop, repairAtStop, stopFuel, stopRefits, stopRepair, stopStores, takeLastFill,
} from '~/lib/uncharted/way-station';
import { CounterOrder } from './CounterTools';
import { CounterTabs } from './CounterTabs';
import { beltReach } from '~/lib/flight/belt-reaches';
import { deskRows, ownerOfCamp, sellAtDesk } from '~/lib/uncharted/belt-trade';
import { goodsNames } from '~/lib/uncharted/goods';
import { Buy, Supply } from './Harbour';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { wayTabs } from './way-tabs';
import { WayDealer, WayLab, WayTrade, WayWorks } from './WayTrades';
import { span, tank, tonnes } from '~/lib/uncharted/readings';
import './way-station.css';

// What a way station offers, as a board on the deck: there is no town to go
// ashore to. What the place is known for comes first. Every one of them has a
// page of supplies: fuel, then stores, then the slip, where it has one.

interface WayProps { deck: DeckFrame; ui: Ui; stop: WayStation }

/** The station with its name, for Nearby. */
export function WayCard(props: { stop: WayStation; onOpen?: () => void; quiet?: boolean }) {
  return (
    <article class="uc-portcard uc-waycard" style={{ '--ink': props.stop.point.color }}>
      <img class="uc-art" src={wayPicture(props.stop.id)} alt="" />
      <div>
        <small>{props.stop.point.designation} · {props.stop.role}</small>
        <b>{props.stop.name}</b>
      </div>
      <Show when={props.onOpen}>{(open) =>
        <button class="uc-go" data-quiet={props.quiet} onClick={() => open()()}><Icon name={wayTabs(props.stop)[0].icon} size={17} />{wayTabs(props.stop)[0].label}</button>
      }</Show>
    </article>
  );
}

export function WayServices(props: WayProps) {
  const tabs = createMemo(() => wayTabs(props.stop));
  const page = createMemo(() => tabs().find((tab) => tab.id === props.ui.wayPage())?.id ?? tabs()[0].id);
  return (
    <div class="uc-office uc-way">
      <Show when={tabs().length > 1}>
        <CounterTabs label={props.stop.name} tabs={tabs()} active={page()} ui={props.ui} onTab={(tab) => { props.ui.setWayPage(tab); }} />
      </Show>
      <Switch fallback={<Supplies {...props} />}>
        <Match when={page() === 'ships'}><WayDealer {...props} /></Match>
        <Match when={page() === 'works'}><WayWorks {...props} /></Match>
        <Match when={page() === 'lab'}><WayLab {...props} /></Match>
        <Match when={page() === 'trade'}><WayTrade {...props} /></Match>
      </Switch>
      <button class="uc-go uc-nav-key" data-quiet onClick={() => { props.ui.setBoard(undefined); props.deck.destinations(); }}>
        <Glyph name="compass" size={20} /> Navigation <span>Plot a course <Glyph name="right" /></span>
      </button>
    </div>
  );
}

function Supplies(props: WayProps) {
  const { game, act, fuel, pour } = usePlay(() => props.deck, () => props.ui);
  const limit = () => sheet(game()).tankKg;
  const closed = () => !['arrived', 'parked'].includes(props.deck.status().phase);
  const on = createMemo(() => leaving(game(), props.stop, fuel()));
  const tanks = createMemo(() => stopFuel(game(), props.stop, fuel()));
  const tonne = createMemo(() => stopFuel(game(), props.stop, fuel(), 1000));
  const last = createMemo(() => lastFill(game(), props.stop, fuel()));
  const fuelOff = () => (tanks().full ? 'Full' : closed() ? 'Line closed' : !tanks().kg ? 'No credits' : undefined);
  const aboard = () => Math.floor(daysAboard(game()));
  const stores = createMemo(() => stopStores(game(), props.stop, fuel()));
  const ten = createMemo(() => stopStores(game(), props.stop, fuel(), aboard() + 10));
  const storesOff = () => (stores().full ? 'Full' : !stores().units ? 'Low funds' : undefined);
  const hull = createMemo(() => (props.stop.repair ? stopRepair(game(), props.stop, fuel()) : undefined));
  const refits = createMemo(() => stopRefits(game(), props.stop));
  const fill = (kg: number) => {
    const stop = props.stop;
    pour(kg, (g, taken) => buyStopFuel(g, stop, taken));
  };
  const provision = (days?: number) => {
    const stop = props.stop, aboard = fuel();
    act((g) => buyStopStores(g, stop, aboard, days));
  };
  return (
    <div class="uc-way-page">
      <section class="uc-supply">
        <Supply name="Fuel" rate={cr(props.stop.fuelPerTonne) + ' / tonne'} value={fuel()} max={limit()}
          reading={tank(fuel(), limit())}
          warning={closed() ? 'Clear the course before refuelling.' : on().on && fuel() < on().on!.fuelKg
            ? 'Allow ' + tonnes(on().on!.fuelKg, 'up') + ' for ' + on().port + '. No port takes less' : undefined} />
        <Show when={last()} fallback={
          <div class="uc-buys">
            <Buy primary label={tanks().partial ? 'Partial fill' : 'Fill the tanks'} amount={'+' + tonnes(tanks().kg)}
              cost={tanks().cost} off={fuelOff()} onBuy={() => fill(tanks().kg)} />
            <Buy label="Add 1 tonne" cost={tonne().cost}
              off={fuelOff() ?? (tonne().room < 1000 ? 'No room' : tonne().partial ? 'Low funds' : undefined)} onBuy={() => fill(tonne().kg)} />
          </div>
        }>{(way) =>
          <CounterOrder icon="fuel" label={'Fuel for the way to ' + way().port} note={'+' + tonnes(way().kg) + ' for what is in the purse'}
            price={way().cost} off={closed() ? 'Line closed' : undefined}
            onOrder={() => { const stop = props.stop; pour(way().kg, (g, taken) => takeLastFill(g, stop, taken)); }} />
        }</Show>
      </section>
      <section class="uc-supply uc-stores">
        <Supply name="Provisions" rate={cr(props.stop.provisionsPerHeadDay) + ' per person/day · ' + stores().heads + ' aboard'}
          value={daysAboard(game())} max={stores().limit} reading={aboard() + ' / ' + daysOf(stores().limit)} />
        <div class="uc-buys">
          <Buy primary label={stores().partial ? 'Partial restock' : 'Full stores'}
            amount={stores().partial ? daysOf(Math.floor(stores().days)) + ' total' : undefined}
            cost={stores().cost} off={storesOff()} onBuy={() => provision()} />
          <Buy label={'Add ' + daysOf(stores().full ? 10 : Math.min(10, ten().limit - aboard()))}
            cost={ten().cost} off={storesOff() ?? (ten().partial ? 'Low funds' : undefined)} onBuy={() => provision(aboard() + 10)} />
        </div>
      </section>
      <Show when={hull()}>{(quote) =>
        <section class="uc-supply uc-repairs">
          <header>
            <Icon name="hull" size={26} />
            <div><h3>Hull repairs</h3><small>{cr(quote().rate)} per point</small></div>
            <strong>{game().hull} / {quote().max}</strong>
          </header>
          <Show when={quote().worn} fallback={<div class="uc-sound"><Icon name="paid" /> Her hull is sound</div>}>
            <CounterOrder icon="bench" label={quote().points < quote().worn ? 'Partial repair' : 'Mend her hull'}
              off={quote().points ? undefined : on().kept ? cr(on().kept) + ' is kept for fuel' : 'Not enough credits for one point.'}
              note={quote().points ? '+' + quote().points + ' hull · ' + span(quote().hours * HOUR) + ' on the slip' : undefined}
              price={quote().points ? quote().cost : undefined}
              onOrder={() => { const stop = props.stop, aboard = fuel(); act((g) => repairAtStop(g, stop, aboard)); }} />
          </Show>
        </section>
      }</Show>
      <Show when={beltReach(props.stop.id)}>{(reach) => <>
        <Show when={reach().camp}>
          <section class="uc-supply uc-way-desk">
            <header>
              <Icon name="claim" size={26} />
              <div><h3>Ore desk</h3><small>{ownerOfCamp(reach().id).name}. It pays less than Occator, and it is here</small></div>
            </header>
            <For each={deskRows(game())} keyed={(row) => row.goods} fallback={<p class="uc-hint">Nothing in the hold that they buy here.</p>}>{(row) =>
              <CounterOrder icon="paid" label={'Sell ' + row().pods + (row().pods === 1 ? ' pod of ' : ' pods of ') + goodsNames[row().goods].toLowerCase()} note={cr(row().price) + ' a pod'}
                price={row().pods * row().price} onOrder={() => { const { goods } = row(); act((g) => sellAtDesk(g, goods)); }} />
            }</For>
          </section>
        </Show>
        <button class="uc-go uc-nav-key" data-quiet onClick={() => { props.ui.setBoard(undefined); props.ui.showBelt(reach().id); }}>
          <Glyph name="orbit" size={20} /> Look at the belt <span>Scout from here <Glyph name="right" /></span>
        </button>
      </>}</Show>
      <Show when={props.stop.yard}>
        <details class="uc-reports uc-way-refits">
          <summary>Refits · {refits().length || 'nothing'} to fit here</summary>
          <For each={refits()} keyed={(offer) => offer.line.id}>{(offer) =>
            <CounterOrder icon="yard" label={offer().line.name + ' · tier ' + offer().next}
              note={offer().from + ' → ' + figure(offer().line, offer().to!) + ' · ' + span(offer().hours! * HOUR) + ' on the slip'}
              price={offer().price} purse={on().spare}
              onOrder={() => {
                const stop = props.stop, aboard = fuel(), { id } = offer().line;
                act((g) => refitAtStop(g, stop, aboard, id));
              }} />
          }</For>
        </details>
      </Show>
      <p class="uc-hint">A buoy costs nothing, for as long as you like. {beltReach(props.stop.id) ? 'There is no harbour and no job board here. ' : ''}The way to {on().port ?? 'a port'} takes the least fuel.</p>
    </div>
  );
}
