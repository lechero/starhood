import { For, Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { unixMsFromJd } from '~/lib/astro/time';
import { wagesPerDay } from '~/lib/uncharted/crew';
import { freightOf } from '~/lib/uncharted/port-kit';
import { portStop, remaining } from '~/lib/uncharted/port-clock';
import { pilotName, runsOf } from '~/lib/uncharted/shuttle-roster';
import { cr, DAY } from '~/lib/uncharted/types';
import { ShuttleAssignmentFields, ShuttleReceipts, ShuttleReturn, useShuttleDesk } from './Earnings';
import { Icon } from './icons';
import { localWindow } from './job-board';
import type { Ui } from './play';
import './local-jobs.css';

/** One set of daily clients, whether the captain works from Earn, the
 * shuttle desk, or this counter. Sending a shuttle keeps the board open. */
export function LocalJobs(props: { deck: DeckFrame; ui: Ui; pick?: string }) {
  const desk = useShuttleDesk(props);
  const { game, now, runs, hold, craft, blocked, ready, choice } = desk;
  const active = createMemo(() => runsOf(game()));
  const selectable = () => ready().freeCradles.length > 1 || ready().freePilots.length > 1;
  /** The longest of them, so a convoy is never missed for the sake of a quicker boat. */
  const duration = () => Math.max(0, ...runs().map((run) => run.seconds));
  const chosen = () => { const { cradle } = choice(); return cradle === undefined ? undefined : game().craft[cradle]?.name; };
  const eta = createMemo(() => localWindow(game(), now(), unixMsFromJd(props.deck.status().jd) / 1000, duration()));
  const refresh = () => DAY - now() % DAY;
  const canWait = () => (portStop(game())?.until ?? Infinity) > now() + refresh();
  let board!: HTMLElement;
  function send(id: string) {
    if (desk.launch(id)) board.closest('.uc-town-body')?.scrollTo(0, 0);
  }
  return (
    <section ref={board} class="uc-local" aria-label="Local shuttle jobs">
      <Show when={active().length}>
        <div class="uc-local-flights">
          <ShuttleReturn deck={props.deck} ui={props.ui} local />
        </div>
      </Show>
      <ShuttleReceipts deck={props.deck} ui={props.ui} />
      <Show when={desk.available()} fallback={<p>Berth at a station to send a shuttle.</p>}>
        <Show when={runs().length} fallback={
          <div class="uc-local-empty">
            <Icon name="paid" size={24} />
            <strong>All local runs claimed</strong>
            <p>New work in {remaining(refresh())}. Waiting costs about {cr(wagesPerDay(game()) * refresh() / DAY)} in wages. Delivery deadlines keep running.</p>
            <Show when={canWait()}>
              <button onClick={() => desk.skipAhead(refresh())}>Skip ahead to new jobs</button>
            </Show>
          </div>
        }>
          <Show when={!hold()} fallback={<p class="uc-local-hold">{hold()}</p>}>
            <header class="uc-local-launch">
              <img src="/encyclopedia/index/wren.webp" alt="" />
              <div>
                <small>Orbital shuttle</small>
                <strong>{chosen() ?? (ready().freeCradles.length > 1 ? 'Best for the run' : game().craft[ready().cradle]?.name)}</strong>
                <span>{pilotName(game(), choice().pilot)}</span>
              </div>
              <div>
                <small>{eta().tomorrow ? 'Back tomorrow by' : 'Back by'}</small>
                <strong>{eta().time}</strong>
                <span>{remaining(duration())} round trip</span>
              </div>
            </header>
            <Show when={selectable()}><ShuttleAssignmentFields desk={desk} /></Show>
            <Show when={eta().convoy}>{slot =>
              <div class="uc-local-margin" data-late={slot().margin < 0}>
                <Icon name="convoy" size={18} />
                {slot().label} · {slot().margin === 0 ? 'Back just in time' :
                  'Back ' + remaining(Math.abs(slot().margin)) + (slot().margin < 0 ? ' late' : ' early')}
              </div>
            }</Show>
          </Show>
          <div class="uc-local-list">
            <For each={runs()} keyed={run => run.id}>{run => (
              <article class="uc-office-card uc-local-run" data-fare={!!run().heads} data-pick={props.pick === run().id}>
                <header>
                  <img alt="" src={run().captain.portrait} />
                  <div>
                    <small>Captain</small>
                    <strong>{run().captain.name}</strong>
                    <span><Icon name="reputation" size={14} />+{run().gain} trust</span>
                  </div>
                  <div class="uc-local-net"><b>+{cr(run().net)}</b><span>after fuel</span></div>
                </header>
                <div class="uc-local-load">
                  <img alt="" src={freightOf(run().cargo?.goods ?? 'luggage').small} />
                  <div>
                    <small>{run().heads ? run().heads + (run().heads === 1 ? ' passenger' : ' passengers')
                      : 'Freight · ' + run().cargo!.pods + (run().cargo!.pods === 1 ? ' pod' : ' pods')}</small>
                    <strong>{run().load}</strong>
                  </div>
                </div>
                <div class="uc-local-route"><Icon name="docking" size={16} />{run().route}</div>
                <p>{cr(run().gross)} pay − {cr(run().fuel)} fuel · {remaining(run().seconds)} round trip</p>
                <button disabled={!!hold() || !!blocked(run())} onClick={() => send(run().id)}
                  aria-label={hold() ? 'Shuttle unavailable' : blocked(run()) ?? 'Send ' + craft(run()) + ' for ' + run().load + ' · +' + cr(run().net) + ' after fuel'}>
                  <Icon name="wren" size={19} />{hold() ? 'Shuttle unavailable' : blocked(run()) ?? 'Send ' + craft(run())}
                </button>
              </article>
            )}</For>
          </div>
          <Show when={desk.error()}><p role="alert">{desk.error()}</p></Show>
          <p>Clients supply the load. Wages run at {cr(wagesPerDay(game()))} per day. The port launch can take you back aboard.</p>
        </Show>
      </Show>
    </section>
  );
}
