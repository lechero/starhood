import { For } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { CommandSection } from './VesselCommand';

export type AdmiralSheet = CommandSection | 'course' | 'view' | 'operations';

const tools = [
  ['fleet', 'fleet', 'Fleet'],
  ['helm', 'compass', 'Bridge'],
  ['course', 'route', 'Course'],
  ['transit', 'orbit', 'Transit'],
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
            data-live={(key === 'operations' && (props.orders || props.activity)) || (key === 'course' && props.preview)}
            hidden={(key === 'course' && props.observing) || (key === 'transit' && !props.transit)}
            aria-expanded={key === 'transit' ? undefined : selected() === key ? 'true' : 'false'}
            onClick={() => key === 'transit' ? props.transit?.() : props.change(selected() === key ? undefined : key)}
          >
            <Glyph name={icon} size={21} />
            <span>{label}</span>
          </button>
        )}
      </For>
    </nav>
  );
}
