import { For, Show, createMemo, createSignal } from 'solid-js';
import type { Call } from '~/engine/cac/calls';
import { clock } from '~/engine/vessel-battle';
import { CallAlerts } from './CallAlerts';
import type { CacDesk } from './desk';
import { createRadio } from './radio';

/** What is said on the radio: the call on the air, the log of all of them
 * and the switch for the sound. What must not be missed stands at the edges
 * of the plot. */
export function CallLine(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  const controls = () => desk().controls();
  const radio = createRadio(desk);
  const [open, setOpen] = createSignal(false);
  const start = () => desk().game().started;
  /** Show on the plot whom a call is about. */
  function show(call: Call) {
    if (call.flight) desk().choose(call.flight);
    if (call.track !== undefined) desk().mark(call.track);
  }
  const here = (call: Call) =>
    desk()
      .air()
      .tracks.some((t) => t.id === call.track) ||
    desk()
      .air()
      .flights.some((f) => f.id === call.flight);
  const note = () => (radio.call() && controls().notice()) || (controls().slowed() && 'Clock at 1× for a new contact');
  const urgency = () => radio.call()?.urgency ?? 0;
  return (
    <>
      <div class="cac-radio" data-over-plot>
        <div class="cac-onair" role="status">
          <Show
            when={radio.call()}
            fallback={<p class="cac-call">{controls().notice() || controls().hud().message}</p>}
          >
            {(call) => (
              <button
                class="cac-call"
                data-urgency={urgency()}
                data-live={radio.live() ? 'yes' : 'no'}
                disabled={!here(call())}
                onClick={() => show(call())}
              >
                <CallMark urgency={urgency()} />
                <b>{call().from}</b>
                <span>{call().text}</span>
              </button>
            )}
          </Show>
        </div>
        <button
          class="cac-key"
          aria-label="Call log"
          aria-expanded={open() ? 'true' : 'false'}
          onClick={() => setOpen((on) => !on)}
        >
          <LogLines />
        </button>
        <button
          class="cac-key"
          aria-label="Sound"
          aria-pressed={radio.sound() ? 'true' : 'false'}
          title={radio.sound() ? 'Sound is on' : 'Sound is off'}
          onClick={() => radio.toggleSound()}
        >
          <Speaker on={radio.sound()} />
        </button>
        <Show when={note()}>
          <p class="cac-notice">{note()}</p>
        </Show>
        <Show when={open()}>
          <CallLog calls={radio.log()} start={start()} here={here} show={show} />
        </Show>
      </div>
      <CallAlerts desk={desk()} />
    </>
  );
}

/** Every call with the time it was made, the newest first. */
function CallLog(props: {
  calls: (Call & { unsaid?: boolean })[];
  start: number;
  here: (call: Call) => boolean;
  show: (call: Call) => void;
}) {
  return (
    <ol class="cac-log" aria-label="Calls so far">
      <For each={props.calls} fallback={<li class="cac-log-none">No calls yet.</li>}>
        {(call) => {
          const there = createMemo(() => props.here(call));
          return (
            <li>
              <button data-urgency={call.urgency} disabled={!there()} onClick={() => props.show(call)}>
                <time>{clock(call.time - props.start)}</time>
                <CallMark urgency={call.urgency} />
                <b>{call.from}</b>
                <span>{call.text}</span>
              </button>
            </li>
          );
        }}
      </For>
    </ol>
  );
}

/** A dot for what is routine, a diamond for a warning, a triangle for danger. */
function CallMark(props: { urgency: number }) {
  return (
    <svg class="cac-mark" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <Show
        when={props.urgency > 1}
        fallback={<circle cx="8" cy="8" r={props.urgency ? 4 : 2.6} fill="currentColor" />}
      >
        <path d={props.urgency > 2 ? 'M8 1 15.5 14.5H.5Z' : 'M8 1.5 14.5 8 8 14.5 1.5 8Z'} fill="currentColor" />
      </Show>
    </svg>
  );
}
function LogLines() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M9 6.5h11M9 12h11M9 17.5h7M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
    </svg>
  );
}
function Speaker(props: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
      <path d={props.on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' : 'm16 9.5 5 5m0-5-5 5'} />
    </svg>
  );
}
