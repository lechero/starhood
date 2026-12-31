import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { faces } from '~/lib/uncharted/faces';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { representative, type Door } from '~/lib/uncharted/stations';
import type { Order } from '~/lib/uncharted/story-script';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import type { PlaceId } from '~/lib/uncharted/types';
import { Seal } from './OwnerOffice';
import { Icon } from './icons';
import './berth-menu.css';

const short: Record<PlaceId, string> = {
  harbour: 'Harbour', exchange: 'Exchange', yard: 'Shipyard', bar: 'Bar', jobs: 'Jobs', claims: 'Claims',
};

/** The outer ring shares the ship key. Only the keepers at this berth have a seat. */
export function BerthMenu(props: {
  town: Town;
  owner: StationOwner;
  open: boolean;
  day: string;
  purse: string;
  flights?: string;
  order?: Order;
  word: (order: Order) => string;
  status: () => void;
  ledger: () => void;
  enter: (place: Door) => void;
  go: (order: Order) => void;
}) {
  const who = (place: PlaceId) => props.town.keepers[place] ?? 'agent';
  const office = () => officeName(props.owner) + ' · ' + props.owner.name + ' · ' +
    keepers[who(representative(props.owner))].name;
  const label = (place: PlaceId) => placeName(props.town, place) + ' · ' + keepers[who(place)].name;
  return (
    <>
      <div class="uc-berth" data-open={props.open} inert={!props.open}>
        <button class="uc-berth-port" title={'Berthed at ' + props.town.name + ' · Status (G)'} onClick={() => props.status()}>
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
      <nav id="uc-keepers" aria-label={props.town.name + ' stations'} inert={!props.open}
        data-open={props.open} style={{ '--seats': props.town.places.length + 1 }}>
        <For each={props.town.places}>{(place, i) => (
          <button style={{ '--seat': i() }} aria-label={label(place)} title={label(place)} onClick={() => props.enter(place)}>
            <img src={faces[who(place)].round} width="64" height="64" alt="" draggable="false" />
            <span>{short[place]}</span>
          </button>
        )}</For>
        <button style={{ '--seat': props.town.places.length }} aria-label={office()} title={office()}
          onClick={() => props.enter('office')}>
          <img src={faces[who(representative(props.owner))].round} width="64" height="64" alt="" draggable="false" />
          <Seal owner={props.owner} />
          <span>Owner</span>
        </button>
      </nav>
    </>
  );
}
