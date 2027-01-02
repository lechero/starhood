import { For, Show, createMemo } from 'solid-js';
import { useDeckWord } from '~/components/ship/deck-words';
import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { ShipKey, StationFan, type FanStation } from '~/components/ship/AdmiralDock';
import { RingSwitch } from '~/components/ship/RingSwitch';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { LOUNGE, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { captainOf, type Captain } from '~/lib/uncharted/captains';
import type { WayStation } from '~/lib/uncharted/anchorages';
import { lookIcons, looks } from '~/lib/uncharted/belt-scout';
import { HOUR, lookKinds, type LookKind } from '~/lib/uncharted/types';
import type { BeltReach } from '~/lib/flight/belt-reaches';
import type { Visitor } from '~/lib/uncharted/visitors';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { captainFace } from './captain-art';
import { gaugeReading } from './gauge-reading';
import { OrbitPod, PodArt } from './PodArt';
import { Icon } from './icons';
import { podDeck } from './station-pods';
import { wayTabNames, wayTabs, type WayTab } from './way-tabs';
import { span, spoken } from '~/lib/uncharted/readings';
import { isMoonTown } from '~/lib/uncharted/moon-office';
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

/** The ships in the same orbit, as the last pod of the ring. Ashore there is no such pod. */
export interface Near {
  ships: readonly Captain[];
  /** Somebody there waits for an answer. */
  waits: boolean;
  open: () => void;
}

const nearby = (near: Near) => 'Nearby · ' + (near.ships.length === 1 ? '1 ship' : near.ships.length + ' ships') + ' in this orbit' + (near.waits ? ' · A captain is calling' : '');

/** Off a berth the outer ring holds what lies in the same orbit: the way back to port, and the other ships. */
export function OrbitPods(props: { open: boolean; stops: readonly string[]; waits?: string; pick: (to: string) => void; all: () => void }) {
  const seats = createMemo(() => props.stops.slice(0, 6));
  return (
    <>
      <RingSwitch open={props.open} inner="ship controls" outer="ships in this orbit" controls="uc-stations uc-keepers" />
      <nav id="uc-keepers" aria-label="Ships in this orbit" inert={!props.open} data-open={props.open} style={{ '--seats': seats().length + 1 }}>
        <For each={seats()}>{(to, i) => {
          const captain = captainOf(to);
          const title = captain ? captain.ship.name + ' · Captain ' + captain.name : 'Return to port';
          return (
            <button style={{ '--seat': i() }} data-place={captain ? 'ship' : 'port'} data-waits={props.waits === to} aria-label={title} title={title} onClick={() => props.pick(to)}>
              <OrbitPod faces={captain ? [captain.portrait] : []} lamp={captain ? '#ddd9d2' : '#fec45e'} icon={captain ? 'wren' : 'docking'} port={!captain} />
              <span>{captain ? captain.ship.name : 'Port'}</span>
            </button>
          );
        }}</For>
        <button style={{ '--seat': seats().length }} data-place="near" aria-label="Nearby" title="Everything in this orbit" onClick={() => props.all()}>
          <OrbitPod faces={[]} lamp="#ffd98a" icon="convoy" />
          <span>Nearby</span>
        </button>
      </nav>
    </>
  );
}

/** Moored at a way station the ring holds her counters, what the place is known for first. Where there is only one it stands in the middle. */
export function BuoyPods(props: { stop: WayStation; open: boolean; waits: (tab: WayTab) => boolean; enter: (tab: WayTab) => void }) {
  const tabs = createMemo(() => wayTabs(props.stop));
  const only = () => tabs().length === 1;
  const title = (tab: WayTab) => props.stop.name + ' · ' + wayTabNames[tab] + (props.open && props.waits(tab) ? ' · Something waits here' : '');
  return (
    <>
      <RingSwitch open={props.open} inner="ship controls" outer="the way station" controls="uc-stations uc-keepers" />
      <nav id="uc-keepers" aria-label={props.stop.name} inert={!props.open} data-open={props.open} style={{ '--seats': Math.max(2, tabs().length) }}>
        <For each={tabs()}>{(tab, i) => (
          <button style={{ '--seat': only() ? 0.5 : i() }} data-place="way" data-waits={props.open && props.waits(tab.id)}
            aria-label={title(tab.id)} title={title(tab.id)} onClick={() => props.enter(tab.id)}>
            <OrbitPod faces={[]} lamp={props.stop.point.color} icon={tab.icon} port />
            <span>{only() ? props.stop.name : tab.label}</span>
          </button>
        )}</For>
      </nav>
    </>
  );
}

const lamps: Record<LookKind, string> = { heat: '#ff9d6e', radar: '#8bf0c9', climb: '#cfb8ff' };
const lookNames: Record<LookKind, string> = { heat: 'Infrared', radar: 'Radar', climb: 'Drones' };
/** At a reach of the belt the ring is the lookout: the whole belt, the three ways to look for rock, and what was found.
 * A camp has its counter there as well. */
export function ReachPods(props: {
  reach: BeltReach; stop?: WayStation; open: boolean;
  /** Why a look cannot begin now, and the one that runs. */
  hold: (kind: LookKind) => string | undefined; running?: LookKind;
  found: number;
  enter: () => void; belt: () => void; look: (kind: LookKind) => void; ground: () => void;
}) {
  const first = () => (props.stop ? 1 : 0);
  return (
    <>
      <RingSwitch open={props.open} inner="ship controls" outer="the lookout" controls="uc-stations uc-keepers" />
      <nav id="uc-keepers" aria-label={props.reach.name} inert={!props.open} data-open={props.open} style={{ '--seats': 5 + first() }}>
        <Show when={props.stop}>{(stop) =>
          <button style={{ '--seat': 0 }} data-place="way" aria-label={stop().name + ' · ' + stop().role} title={stop().name + ' · ' + stop().role} onClick={() => props.enter()}>
            <OrbitPod faces={[]} lamp="#7deeb9" icon="fuel" port /><span>Fuel</span>
          </button>
        }</Show>
        <button style={{ '--seat': first() }} data-place="belt" aria-label="The long belt" title="The long belt, both ways round from Ceres" onClick={() => props.belt()}>
          <OrbitPod faces={[]} lamp="#ffd98a" icon="belt" /><span>Belt</span>
        </button>
        <For each={lookKinds}>{(kind, i) => {
          const title = () => looks[kind].name + ' · ' + (props.running === kind ? 'Running' : props.hold(kind) ?? spoken(looks[kind].hours * HOUR));
          return (
            <button style={{ '--seat': first() + 1 + i() }} data-place="look" data-waits={props.running === kind} aria-disabled={props.hold(kind) ? 'true' : 'false'} aria-label={title()} title={title()} onClick={() => props.look(kind)}>
              <OrbitPod faces={[]} lamp={lamps[kind]} icon={lookIcons[kind]} /><span>{lookNames[kind]} <b>{span(looks[kind].hours * HOUR)}</b></span>
            </button>
          );
        }}</For>
        <button style={{ '--seat': first() + 4 }} data-place="ground" aria-label="Our ground" title={props.found ? props.found + ' on the chart here' : 'Nothing on the chart here yet'} onClick={() => props.ground()}>
          <OrbitPod faces={[]} lamp="#ddd9d2" icon="claim" /><span>Ground<Show when={props.found}><b> · {props.found}</b></Show></span>
        </button>
      </nav>
    </>
  );
}

/** The ship and the lift use the same outer ring, down to the room order. */
export function StationPods(props: Pods & { ashore?: boolean; near?: Near }) {
  const doors = createMemo<Door[]>(() => [...props.town.places, 'office', ...(props.station ? ['lounge' as const] : [])]);
  const faces = createMemo(() => props.open ? props.guests.map(captainFace) : []);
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
        data-open={props.open} style={{ '--seats': doors().length + (props.near ? 1 : 0) }}>
        <For each={doors()}>{(door, i) => {
          const waiting = createMemo(() => props.open && props.waits(door));
          const title = createMemo(() => label(door, waiting()));
          return (
            <button style={{ '--seat': i() }} data-place={door} data-waits={waiting()}
              aria-keyshortcuts={props.ashore ? (door === 'office' ? '7' : door === 'lounge' ? '8' : String(i() + 1)) : undefined}
              aria-label={title()} title={title()} onClick={() => props.enter(door)}>
              <PodArt door={door} town={props.town} station={props.station} owner={props.owner} faces={faces()} />
              <span>{door === 'claims' && isMoonTown(props.town.id) ? 'Ground' : short[door]}<Show when={door === 'lounge' && props.guests.length}>{n => <b> · {n()}</b>}</Show></span>
            </button>
          );
        }}</For>
        <Show when={props.near}>{near => (
          <button style={{ '--seat': doors().length }} data-place="near" data-waits={near().waits} title={nearby(near())} aria-label={nearby(near())} onClick={() => near().open()}>
            <OrbitPod faces={props.open ? near().ships.map(c => c.portrait) : []} lamp="#ddd9d2" icon="wren" />
            <span>Nearby<Show when={near().ships.length}>{n => <b> · {n()}</b>}</Show></span>
          </button>
        )}</Show>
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
  /** A department is open as a ring of its own, which folds the two rings away. */
  turned: boolean;
  children: JSX.Element;
}) {
  const services = createMemo<FanStation<Service>[]>(() => [
    { key: 'street', label: 'Street', title: 'Street', ink: '#dfdcd4', icon: () => <Icon name="street" size={24} /> },
    ...(props.station ? [{ key: 'decks' as const, label: 'Decks', title: 'Decks of the station', ink: '#d8d5ce', icon: () => <Icon name="decks" size={24} /> }] : []),
    { key: 'convoy', label: 'Convoy', title: 'Convoy office' + (props.reserved ? ' · Passage booked' : ''), ink: props.reserved ? '#91f5ca' : '#edece8',
      icon: () => <Icon name="convoy" size={24} /> },
    { key: 'shuttles', label: 'Shuttles', title: 'Shuttle dispatch', ink: '#ffd98a', icon: () => <Icon name="wren" size={24} /> },
  ]);
  useDeckWord('berthed');
  const pick = (service: Service) => ({ street: props.street, decks: props.decks, convoy: props.convoy, shuttles: props.dispatch })[service]();
  return (
    <div class="am-dock uc-fan uc-hub" data-berthed data-open={props.open} data-ring={props.open && props.turned}>
      <i class="uc-fan-ground" aria-hidden="true" data-over-chart={props.open && !props.turned} />
      <ShipKey open={props.open && !props.turned} toggle={props.toggle} hull={props.hull} fuel={props.fuel}
        label={props.turned ? 'Back to the departments' : props.open ? 'Back aboard' : 'Station departments'} controls="uc-keepers uc-stations" berth={props.town.name} />
      <BackMark on={props.open && props.turned} />
      <StationFan id="uc-stations" open={props.open && !props.turned} stations={services()} pick={pick}
        reading={gaugeReading} hull={props.hull} fuel={props.fuel} />
      <StationPods ashore town={props.town} station={props.station} owner={props.owner}
        open={props.open && !props.turned} waits={props.waits} guests={props.guests} enter={props.enter} />
      {props.children}
    </div>
  );
}

/** While a ring is open the ship's key is the way back to the fan. */
export function BackMark(props: { on: boolean }) {
  return <Show when={props.on}><i class="uc-ring-back" aria-hidden="true"><Glyph name="left" size={30} /></i></Show>;
}
