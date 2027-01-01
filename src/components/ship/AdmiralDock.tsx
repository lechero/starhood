import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DeckIcon, type DeckIconName } from './deck-icons';
import type { CommandSection } from './VesselCommand';

export const admiralBoards = ['operations', 'threats', 'contracts', 'economy', 'story'] as const;
export type AdmiralBoard = (typeof admiralBoards)[number];
export type AdmiralSheet = CommandSection | AdmiralBoard | 'course' | 'view' | 'fire' | 'air';
export type AdmiralTray = 'ship' | 'clock' | 'zoom';

/** One key of the fan over the ship's key. */
export type FanStation<Key extends string = string> = {
  key: Key;
  label: string;
  /** What the label is short for. */
  name?: string;
  title: string;
  /** The colour of its icon and rim. */
  ink: string;
  icon: DeckIconName | (() => JSX.Element);
  shortcut?: string;
};

// Left to right along the arc. The bridge, which holds every station, is its crown.
const stations = [
  { key: 'Helm', label: 'Helm', title: 'Take the helm', ink: '#d8d5ce', icon: 'helm', shortcut: 'H' },
  { key: 'Tactical', label: 'Fire control', title: 'Fire control', ink: '#ffa48e', icon: 'fire' },
  { key: 'Bridge', label: 'Bridge', title: 'Open bridge stations', ink: '#edece8', icon: 'bridge' },
  { key: 'CAC', label: 'Air wing', title: 'Air wing · Combat air control', ink: '#c3abff', icon: 'wing' },
  { key: 'Economy', label: 'Economy', title: 'Stations, cargo and ledger', ink: '#7cebc1', icon: 'trade', shortcut: 'E' },
] as const satisfies readonly FanStation[];
type FanKey = (typeof stations)[number]['key'];
export type AdmiralStation = Exclude<FanKey, 'Bridge'>;

const percent = (value: number) => Math.round(value) + '%';
const readings = (hull: number, fuel: number) => 'Hull ' + percent(hull) + ' · Fuel ' + percent(fuel);

/** The ship's key: her hull up the left of its rim, her fuel up the right. */
export function ShipKey(props: { open: boolean; toggle: () => void; controls: string; hull: number; fuel: number; berth?: string; label?: string }) {
  return (
    <button
      class="am-ship"
      aria-label={props.label ?? 'Ship controls'}
      aria-description={props.berth}
      title={(props.label ?? (props.berth ? props.berth + ' · Ship and station controls' : 'Ship controls')) + ' · ' + readings(props.hull, props.fuel)}
      aria-expanded={props.open ? 'true' : 'false'}
      aria-controls={props.controls}
      onClick={() => props.toggle()}
    >
      <svg class="am-gauges" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="36" pathLength="100" stroke-dasharray="42.5 100" transform="rotate(103.5 40 40)" />
        <circle cx="40" cy="40" r="36" pathLength="100" stroke-dasharray="42.5 100" transform="translate(80 0) scale(-1 1) rotate(103.5 40 40)" />
        <circle cx="40" cy="40" r="36" pathLength="100" stroke={props.hull < 30 ? '#ff9274' : '#81f0c4'}
          stroke-dasharray={props.hull * .425 + ' 100'} transform="rotate(103.5 40 40)" />
        <circle cx="40" cy="40" r="36" pathLength="100" stroke={props.fuel < 15 ? '#ffb061' : '#d1cdc6'}
          stroke-dasharray={props.fuel * .425 + ' 100'} transform="translate(80 0) scale(-1 1) rotate(103.5 40 40)" />
      </svg>
      <DeckIcon name="ship" size={32} />
      <DeckIcon name="close" size={26} />
      <Show when={props.berth}>
        <span class="am-berth" aria-hidden="true"><Glyph name="station" size={19} /></span>
      </Show>
    </button>
  );
}

/** The stations, fanned out over the ship's key. It stays in the page while
 * shut, so that it can fold away as it opened. */
export function StationFan<Key extends string>(props: {
  id: string;
  open: boolean;
  stations: readonly FanStation<Key>[];
  disabled?: (key: Key) => boolean;
  pick: (key: Key) => void;
  reading?: (percent: number) => string;
  hull: number;
  fuel: number;
}) {
  return (
    <nav id={props.id} class="am-fan" aria-label="Ship stations" data-open={props.open} inert={!props.open}
      style={{ '--count': props.stations.length }}>
      <p class="am-vitals">
        <span data-low={props.hull < 30}>
          <DeckIcon name="hull" size={14} />
          <i>Hull{props.reading ? ' ' + percent(props.hull) : ''}</i>
          <b aria-hidden={props.reading ? 'true' : undefined}>{(props.reading ?? percent)(props.hull)}</b>
        </span>
        <span data-low={props.fuel < 15}>
          <DeckIcon name="fuel" size={14} />
          <i>Fuel{props.reading ? ' ' + percent(props.fuel) : ''}</i>
          <b aria-hidden={props.reading ? 'true' : undefined}>{(props.reading ?? percent)(props.fuel)}</b>
        </span>
      </p>
      <For each={props.stations}>
        {(station, i) => (
          <button data-station={station.key} title={station.title + (station.shortcut ? ' · ' + station.shortcut : '')}
            aria-label={station.name ?? station.label} aria-keyshortcuts={station.shortcut} style={{ '--i': i(), '--ink': station.ink }}
            disabled={props.disabled?.(station.key)} onClick={() => props.pick(station.key)}>
            {typeof station.icon === 'string' ? <DeckIcon name={station.icon} size={24} /> : station.icon()}
            <span>{station.label}</span>
          </button>
        )}
      </For>
    </nav>
  );
}

export function AdmiralDock(props: {
  sheet?: AdmiralSheet;
  change: (sheet?: AdmiralSheet) => void;
  expanded: boolean;
  toggle: () => void;
  station: (station: AdmiralStation) => void;
  helm: boolean;
  command: boolean;
  tactical: boolean;
  look: () => void;
  observing: boolean;
  course?: string;
  destination?: JSX.Element;
  next: string;
  hull: number;
  fuel: number;
  alarm: boolean;
  activity: boolean;
  signals: number;
  logged: boolean;
  children?: JSX.Element;
}) {
  const fleet = () => props.sheet === 'fleet' || props.sheet === 'listing';
  const closed = (key: FanKey) =>
    key === 'Helm' ? !props.helm : key === 'Tactical' || key === 'CAC' ? !props.command : false;
  return (
    <>
      <nav class="am-tools" aria-label="Chart tools">
        <button data-tool="operations" data-live={props.activity} aria-keyshortcuts="G"
          title={props.next + ' · Operations (G)'} aria-label="Operations"
          aria-expanded={props.sheet === 'operations' ? 'true' : 'false'}
          onClick={() => props.change(props.sheet === 'operations' ? undefined : 'operations')}>
          <DeckIcon name="boards" size={19} /><span>Operations</span>
        </button>
        <button data-tool="view" title="Camera and overlays" aria-label="View"
          aria-expanded={props.sheet === 'view' ? 'true' : 'false'}
          onClick={() => props.change(props.sheet === 'view' ? undefined : 'view')}>
          <DeckIcon name="layers" size={20} /><span>View</span>
        </button>
      </nav>
      <button class="am-fleet" data-tool="fleet" aria-label="Fleet" title="Fleet, orders and signals"
        aria-expanded={fleet() ? 'true' : 'false'} onClick={() => props.change(fleet() ? undefined : 'fleet')}>
        <DeckIcon name="fleet" size={23} /><span>Fleet</span>
        <Show when={props.logged || props.signals}>
          <em title="Unread signals">{props.signals || '•'}</em>
        </Show>
      </button>
      <nav class="am-shortcuts" aria-label="Admiral shortcuts">
        <button data-tool="tactical" data-alarm={props.alarm} aria-label="Formation"
          title={props.tactical ? 'Return to ship' : 'Show formation and tactical tracks'}
          aria-pressed={props.tactical ? 'true' : 'false'} onClick={() => props.look()}>
          <DeckIcon name="radar" size={25} /><span>Formation</span>
        </button>
        <Show when={!props.observing}>
          <button data-tool="course" aria-label="Course" title={props.course ? 'Course · ' + props.course : 'Course'}
            aria-expanded={props.sheet === 'course' ? 'true' : 'false'}
            onClick={() => props.change(props.sheet === 'course' ? undefined : 'course')}>
            {props.destination ?? <DeckIcon name="course" size={21} />}
            <span>{props.course ?? 'Course'}</span>
          </button>
        </Show>
      </nav>
      <div class="am-dock">
        {props.children}
        <ShipKey open={props.expanded} toggle={props.toggle} controls="am-stations" hull={props.hull} fuel={props.fuel} />
        <StationFan id="am-stations" open={props.expanded} stations={stations} disabled={closed}
          hull={props.hull} fuel={props.fuel}
          pick={(key) => (key === 'Bridge' ? props.change('helm') : props.station(key))} />
      </div>
    </>
  );
}
