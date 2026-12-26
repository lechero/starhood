import { For } from 'solid-js';
import { capitals } from '~/engine/capital-table';
import { drawing, plateColor, type Mark } from '~/engine/battle-art';

export function contactClass(contact: { model: Mark; kind: string }) {
  if (contact.kind !== 'Ship' || contact.model === 'unknown') return contact.kind;
  return capitals.find((ship) => ship.hull === contact.model)?.name ?? contact.kind;
}

// Share the chart's recognition plates with the roster and order dialogs.
export function BattleIcon(props: { model: Mark; hostile?: boolean; size: number }) {
  return (
    <svg
      class="vb-hull"
      data-model={props.model}
      data-hostile={props.hostile}
      aria-hidden="true"
      width={props.size}
      height={props.size * 0.88}
      viewBox="-54 -51 108 102"
    >
      <g transform={props.hostile ? 'scale(-1 1)' : undefined}>
        <For each={drawing(props.model)}>
          {(plate) => (
            <polygon points={plate.points.join(' ')} fill={plateColor(plate.paint, 'currentColor')} />
          )}
        </For>
      </g>
    </svg>
  );
}
