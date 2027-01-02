import { For, Show, createMemo } from 'solid-js';
import { beltReaches } from '~/lib/flight/belt-reaches';
import { spotName, stopAt } from '~/lib/uncharted/anchorages';
import { coverWord, surveyed } from '~/lib/uncharted/belt-chart';
import { cometMarks, farShown } from '~/lib/uncharted/far-ground';
import { placeAu } from '~/lib/uncharted/legs';
import { dateOf, USUAL_JD } from '~/lib/uncharted/towns';
import { farReaches } from '~/lib/flight/far-reaches';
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

/** With the Kuiper belt on it the ring draws in, and what is past Neptune stands round the outside. */
const DRAWN_IN = 0.79, OUT = 90, CERES_AU = 2.77;
/** How far from the middle a comet stands: true inside the ring, and ever closer together outside it. */
const fallR = (au: number) => (au <= CERES_AU ? (R * DRAWN_IN * au) / CERES_AU : R * DRAWN_IN + (OUT - R * DRAWN_IN) * Math.min(1, Math.log(au / CERES_AU) / Math.log(45 / CERES_AU)));

/** The whole belt as one dial: twelve stretches, how well each is known, where there is fuel, and where she is. */
export function BeltDial(props: { game: Game; pick?: string; here?: string; bound?: string; onPick: (id: string) => void }) {
  const cover = createMemo(() => surveyed(props.game));
  const places = createMemo(() => beltRound.map((id, i) => ({
    id, i, name: spotName(id), share: cover()[i], fuel: id === 'ceres' || !!stopAt(props.game, id),
    found: id === 'ceres' ? 0 : clustersAt(props.game, id).filter((c) => c.own).length,
  })));
  const wide = createMemo(() => farShown(props.game) || cometMarks(props.game).length > 0);
  const scale = () => (wide() ? DRAWN_IN : 1);
  const beyond = createMemo(() => {
    if (!wide()) return [];
    const jd = Math.floor(dateOf(props.game) ?? USUAL_JD), round = (id: string) => { const [x, y] = placeAu(id, jd); return Math.atan2(y, x) / TAU; }, home = round('ceres');
    const far = farShown(props.game) ? farReaches.map((r) => ({ id: r.id as string, name: r.name, kind: 'far' as const, r: OUT, fuel: !!stopAt(props.game, r.id), found: clustersAt(props.game, r.id).filter((c) => c.own).length, ours: false })) : [];
    const fall = cometMarks(props.game).map((c) => ({ id: c.id as string, name: c.name, kind: 'comet' as const, r: fallR(Math.hypot(...placeAu(c.id, jd))), fuel: false, found: 0, ours: c.ours }));
    return [...far, ...fall].map((p) => ({ ...p, at: spot(round(p.id) - home, p.r) }));
  });
  const say = (place: ReturnType<typeof places>[number]) =>
    [place.name, coverWord(place.share), place.fuel ? 'Fuel' : 'No fuel', place.found && place.found + ' found', place.id === props.here && 'She is here'].filter(Boolean).join(' · ');
  return (
    <div class="bd" role="group" aria-label="The belt from above. Ceres is at the foot, and the far side at the top.">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="bd-sun" cx="100" cy="100" r="5" />
        <Show when={wide()}><circle class="bd-far" cx="100" cy="100" r={OUT} /></Show>
        <g transform={wide() ? `translate(${100 - 100 * DRAWN_IN} ${100 - 100 * DRAWN_IN}) scale(${DRAWN_IN})` : undefined}>
        <For each={places()} keyed={false}>{(place) => <>
          <path class="bd-way" d={arc(place().i)} data-picked={props.pick === place().id} />
          <Show when={place().share > 0.02}><path class="bd-known" d={arc(place().i, place().share)} /></Show>
        </>}</For>
        <path class="bd-run" d="M140 185A94 94 0 0 0 176 156m-9 2 9-2 1 9" />
        </g>
      </svg>
      <For each={places()} keyed={(place) => place.id}>{(place) => {
        const at = () => spot(place().i / 12, R * scale());
        return (
          <button style={{ left: at()[0] / 2 + '%', top: at()[1] / 2 + '%' }} data-fuel={place().fuel} data-home={place().id === 'ceres'} data-here={props.here === place().id}
            data-bound={props.bound === place().id} data-found={place().found > 0} aria-pressed={props.pick === place().id ? 'true' : 'false'} aria-label={say(place())} title={say(place())} onClick={() => props.onPick(place().id)}>
            <i>{place().found || ''}</i>
          </button>
        );
      }}</For>
      <For each={beyond()} keyed={(place) => place.id}>{(place) =>
        <button style={{ left: place().at[0] / 2 + '%', top: place().at[1] / 2 + '%' }} data-kind={place().kind} data-fuel={place().fuel} data-found={place().found > 0} data-ours={place().ours} data-here={props.here === place().id} data-bound={props.bound === place().id}
          aria-pressed={props.pick === place().id ? 'true' : 'false'} aria-label={place().name} title={place().name} onClick={() => props.onPick(place().id)}><i>{place().found || ''}</i></button>
      }</For>
    </div>
  );
}

/** What the marks of the dial mean. */
export function DialKey() {
  return <p class="bd-key"><span data-mark="fuel">Fuel</span><span data-mark="none">No fuel</span><span data-mark="known">Charted</span><span data-mark="here">She is here</span></p>;
}
