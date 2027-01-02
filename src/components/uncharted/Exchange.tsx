import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { buy, freePods, goodsNames, ownPods, prices, sell } from '~/lib/uncharted/goods';
import { keepFood } from '~/lib/uncharted/larder';
import { swingBehind, swingSign } from '~/lib/uncharted/market';
import { freightOf } from '~/lib/uncharted/port-kit';
import { buyLoad, fetches, type Load } from '~/lib/uncharted/straight-run';
import { towns } from '~/lib/uncharted/towns';
import { cr, goodsIds, townIds, type Game, type GoodsId, type TownId } from '~/lib/uncharted/types';
import { CounterTabs } from './CounterTabs';
import { dealQuote } from './deal-quote';
import { Icon } from './icons';
import { MarketNews } from './MarketNews';
import { usePlay, type Ui } from './play';
import { Runs } from './Runs';
import { dateAt, inDay } from '~/lib/uncharted/readings';

const tabs = [
  { id: 'buy', label: 'Buy', icon: 'pod' },
  { id: 'sell', label: 'Sell', icon: 'purse' },
  { id: 'runs', label: 'Runs', icon: 'route' },
  { id: 'prices', label: 'Port prices', icon: 'ledger' },
] as const;

export function Exchange(props: { deck: DeckFrame; ui: Ui; town: TownId; pick?: string }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [view, setView] = createSignal<typeof tabs[number]['id']>('buy');
  const [amount, setAmount] = createSignal(5);
  // Pip means one pod of goods: open the side of the counter it is on, with enough pods to a deal.
  createEffect(
    () => {
      const goods = goodsIds.find(id => id === props.ui.aim());
      if (!goods) return;
      const own = towns[props.town].wants.includes(goods) ? ownPods(game(), goods) : 0;
      return { view: own ? 'sell' as const : 'buy' as const, pods: own || Math.min(8, freePods(game())) };
    },
    (aim, before) => {
      if (!aim || before) return;
      setView(aim.view);
      setAmount([1, 5, 10, 20].find(n => n >= aim.pods) ?? 20);
    },
  );
  // Pip's whole cargo for a run lies on a side of its own.
  createEffect(() => props.pick === 'runs', (runs) => { if (runs) setView('runs'); });
  const selling = () => view() === 'sell';
  // What we carry lies in front. It stays there when the last pod is sold, so that no card moves under a finger.
  const carried = createMemo<{ town: TownId; goods: GoodsId[] }>((was) => {
    const { town } = props, before = was?.town === town ? was.goods : [];
    return { town, goods: [...before, ...towns[town].wants.filter((goods) => !before.includes(goods) && ownPods(game(), goods))] };
  });
  const lots = () => selling() ? [...carried().goods, ...towns[props.town].wants.filter((goods) => !carried().goods.includes(goods))] : towns[props.town].sells;
  const trade = (goods: GoodsId, pods: number) => {
    const move = selling() ? sell : buy;
    const town = props.town;
    act(g => move(g, town, goods, pods));
  };
  const loadUp = (load: Load[]) => {
    const town = props.town;
    act(g => buyLoad(g, town, load));
  };
  return (
    <div class="uc-office uc-counter">
      <CounterTabs label="Exchange" tabs={tabs} active={view()} onTab={setView} ui={props.ui} />
      <Show when={view() === 'runs'}>
        <Runs game={game()} town={props.town} fuel={props.deck.status().liveFuel} pick={props.pick === 'runs'} onLoad={loadUp} />
      </Show>
      <Show when={view() === 'prices'}><MarketNews game={game()} town={props.town} /><PortPrices game={game()} town={props.town} /></Show>
      <Show when={view() === 'buy' || selling()}>
        <div class="uc-lot-size" role="group" aria-label="Pods per deal">
          Pods per deal
          <For each={[1, 5, 10, 20]}>{n =>
            <button aria-pressed={amount() === n ? 'true' : 'false'} onClick={() => setAmount(n)}>{n}</button>
          }</For>
        </div>
        <div class="uc-office-grid">
          <For each={lots()}>{goods =>
            <Lot game={game()} town={props.town} goods={goods} selling={selling()} amount={amount()} pick={props.pick === goods} onTrade={trade} />
          }</For>
        </div>
      </Show>
    </div>
  );
}

function Lot(props: {
  game: Game; town: TownId; goods: GoodsId; selling: boolean; amount: number; pick?: boolean;
  onTrade: (goods: GoodsId, pods: number) => void;
}) {
  const quote = createMemo(() => dealQuote(props.game, props.town, props.goods, props.amount, props.selling));
  const name = () => goodsNames[props.goods];
  const goesOn = createMemo(() => swingBehind(props.game, props.town, props.goods));
  const action = () => props.selling ? 'Sell' : 'Buy';
  /** At a far port: the food nobody should sell. */
  const keep = createMemo(() => props.selling && props.goods === 'food' ? keepFood(props.game, props.town) : 0);
  const elsewhere = createMemo(() => props.selling ? [] : fetches(props.game, props.town, props.goods));
  const quantity = () => quote().pods + (quote().pods === 1 ? ' pod' : ' pods');
  const label = () => [
    action() + ' ' + name(), quote().pods ? quantity() + ' for ' + cr(quote().total) : undefined, quote().off,
  ].filter(Boolean).join(' · ');
  return (
    <article class="uc-office-card uc-lot" data-pick={props.pick} data-sell={props.selling} aria-label={name()}>
      <header>
        <img src={freightOf(props.goods).small} alt="" />
        <b title="The first pod">{cr(quote().unit)}<small>/pod</small></b>
      </header>
      <div>
        <strong>{name()}</strong>
        <small>{prices[props.town][props.goods]![1]}</small>
        <Show when={goesOn()}>{(one) => <small class="uc-lot-news" data-sign={one().by < 1 === props.selling ? 'out' : 'in'}><b>{swingSign(one().by)}</b> {one().name}, until {dateAt(props.game, one().until)}</small>}</Show>
        <Show when={keep()}>{n => <small class="uc-lot-news" data-sign="out">Keep <b>{n()}</b> for the way back</small>}</Show>
      </div>
      <div class="uc-lot-stock">
        <Show when={quote().owned}>{n => <span><Icon name="pod" size={16} /> {n()} yours</span>}</Show>
        <Show when={quote().margin !== undefined}>
          <span title="Compared with the purchase cost" data-loss={quote().margin! < 0}>{quote().margin! >= 0 ? '+' : ''}{cr(quote().margin!)}</span>
        </Show>
      </div>
      <Show when={elsewhere().length}>
        <ul class="uc-lot-far" aria-label="What a pod fetches in the ports we can reach">
          <For each={elsewhere()}>{(port) =>
            <li data-gain={port.price > quote().unit}>{port.world}<b>{cr(port.price)}</b><i title="Days under way">{port.days}d</i></li>
          }</For>
        </ul>
      </Show>
      <button class="uc-counter-action" disabled={!!quote().off}
        aria-label={label()}
        onClick={() => props.onTrade(props.goods, quote().pods)}>
        <span>{action()} {quote().pods ? quantity() : ''}</span>
        <Show when={quote().pods}><b>{cr(quote().total)}</b></Show>
        <Show when={quote().off}>{reason => <small>{reason()}</small>}</Show>
      </button>
    </article>
  );
}

function PortPrices(props: { game: Game; town: TownId }) {
  const seen = createMemo(() => [props.town, ...townIds.filter(t => t !== props.town)].filter(t => props.game.seen[t]));
  return (
    <>
      <p class="uc-counter-note">Recorded prices in credits per pod, before fees and crew discounts.
        {seen().length <= 1 && ' Visit another exchange to compare ports.'}</p>
      <div class="uc-price-book" tabindex="0" role="region" aria-label="Prices at ports you have seen">
        <table>
          <thead><tr>
            <th scope="col">Goods</th>
            <For each={seen()}>{town =>
              <th scope="col" data-here={town === props.town}>
                {towns[town].name}<small>{dateAt(props.game, inDay(props.game.seen[town]!.day, props.game.at))}</small>
              </th>
            }</For>
          </tr></thead>
          <tbody><For each={goodsIds}>{goods =>
            <tr>
              <th scope="row"><img alt="" src={freightOf(goods).small} />{goodsNames[goods]}</th>
              <For each={seen()}>{town =>
                <td data-here={town === props.town}>{props.game.seen[town]!.prices[goods]?.toLocaleString('en-US') ?? '—'}</td>
              }</For>
            </tr>
          }</For></tbody>
        </table>
      </div>
    </>
  );
}
