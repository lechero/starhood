import { For, Show, createMemo } from 'solid-js';
import type { Faction } from '~/data/new-species/text';
import { servesUnder, stations } from '~/data/new-species';
import { sizeOfHull, type NewSpeciesHull } from '~/engine/new-species-fleet';
import { builtHulls, hulls } from '~/engine/new-species/hulls';
import { Emblem } from './Emblem';

/** Her outline from above, bow to the right, 1,000 units long. */
function outline(hull: NewSpeciesHull): string {
  const rows = hulls[hull]!.spec.outline,
    step = 1000 / (rows.length - 1);
  const side = (sign: number) => rows.map(([half], i) => `${(1000 - i * step).toFixed(0)} ${(sign * half).toFixed(0)}`);
  return 'M' + [...side(1), ...side(-1).reverse()].join('L') + 'Z';
}
const wide = (hull: NewSpeciesHull) => 2 * Math.max(...hulls[hull]!.spec.outline.map(([half]) => half));

/** Every ship of a faction from the size table, smallest first. On one scale,
 * or each drawn to fit with her length beside her. */
export function FleetChart(props: { faction: Faction; scaled: boolean; open: (id: string) => void }) {
  const ships = createMemo(() =>
    builtHulls
      .map((hull) => ({ hull, ...sizeOfHull(hull) }))
      .filter((ship) => servesUnder(ship.fleet) === props.faction && !ship.spoiler && !stations.includes(ship.hull))
      .sort((a, b) => a.metres - b.metres),
  );
  const longest = createMemo(() => Math.max(1, ...ships().map((s) => s.metres)));
  return (
    <div class="ec-fleet">
      <Emblem faction={props.faction} size={56} />
      <Show when={ships().length} fallback={<p>No ship of theirs is described.</p>}>
        <p>
          {props.scaled
            ? 'All ships on one scale, from above.'
            : 'Not to one scale: each ship is drawn to fit, with her length beside her.'}
        </p>
        <ol data-scaled={props.scaled}>
          <For each={ships()}>
            {(ship) => (
              <li>
                <button onClick={() => props.open(ship.hull)}>
                  <span>
                    {ship.name}
                    <small>
                      {ship.kind} · {ship.metres.toLocaleString('en-US')} m
                    </small>
                  </span>
                  <svg
                    viewBox={`0 ${-wide(ship.hull) / 2} 1000 ${wide(ship.hull)}`}
                    style={{ width: props.scaled ? (100 * ship.metres) / longest() + '%' : '100%' }}
                    preserveAspectRatio="xMinYMid meet"
                    aria-hidden="true"
                  >
                    <path d={outline(ship.hull)} />
                  </svg>
                </button>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </div>
  );
}
