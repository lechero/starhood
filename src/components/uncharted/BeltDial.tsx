import { For, Show, createMemo } from 'solid-js';
import { beltReaches } from '~/lib/flight/belt-reaches';
import { spotName, stopAt } from '~/lib/uncharted/anchorages';
import { coverWord, surveyed } from '~/lib/uncharted/belt-chart';
import { clustersAt } from '~/lib/uncharted/belt-scout';
import type { Game } from '~/lib/uncharted/types';
import './belt-dial.css';

const TAU = Math.PI * 2, R = 78;
/** The places one steps through, from Ceres all the way round the way she goes. */
export const beltRound = ['ceres', ...[...beltReaches].sort((a, b) => ((a.turn + 360) % 360) - ((b.turn + 360) % 360)).map((r) => r.id)];
/** From above, with Ceres at the foot. What goes round the Sun as she does goes to the right from there. */
const spot = (turn: number, r: number) => [100 + r * Math.sin(turn * TAU), 100 + r * Math.cos(turn * TAU)] as const;
function arc(i: number, share = 1) {
  const from = (i - 0.44) / 12, to = from + (0.88 * share) / 12, [x, y] = spot(from, R), [u, v] = spot(to, R);
  return `M${x.toFixed(2)} ${y.toFixed(2)}A${R} ${R} 0 0 0 ${u.toFixed(2)} ${v.toFixed(2)}`;
}

/** The whole belt as one dial: twelve stretches, how well each is known, where there is fuel, and where she is. */
export function BeltDial(props: { game: Game; pick?: string; here?: string; bound?: string; onPick: (id: string) => void }) {
  const cover = createMemo(() => surveyed(props.game));
  const places = createMemo(() => beltRound.map((id, i) => ({
    id, i, name: spotName(id), share: cover()[i], fuel: id === 'ceres' || !!stopAt(props.game, id),
    found: id === 'ceres' ? 0 : clustersAt(props.game, id).filter((c) => c.own).length,
  })));
  const say = (place: ReturnType<typeof places>[number]) =>
    [place.name, coverWord(place.share), place.fuel ? 'Fuel' : 'No fuel', place.found && place.found + ' found', place.id === props.here && 'She is here'].filter(Boolean).join(' · ');
  return (
    <div class="bd" role="group" aria-label="The belt from above. Ceres is at the foot, and the far side at the top.">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="bd-sun" cx="100" cy="100" r="5" />
        <For each={places()} keyed={false}>{(place) => <>
          <path class="bd-way" d={arc(place().i)} data-picked={props.pick === place().id} />
          <Show when={place().share > 0.02}><path class="bd-known" d={arc(place().i, place().share)} /></Show>
        </>}</For>
        <path class="bd-run" d="M140 185A94 94 0 0 0 176 156m-9 2 9-2 1 9" />
      </svg>
      <For each={places()} keyed={(place) => place.id}>{(place) => {
        const at = () => spot(place().i / 12, R);
        return (
          <button style={{ left: at()[0] / 2 + '%', top: at()[1] / 2 + '%' }} data-fuel={place().fuel} data-home={place().id === 'ceres'} data-here={props.here === place().id}
            data-bound={props.bound === place().id} data-found={place().found > 0} aria-pressed={props.pick === place().id ? 'true' : 'false'} aria-label={say(place())} title={say(place())} onClick={() => props.onPick(place().id)}>
            <i>{place().found || ''}</i>
          </button>
        );
      }}</For>
    </div>
  );
}

/** What the marks of the dial mean. */
export function DialKey() {
  return <p class="bd-key"><span data-mark="fuel">Fuel</span><span data-mark="none">No fuel</span><span data-mark="known">Charted</span><span data-mark="here">She is here</span></p>;
}
