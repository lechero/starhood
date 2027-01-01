import { For, Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { counted, buyParts, kitPrice, partPrices, partsHold } from '~/lib/uncharted/bases';
import { freePods, goodsNames, ownPods } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { goodsIn, kitPods, missing, RIG, RIG_HOURS, rooms, type Kit } from '~/lib/uncharted/rooms';
import { HOUR, cr, roomIds } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { span } from '~/lib/uncharted/readings';
import './belt.css';

/** One kit on the shelf: a rig, or what a room is made of. */
interface Shelf { id: string; name: string; does: string; hours: number; kit: Kit }
const shelves: Shelf[] = [
  { id: 'rig', name: 'Mining rig', does: 'Bolts down on a rock you filed and digs by itself.', hours: RIG_HOURS, kit: RIG },
  ...roomIds.map((id) => ({ id, name: rooms[id].name, does: rooms[id].does, hours: rooms[id].hours, kit: rooms[id].kit })),
];

export function PartsCounter(props: { deck: DeckFrame; ui: Ui; pick?: string }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  return (
    <div class="uc-parts">
      <div class="uc-takings">
        <span><Icon name="pod" /> {freePods(game())} pods free</span>
        <div class="uc-level"><i style={{ width: 100 * freePods(game()) / sheet(game()).pods + '%' }} /></div>
      </div>
      <p class="uc-counter-note">Parts for a rig or a base. You pay only for what the hold lacks, so machinery and metals from the Moon or Mars save you half.</p>
      <div class="uc-office-grid uc-refits">
        <For each={shelves}>{(shelf) => {
          const lacks = createMemo(() => missing(game(), shelf.kit));
          const hold = createMemo(() => partsHold(game(), shelf.kit));
          return (
            <article class="uc-office-card uc-refit" data-pick={props.pick === 'parts-' + shelf.id} aria-label={shelf.name}>
              <header><Icon name={shelf.id === 'rig' ? 'yard' : 'bench'} size={23} /><strong>{shelf.name}</strong>
                <small><Icon name="clock" size={14} /> {span(shelf.hours * HOUR)} to {shelf.id === 'rig' ? 'raise' : 'cut'}</small>
              </header>
              <p>{shelf.does}</p>
              <ul>
                <For each={goodsIn(shelf.kit)}>{(goods) =>
                  <li data-have={!lacks()[goods]}>
                    <img src={freightOf(goods).small} alt="" />
                    {counted(goods, shelf.kit[goods]!)}
                    <b>{lacks()[goods] ? Math.min(ownPods(game(), goods), shelf.kit[goods]!) + ' / ' + shelf.kit[goods] : 'Aboard'}</b>
                  </li>
                }</For>
              </ul>
              <Show when={kitPods(lacks())} fallback={<span class="uc-sound"><Icon name="paid" /> All in the hold</span>}>
                <button class="uc-counter-action" disabled={!!hold()} onClick={() => act((g) => buyParts(g, shelf.kit))}>
                  <span>Buy {kitPods(lacks())} {kitPods(lacks()) === 1 ? 'pod' : 'pods'} <b>{cr(kitPrice(lacks()))}</b></span>
                  <Show when={hold()}>{(reason) => <small>{reason()}</small>}</Show>
                </button>
              </Show>
            </article>
          );
        }}</For>
      </div>
      <p class="uc-counter-note">A pod costs {goodsIn(partPrices as Kit).map((goods) => goodsNames[goods].toLowerCase() + ' ' + partPrices[goods]).join(', ')} credits.</p>
    </div>
  );
}
