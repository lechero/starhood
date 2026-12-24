import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { CommandSection } from './VesselCommand';

export type AdmiralSheet = CommandSection | 'course' | 'view' | 'operations';

const tools = [
  ['fleet', 'fleet', 'Fleet'],
  ['helm', 'compass', 'Bridge'],
  ['course', 'route', 'Course'],
  ['transit', 'orbit', 'Transit'],
  ['manage', 'station', 'Manage'],
  ['view', 'cube', 'View'],
  ['operations', 'apps', 'Operations'],
] as const;

export function AdmiralDock(props: {
  sheet?: AdmiralSheet;
  change: (sheet?: AdmiralSheet) => void;
  observing: boolean;
  orders: boolean;
  activity: boolean;
  preview: boolean;
  transit?: () => void;
  // Opens the board for the world she circles, or a field close by.
  manage?: () => void;
  working: boolean;
  // Signals nobody has read: how many count, and whether the log holds
  // anything new at all. A track won or lost is logged without a count.
  signals: number;
  logged: boolean;
}) {
  const selected = () => {
    switch (props.sheet) {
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
    <nav class="am-dock" aria-label="Admiral controls">
      <For each={tools}>
        {([key, icon, label]) => (
          <button
            data-tool={key}
            aria-label={key === 'operations' ? label : undefined}
            data-live={
              (key === 'operations' && (props.orders || props.activity)) ||
              (key === 'course' && props.preview) ||
              (key === 'manage' && props.working)
            }
            hidden={
              (key === 'course' && props.observing) ||
              (key === 'transit' && !props.transit) ||
              (key === 'manage' && !props.manage)
            }
            title={key === 'manage' ? 'Manage local resources and craft' : undefined}
            aria-expanded={key === 'transit' || key === 'manage' ? undefined : selected() === key ? 'true' : 'false'}
            onClick={() => {
              if (key === 'transit') props.transit?.();
              else if (key === 'manage') props.manage?.();
              else props.change(selected() === key ? undefined : key);
            }}
          >
            <Glyph name={icon} size={21} />
            <span class={key === 'operations' ? 'am-long' : undefined}>{label}</span>
            <Show when={key === 'operations'}>
              <span class="am-short" aria-hidden="true">Ops</span>
            </Show>
            <Show when={key === 'fleet' && (props.signals || props.logged)}>
              <em data-quiet={!props.signals} title="Signals you have not read">
                {props.signals || ''}
              </em>
            </Show>
          </button>
        )}
      </For>
    </nav>
  );
}
