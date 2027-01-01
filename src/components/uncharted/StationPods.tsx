import { For, Show, createMemo } from 'solid-js';
import { ShipKey, StationFan, type FanStation } from '~/components/ship/AdmiralDock';
import { RingSwitch } from '~/components/ship/RingSwitch';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { LOUNGE, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import type { Visitor } from '~/lib/uncharted/visitors';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { captainPicture } from './captain-art';
import { gaugeReading } from './gauge-reading';
import { PodArt } from './PodArt';
import { Icon } from './icons';
import { podDeck } from './station-pods';
import './berth-menu.css';

const short: Record<Door, string> = {
  harbour: 'Harbour', exchange: 'Exchange', yard: 'Shipyard', bar: 'Bar', jobs: 'Jobs', claims: 'Claims', office: 'Owner', lounge: 'Lounge',
};

type Service = 'street' | 'decks' | 'convoy' | 'shuttles';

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
        controls="uc-stations uc-keepers" />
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

/** Ashore the ship's own fan carries the station: departments outside, services inside, hull and fuel in the ring. */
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
  const services = createMemo<FanStation<Service>[]>(() => [
    { key: 'street', label: 'Street', title: 'Street', ink: '#dfdcd4', icon: () => <Icon name="street" size={24} /> },
    ...(props.station ? [{ key: 'decks' as const, label: 'Decks', title: 'Decks of the station', ink: '#d8d5ce', icon: () => <Icon name="decks" size={24} /> }] : []),
    { key: 'convoy', label: 'Convoy', title: 'Convoy office' + (props.reserved ? ' · Passage booked' : ''), ink: props.reserved ? '#91f5ca' : '#edece8',
      icon: () => <Icon name="convoy" size={24} /> },
    { key: 'shuttles', label: 'Shuttles', title: 'Shuttle dispatch', ink: '#ffd98a', icon: () => <Icon name="wren" size={24} /> },
  ]);
  const pick = (service: Service) => ({ street: props.street, decks: props.decks, convoy: props.convoy, shuttles: props.dispatch })[service]();
  return (
    <div class="am-dock uc-fan uc-hub" data-berthed data-open={props.open}>
      <ShipKey open={props.open} toggle={props.toggle} hull={props.hull} fuel={props.fuel}
        label={props.open ? 'Back aboard' : 'Station departments'} controls="uc-keepers uc-stations" berth={props.town.name} />
      <StationFan id="uc-stations" open={props.open} stations={services()} pick={pick}
        reading={gaugeReading} hull={props.hull} fuel={props.fuel} />
      <StationPods ashore town={props.town} station={props.station} owner={props.owner}
        open={props.open} waits={props.waits} guests={props.guests} enter={props.enter} />
    </div>
  );
}
