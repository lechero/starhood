import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { buy, freePods, goodsNames, ownPods, prices, sell } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { towns } from '~/lib/uncharted/towns';
import { cr, goodsIds, townIds, type Game, type GoodsId, type TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { CounterTabs } from './CounterTabs';
import { dealQuote } from './deal-quote';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';

const tabs = [
  { id: 'buy', label: 'Buy', icon: 'pod' },
  { id: 'sell', label: 'Sell', icon: 'purse' },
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
  const selling = () => view() === 'sell';
  const lots = () => selling() ? towns[props.town].wants : towns[props.town].sells;
  const trade = (goods: GoodsId, pods: number) => {
    const move = selling() ? sell : buy;
    const town = props.town;
    act(g => move(g, town, goods, pods));
  };
  return (
    <div class="uc-office uc-counter">
      <CounterTabs label="Exchange" tabs={tabs} active={view()} onTab={setView} ui={props.ui} />
      <Show when={view() !== 'prices'} fallback={<PortPrices game={game()} town={props.town} />}>
        <div class="uc-takings">
          <span><Icon name="pod" /> {freePods(game())} pods free</span>
          <div class="uc-level"><i style={{ width: 100 * freePods(game()) / sheet(game()).pods + '%' }} /></div>
          <b><Icon name="purse" /> {cr(game().purse)}</b>
        </div>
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
  const action = () => props.selling ? 'Sell' : 'Buy';
  const quantity = () => quote().pods + (quote().pods === 1 ? ' pod' : ' pods');
  const label = () => [
    action() + ' ' + name(), quote().pods ? quantity() + ' for ' + cr(quote().total) : undefined, quote().off,
  ].filter(Boolean).join(' · ');
  return (
    <article class="uc-office-card uc-lot" data-pick={props.pick} data-sell={props.selling} aria-label={name()}>
      <header>
        <img src={freightOf(props.goods).small} alt="" />
        <div><b>{cr(quote().unit)}</b><small>First pod</small></div>
      </header>
      <div>
        <strong>{name()}</strong>
        <small>{prices[props.town][props.goods]![1]}</small>
      </div>
      <div class="uc-lot-stock">
        <span><Icon name="pod" size={16} /> {quote().owned} yours</span>
        <Show when={quote().margin !== undefined}>
          <span title="Compared with the purchase cost" data-loss={quote().margin! < 0}>{quote().margin! >= 0 ? '+' : ''}{cr(quote().margin!)}</span>
        </Show>
      </div>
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
                {towns[town].name}<small>Day {props.game.seen[town]!.day + 1}</small>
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
