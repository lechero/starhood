import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { CommandSection } from './VesselCommand';

// The boards are docked in the view beside the chart, and one turns into
// another by the switch at its head. The other sheets lie over a corner of it.
export const admiralBoards = ['operations', 'threats', 'contracts', 'economy', 'story'] as const;
export type AdmiralBoard = (typeof admiralBoards)[number];
export type AdmiralSheet = CommandSection | AdmiralBoard | 'course' | 'view';

const tools = [
  ['operations', 'apps', 'Operations'],
  ['fleet', 'fleet', 'Fleet'],
  ['helm', 'compass', 'Bridge'],
  ['course', 'route', 'Course'],
  ['transit', 'orbit', 'Transit'],
  ['threats', 'shield', 'Threats'],
  ['economy', 'trends', 'Economy'],
  ['view', 'cube', 'View'],
] as const;

export function AdmiralDock(props: {
  sheet?: AdmiralSheet;
  next: string;
  change: (sheet?: AdmiralSheet) => void;
  observing: boolean;
  orders: boolean;
  activity: boolean;
  preview: boolean;
  transit?: () => void;
  route: boolean;
  children?: JSX.Element;
  // Opens the books: the ledger, and the sites, cargo and stations of the world she circles.
  economy: () => void;
  working: boolean;
  // What the threat board reads, as the colour of its lamp, and whether it calls for attention.
  threat: { ink: string; alarm: boolean };
  // Signals nobody has read: how many count, and whether the log holds
  // anything new at all. A track won or lost is logged without a count.
  signals: number;
  logged: boolean;
}) {
  const selected = () => {
    switch (props.sheet) {
      // Contracts are reached from the threats they answer.
      case 'contracts':
        return 'threats';
      case 'listing':
        return 'fleet';
      case 'tactical':
      case 'flight':
      case 'systems':
      case 'port':
        return 'helm';
      default:
        return props.sheet;
    }
  };
  return (
    <div class="am-dock">
      {props.children}
      <nav aria-label="Admiral controls">
        <For each={tools}>
          {([key, icon, label]) => (
            <button
              data-tool={key}
              aria-label={key === 'operations' ? label + ' · ' + props.next : label}
              data-live={
                (key === 'operations' && (props.orders || props.activity)) ||
                (key === 'course' && props.preview) ||
                (key === 'economy' && props.working)
              }
              data-alarm={key === 'threats' && props.threat.alarm}
              hidden={(key === 'course' && props.observing) || (key === 'transit' && !props.transit)}
              title={
                key === 'transit'
                  ? 'Fit the transfer on the chart'
                  : key === 'operations'
                  ? props.next + ' · Operations (G)'
                  : key === 'economy'
                  ? 'The ledger, local resources, cargo jobs and stations (E)'
                  : key === 'threats'
                    ? 'Hostile formations, raiders reported and the bounties on them (B, C)'
                    : undefined
              }
              aria-keyshortcuts={
                key === 'operations' ? 'G' : key === 'threats' ? 'B' : key === 'economy' ? 'E' : undefined
              }
              aria-current={key === 'transit' && props.route ? 'location' : undefined}
              aria-expanded={key === 'transit' ? undefined : selected() === key ? 'true' : 'false'}
              onClick={() => {
                if (key === 'transit') props.transit?.();
                else if (key === 'economy' && selected() !== key) props.economy();
                else props.change(selected() === key ? undefined : key);
              }}
            >
              <Glyph name={icon} size={21} />
              <span class={key === 'operations' || key === 'economy' || key === 'threats' ? 'am-long' : undefined}>{label}</span>
              <Show when={key === 'operations' || key === 'economy' || key === 'threats'}>
                <span class="am-short" aria-hidden="true">{key === 'operations' ? 'Ops' : key === 'economy' ? 'Econ' : 'Risk'}</span>
              </Show>
              <Show when={key === 'fleet' && (props.signals || props.logged)}>
                <em data-quiet={!props.signals} title="Signals you have not read">
                  {props.signals || ''}
                </em>
              </Show>
              <Show when={key === 'threats'}>
                <u style={{ '--ink': props.threat.ink }} />
              </Show>
            </button>
          )}
        </For>
      </nav>
    </div>
  );
}
