import type { JSX } from '@solidjs/web';
import { Show, createSignal } from 'solid-js';
import { cr } from '~/lib/uncharted/types';
import { Icon, type IconName } from './icons';
import './workshops.css';

export function CounterOrder(props: {
  label: string;
  note?: string;
  icon: IconName;
  price?: number;
  purse?: number;
  off?: string;
  /** What Pip means: the key he speaks of is lit. */
  meant?: boolean;
  onOrder: () => void;
}) {
  const reason = () => props.off ?? (props.price !== undefined && props.purse !== undefined && props.price > props.purse
    ? cr(props.price - props.purse) + ' short' : undefined);
  return (
    <button class="uc-order" data-pick={props.meant} disabled={!!reason()} onClick={() => props.onOrder()}>
      <Icon name={props.icon} size={22} />
      <span>{props.label}
        <Show when={props.note}><small>{props.note}</small></Show>
        <Show when={reason()}>{why => <small data-warn>{why()}</small>}</Show>
      </span>
      <Show when={props.price !== undefined}><b>{cr(props.price!)}</b></Show>
    </button>
  );
}

export function ReturnOrder(props: { label: string; price: number; off?: string; note: string; onConfirm: () => void }) {
  const [confirming, confirm] = createSignal(false);
  return (
    <div class="uc-return-order">
      <small>{props.off ?? props.note}</small>
      <Show when={confirming() && !props.off} fallback={
        <button class="uc-counter-action" data-quiet disabled={!!props.off} onClick={() => confirm(true)}>
          {props.label} · {cr(props.price)}
        </button>
      }>
        <button class="uc-counter-action" data-quiet onClick={() => confirm(false)}>Keep</button>
        <button class="uc-counter-action" data-dismiss onClick={() => props.onConfirm()}>Confirm · {cr(props.price)}</button>
      </Show>
    </div>
  );
}

/** The drawing stays interactive in both views. The close view scrolls within its own box. */
export function OfficeDrawing(props: { title: string; children: JSX.Element }) {
  const [zoom, setZoom] = createSignal(false);
  return (
    <section class="uc-office-drawing" data-zoom={zoom()}>
      <header>
        <h3 class="uc-notes-title">{props.title}</h3>
        <button class="uc-counter-action" onClick={() => setZoom(v => !v)}>
          <Icon name="expand" size={16} /> {zoom() ? 'Fit to view' : 'Enlarge'}
        </button>
      </header>
      {props.children}
    </section>
  );
}
