import { Show, createSignal } from 'solid-js';
import { Icon, type IconName } from './icons';
import { still } from './RingMenu';

/** A card that opens below the edge comes up, so that what it holds can be read. One that is in full view stays where it is. */
export function bringUp(page: () => HTMLElement | undefined, part: string) {
  requestAnimationFrame(() => {
    const root = page(), card = root?.querySelector<HTMLElement>('[data-part="' + CSS.escape(part) + '"]');
    if (!root || !card) return;
    const view = root.getBoundingClientRect(), box = card.getBoundingClientRect();
    if (box.top < view.top || box.bottom > view.bottom) card.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
  });
}

/** An order that is not taken back with one press: it asks once more, in its own place. */
export function Sure(props: { label: string; icon?: IconName; ask: string; yes: string; onYes: () => void }) {
  let keep!: HTMLButtonElement;
  const [asking, ask] = createSignal(false);
  return (
    <Show when={asking()} fallback={<button class="uc-counter-action" data-quiet onClick={() => { ask(true); requestAnimationFrame(() => keep?.focus({ preventScroll: true })); }}><Show when={props.icon}>{(icon) => <Icon name={icon()} size={17} />}</Show>{props.label}</button>}>
      <div class="uc-co-sure" role="group" aria-label={props.label}>
        <small>{props.ask}</small>
        <button ref={keep} class="uc-counter-action" data-quiet onClick={() => ask(false)}>Keep</button>
        <button class="uc-counter-action" data-dismiss onClick={() => { ask(false); props.onYes(); }}>{props.yes}</button>
      </div>
    </Show>
  );
}
