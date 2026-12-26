import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { CommandSection } from './VesselCommand';

export const admiralBoards = ['operations', 'threats', 'contracts', 'economy', 'story'] as const;
export type AdmiralBoard = (typeof admiralBoards)[number];
export type AdmiralSheet = CommandSection | AdmiralBoard | 'course' | 'view' | 'fire' | 'air';
export type AdmiralTray = 'ship' | 'clock' | 'zoom';

const stations = [
  ['Helm', 'compass', 'Take the helm', '#85e6ff'],
  ['Tactical', 'focus', 'Fire control', '#ffa48e'],
  ['CAC', 'rocket', 'Air wing · Combat air control', '#c3abff'],
  ['Economy', 'trends', 'Stations, cargo and ledger', '#7cebc1'],
] as const;
export type AdmiralStation = (typeof stations)[number][0];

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
  const readings = () => 'Hull ' + Math.round(props.hull) + '% · Fuel ' + Math.round(props.fuel) + '%';
  return (
    <>
      <nav class="am-tools" aria-label="Chart tools">
        <button data-tool="operations" data-live={props.activity} aria-keyshortcuts="G"
          title={props.next + ' · Operations (G)'} aria-label="Operations"
          aria-expanded={props.sheet === 'operations' ? 'true' : 'false'}
          onClick={() => props.change(props.sheet === 'operations' ? undefined : 'operations')}>
          <Glyph name="apps" size={18} /><span>Operations</span>
        </button>
        <button data-tool="view" title="Camera and overlays" aria-label="View"
          aria-expanded={props.sheet === 'view' ? 'true' : 'false'}
          onClick={() => props.change(props.sheet === 'view' ? undefined : 'view')}>
          <Glyph name="layers" size={19} /><span>View</span>
        </button>
      </nav>
      <button class="am-fleet" data-tool="fleet" aria-label="Fleet" title="Fleet, orders and signals"
        aria-expanded={fleet() ? 'true' : 'false'} onClick={() => props.change(fleet() ? undefined : 'fleet')}>
        <Glyph name="fleet" size={21} />Fleet
        <Show when={props.logged || props.signals}>
          <em title="Unread signals">{props.signals || '•'}</em>
        </Show>
      </button>
      <nav class="am-shortcuts" aria-label="Admiral shortcuts">
        <button data-tool="tactical" data-alarm={props.alarm} aria-label="Formation"
          title={props.tactical ? 'Return to ship' : 'Show formation and tactical tracks'}
          aria-pressed={props.tactical ? 'true' : 'false'} onClick={() => props.look()}>
          <Glyph name="radar" size={23} /><span>Formation</span>
        </button>
        <Show when={!props.observing}>
          <button data-tool="course" aria-label="Course" title={props.course ? 'Course · ' + props.course : 'Course'}
            aria-expanded={props.sheet === 'course' ? 'true' : 'false'}
            onClick={() => props.change(props.sheet === 'course' ? undefined : 'course')}>
            {props.destination ?? <Glyph name="route" size={19}/>}
            <span>{props.course ?? 'Course'}</span>
          </button>
        </Show>
      </nav>
      <div class="am-dock">
        {props.children}
        <button class="am-ship" aria-label="Ship controls" title={'Ship controls · ' + readings()}
          aria-expanded={props.expanded ? 'true' : 'false'} aria-controls="am-stations" onClick={() => props.toggle()}>
          <svg class="am-gauges" viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="36" />
            <circle cx="40" cy="40" r="36" pathLength="100" stroke={props.hull < 30 ? '#ff9274' : '#81f0c4'}
              stroke-dasharray={props.hull * .425 + ' 100'} transform="rotate(103.5 40 40)" />
            <circle cx="40" cy="40" r="36" pathLength="100" stroke={props.fuel < 15 ? '#ffb061' : '#70dfff'}
              stroke-dasharray={props.fuel * .425 + ' 100'} transform="rotate(-76.5 40 40)" />
          </svg>
          <Glyph name={props.expanded ? 'close' : 'ship'} size={31} />
          <Glyph name="down" size={15} />
        </button>
        <nav id="am-stations" class="am-fan" aria-label="Ship stations" hidden={!props.expanded}>
          <For each={stations}>
            {([name, icon, title, ink]) => (
              <button data-station={name} title={title} aria-keyshortcuts={name === 'Helm' ? 'H' : name === 'Economy' ? 'E' : undefined}
                style={{ '--ink': ink }} disabled={name === 'Helm' ? !props.helm : name !== 'Economy' && !props.command}
                onClick={() => props.station(name)}>
                <Glyph name={icon} size={21} />{name === 'Tactical' ? 'Fire control' : name === 'CAC' ? 'Air wing' : name}
              </button>
            )}
          </For>
          <button class="am-bridge" title="Open bridge stations" onClick={() => props.change('helm')}>
            Bridge <Glyph name="right" size={14} /><small>{readings()}</small>
          </button>
        </nav>
      </div>
    </>
  );
}
