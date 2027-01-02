import { For, Show, createMemo } from 'solid-js';
import { stepsOf } from '~/lib/uncharted/engine-marks';
import { engineList, markOf, type Engine } from '~/lib/uncharted/engines';
import { span } from '~/lib/uncharted/readings';
import { towns } from '~/lib/uncharted/towns';
import { HOUR, cr, type EngineId, type Game, type TownId } from '~/lib/uncharted/types';
import { engineOffer, markOffer } from '~/lib/uncharted/yard';
import { wordOn } from '~/lib/uncharted/engine-words';
import { engineOutlook } from '~/lib/uncharted/forecast';
import { EngineMarks } from './EngineMarks';
import { Icon } from './icons';
import { RefitOutlook } from './RefitOutlook';
import { YardCounsel } from './YardCounsel';
import { YardModel } from './YardModel';

// The engines a yard hangs on her two drive mounts. Not a step up but a
// choice, so each card says what it is good at and what it costs her. The one
// on her mounts says how it can be worked up.

export function EngineShelf(props: { game: Game; town: TownId; pick?: string; seen?: string; onSee: (id: EngineId) => void; onFit: (id: EngineId) => void; onWork: () => void }) {
  return (
    <div class="uc-office-grid uc-refits uc-engines">
      <For each={engineList}>{engine =>
        <EngineCard game={props.game} town={props.town} engine={engine} pick={props.pick === engine.id} seen={props.seen === engine.id} onSee={() => props.onSee(engine.id)} onFit={() => props.onFit(engine.id)} onWork={props.onWork} />
      }</For>
    </div>
  );
}

function EngineCard(props: { game: Game; town: TownId; engine: Engine; pick?: boolean; seen: boolean; onSee: () => void; onFit: () => void; onWork: () => void }) {
  const look = createMemo(() => engineOutlook(props.game, props.town, props.engine.id));
  const word = createMemo(() => wordOn(props.game, props.engine.id));
  const offer = createMemo(() => engineOffer(props.game, towns[props.town], props.engine.id));
  const missing = () => offer().price - props.game.purse;
  const step = createMemo(() => (offer().fitted ? markOffer(props.game, towns[props.town]) : undefined));
  const steps = () => stepsOf(props.engine.id), done = () => markOf(props.game, props.engine.id);
  return (
    <article class="uc-office-card uc-refit uc-engine" data-refit={props.engine.id} data-pick={props.pick} data-seen={props.seen} data-fitted={offer().fitted} aria-label={props.engine.name}>
      <header><Icon name="drive" size={23} /><strong>{props.engine.name}</strong><em>{props.engine.kind}</em></header>
      <ul class="uc-trade">
        <li data-good>{props.engine.good}</li>
        <Show when={props.engine.price}><li>{props.engine.bad}</li></Show>
      </ul>
      <Show when={props.seen}><YardModel game={props.game} part={{ engine: step() ? 'step' : props.engine.id }} seen={step()?.mark.seen ?? props.engine.seen} />
        <YardCounsel mate={word().mate} text={word().text} />
      </Show>
      <p>{props.engine.word}</p>
      <Show when={!offer().fitted}><RefitOutlook look={look()} price={offer().price} /></Show>
      <Show when={!offer().fitted} fallback={<span class="uc-sound"><Icon name="paid" /> On her mounts</span>}>
        <small><Icon name="clock" size={16} /> {span(offer().hours * HOUR)}
          <Show when={offer().owned} fallback={<> · +{props.engine.mass} kg</>}> · in the yard’s store for us</Show>
          <Show when={steps()}> · {done() ? 'worked up ' + done() + ' of ' + steps() : 'can be worked up ' + (steps() === 2 ? 'twice' : steps() + ' times')}</Show></small>
      </Show>
      <Show when={step()} fallback={<Show when={offer().fitted && steps()}><small>Worked up as far as it goes, {steps()} of {steps()}</small></Show>}>{step => <EngineMarks game={props.game} town={props.town} offer={step()} onWork={() => props.onWork()} />}</Show>
      <Show when={!offer().fitted && offer().hold}>{hold => <small class="uc-fit-limit">{hold()}</small>}</Show>
      <div class="uc-refit-acts">
        <button class="uc-see" aria-pressed={props.seen ? 'true' : 'false'} onClick={() => props.onSee()}><Icon name="seen" size={17} /> {props.seen ? 'Put it away' : step() ? 'See the step on her' : 'See it on her'}</button>
        <Show when={!offer().fitted && !offer().hold}>
          <button class="uc-counter-action" disabled={missing() > 0} onClick={() => props.onFit()}>
            <span>{offer().owned ? 'Hang it back' : 'Fit it'} <b>{cr(offer().price)}</b></span>
            <Show when={missing() > 0}><small>{cr(missing())} short</small></Show>
          </button>
        </Show>
      </div>
    </article>
  );
}
