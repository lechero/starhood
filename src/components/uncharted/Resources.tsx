import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { batch, buyersOf, madeOf, recipesAt, refine, refineHold, resources, type Recipe } from '~/lib/uncharted/belt-works';
import { madeInBase } from '~/lib/uncharted/company-chains';
import { goodsNames, ownPods } from '~/lib/uncharted/goods';
import { swingSign } from '~/lib/uncharted/market';
import { freightOf } from '~/lib/uncharted/port-kit';
import { oreInk } from '~/lib/uncharted/rock-look';
import { towns } from '~/lib/uncharted/towns';
import { HOUR, cr, type Did, type Game, type GoodsId } from '~/lib/uncharted/types';
import { Chains } from './Chains';
import { usePlay, type Ui } from './play';
import { span } from '~/lib/uncharted/readings';
import './resources.css';

// The plants of this port, and the list of everything the belt is dug for.

/** What the plants here make of the ore that is aboard. */
export function Plants(props: { game: Game; run: (move: (g: Game) => Did) => void }) {
  const here = createMemo(() => recipesAt(props.game.call?.town));
  return (
    <Show when={here().length}>
      <h3>Plants here</h3>
      <ul class="rs-plants">
        <For each={here()}>{(recipe) => <Plant game={props.game} recipe={recipe} run={props.run} />}</For>
      </ul>
    </Show>
  );
}
function Plant(props: { game: Game; recipe: Recipe; run: (move: (g: Game) => Did) => void }) {
  const lot = createMemo(() => batch(props.game, props.recipe));
  const hold = createMemo(() => refineHold(props.game, props.recipe));
  /** What the work adds, at the prices of this port where it buys both, or else at the best port for each. */
  const best = (goods: Recipe['from']) => buyersOf(goods)[0]?.price ?? 0;
  const gain = createMemo(() => Math.round(props.recipe.give * best(props.recipe.to) - props.recipe.take * (best(props.recipe.from) + props.recipe.fee)));
  return (
    <li>
      <div class="rs-flow" aria-label={props.recipe.take + ' pods of ' + goodsNames[props.recipe.from] + ' become ' + props.recipe.give + ' of ' + goodsNames[props.recipe.to]}>
        <span><img src={freightOf(props.recipe.from).small} alt="" /><b>{props.recipe.take}</b></span>
        <Glyph name="right" size={16} />
        <span><img src={freightOf(props.recipe.to).small} alt="" /><b>{props.recipe.give}</b></span>
      </div>
      <div>
        <b>{props.recipe.plant}</b>
        <small>{goodsNames[props.recipe.from]} to {goodsNames[props.recipe.to].toLowerCase()} · {cr(props.recipe.fee)} a pod</small>
        <p>{props.recipe.word}</p>
        <Show when={hold()} fallback={<small>{lot().taken} pods in, {lot().made} out · {span(lot().hours * HOUR)}</small>}>{(why) => <small class="uc-why">{why()}</small>}</Show>
        <Show when={gain() < 0}><small class="uc-why">The ore fetches more as it is, at the right port.</small></Show>
      </div>
      <button class="uc-deal" disabled={!!hold()} title={hold()} onClick={() => { const { id } = props.recipe; props.run((g) => refine(g, id)); }}>Refine{hold() ? '' : ' · ' + cr(lot().cr)}</button>
    </li>
  );
}

/** Every ore: what it is, where it lies, who pays most, and what it can become. */
export function Resources(props: { deck: DeckFrame; ui: Ui; run: (move: (g: Game) => Did) => void }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const [by, setBy] = createSignal<'worth' | 'aboard'>('worth');
  const top = (goods: GoodsId) => buyersOf(goods, game())[0]?.price ?? 0;
  const firm = createMemo(() => !!game().company);
  const list = createMemo(() => {
    const mine = (goods: GoodsId) => (aboardFirst ? ownPods(g, goods) : 0), g = game(), aboardFirst = by() === 'aboard';
    return [...resources].sort((a, b) => mine(b.goods) - mine(a.goods) || top(b.goods) - top(a.goods));
  });
  return (
    <>
      <Plants game={game()} run={props.run} />
      <Show when={firm()}><Chains game={game()} /></Show>
      <h3 class="rs-head">What the belt is dug for
        <span role="group" aria-label="Order">
          <button aria-pressed={by() === 'worth' ? 'true' : 'false'} onClick={() => setBy('worth')}>By price</button>
          <button aria-pressed={by() === 'aboard' ? 'true' : 'false'} onClick={() => setBy('aboard')}>Aboard first</button>
        </span>
      </h3>
      <ul class="rs-list">
        <For each={list()} keyed={(r) => r.goods}>{(row) => {
          const buyers = createMemo(() => buyersOf(row().goods, game()).slice(0, 3));
          const base = createMemo(() => (firm() ? [...new Set(madeInBase(row().goods))] : []));
          const made = createMemo(() => madeOf(row().goods));
          const aboard = createMemo(() => ownPods(game(), row().goods));
          return (
            <li style={{ '--ore': oreInk(row().goods) }} data-aboard={aboard() > 0}>
              <img src={freightOf(row().goods).small} alt="" width="58" height="58" />
              <div>
                <b>{goodsNames[row().goods]}<Show when={aboard()}><i>{aboard()} aboard</i></Show></b>
                <p>{row().is}</p>
                <small><em>Found</em> {row().where}</small>
                <small><em>Best price</em> {buyers().map((b) => b.name + ' ' + b.price.toLocaleString('en-US') + (b.by === 1 ? '' : ' (' + swingSign(b.by) + ')')).join(' · ')}</small>
                <Show when={made().length}><small><em>Becomes</em> {[...new Set(made().map((m) => goodsNames[m.to].toLowerCase() + ' at ' + towns[m.town].name))].join(', ')}</small></Show>
                <Show when={base().length}><small><em>In a base</em> {base().map((g) => goodsNames[g].toLowerCase()).join(', ')}</small></Show>
              </div>
              <strong>{cr(top(row().goods))}</strong>
            </li>
          );
        }}</For>
      </ul>
      <p class="uc-hint">Credits for a pod of 50 kg at the port that pays most today.</p>
    </>
  );
}
