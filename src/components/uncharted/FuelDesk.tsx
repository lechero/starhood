import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { fuelOpen, tanksAt } from '~/lib/uncharted/fuel-market';
import { askWhy, dropSupply, leaveCosts, monthPays, passSupply, signSupply, suppliesOf, supplyOffers } from '~/lib/uncharted/fuel-supply';
import { buyOrders, costEach, dropTank, emptyTank, fillTank, keepOrders, orderTank, sellOrders, tankAt, tankBuys, tankHold, tankRoom, tankSells, tankSizeIds, tankSizes, tanksOf, takeTank } from '~/lib/uncharted/fuel-tanks';
import type { FuelSupply, FuelTank, FuelTerms, TankSize } from '~/lib/uncharted/fuel-types';
import { goodsNames } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { dateAt } from '~/lib/uncharted/readings';
import { many } from '~/lib/uncharted/ship-desks';
import { towns } from '~/lib/uncharted/towns';
import { cr, type Did, type Game, type TownId } from '~/lib/uncharted/types';
import { Sure } from './CompanyKeys';
import { Icon } from './icons';
import './company.css';
import './fuel.css';

type Run = (move: (game: Game) => Did) => void;
interface Part { game: Game; run: Run }

/** How full the tanks of the port are, and why its fuel costs what it costs. */
export function PortTanks(props: { game: Game; town: TownId }) {
  const read = createMemo(() => tanksAt(props.game, props.town));
  return (
    <Show when={fuelOpen(props.game, props.game.at)}>
      <div class="uc-port-tanks" data-dear={read().off > 0}>
        <div role="meter" aria-label="Tanks of the port" aria-valuemin={0} aria-valuemax={read().holds} aria-valuenow={read().has}><i style={{ height: 100 * read().level + '%' }} /></div>
        <p><b>{read().off ? Math.abs(read().off) + '% ' + (read().off > 0 ? 'dearer' : 'cheaper') + ' than usual' : 'The usual price'}</b> The port has {read().has.toLocaleString('en')} of {read().holds.toLocaleString('en')} t. {read().word}{read().until ? ' Until ' + dateAt(props.game, read().until) + '.' : ''}</p>
      </div>
    </Show>
  );
}

function Choice<T>(props: { label: string; options: readonly { value: T; say: string }[]; value: T; pick: (value: T) => void }) {
  return (
    <div class="uc-fuel-choice" role="group" aria-label={props.label}>
      <span>{props.label}</span>
      <div class="uc-co-chips">
        <For each={props.options}>{(o) => <button class="uc-co-chip" aria-pressed={o.value === props.value ? 'true' : 'false'} onClick={() => props.pick(o.value)}>{o.say}</button>}</For>
      </div>
    </div>
  );
}

/** A tank of ours: what is in it, what it cost, and the orders for the man at the valve. */
function OurTank(props: Part & { tank: FuelTank; named?: boolean }) {
  const kind = () => tankSizes[props.tank.size], town = () => props.tank.town;
  const buys = createMemo(() => Math.round(tankBuys(props.game, town()))), sells = createMemo(() => Math.round(tankSells(props.game, town())));
  const order = (change: Partial<Pick<FuelTank, 'buy' | 'sell' | 'keep'>>) => { const at = town(), { buy, sell, keep } = props.tank; props.run((game) => orderTank(game, at, { buy, sell, keep, ...change })); };
  const [more, showMore] = createSignal(false);
  return (
    <div class="uc-fuel-tank">
      <header>
        <strong>{props.named ? towns[town()].name : 'Our tanks here'}<small>{kind().name}, {props.tank.own ? 'our own' : 'rented for ' + cr(kind().rent) + ' a day'}</small></strong>
        <b>{Math.round(props.tank.t)} / {kind().t} t</b>
      </header>
      <div class="uc-level" role="meter" aria-label="In our tanks" aria-valuemin={0} aria-valuemax={kind().t} aria-valuenow={Math.round(props.tank.t)}><i style={{ width: (100 * props.tank.t) / kind().t + '%' }} /></div>
      <p>{props.tank.t >= 1 ? 'It cost us ' + cr(costEach(props.tank)) + ' a tonne. The harbour pays ' + cr(sells()) + ' for it today.' : 'Empty. A tonne costs ' + cr(buys()) + ' today.'} Our ships fill up from it for nothing.</p>
      <div class="uc-co-orders">
        <button class="uc-counter-action" disabled={tankRoom(props.tank) < 1} onClick={() => { const at = town(); props.run((game) => fillTank(game, at)); }}><Icon name="fuel" size={17} /><span>Fill it<small>at {cr(buys())} a tonne</small></span></button>
        <button class="uc-counter-action" data-quiet disabled={props.tank.t < 1} onClick={() => { const at = town(); props.run((game) => emptyTank(game, at)); }}><Icon name="purse" size={17} /><span>Sell it all<small>at {cr(sells())} a tonne</small></span></button>
      </div>
      <button class="uc-counter-action" data-quiet aria-expanded={more() ? 'true' : 'false'} onClick={() => showMore((on) => !on)}>{more() ? 'Put the orders away' : 'Orders for the valve'}</button>
      <Show when={more()}>
        <Choice label="Buy when it is cheaper by" options={buyOrders.map((value) => ({ value: value as number | undefined, say: value ? value + '%' : 'Never' }))} value={props.tank.buy} pick={(buy) => order({ buy })} />
        <Choice label="Sell when it is dearer by" options={sellOrders.map((value) => ({ value: value as number | undefined, say: value ? value + '%' : 'Never' }))} value={props.tank.sell} pick={(sell) => order({ sell })} />
        <Choice label="Keep for our own ships" options={keepOrders.map((value) => ({ value: value as number | undefined, say: !value ? 'Nothing' : value === 1 ? 'All of it' : 'A third' }))} value={props.tank.keep} pick={(keep) => order({ keep })} />
        <Show when={props.tank.size < 3 || !props.tank.own}><NewTank game={props.game} run={props.run} town={town()} has={props.tank} /></Show>
        <Sure label="Give it up" ask={'What is in it is sold to the port.' + (props.tank.own ? ' Half of what it cost to build comes back.' : '')} yes="Give it up" onYes={() => { const at = town(); props.run((game) => dropTank(game, at)); }} />
      </Show>
    </div>
  );
}

/** Rent one or build one, in three sizes. */
function NewTank(props: Part & { town: TownId; has?: FuelTank }) {
  const [size, setSize] = createSignal<TankSize>();
  const picked = () => size() ?? (props.has ? (Math.min(3, props.has.size + (props.has.own ? 1 : 0)) as TankSize) : 1);
  const rent = createMemo(() => tankHold(props.game, props.town, picked(), false)), build = createMemo(() => tankHold(props.game, props.town, picked(), true));
  const take = (own: boolean) => { const at = props.town, of = picked(); props.run((game) => takeTank(game, at, of, own)); };
  return (
    <div class="uc-fuel-new">
      <Choice label={props.has ? 'Another size' : 'How much it holds'} options={tankSizeIds.map((value) => ({ value, say: tankSizes[value].t + ' t' }))} value={picked()} pick={setSize} />
      <div class="uc-co-orders">
        <button class="uc-counter-action" disabled={!!rent()} onClick={() => take(false)}><span>Rent<small>{cr(tankSizes[picked()].rent)} a day</small></span></button>
        <button class="uc-counter-action" data-quiet disabled={!!build()} onClick={() => take(true)}><span>Build our own<small>{cr(tankSizes[picked()].build)}, then {cr(tankSizes[picked()].keep)} a day</small></span></button>
      </div>
      <Show when={build()}>{(why) => <p class="uc-hint">{rent() && rent() !== why() ? rent() + ' ' : ''}{why()}</p>}</Show>
    </div>
  );
}

const asks = (s: FuelTerms) => many(s.pods, 'pod') + ' of ' + goodsNames[s.goods].toLowerCase() + ' a month';
/** What a port asks for by the month, to sign or to let go. */
function Offer(props: Part & { terms: FuelTerms & { why: string }; named?: boolean }) {
  return (
    <div class="uc-fuel-deal">
      <img src={freightOf(props.terms.goods).small} alt="" />
      <div>
        <strong>{props.named ? towns[props.terms.town].name + ' asks for ' : 'They ask for '}{asks(props.terms)}</strong>
        <p>{props.terms.why}</p>
        <small>For {props.terms.months} months, and {cr(monthPays(props.terms, 0))} a month on top of what the exchange pays. A pod that is missing costs {cr(props.terms.fine)}. The first month is counted after {props.terms.grace} days.</small>
      </div>
      <div class="uc-co-orders">
        <button class="uc-counter-action" onClick={() => { const { id } = props.terms; props.run((game) => signSupply(game, id)); }}><Icon name="deed" size={17} />Sign</button>
        <button class="uc-counter-action" data-quiet onClick={() => { const { id } = props.terms; props.run((game) => passSupply(game, id)); }}>Not for us</button>
      </div>
    </div>
  );
}
/** One that we signed: what is still to come, and what it brings. */
function Contract(props: Part & { supply: FuelSupply; named?: boolean }) {
  const s = () => props.supply;
  return (
    <div class="uc-fuel-deal" data-short={s().ahead < s().pods}>
      <img src={freightOf(s().goods).small} alt="" />
      <div>
        <strong>{props.named ? towns[s().town].name + ': ' : ''}{asks(s())}</strong>
        <p>{s().ahead >= s().pods ? 'This month is brought' + (s().ahead >= 2 * s().pods ? ', and ' + many(Math.floor(s().ahead / s().pods) - 1, 'month') + ' ahead' : '') + '.' : Math.ceil(s().pods - s().ahead) + ' pods still to come before ' + dateAt(props.game, s().due) + '.'} {askWhy(s())}</p>
        <small>{s().kept} of {s().months} months kept{s().missed ? ', ' + s().missed + ' missed' : ''}. The next one pays {cr(monthPays(s(), s().row))} on top.</small>
      </div>
      <Sure label="Leave the contract" ask={'It costs ' + cr(leaveCosts(s())) + ', and their good opinion.'} yes="Leave it" onYes={() => { const { id } = s(); props.run((game) => dropSupply(game, id)); }} />
    </div>
  );
}

/** The company's own business with fuel at one port: our tanks, what we promised them, and what they ask for. */
export function PortFuel(props: Part & { town: TownId }) {
  const tank = createMemo(() => tankAt(props.game, props.town));
  const signed = createMemo(() => suppliesOf(props.game).filter((s) => s.town === props.town));
  const offers = createMemo(() => supplyOffers(props.game).filter((o) => o.town === props.town));
  const [picking, setPicking] = createSignal(false);
  return (
    <Show when={fuelOpen(props.game, props.game.at)}>
      <section class="uc-supply uc-fuel" data-part="tanks">
        <header><Icon name="fuel" size={26} /><div><h3>Company fuel</h3><small>Buy it cheap, keep it, and sell it dear, or burn it ourselves</small></div></header>
        <Show when={tank()} fallback={<>
          <button class="uc-counter-action" data-quiet aria-expanded={picking() ? 'true' : 'false'} onClick={() => setPicking((on) => !on)}><Icon name="fuel" size={17} />{picking() ? 'No tanks here' : 'Tanks of our own here'}</button>
          <Show when={picking()}><NewTank game={props.game} run={props.run} town={props.town} /></Show>
        </>}>{(tank) => <OurTank game={props.game} run={props.run} tank={tank()} />}</Show>
        <For each={signed()} keyed={(s) => s.id}>{(s) => <Contract game={props.game} run={props.run} supply={s()} />}</For>
        <For each={offers()} keyed={(o) => o.id}>{(o) => <Offer game={props.game} run={props.run} terms={o()} />}</For>
      </section>
    </Show>
  );
}

/** All of it on one card among the lines, for a company that has any of it. */
export function FuelCard(props: Part & { open: boolean; turn: () => void }) {
  const tanks = createMemo(() => tanksOf(props.game)), signed = createMemo(() => suppliesOf(props.game)), offers = createMemo(() => supplyOffers(props.game));
  const word = () => [tanks().length ? 'Tanks at ' + many(tanks().length, 'port') : '', signed().length ? many(signed().length, 'contract') : '', offers().length ? many(offers().length, 'port asks', 'ports ask') + ' for fuel' : ''].filter(Boolean).join(' · ');
  return (
    <Show when={word()}>
      <article class="uc-supply uc-co-card uc-fuel" data-part="fuel" data-open={props.open}>
        <button class="uc-co-head" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.turn()}>
          <i class="uc-fuel-face"><Icon name="fuel" size={30} /></i>
          <span><strong>Fuel</strong><em>{word()}</em></span>
          <Show when={tanks().length}><b data-sign="none">{Math.round(tanks().reduce((n, t) => n + t.t, 0))} t<small>in our tanks</small></b></Show>
          <Glyph name="down" size={16} />
        </button>
        <Show when={props.open}>
          <div class="uc-co-body">
            <For each={tanks()} keyed={(t) => t.town}>{(t) => <OurTank game={props.game} run={props.run} tank={t()} named />}</For>
            <For each={signed()} keyed={(s) => s.id}>{(s) => <Contract game={props.game} run={props.run} supply={s()} named />}</For>
            <For each={offers()} keyed={(o) => o.id}>{(o) => <Offer game={props.game} run={props.run} terms={o()} named />}</For>
            <Show when={!tanks().length}><p class="uc-hint">Tanks are rented or built at the harbour office of a port.</p></Show>
          </div>
        </Show>
      </article>
    </Show>
  );
}
