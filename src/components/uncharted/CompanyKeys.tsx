import { Show, createSignal } from 'solid-js';
import { Icon, type IconName } from './icons';

/** An order that is not taken back with one press: it asks once more, in its own place. */
export function Sure(props: { label: string; icon: IconName; ask: string; yes: string; onYes: () => void }) {
  let keep!: HTMLButtonElement;
  const [asking, ask] = createSignal(false);
  return (
    <Show when={asking()} fallback={<button class="uc-counter-action" data-quiet onClick={() => { ask(true); requestAnimationFrame(() => keep?.focus({ preventScroll: true })); }}><Icon name={props.icon} size={17} />{props.label}</button>}>
      <div class="uc-co-sure" role="group" aria-label={props.label}>
        <small>{props.ask}</small>
        <button ref={keep} class="uc-counter-action" data-quiet onClick={() => ask(false)}>Keep</button>
        <button class="uc-counter-action" data-dismiss onClick={() => { ask(false); props.onYes(); }}>{props.yes}</button>
      </div>
    </Show>
  );
}
