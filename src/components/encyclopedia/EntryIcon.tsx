import { For, Show } from 'solid-js';
import type { Emblem } from '~/data/encyclopedia/emblem';
import type { Category, Entry } from '~/engine/encyclopedia';
import { Glyph } from '~/components/ui/icons';
import { Emblem as FactionMark } from './Emblem';
import { drawn, outline } from './outlines';
import { Thumb } from './Thumb';

export const glyphs = {
  Ships: 'ship',
  'Small craft': 'rocket',
  Ordnance: 'radar',
  Parts: 'cube',
  Stations: 'station',
  Outposts: 'industry',
  Ports: 'compass',
  Worlds: 'orbit',
  Organisations: 'flag',
  Species: 'people',
  Overviews: 'trends',
} as const satisfies Record<Category, string>;

// The sign of a company, a navy, a clan or a species, drawn in one colour.
export function EmblemMark(props: { emblem: Emblem; size?: number; label?: string }) {
  return (
    <svg
      class="en-emblem"
      width={props.size ?? 32}
      height={props.size ?? 32}
      viewBox="0 0 64 64"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
    >
      <For each={props.emblem}>{([d, shade = 'full']) => <path d={d} data-shade={shade} fill-rule="evenodd" />}</For>
    </svg>
  );
}

// The outline of a ship from the side, bow to the right, 100 units long.
export function Silhouette(props: { id: string }) {
  return (
    <Show when={outline(props.id)}>
      {(s) => (
        <svg class="en-silhouette" viewBox={`0 0 100 ${s()[0]}`} aria-hidden="true">
          <path d={s()[1]} fill-rule="evenodd" />
        </svg>
      )}
    </Show>
  );
}

export function EntryIcon(props: { entry: Entry }) {
  return (
    <span class="en-icon" style={{ '--tone': props.entry.color }}>
      <Show
        when={props.entry.emblem}
        fallback={
          <Show
            when={'fleet' in props.entry.source && props.entry.source.fleet}
            fallback={
              <Show
                when={drawn(props.entry.category)}
                fallback={<Glyph name={glyphs[props.entry.category]} size={18} />}
              >
                <Silhouette id={props.entry.id} />
              </Show>
            }
          >
            {(faction) => <FactionMark faction={faction()} size={24} />}
          </Show>
        }
      >
        {(emblem) => <EmblemMark emblem={emblem()} size={24} />}
      </Show>
      <Thumb entry={props.entry} />
    </span>
  );
}
