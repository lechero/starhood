import { Show, createMemo } from 'solid-js';
import { sideOf, type SideId } from '~/data/black-ship/text';
import type { Faction } from '~/data/new-species/text';
import { servesUnder, stations } from '~/data/new-species';
import { blackShipSize } from '~/engine/black-ship-fleet';
import { builtHulls as blackShipHulls, hulls as blackShips } from '~/engine/black-ship/hulls';
import { sizeOfHull } from '~/engine/new-species-fleet';
import { builtHulls, hulls } from '~/engine/new-species/hulls';
import { covered, type Reading } from '~/lib/encyclopedia/page';
import { Emblem } from './Emblem';
import { shapeOf } from './outline';
import { ShipRows, type Row } from './ShipRows';

/** Every ship of a side, with the ones that the reader has not come to yet counted apart. */
function shipsOf(side: Faction | SideId, reading: Reading): { rows: Row[]; covered: number } {
  const theirs = builtHulls
    .map((hull) => ({ hull, ...sizeOfHull(hull) }))
    .filter((ship) => servesUnder(ship.fleet) === side && !ship.spoiler && !stations.includes(ship.hull))
    .map(({ hull, name, kind, metres }): Row => ({
      id: hull,
      name,
      note: kind,
      metres,
      ...shapeOf(hulls[hull]!.spec.outline),
    }));
  const guests = blackShipHulls
    .map((hull) => ({ hull, ...blackShipSize(hull) }))
    .filter((ship) => sideOf[ship.fleet] === side);
  const open = guests.filter((ship) => !ship.spoiler || !covered(2, 'black-ship', reading));
  return {
    rows: [
      ...theirs,
      ...open.map(({ hull, name, kind, metres }): Row => ({
        id: hull,
        name,
        note: kind,
        metres,
        ...shapeOf(blackShips[hull]!.spec.outline),
      })),
    ].sort((a, b) => a.metres - b.metres),
    covered: guests.length - open.length,
  };
}

/** Every ship of a faction from the size table, smallest first. On one scale,
 * or each drawn to fit with her length beside her. */
export function FleetChart(props: {
  faction: Faction | SideId;
  scaled: boolean;
  reading: Reading;
  open: (id: string) => void;
}) {
  const ships = createMemo(() => shipsOf(props.faction, props.reading));
  return (
    <div class="ec-fleet">
      <Emblem faction={props.faction} size={56} />
      <Show when={ships().rows.length} fallback={<p>No ship of theirs is described.</p>}>
        <p>
          {props.scaled
            ? 'All ships on one scale, from above.'
            : 'Not to one scale: each ship is drawn to fit, with her length beside her.'}
        </p>
        <ShipRows rows={ships().rows} scaled={props.scaled} open={props.open} />
      </Show>
      <Show when={ships().covered}>
        {(more) => (
          <p>
            {more() === 1 ? 'One more ship belongs' : more() + ' more ships belong'} to a later book. Say below how far
            you have read to see {more() === 1 ? 'it' : 'them'}.
          </p>
        )}
      </Show>
    </div>
  );
}
