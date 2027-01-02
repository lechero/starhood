import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { berthNames, merchantArms } from '~/lib/flight/ship-docking';
import {
  berthFee, buyProvisions, daysAboard, departureBill, fuelQuote, payBerth, payCrew, provisionsQuote, type crossingSupplies,
} from '~/lib/uncharted/harbour';
import { larderDays, storesHold } from '~/lib/uncharted/larder';
import { towns } from '~/lib/uncharted/towns';
import { cr, daysOf, type TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { PortFuel, PortTanks } from './FuelDesk';
import { ShipStatus } from './ShipStatus';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { tank, tonnes } from '~/lib/uncharted/readings';
import './harbour.css';

interface OfficeProps {
  deck: DeckFrame;
  ui: Ui;
  town: TownId;
  trip?: ReturnType<typeof crossingSupplies> & { to: string; port: TownId };
  /** What Pip points at: the bill, or the food. */
  pick?: string;
}

const billIcons = { berth: 'docking', wages: 'crew', fuel: 'fuel', stores: 'provisions' } as const;

function Payment(props: { label: string; icon: 'docking' | 'crew'; amount: number; due: number; onPay: () => void }) {
  return (
    <button class="uc-payment" onClick={() => props.onPay()}>
      <Icon name={props.icon} size={26} />
      <span>{props.label}
        <Show when={props.amount < props.due}><small>{cr(props.due)} due</small></Show>
      </span>
      <b>Pay {cr(props.amount || props.due)}</b>
    </button>
  );
}

export function Supply(props: { name: 'Fuel' | 'Provisions'; rate: string; value: number; max: number; reading: string; warning?: string }) {
  return (
    <>
      <header>
        <Icon name={props.name === 'Fuel' ? 'fuel' : 'provisions'} size={26} />
        <div><h3>{props.name}</h3><small>{props.rate}</small></div>
        <strong>{props.reading}</strong>
      </header>
      <div class="uc-level" role="meter" aria-label={props.name} aria-valuetext={props.reading}
        aria-valuemin={0} aria-valuemax={props.max} aria-valuenow={Math.min(props.max, props.value)}>
        <i style={{ width: Math.min(100, 100 * props.value / props.max) + '%' }} />
      </div>
      <Show when={props.warning}><p>{props.warning}</p></Show>
    </>
  );
}

export function Buy(props: { label: string; amount?: string; cost: number; off?: string; onBuy: () => void; primary?: boolean }) {
  return (
    <button data-primary={props.primary} disabled={!!props.off} onClick={() => props.onBuy()}>
      <span>{props.label}<Show when={props.amount && !props.off}><small>{props.amount}</small></Show></span>
      <b>{props.off ?? cr(props.cost)}</b>
    </button>
  );
}

export function Harbour(props: OfficeProps) {
  const { game, act, fuel, takeFuel, settleUp } = usePlay(() => props.deck, () => props.ui);
  const [status, setStatus] = createSignal(false);
  createEffect(() => props.ui.part(), (part) => { if (part === 'status') setStatus(true); });
  const limit = () => sheet(game()).tankKg;
  const fee = () => game().call?.berthPaid ? 0 : berthFee(game(), props.town);
  const wages = () => Math.round(game().owed);
  const tanks = createMemo(() => fuelQuote(game(), props.town, fuel()));
  const tonne = createMemo(() => fuelQuote(game(), props.town, fuel(), 1000));
  const aboard = () => Math.floor(daysAboard(game()));
  const stores = createMemo(() => provisionsQuote(game(), props.town));
  const ten = createMemo(() => provisionsQuote(game(), props.town, aboard() + 10));
  const voyage = createMemo(() => provisionsQuote(game(), props.town, props.trip?.stores));
  /** Food of our own in the hold: the cook opens it when the store room is empty. */
  const larder = createMemo(() => larderDays(game()));
  /** Why the crossing is too long for both together. */
  const hungry = () => props.trip && storesHold(game(), props.trip.days, props.town);
  const short = () => (props.trip?.fuelKg ?? 0) - fuel();
  const closed = () => !['arrived', 'parked'].includes(props.deck.status().phase);
  // Fees, wages, fuel and food for the job in hand, in one payment. Each can still be paid apart below.
  const bill = createMemo(() => {
    const due = props.trip && departureBill(game(), props.trip.port, fuel());
    return due && !due.ready && !due.far && !(closed() && due.kg) ? due : undefined;
  });
  const armHold = () => game().shuttle?.runs.length ? 'Wait for your shuttles to return before moving.' : props.deck.berthing.hold();
  const arm = () => props.deck.status().local?.dock;
  const fuelOff = () => tanks().full ? 'Full' : closed() ? 'Line closed' : !tanks().kg ? 'No credits' : undefined;
  const storesOff = () => stores().full ? 'Full' : !stores().units ? 'No credits' : undefined;
  const buy = (days?: number) => {
    const town = props.town;
    act(g => buyProvisions(g, town, days));
  };
  const tripAmount = () => {
    const trip = props.trip;
    if (!trip) return;
    if (voyage().partial) return 'Partial · ' + daysOf(Math.floor(voyage().days)) + ' total';
    const spare = trip.stores - trip.days;
    return daysOf(trip.days) + (spare > 0 ? ' + ' + spare + ' spare' : '');
  };
  let tabs!: HTMLElement;
  const switchView = (ship: boolean) => {
    if (status() === ship) return;
    tabs.closest('.uc-town-body')?.scrollTo(0, 0);
    setStatus(ship);
    props.ui.setSaid('');
  };
  return (
    <div class="uc-room uc-office">
      <nav ref={tabs} aria-label="Harbour office">
        <button aria-pressed={status() ? 'false' : 'true'} onClick={() => switchView(false)}><Icon name="docking" />Services</button>
        <button aria-pressed={status() ? 'true' : 'false'} onClick={() => switchView(true)}><Icon name="hull" />Ship status</button>
      </nav>
      <Show when={status()} fallback={
        <div class="uc-supplies">
          <Show when={bill()}>{due =>
            <section class="uc-bill" data-part="fees" data-pick={props.pick === 'bill'}>
              <h3>For {towns[due().to].name}</h3>
              <ul>
                <For each={due().rows} keyed={row => row.what}>{row =>
                  <li><Icon name={billIcons[row().what]} size={17} />{row().label}<b>{cr(row().cost)}</b></li>
                }</For>
              </ul>
              <button disabled={!!due().short} onClick={() => settleUp(due())}>
                <span>{due().short ? cr(due().short) + ' short' : 'Pay it all'}</span><b>{cr(due().total)}</b>
              </button>
            </section>
          }</Show>
          {/* Fees and wages are on the bill already. On their own they matter when the purse will not cover all of it. */}
          <Show when={!bill() || bill()!.short}>
            <Show when={fee() || wages()} fallback={<p class="uc-sound"><Icon name="paid" /> Fees and wages paid</p>}>
              <div class="uc-payments" data-part={bill() ? undefined : 'fees'} data-pick={props.pick === 'bill' && !bill()}>
                <Show when={fee()}><Payment label="Docking fees" icon="docking" due={fee()} amount={fee()} onPay={() => act(payBerth)} /></Show>
                <Show when={wages()}><Payment label="Crew wages" icon="crew" due={wages()} amount={Math.min(wages(), game().purse)} onPay={() => act(payCrew)} /></Show>
              </div>
            </Show>
          </Show>
          <section class="uc-supply" data-part="fuel">
            <Supply name="Fuel" rate={cr(tanks().perTonne) + ' / tonne'} value={fuel()} max={limit()}
              reading={tank(fuel(), limit())}
              warning={closed() ? 'Clear the course before refuelling.' : props.trip && short() > 0
                ? 'Allow ' + (Math.ceil(short() / 100) / 10) + ' t more for ' + props.trip.to : undefined} />
            <PortTanks game={game()} town={props.town} />
            <div class="uc-buys">
              <Buy primary label={tanks().partial ? 'Partial fill' : 'Fill the tanks'} amount={'+' + tonnes(tanks().kg)}
                cost={tanks().cost} off={fuelOff()} onBuy={() => takeFuel(props.town, tanks().kg)} />
              <Buy label="Add 1 tonne" cost={tonne().cost}
                off={fuelOff() ?? (tonne().room < 1000 ? 'No room' : tonne().partial ? 'Low funds' : undefined)}
                onBuy={() => takeFuel(props.town, tonne().kg)} />
            </div>
          </section>
          <section class="uc-supply uc-stores" data-part="stores" data-pick={props.pick === 'stores'}>
            <Supply name="Provisions" rate={cr(towns[props.town].provisionsPerHeadDay) + ' per person/day · ' + stores().heads + ' aboard'}
              value={daysAboard(game())} max={stores().limit} reading={aboard() + ' / ' + daysOf(stores().limit) + (larder() && props.trip && props.trip.days > stores().limit ? ' + ' + larder() + ' in the hold' : '')}
              warning={hungry()} />
            <div class="uc-buys">
              <Show when={props.trip}>
                {trip => (
                  <Buy primary label={trip().to} cost={voyage().cost} amount={tripAmount()}
                    off={hungry() ? 'Too far' : voyage().full ? 'Stocked' : storesOff()} onBuy={() => buy(trip().stores)} />
                )}
              </Show>
              <Buy label={'Add ' + daysOf(stores().full ? 10 : Math.min(10, ten().limit - aboard()))}
                cost={ten().cost} off={storesOff() ?? (ten().partial ? 'Low funds' : undefined)} onBuy={() => buy(aboard() + 10)} />
              <Buy primary={!props.trip} label={stores().partial ? 'Partial restock' : 'Full stores'}
                amount={stores().partial ? daysOf(Math.floor(stores().days)) + ' total' : undefined}
                cost={stores().cost} off={storesOff()} onBuy={() => buy()} />
            </div>
          </section>
          <PortFuel game={game()} town={props.town} run={act} />
          <Show when={props.deck.status().berth && arm() && !props.deck.preview()}>
            <section class="uc-supply">
              <header>
                <Icon name="docking" size={26} />
                <div><h3>Docking arm</h3><small>{armHold() ?? 'A and C are on the upper level, B and D below.'}</small></div>
              </header>
              <div class="uc-arms" role="group" aria-label="Docking arm">
                <For each={merchantArms}>{option => (
                  <button aria-pressed={option === arm() ? 'true' : 'false'} disabled={!!armHold()}
                    onClick={() => { if (option !== arm()) props.deck.berthing.move(option); }}>
                    {berthNames[option]}
                  </button>
                )}</For>
              </div>
            </section>
          </Show>
        </div>
      }>
        <ShipStatus deck={props.deck} ui={props.ui} />
      </Show>
    </div>
  );
}
