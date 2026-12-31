import { For, Show, createMemo } from 'solid-js';
import { ShipKey } from '~/components/ship/AdmiralDock';
import { RingSwitch } from '~/components/ship/RingSwitch';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { LOUNGE, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import type { Visitor } from '~/lib/uncharted/visitors';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { captainPicture } from './captain-art';
import { PodArt } from './PodArt';
import { Icon } from './icons';
import { podDeck } from './station-pods';
import './berth-menu.css';

const short: Record<Door, string> = {
  harbour: 'Harbour', exchange: 'Exchange', yard: 'Shipyard', bar: 'Bar', jobs: 'Jobs', claims: 'Claims', office: 'Owner', lounge: 'Lounge',
};

export const inPort = (n: number) => n === 0 ? 'No other ship in port' : n === 1 ? '1 captain in port' : n + ' captains in port';

interface Pods {
  town: Town;
  station?: StationScene;
  owner: StationOwner;
  open: boolean;
  waits: (door: Door) => boolean;
  /** The captains of the ships docked here. */
  guests: readonly Visitor[];
  enter: (door: Door) => void;
}

/** The ship and the lift use the same outer ring, down to the room order. */
export function StationPods(props: Pods & { ashore?: boolean }) {
  const doors = createMemo<Door[]>(() => [...props.town.places, 'office', ...(props.station ? ['lounge' as const] : [])]);
  const faces = createMemo(() => props.open ? props.guests.map(captainPicture) : []);
  const label = (door: Door, waiting: boolean) => {
    if (door === 'lounge') return LOUNGE + ' · ' + inPort(props.guests.length) + (waiting ? ' · Something waits here' : '');
    const place = door === 'office' ? representative(props.owner) : door;
    const keeper = keepers[props.town.keepers[place] ?? 'agent'];
    const room = door === 'office' ? officeName(props.owner) + ' · ' + props.owner.name : placeName(props.town, place);
    const deck = podDeck(props.station, door);
    return room + ' · ' + keeper.name + (deck ? ' · Deck ' + deck : '') + (waiting ? ' · Something waits here' : '');
  };
  return (
    <>
      <RingSwitch open={props.open} inner={props.ashore ? 'station services' : 'ship controls'} outer="departments"
        controls={props.ashore ? 'uc-lift uc-keepers' : 'uc-stations uc-keepers'} />
      <nav id="uc-keepers" aria-label={props.town.name + ' stations'} inert={!props.open}
        data-open={props.open} style={{ '--seats': doors().length }}>
        <For each={doors()}>{(door, i) => {
          const waiting = createMemo(() => props.open && props.waits(door));
          const title = createMemo(() => label(door, waiting()));
          return (
            <button style={{ '--seat': i() }} data-place={door} data-waits={waiting()}
              aria-keyshortcuts={props.ashore ? (door === 'office' ? '7' : door === 'lounge' ? '8' : String(i() + 1)) : undefined}
              aria-label={title()} title={title()} onClick={() => props.enter(door)}>
              <PodArt door={door} town={props.town} station={props.station} owner={props.owner} faces={faces()} />
              <span>{short[door]}<Show when={door === 'lounge' && props.guests.length}>{n => <b> · {n()}</b>}</Show></span>
            </button>
          );
        }}</For>
      </nav>
    </>
  );
}

export function StationHub(props: Pods & {
  hull: number;
  fuel: number;
  toggle: () => void;
  street: () => void;
  decks: () => void;
  reserved: boolean;
  convoy: () => void;
  dispatch: () => void;
}) {
  const links = createMemo(() => [
    { icon: 'street', label: 'Street', run: props.street },
    ...(props.station ? [{ icon: 'decks' as const, label: 'Decks', run: props.decks }] : []),
    { icon: 'convoy', label: 'Convoy', run: props.convoy },
    { icon: 'wren', label: 'Shuttles', run: props.dispatch },
  ] as const);
  return (
    <div class="am-dock uc-hub" data-berthed data-open={props.open}>
      <ShipKey open={props.open} toggle={props.toggle} hull={props.hull} fuel={props.fuel}
        label={props.open ? 'Back aboard' : 'Station departments'} controls="uc-keepers uc-lift" berth={props.town.name} />
      <StationPods ashore town={props.town} station={props.station} owner={props.owner}
        open={props.open} waits={props.waits} guests={props.guests} enter={props.enter} />
      <nav id="uc-lift" inert={!props.open} aria-label="Station services" style={{ '--seats': links().length }}>
        <For each={links()}>{(item, i) => (
          <button style={{ '--seat': i() }} aria-label={item.icon === 'convoy' ? 'Convoy office' : item.label}
            data-reserved={item.icon === 'convoy' && props.reserved}
            aria-description={item.icon === 'convoy' && props.reserved ? 'Passage booked' : undefined}
            aria-haspopup={item.icon === 'convoy' || item.icon === 'wren' ? 'dialog' : undefined}
            onClick={() => item.run()}>
            <Icon name={item.icon} size={19} />{item.label}
          </button>
        )}</For>
      </nav>
      <div class="uc-hub-location">
        <span><small>{props.town.worldName}</small>{props.town.name}</span>
        <span><small>Station</small>{props.station?.name ?? props.town.owner}</span>
      </div>
    </div>
  );
}
