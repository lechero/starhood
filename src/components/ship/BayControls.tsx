import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { PauseIcon, PlayIcon } from '~/components/ui/icons';
import { firing, held, modulesFor, opens, phaseOf } from '~/engine/craft/bays/desk';
import { BAY_SECONDS } from '~/engine/craft/bays/timeline';
import type { BayDeskState } from './bay-desk';
import './bay-controls.css';

/** One bar for the weapons bays of a craft: what is in them, the doors, the shot and its clock. */
export function BayControls(props: { state: BayDeskState; children?: JSX.Element }) {
  const desk = () => props.state.desk();
  return (
    <div class="bay-desk" role="group" aria-label="Weapons bays">
      <div class="bay-row">
        <Show when={props.state.bays().length > 1}>
          <select aria-label="Bay" value={desk().bay} onChange={(e) => props.state.pick(e.currentTarget.value)}>
            <For each={props.state.bays()}>{(bay) => <option value={bay.id}>{bay.name}</option>}</For>
          </select>
        </Show>
        <select aria-label="Module" value={desk().module} onChange={(e) => props.state.load(e.currentTarget.value)}>
          <Show when={props.state.bay()}>
            {(bay) => <For each={modulesFor(bay())}>{(part) => <option value={part.id}>{part.name}</option>}</For>}
          </Show>
        </select>
        {props.children}
      </div>
      <div class="bay-row">
        <button type="button" onClick={() => props.state.doors()}>
          {opens(desk()) ? 'Shut' : 'Open'}
        </button>
        <button type="button" class="bay-fire" onClick={() => props.state.fire()}>
          {firing(desk()) ? <PauseIcon /> : <PlayIcon />} {firing(desk()) ? 'Pause' : held(desk()) ? 'Go on' : 'Fire'}
        </button>
        <input
          aria-label="Bay clock"
          aria-valuetext={`${desk().seconds.toFixed(1)} seconds, ${phaseOf(desk()).toLowerCase()}`}
          type="range"
          min="0"
          max={BAY_SECONDS}
          step="0.01"
          value={desk().seconds}
          onInput={(e) => props.state.seek(e.currentTarget.valueAsNumber)}
        />
        <span class="bay-phase">{phaseOf(desk())}</span>
      </div>
    </div>
  );
}
