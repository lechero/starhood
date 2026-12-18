import { For, Show } from 'solid-js';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { MAX_WAVES } from '~/lib/flight/salvo';
import './salvo.css';

type Plan = NonNullable<FlightSnapshot['salvo']>;
type Order = FlightSnapshot['combat']['orders'][number];

export function SalvoCountdown(props: { order: Order; controls: FlightControls; duration: (t: number) => string }) {
  return (
    <div class="salvo-countdown">
      <span>
        S{props.order.number} → H{props.order.target} · {props.order.remaining} left ·{' '}
        {props.duration(props.order.next)}
      </span>
      <button
        type="button"
        aria-label={'Cancel salvo S' + props.order.number}
        onClick={() => props.controls.cancelSalvo(props.order.number)}
      >
        Cancel
      </button>
    </div>
  );
}

export function SalvoPanel(props: {
  plan: Plan;
  status: FlightSnapshot;
  controls: FlightControls;
  duration: (t: number) => string;
}) {
  const ship = (id: number) => props.status.ships.find((s) => s.id === id)!;
  const ready = () => props.plan.members.filter((member) => !member.blocked);
  const order = () =>
    props.status.combat.orders.find((o) => props.plan.members.some((m) => m.included && o.owners.includes(m.id)));
  const details = (member: Plan['members'][number]) => {
    if (member.blocked === 'Reloading') return 'Reload ' + Math.ceil(member.reload) + 's';
    if (member.blocked) return member.blocked.startsWith('Contact lost') ? 'Lost contact' : member.blocked;
    const launch = props.plan.launches.find((shot) => shot.id === member.id);
    if (!launch) return 'Ready';
    return launch.delay ? '+' + props.duration(launch.delay) : 'Now';
  };
  return (
    <section class="salvo-plan" aria-label="Firing group">
      <div class="salvo-picker">
        <div class="salvo-ships">
          <For each={props.plan.members} keyed={false}>
            {(m) => (
              <button
                type="button"
                aria-label={'Include ' + ship(m().id).name}
                aria-pressed={m().included ? 'true' : 'false'}
                style={{ '--ship': ship(m().id).colour }}
                onClick={() => props.controls.editSalvo('member', m().id)}
              >
                <strong>
                  {ship(m().id).name} · {m().rounds}
                </strong>
                <small class={{ warn: !!m().blocked }}>{details(m())}</small>
              </button>
            )}
          </For>
        </div>
        <button
          type="button"
          class="salvo-all"
          disabled={!ready().length && !props.plan.count}
          onClick={() => props.controls.editSalvo('all')}
        >
          {props.plan.clear ? 'Clear' : 'All ready'}
        </button>
      </div>
      <Show
        when={order()}
        fallback={
          <div class="salvo-options">
            Waves
            <For each={Array.from({ length: MAX_WAVES }, (_, i) => i + 1)}>
              {(wave) => (
                <button
                  type="button"
                  aria-label={wave + (wave === 1 ? ' wave' : ' waves')}
                  aria-pressed={wave === props.plan.waves ? 'true' : 'false'}
                  onClick={() => props.controls.editSalvo('waves', wave)}
                >
                  {wave}
                </button>
              )}
            </For>
            <button
              type="button"
              class="salvo-sync"
              aria-label="Sync arrivals"
              title="Delay closer ships to bring the estimated arrival times together"
              aria-pressed={props.plan.sync ? 'true' : 'false'}
              onClick={() => props.controls.editSalvo('sync')}
            >
              {props.plan.sync ? 'Sync arrivals' : 'Fire together'}
            </button>
          </div>
        }
      >
        {(pending) => <SalvoCountdown order={pending()} controls={props.controls} duration={props.duration} />}
      </Show>
    </section>
  );
}
