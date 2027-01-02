import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { Forecast } from '~/lib/uncharted/company-plans';
import type { Stop } from '~/lib/uncharted/company-types';
import type { OldShip } from '~/lib/uncharted/old-hulls';
import { trimFacts } from '~/lib/uncharted/old-ships';
import { cancelRefit, orderRefit, refitOf, refitOffer, yardName } from '~/lib/uncharted/refit-orders';
import { slotIds, slots, stepIn, STEPS, withStep, type SlotId } from '~/lib/uncharted/refits';
import { cr, DAY, daysOf, type Did, type Game } from '~/lib/uncharted/types';
import { Icon, type IconName } from './icons';
import { createPlanner } from './line-plans';
import { ShipPortrait } from './ShipPortrait';
import './company-fleet.css';

const marks: Record<SlotId, IconName> = { engine: 'engine', hold: 'pod', crew: 'crew', guard: 'shield' };
const withShip = (game: Game, ship: OldShip): Game => ({ ...game, oldShips: game.oldShips!.map((s) => (s.id === ship.id ? ship : s)) });

/** Four places aboard and the next step in each: what it does to her, what it brings in on her line, and the order for it. */
export function Refits(props: { game: () => Game; ship: OldShip; stops?: Stop[]; run: (move: (game: Game) => Did) => void }) {
  const [picked, pick] = createSignal<SlotId>();
  const [said, setSaid] = createSignal<{ key: string; now: Forecast; fitted: Forecast }>();
  const now = createMemo(() => refitOf(props.game(), props.ship));
  const offer = createMemo(() => { const slot = picked(); return slot && refitOffer(props.game(), props.ship, slot); });
  /** Her as she would be with the step that is looked at. */
  const shown = createMemo(() => { const slot = picked(); return slot && offer() && !now() ? withStep(props.ship, slot) : props.ship; });
  const facts = createMemo(() => {
    const was = new Map(trimFacts(props.ship).map((f) => [f.name, f.text]));
    return trimFacts(shown()).filter((f) => was.get(f.name) !== f.text).map((f) => ({ ...f, was: was.get(f.name) }));
  });
  const planners = [createPlanner(), createPlanner()];
  onSettled(() => () => { for (const planner of planners) planner.stop(); });
  // Her line with the step and without it, reckoned from the same day. The clock does not ask again.
  const question = createMemo(() => { const slot = picked(); return slot && offer() && !now() && props.stops ? JSON.stringify([slot, props.ship.fit ?? {}, props.stops]) : ''; });
  createEffect(question, (key) => {
    if (!key) return;
    const game = props.game(), stops = props.stops!, slot = picked()!, bare = { ...props.ship, refit: undefined };
    let here = true, before: Forecast | undefined, after: Forecast | undefined;
    const done = () => { if (here && before && after) setSaid({ key, now: before, fitted: after }); };
    planners[0].reckon(withShip(game, bare), bare.id, [stops], ([one]) => { before = one; done(); });
    planners[1].reckon(withShip(game, withStep(bare, slot)), bare.id, [stops], ([one]) => { after = one; done(); });
    return () => { here = false; };
  });
  const gain = () => { const s = said(); return s && s.key === question() ? s.fitted.perDay - s.now.perDay : undefined; };
  return (
    <section class="uc-co-refits" aria-label={'Refits of ' + props.ship.name}>
      <ShipPortrait ship={shown()} />
      <div class="uc-co-slots" role="group" aria-label="Places aboard">
        <For each={slotIds}>{(slot) =>
          <button aria-pressed={picked() === slot ? 'true' : 'false'} onClick={() => pick((was) => (was === slot ? undefined : slot))}>
            <Icon name={marks[slot]} size={19} />
            <span>{slots[slot].name}</span>
            <i role="img" aria-label={(props.ship.fit?.[slot] ?? 0) + ' of ' + STEPS + ' steps'}>
              <For each={[1, 2, 3]}>{(n) => <b data-on={(props.ship.fit?.[slot] ?? 0) >= n} data-next={now()?.slot === slot && now()?.level === n} />}</For>
            </i>
          </button>
        }</For>
      </div>
      <Show when={now()}>{(order) =>
        <div class="uc-co-ordered">
          <p>{slots[order().slot].steps[order().level - 1].name}{order().until ? ' is being fitted. She is out of the yard in ' + daysOf(Math.max(1, Math.ceil((order().until! - props.game().at) / DAY))) + '.' : ', ordered. ' + yardName(props.game(), order().at ?? '') + ' fits it when she next calls.'}</p>
          <Show when={!order().until}><button class="uc-counter-action" data-quiet onClick={() => { const { id } = props.ship; props.run((game) => cancelRefit(game, id)); }}>Call it off</button></Show>
        </div>
      }</Show>
      <Show when={picked()}>{(slot) =>
        <Show when={offer()} fallback={<p class="uc-hint">{stepIn(props.ship, slot())?.name}. There is nothing better to be had for her {slots[slot()].name.toLowerCase()}.</p>}>{(offer) =>
          <div class="uc-co-step" aria-live="polite">
            <div class="uc-co-what"><b>{offer().step.name}</b><small>{offer().step.word}</small></div>
            <Show when={!now()}>
              <dl class="uc-co-trim">
                <For each={facts()} keyed={(fact) => fact.name}>{(fact) => <div><dt>{fact().name}</dt><dd><Show when={fact().was}><s>{fact().was}</s> </Show>{fact().text}</dd></div>}</For>
              </dl>
              <Show when={props.stops}>
                <p class="uc-co-gain" data-loss={gain() !== undefined && gain()! <= 0}>
                  <Show when={gain() !== undefined} fallback="Reckoning what it does on her line…">
                    On her line {cr(said()!.now.perDay)} a day now, and <b>{cr(said()!.fitted.perDay)}</b> with it.
                    <small>{gain()! > 0 ? 'Paid back in ' + daysOf(Math.ceil(offer().price / gain()!)) + '.' : offer().slot === 'guard' ? 'Raiders are not in the sum.' : 'On another line it may be worth it.'}</small>
                  </Show>
                </p>
              </Show>
            </Show>
            <Show when={!offer().hold} fallback={<Show when={!now()}><p class="uc-hint">{offer().hold}</p></Show>}>
              <button class="uc-go" onClick={() => { const { id } = props.ship, at = slot(); props.run((game) => orderRefit(game, id, at)); }}>
                <Icon name="yard" size={18} /><span>Order it<small>{yardName(props.game(), offer().yard!)}, {daysOf(offer().days)}</small></span><b>{cr(offer().price)}</b>
              </button>
            </Show>
          </div>
        }</Show>
      }</Show>
    </section>
  );
}
