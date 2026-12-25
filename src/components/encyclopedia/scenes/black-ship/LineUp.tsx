import { For, Show, createMemo, createSignal } from 'solid-js';
import { outline as aurora, stationX, units } from '~/engine/aurora/canon';
import { blackShipSize, blackShipStations } from '~/engine/black-ship-fleet';
import { builtHulls, hulls } from '~/engine/black-ship/hulls';
import { covered, type Reading } from '~/lib/encyclopedia/universes';
import { shapeOf } from '../from-above';
import { ShipRows, type Row } from '../ShipRows';

const box = (wide: number) => ({ path: `M0 ${-wide / 2}H1000V${wide / 2}H0Z`, wide });
const person: Row = { id: '', plain: true, name: 'A person', note: 'To compare', metres: 1.8, ...box(300) };
const house: Row = { id: '', plain: true, name: 'A family house', note: 'To compare', metres: 11, ...box(720) };
/** Aurora from her own table of stations, stern to bow on 1,000 units. */
const auroraRow = (): Row => {
  const rows = aurora.stations.map(([at, half]) => ({ x: stationX(at), half: units(half) }));
  const ends = [Math.min(...rows.map((r) => r.x)), Math.max(...rows.map((r) => r.x))],
    scale = 1000 / (ends[1] - ends[0]);
  const side = (sign: number) =>
    rows.map((r) => `${((r.x - ends[0]) * scale).toFixed(0)} ${(sign * r.half * scale).toFixed(0)}`);
  return {
    id: 'aurora',
    name: 'UES Aurora',
    note: 'To compare',
    metres: 1477,
    path: 'M' + [...side(1), ...side(-1).reverse()].join('L') + 'Z',
    wide: 2 * scale * Math.max(...rows.map((r) => r.half)),
  };
};
const ships = builtHulls
  .filter((hull) => !blackShipStations.includes(hull))
  .map((hull) => {
    const { name, kind, metres, spoiler } = blackShipSize(hull);
    return { spoiler, row: { id: hull, name, note: kind, metres, ...shapeOf(hulls[hull]!.spec.outline) } };
  })
  .sort((a, b) => a.row.metres - b.row.metres);
const ship = (id: string): Row[] =>
  ships.flatMap(({ row }) => (row.id === id ? [{ ...row, note: 'From the step before' }] : []));

const steps = [
  { name: 'Small craft', from: 0, to: 100, beside: [person, house] },
  { name: 'Frigates and corvettes', from: 100, to: 900, beside: ship('tbs-raptor') },
  { name: 'Destroyers and cruisers', from: 900, to: 3200, beside: [auroraRow()] },
  { name: 'The largest', from: 3200, to: Infinity, beside: ship('tbs-noir-navio') },
];

/** Every ship at her true size, in four steps. Drawn from the finished hulls. */
export function LineUp(props: { reading: Reading; open: (id: string) => void }) {
  const [step, go] = createSignal(steps[0]);
  const inStep = createMemo(() => ships.filter(({ row }) => row.metres >= step().from && row.metres < step().to));
  const open = createMemo(() => inStep().filter((s) => !covered(s.spoiler, 'black-ship', props.reading)));
  const rows = createMemo(() => [...step().beside, ...open().map((s) => s.row)].sort((a, b) => a.metres - b.metres));
  const hiding = createMemo(() => inStep().length - open().length);
  return (
    <div class="en-scene">
      <div class="en-views" role="group" aria-label="Sizes">
        <For each={steps}>
          {(s) => (
            <button aria-pressed={step() === s ? 'true' : 'false'} onClick={() => go(s)}>
              {s.name}
            </button>
          )}
        </For>
      </div>
      <ShipRows rows={rows()} scaled open={props.open} />
      <Show when={hiding()}>
        {(n) => (
          <p class="en-note">
            {n() === 1
              ? 'One ship of this size is from a later book and stays covered.'
              : n() + ' ships of this size are from a later book and stay covered.'}
          </p>
        )}
      </Show>
    </div>
  );
}
