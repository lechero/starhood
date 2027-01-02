import { For, Show, createMemo } from 'solid-js';
import { markChanges } from '~/lib/uncharted/engine-words';
import { markOutlook } from '~/lib/uncharted/forecast';
import { goodsNames, ownPods } from '~/lib/uncharted/goods';
import { span } from '~/lib/uncharted/readings';
import { goodsIn } from '~/lib/uncharted/rooms';
import { HOUR, cr, type Game, type TownId } from '~/lib/uncharted/types';
import type { markOffer } from '~/lib/uncharted/yard';
import { Icon } from './icons';

// The engine on her mounts, worked up: how far it has come, what the next step
// does to its figures, and what of ours the yard puts into it.

export function EngineMarks(props: { game: Game; town: TownId; offer: NonNullable<ReturnType<typeof markOffer>>; onWork: () => void }) {
  const missing = () => props.offer.mark.price - props.game.purse;
  const trip = createMemo(() => markOutlook(props.game, props.town).line);
  return (
    <section class="uc-workup" aria-label={'Work it up: ' + props.offer.mark.name}>
      <div class="uc-tier-step">
        Step {props.offer.done} of {props.offer.of}
        <For each={Array.from({ length: props.offer.of }, (_, i) => i + 1)}>{n => <i data-fitted={n <= props.offer.done} data-next={n === props.offer.done + 1} />}</For>
      </div>
      <strong>{props.offer.mark.name}</strong>
      <dl>
        <For each={markChanges(props.offer.from, props.offer.to)} keyed={change => change.label}>{change => <div><dt>{change().label}</dt><dd>{change().from} → <b>{change().to}</b></dd></div>}</For>
      </dl>
      <p>{props.offer.mark.word}</p>
      <Show when={trip()}>{line => <p class="uc-workup-trip">{line()}</p>}</Show>
      <ul class="uc-workup-goods" aria-label="What the yard puts into it">
        <For each={goodsIn(props.offer.mark.goods)}>{goods => {
          const has = () => Math.min(ownPods(props.game, goods), props.offer.mark.goods[goods]!);
          return <li data-met={has() >= props.offer.mark.goods[goods]!}><Icon name="pod" size={15} /> {goodsNames[goods]} <b>{has()} / {props.offer.mark.goods[goods]}</b></li>;
        }}</For>
      </ul>
      <small><Icon name="clock" size={16} /> {span(props.offer.mark.hours * HOUR)} · +{props.offer.mark.mass} kg</small>
      <Show when={!props.offer.hold} fallback={<small class="uc-fit-limit"><b>{cr(props.offer.mark.price)}</b> {props.offer.hold}</small>}>
        <button class="uc-counter-action" disabled={missing() > 0} onClick={() => props.onWork()}>
          <span>Work it up <b>{cr(props.offer.mark.price)}</b></span>
          <Show when={missing() > 0}><small>{cr(missing())} short</small></Show>
        </button>
      </Show>
    </section>
  );
}
