import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, type Accessor } from 'solid-js';
import { Icon, type IconName } from './icons';
import { RingPod, type RingItem } from './PodArt';
import { leafOf, seatsFor, sideSeat, type Seat } from './ring-seats';
import { focusNext, lostFocus } from './focus';
import './ring-menu.css';

// The second turn of the fan. A key or a pod picked on the fan folds it into
// the ship's key, and out of the same key comes a whole ring with what that
// station has to offer: pods in the style of the fan, and in the middle who is
// there, or the course. It is one ring for everything: for the places to fly
// to, for the counters of a port and for the ship's own stations.

/** What the ring shows. Another `page` folds this one in and fans its own out. */
export interface RingView {
  page: string;
  items: readonly RingItem[];
}

/** A round key beside the ship's key. */
export interface RingSide {
  key: string;
  side: 'left' | 'right';
  label: string;
  title: string;
  icon: IconName;
  ink?: string;
  pressed?: boolean;
}

/** As long as the pods take to come in, and the fan before the first of them. */
const FOLD = 190, LEAD = 120;
const MORE = 'ring/more';
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A name hangs under its pod. On the way down the right side it lies over the next one, so those stack the other way round.
const swing = ({ sweep, order }: Seat) => ({ '--sweep-to': sweep + 'deg', '--order': order, 'z-index': sweep > 0 && sweep < 179 ? 1 : 1 + Math.round(Math.abs(sweep) / 10) });

export function RingMenu<V extends RingView>(props: {
  /** Nothing folds the ring away. */
  view: V | undefined;
  label: string;
  /** The pod that is chosen, by its key. */
  picked?: string;
  pick: (key: string) => void;
  sides?: readonly RingSide[];
  turn?: (key: string) => void;
  /** The middle of the ring. */
  children: (view: Accessor<V>) => JSX.Element;
}) {
  let ring!: HTMLElement;
  const page = createMemo(() => props.view?.page);
  // Another page begins on its first turn.
  const [leaf, setLeaf] = createSignal<number>(() => (page() ? 0 : 0));
  const asked = createMemo(() => page() && page() + '#' + leaf());
  const [shown, show] = createSignal<string>();
  const open = createMemo(() => !!asked() && shown() === asked());
  // What comes in is what went out: the next page waits until the pods are home.
  const view = createMemo<V | undefined>((last) => (open() || !last ? props.view : last) ?? last);
  const turn = createMemo(() => Number(shown()?.split('#').at(-1) ?? 0));
  const part = createMemo(() => leafOf(view()?.items ?? [], turn()));
  const seats = createMemo(() => seatsFor(part().items.length + (part().leaves > 1 ? 1 : 0)));
  const sides = () => (props.sides ?? []).map((side, i, all) => ({ ...side, seat: sideSeat(side.side, all.slice(0, i).filter((one) => one.side === side.side).length) }));
  createEffect(
    () => ({ next: asked(), now: shown() }),
    ({ next, now }) => {
      if (next === now) return;
      const late = setTimeout(() => show(next), still() ? 0 : now ? FOLD : LEAD);
      return () => clearTimeout(late);
    },
  );
  // The keyboard goes along: from the key that was pressed, which has folded away, to the first pod.
  createEffect(
    () => open() && shown(),
    (now) => {
      if (!now) return;
      return focusNext(() => {
        if (!lostFocus() && !document.activeElement?.closest('.uc-fan,.uc-circle')) return;
        return pods()[Math.max(0, pods().findIndex((pod) => pod.getAttribute('aria-pressed') === 'true'))];
      });
    },
  );
  const pods = () => [...ring.querySelectorAll<HTMLButtonElement>('.uc-circle-pods button:enabled')];
  function keys(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const all = pods(), at = all.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    const to = step && at >= 0 ? all[(at + step + all.length) % all.length] : undefined;
    const pressed = /^[1-9]$/.test(event.key) ? all[Number(event.key) - 1] : undefined;
    if (!to && !pressed) return;
    event.preventDefault();
    event.stopPropagation();
    to?.focus({ preventScroll: true });
    pressed?.click();
  }
  const more = (): RingItem => {
    const left = part().rest || (view()?.items.length ?? 0);
    return { key: MORE, label: part().rest ? 'More' : 'Back', note: part().rest ? left + ' more' : 'to the first', title: part().rest ? 'The next of ' + left + ' more' : 'Back to the first', icon: 'more', lamp: '#ffd48a' };
  };
  const press = (key: string) => (key === MORE ? setLeaf((turn() + 1) % part().leaves) : props.pick(key));
  return (
    <section ref={ring} class="uc-circle" aria-label={props.label} data-open={open()} data-few={seats().length < 6} inert={!open()} onKeyDown={keys}>
      <i class="uc-circle-dial" aria-hidden="true" data-over-chart={open()} />
      <Show when={view()}>
        <Show when={shown()} keyed>
          {/* A new page is a new set of pods: each of them comes out of the key. */}
          <ul class="uc-circle-pods" data-count={seats().length}>
            <For each={[...part().items, ...(part().leaves > 1 ? [more()] : [])]} keyed={(item) => item.key}>{(item, i) => (
              <li style={swing(seats()[i()] ?? seats().at(-1)!)}>
                <button aria-pressed={props.picked === item().key ? 'true' : undefined} disabled={item().off}
                  data-waits={item().waits} data-dim={item().dim} title={item().title} aria-label={item().title} onClick={() => press(item().key)}>
                  <RingPod item={item()} />
                  <span>{item().label}<Show when={item().note}><small>{item().note}</small></Show></span>
                </button>
              </li>
            )}</For>
          </ul>
        </Show>
        <div class="uc-circle-core">{props.children(view as Accessor<V>)}</div>
        <Show when={sides().length}>
          <ul class="uc-circle-sides">
            <For each={sides()} keyed={(side) => side.key}>{(side) => (
              <li style={swing(side().seat)}>
                <button style={{ '--ink': side().ink ?? '#d8d5cd' }} aria-pressed={side().pressed === undefined ? undefined : side().pressed ? 'true' : 'false'}
                  title={side().title} aria-label={side().title} onClick={() => props.turn?.(side().key)}>
                  <Icon name={side().icon} size={20} />
                  <span>{side().label}</span>
                </button>
              </li>
            )}</For>
          </ul>
        </Show>
      </Show>
    </section>
  );
}

/** Bring something to the top of the page it is on. Only that page scrolls: `scrollIntoView` moves the whole deck along, which has parts below the edge of a phone. */
export function scrollUp(found: HTMLElement) {
  let list = found.parentElement;
  while (list && !/auto|scroll/.test(getComputedStyle(list).overflowY)) list = list.parentElement;
  const gap = parseFloat(getComputedStyle(found).scrollMarginTop) || 0;
  list?.scrollBy({ top: found.getBoundingClientRect().top - list.getBoundingClientRect().top - gap, behavior: still() ? 'auto' : 'smooth' });
}
/** A counter or a board opens at the thing its pod stood for: the section is brought up, and it lights for a moment. */
export function showPart(root: () => ParentNode | null | undefined, part: string) {
  requestAnimationFrame(() => {
    const found = root()?.querySelector<HTMLElement>('[data-part="' + CSS.escape(part) + '"]');
    if (!found) return;
    if (found instanceof HTMLDetailsElement) found.open = true;
    scrollUp(found);
    found.animate([{ boxShadow: 'inset 0 0 0 1.5px #f5bc57' }, { boxShadow: 'inset 0 0 0 1.5px #f5bc5700' }], { duration: 1500, easing: 'ease-in' });
  });
}
