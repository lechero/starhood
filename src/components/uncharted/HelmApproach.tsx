import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { HelmApproachProps } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { DRIVE_SETTINGS } from '~/lib/flight/controls';
import type { Order, Result } from '~/lib/flight/navigation';
import { ArrivalPicker } from './ArrivalPicker';

export function HelmApproach(props: HelmApproachProps) {
  const [order, setOrder] = createSignal(() => props.order);
  const [reply, setReply] = createSignal<{ request: Order; data: Result }>();
  const [hold, setHold] = createSignal<string>();
  const result = () => reply()?.request === order() ? reply()?.data : undefined;
  const gravity = () => props.deck.session().ship.gravity;
  const index = () => gravity().layout.indexOf(order().target);
  const change = (patch: Partial<Order>) => {
    setHold(undefined);
    setOrder(o => ({ ...o, ...patch }));
  };
  const course = createMemo(() => {
    const data = result();
    return data && 'course' in data ? data.course : undefined;
  });
  const note = () => {
    const data = result();
    if (!data) return 'Solving approach…';
    if ('error' in data) return data.error;
    return hold() ?? duration(data.course.arrival - data.course.samples[0].elapsed) + ' · ' +
      Math.ceil(data.course.fuelUsed).toLocaleString('en-US') + ' kg fuel';
  };
  createEffect(order, request => {
    let worker: Worker | undefined;
    const finish = (data: Result) => {
      worker?.terminate();
      setReply({ request, data });
    };
    const failed = () => finish({ error: 'Approach unavailable. Reopen Helm to retry.' });
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('../../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }: MessageEvent<Result>) => finish(data);
        worker.onerror = failed;
        worker.postMessage(request);
      } catch {
        failed();
      }
    }, 120);
    return () => { clearTimeout(timer); worker?.terminate(); };
  });
  useDeckWord('helm-approach');
  return (
    <section class="hh uc-helm-approach" aria-label="Helm approach">
      <header><button aria-label="Back to helm" onClick={() => props.close()}><Glyph name="left" /></button>
        <strong>Approach</strong><span>Time held</span>
        <select aria-label="Drive limit" value={order().drive} onChange={e => change({ drive: +e.currentTarget.value })}>
          <For each={DRIVE_SETTINGS}>{drive => <option value={drive}>{drive} G</option>}</For>
        </select>
      </header>
      <div class="uc-helm-edit">
        <ArrivalPicker body={gravity().layout.nodes[index()].body} mu={gravity().mu[index()]}
          value={order().approach} slot={order().destinationSlot!}
          setSlot={destinationSlot => change({ destinationSlot })} change={approach => change({ approach })}/>
        <Show when={props.deck.status().course && props.deck.status().phase !== 'arrived'}>
          <p>Flying this approach replaces your remaining course.</p>
        </Show>
      </div>
      <footer>
        <span role="status" data-error={!!hold() || !!result() && !course()}>{note()}</span>
        <button disabled={!course() || !!hold()} onClick={() => {
          const leg = course();
          if (!leg) return;
          const error = props.execute(leg);
          if (error) setHold(error);
        }}>{order().approach?.kind === 'match' ? 'Join orbit' : order().approach ? 'Fly approach' : 'Match & dock'}</button>
      </footer>
    </section>
  );
}
