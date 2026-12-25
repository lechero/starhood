import { For, createMemo } from 'solid-js';
import type { Entry } from '~/engine/encyclopedia';
import { settingOf, universeIds } from '~/lib/encyclopedia/universes';

// The ships of every series, for a list to pick one from: a group for each
// series, small to large.
export function ShipOptions(props: { ships: Entry[]; chosen?: string }) {
  const groups = createMemo(() =>
    universeIds
      .map((universe) => ({
        universe,
        ships: props.ships.filter((s) => s.universe === universe).sort((a, b) => a.metres! - b.metres!),
      }))
      .filter(({ ships }) => ships.length),
  );
  return (
    <For each={groups()} keyed={(g) => g.universe}>
      {(group) => (
        <optgroup label={settingOf(group().universe).name}>
          <For each={group().ships}>
            {(ship) => (
              <option value={ship.id} selected={ship.id === props.chosen}>
                {ship.name} · {ship.size}
              </option>
            )}
          </For>
        </optgroup>
      )}
    </For>
  );
}
