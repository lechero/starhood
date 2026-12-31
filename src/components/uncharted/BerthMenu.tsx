import { Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { StationOwner } from '~/lib/uncharted/owners';
import type { Door, StationScene } from '~/lib/uncharted/stations';
import type { Order } from '~/lib/uncharted/story-script';
import type { Town } from '~/lib/uncharted/towns';
import { StationPods } from './StationPods';
import { Icon } from './icons';
import './berth-menu.css';

export function BerthMenu(props: {
  town: Town;
  owner: StationOwner;
  open: boolean;
  day: string;
  purse: string;
  flights?: string;
  order?: Order;
  word: (order: Order) => string;
  station?: StationScene;
  waits: (door: Door) => boolean;
  ledger: () => void;
  enter: (place?: Door) => void;
  go: (order: Order) => void;
}) {
  return (
    <>
      <div class="uc-berth" data-open={props.open} inert={!props.open}>
        <button class="uc-berth-port" title={'Go ashore at ' + props.town.name} onClick={() => props.enter()}>
          <small><Icon name="docking" size={14} /> Berthed · {props.day}</small>
          <strong>{props.town.name}</strong>
          <Show when={props.flights}><small>{props.flights}</small></Show>
        </button>
        <div class="uc-berth-book">
          <button title="The purse and the ledger · E" aria-label={'Purse ' + props.purse} onClick={() => props.ledger()}>
            <Icon name="purse" size={15} /> {props.purse}
          </button>
          <Show when={props.order}>{order => (
            <button title={order().hint} onClick={() => props.go(order())}>
              <span>{props.word(order())}</span><Glyph name="forward" size={14} />
            </button>
          )}</Show>
        </div>
      </div>
      <StationPods town={props.town} owner={props.owner} station={props.station}
        open={props.open} enter={props.enter} waits={props.waits} />
    </>
  );
}
