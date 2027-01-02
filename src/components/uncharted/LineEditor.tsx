import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { changeStops, lineHold, startLine, stopsHold } from '~/lib/uncharted/company';
import { lineOf } from '~/lib/uncharted/company-books';
import type { Forecast } from '~/lib/uncharted/company-plans';
import { BEST, loadKinds, type Load, type Stop } from '~/lib/uncharted/company-types';
import { loadName, loadsFor, newStop, placesFor, shortPlace, withLoad } from '~/lib/uncharted/company-views';
import { asTown, STOPS_MOST } from '~/lib/uncharted/lines';
import type { OldShip } from '~/lib/uncharted/old-hulls';
import { hallWord, isLiner } from '~/lib/uncharted/passengers';
import { ringClosed, RING_TOWN } from '~/lib/uncharted/ring-orders';
import { cr, daysOf, type Did, type Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { createPlanner } from './line-plans';
import { LineLoop } from './LineLoop';

/** What a line brings in, in one line of words. */
export function planWord(said: Forecast) {
  if (!said.loops) return 'She would not come round with these stops.';
  return (said.perDay < 0 ? 'Costs ' + cr(-said.perDay) : cr(said.perDay)) + ' a day, ' + daysOf(said.days) + ' a loop';
}

/** Pause in editing, before the loop on the table is reckoned. */
const PAUSE = 280;
/** Two to four stops and what she loads at each, with what that brings in. */
export function LineEditor(props: { game: () => Game; ship: OldShip; from: Stop[]; run: (move: (game: Game) => Did) => void; done: (given?: boolean) => void }) {
  const [stops, setStops] = createSignal<Stop[]>(() => props.from);
  const [said, setSaid] = createSignal<Forecast>();
  const [busy, setBusy] = createSignal(false);
  const planner = createPlanner();
  onSettled(() => () => planner.stop());
  const old = createMemo(() => !!lineOf(props.game(), props.ship.id));
  const wrong = createMemo(() => stopsHold(props.game(), stops(), props.ship));
  const hold = createMemo(() => (old() ? undefined : lineHold(props.game(), props.ship.id)) ?? wrong());
  const places = createMemo(() => placesFor(props.game(), props.ship));
  // The clock does not ask again: what is reckoned is the loop on the table, on the day it was put there.
  createEffect(() => [stops(), wrong()] as const, ([list, bad]) => {
    if (bad) {
      setSaid(undefined);
      setBusy(false);
      return;
    }
    setBusy(true);
    const wait = setTimeout(() => planner.reckon(props.game(), props.ship.id, [list], ([one]) => { setSaid(one); setBusy(false); }), PAUSE);
    return () => clearTimeout(wait);
  });
  const change = (i: number, to: (stop: Stop) => Stop) => setStops((list) => list.map((stop, n) => (n === i ? to(stop) : stop)));
  const add = () => setStops((list) => {
    // The nearest thing to a next stop: a port she does not call at yet.
    const free = places().flatMap((group) => group.places).find((place) => place.at !== BEST && !list.some((stop) => stop.at === place.at));
    return [...list, newStop(free?.at ?? (isLiner(props.ship) ? RING_TOWN : BEST), props.ship)];
  });
  const give = () => {
    const { id } = props.ship, list = stops(), change = old();
    props.run((game) => (change ? changeStops(game, id, list) : startLine(game, id, list)));
    props.done(true);
  };
  const chip = (i: number, load: () => Load, shown: () => Load[]) => {
    // Counted among those that are on the page: what makes no sense on this loop is kept, and not shown.
    const chosen = () => stops()[i]?.loads.filter((one) => shown().includes(one)) ?? [];
    const nth = () => chosen().indexOf(load());
    return (
      <button class="uc-co-chip" aria-pressed={nth() >= 0 ? 'true' : 'false'} onClick={() => change(i, (stop) => withLoad(stop, load()))}>
        <Show when={nth() >= 0 && chosen().length > 1}><i aria-hidden="true">{nth() + 1}</i></Show>{loadName(load())}
      </button>
    );
  };
  return (
    <div class="uc-co-editor">
      <LineLoop stops={stops().map((stop) => ({ name: shortPlace(props.game(), stop.at), base: stop.at !== BEST && !asTown(stop.at) }))} label={'The loop on the table, ' + stops().length + ' stops'} />
      <ol>
        <For each={stops()} keyed={false}>{(stop, i) => {
          const loads = createMemo(() => loadsFor(props.game(), props.ship, stops(), i));
          const kinds = () => loads().filter((load) => loadKinds.includes(load as never)), goods = () => loads().filter((load) => !loadKinds.includes(load as never));
          return (
            <li>
              <div class="uc-co-place">
                <b aria-hidden="true">{i + 1}</b>
                <select aria-label={'Stop ' + (i + 1)} value={stop().at} onChange={(event) => { const at = event.currentTarget.value; change(i, () => newStop(at, props.ship)); }}>
                  <For each={places()} keyed={(group) => group.name}>{(group) =>
                    <optgroup label={group().name}>
                      <For each={group().places} keyed={(place) => place.at}>{(place) => <option value={place().at} selected={place().at === stop().at}>{place().name}</option>}</For>
                    </optgroup>
                  }</For>
                </select>
                <Show when={stops().length > 2}>
                  <button class="uc-co-off" aria-label={'Take stop ' + (i + 1) + ' off'} onClick={() => setStops((list) => list.filter((_, n) => n !== i))}><Glyph name="close" size={15} /></button>
                </Show>
              </div>
              <Show when={isLiner(props.ship) && asTown(stop().at)}>{(town) => <p class="uc-hint">{hallWord(props.game(), town())}</p>}</Show>
              <Show when={!isLiner(props.ship)}><div class="uc-co-chips" role="group" aria-label={'What she loads at stop ' + (i + 1)}>
                <For each={kinds()}>{(load) => chip(i, () => load, loads)}</For>
                <Show when={stop().at === RING_TOWN && !ringClosed(props.game())}>
                  <button class="uc-co-chip" aria-pressed={stop().ring === false ? 'false' : 'true'} onClick={() => change(i, (now) => ({ ...now, ring: now.ring === false ? undefined : false }))}>The Ring is served first</button>
                </Show>
              </div></Show>
              <Show when={goods().length}>
                <details open={stop().loads.some((load) => !loadKinds.includes(load as never))}>
                  <summary>Or one kind of goods</summary>
                  <div class="uc-co-chips" role="group" aria-label={'One kind of goods at stop ' + (i + 1)}><For each={goods()}>{(load) => chip(i, () => load, loads)}</For></div>
                </details>
              </Show>
            </li>
          );
        }}</For>
      </ol>
      <Show when={stops().length < STOPS_MOST}>
        <button class="uc-counter-action" data-quiet onClick={add}><Icon name="lines" size={17} />Add a stop</button>
      </Show>
      <div class="uc-co-says" aria-live="polite" data-busy={busy()}>
        <Show when={!hold()} fallback={<p data-warn>{hold()}</p>}>
          <p data-loss={!!said() && said()!.perDay <= 0}>{said() ? planWord(said()!) : 'Reckoning what it brings in…'}</p>
          <small>Reckoned from today, with our other ships on their lines and no raiders.</small>
        </Show>
      </div>
      <div class="uc-own-pair">
        <button class="uc-counter-action" data-quiet onClick={() => props.done()}>Leave it</button>
        <button class="uc-go" disabled={!!hold()} onClick={give}>{old() ? 'Fly it this way' : 'Give her this line'}</button>
      </div>
    </div>
  );
}
