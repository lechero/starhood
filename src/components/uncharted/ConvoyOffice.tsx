import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import {
  accepting, bookingHold, convoyReminder, convoyTime, departures, escort, joinConvoy, launchWindow,
  musterLead, sameSailing, withdrawConvoy, type Sailing,
} from '~/lib/uncharted/convoys';
import type { PassageQuote, PassageResult } from '~/lib/uncharted/convoy-route';
import { duration as span } from '~/lib/astro/format';
import { escortPoints, PATROLLED_AU } from '~/lib/uncharted/raiders';
import { towns, typicalDays } from '~/lib/uncharted/towns';
import { DAY, cr, type Game, type Job, type Offer, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './convoy.css';

const keyOf = (s?: Sailing) => s ? s.to + '/' + s.depart : 'solo';
const risk = (q: PassageQuote) => q.forced ? 'Raider expected' :
  q.risk === 0 ? 'Patrolled · no lane raids' : (q.risk < 0.01 ? '<1' : Math.round(q.risk * 100)) + '% raider risk';

export function ConvoyOffice(props: {
  deck: DeckFrame;
  ui: Ui;
  town: TownId;
  job?: Job | Offer;
  close: () => void;
}) {
  const { game, act, last } = usePlay(() => props.deck, () => props.ui);
  const [picked, pick] = createSignal<string>();
  const [message, say] = createSignal('');
  const [results, setResults] = createSignal<Record<string, PassageResult>>({});
  const [failed, setFailed] = createSignal(false);
  const rows = createMemo(() => {
    const list = departures(props.town, game().at, props.job?.to);
    return props.job ? [undefined, ...list] : list;
  });
  const title = () => props.job ? 'Compare convoys' : 'Convoy office';
  const date = (at: number) => convoyTime(game(), at);
  const choice = createMemo(() => {
    const index = rows().findIndex(s => picked() ? keyOf(s) === picked() : s && sameSailing(game().convoy, s));
    return rows()[Math.max(0, index)];
  });
  const result = () => results()[keyOf(choice())];
  const quote = (row?: PassageResult) => row && 'quote' in row ? row.quote : undefined;
  const selected = () => quote(result());
  const reserved = (s: Sailing) => sameSailing(game().convoy, s);
  const status = (s: Sailing) => reserved(s) ? 'Reserved' : accepting(s, game().at) ? 'Open' : 'Closed';
  let dialog!: HTMLDialogElement;
  let chart!: HTMLCanvasElement;
  let detail!: HTMLElement;
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, () => dialog.close());
    return () => { dialog.close(); release(); };
  });
  // Borrow the chart from the deck even while the worker is solving. This
  // holds every clock, including local work, without changing pause or plan.
  createEffect(() => selected()?.course, course => props.deck.previewRoute(chart, course));
  createEffect(() => keyOf(choice()), () => {
    // A restored reservation may be several cards down the list. Wait for
    // showModal to give the scroller a size before centring the selection.
    const frame = requestAnimationFrame(() => {
      dialog.querySelector('nav [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  });
  onSettled(() => {
    const { voyage, liveFuel, berth } = props.deck.status();
    const snapshot = { ...game(), at: voyage.elapsed, epoch: voyage.epoch, fuel: liveFuel };
    let worker: Worker;
    try {
      worker = new Worker(new URL('../../lib/uncharted/convoy-route.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      setFailed(true);
      return;
    }
    worker.onmessage = ({ data }: MessageEvent<PassageResult>) => setResults(old => ({ ...old, [data.key]: data }));
    worker.onerror = () => setFailed(true);
    for (const sailing of rows()) worker.postMessage({
      key: keyOf(sailing), game: snapshot, job: props.job, slot: berth?.slot, sailing,
    });
    return () => worker.terminate();
  });
  function choose(s?: Sailing) {
    pick(keyOf(s));
    say('');
    detail.scrollTop = 0;
  }
  function change(s: Sailing, join: boolean) {
    act(g => join ? joinConvoy(g, s) : withdrawConvoy(g, s), true);
    pick(keyOf(s));
    say(last());
    requestAnimationFrame(() => { detail.scrollTop = detail.scrollHeight; });
  }
  return (
    <dialog ref={dialog} class="uc-convoys" aria-label={title()} onClose={() => props.close()}
      onClick={e => { if (e.target === dialog) dialog.close(); }}>
      <div class="uc-convoy-heading">
        <Icon name="convoy" size={30} />
        <div><small>{towns[props.town].name} · {date(game().at)} UTC</small>
          <h2>{title()}</h2>
          <Show when={props.job}>{job => <p>{job().title} · {towns[job().to].name}</p>}</Show>
        </div>
        <button aria-label="Close convoy office" onClick={() => dialog.close()}><Glyph name="close" /></button>
      </div>
      <div class="uc-sailings">
        <nav aria-label="Departures">
          <For each={rows()} keyed={false}>{item => {
            const s = () => item();
            const q = () => quote(results()[keyOf(s())]);
            return (
              <button aria-pressed={keyOf(choice()) === keyOf(s()) ? 'true' : 'false'} onClick={() => choose(s())}>
                <Show when={s()} fallback={<strong>Fly solo <small>When ready</small></strong>}>{sailing =>
                  <>
                    <strong>{towns[sailing().to].name} <small data-state={status(sailing())}>{status(sailing())}</small></strong>
                    <span>{escort(sailing()).name} · {cr(escort(sailing()).fee)}</span>
                  </>
                }</Show>
                <span>Leave {s() ? date(s()!.depart) : q() ? date(q()!.course.departure) : 'when ready'}</span>
                <span>Arrive {q() ? date(q()!.course.arrival) : s() ? '≈ ' + date(estimatedArrival(game(), s()!)) : '…'}</span>
                <Show when={q()?.job}>{job =>
                  <b data-loss={job().net < 0 || job().margin < 0}>{cr(job().net)} net · {margin(job().margin)}</b>
                }</Show>
              </button>
            );
          }}</For>
        </nav>
        <section ref={detail} class="uc-passage" aria-label="Passage details">
          <Show when={props.job && rows().length === 1}>
            <p class="uc-lane-note">No matching convoy to {towns[props.job!.to].name}. You can still fly solo.</p>
          </Show>
          <div class="uc-lane-map">
            <canvas ref={chart} aria-label="Route preview" />
            <Show when={!selected()}>
              <p>{failed() ? 'Route preview unavailable.' : errorOf(result()) ?? 'Plotting route…'}</p>
            </Show>
          </div>
          <Show when={selected()}>{q => <>
            <div class="uc-lane-heading">
              <strong>{choice() ? escort(choice()!).name : 'Solo passage'}</strong>
              <span>{risk(q())}</span>
            </div>
            <p>{towns[props.town].name} → {towns[choice()?.to ?? props.job!.to].name} · 1 g</p>
            <p>Wait {span(q().course.departure - props.deck.status().voyage.elapsed)} · Fly {span(q().course.arrival - q().course.departure)} · Arrive {date(q().course.arrival)} UTC</p>
            <Show when={q().job}>{job =>
              <>
                <dl>
                  <div><dt>Pay {job().late ? 'after penalty' : ''}</dt><dd>{cr(job().pay)}</dd></div>
                  <div><dt>Waiting wages</dt><dd>{cr(job().waiting)}</dd></div>
                  <div><dt>Fuel · {Math.ceil(q().course.fuelUsed)} kg</dt><dd>{cr(job().fuel)}</dd></div>
                  <div><dt>Flight wages</dt><dd>{cr(job().wages)}</dd></div>
                  <div><dt>Food</dt><dd>{cr(job().provisions)}</dd></div>
                  <div><dt>Escort</dt><dd>{cr(q().fee)}</dd></div>
                  <div data-loss={job().net < 0 || job().margin < 0}><dt>Net · {margin(job().margin)}</dt><dd>{cr(job().net)}</dd></div>
                </dl>
                <Show when={choice()}><p>{job().usable ? span(job().usable) + ' for local work before muster.' : 'No time for local work before muster.'} Loading and current work are included.</p></Show>
                <Show when={job().risks.length}><p class="uc-lane-note">Also late on arrival · {job().risks.join(', ')}</p></Show>
                <Show when={job().rotates}><p>Take this job now if you want it. The posting may change before departure.</p></Show>
                <Show when={job().blocked}>{reason => <p class="uc-lane-note">{reason()}</p>}</Show>
              </>
            }</Show>
          </>}</Show>
          <Show when={choice()} fallback={<>
            <p>These figures use the plotted burn and include loading time. The job board shows a rough estimate.</p>
            <button class="uc-book" onClick={() => dialog.close()}>Back to job details</button>
          </>}>{s => {
            const guard = () => escort(s());
            const hold = () => bookingHold(game(), s()) ?? selected()?.job?.blocked;
            return <>
              <div class="uc-cover">
                <strong>{guard().faction} · Capt. {guard().captain}</strong>
                <p>Cutters {guard().lead} and {guard().wing} screen the crossing. Beyond {PATROLLED_AU} AU they cut exposure by two thirds and add {escortPoints} points to Run and Fight, up to 95%.</p>
                <p>Raiders can still break through. Cover ends on arrival at {towns[s().to].name} or if you leave the course. Claims and local flights are uncovered.</p>
              </div>
              <p>Book before muster at {date(s().depart - musterLead)}. Clear harbour dues, load and fuel up. Execute at 1 g from {date(s().depart)} until {date(s().depart + launchWindow)} UTC.</p>
              <p>{cr(guard().fee)} at departure. Withdraw or miss the rendezvous and your place lapses free of charge.</p>
              <Show when={props.job && !('taken' in props.job)}><p>Joining reserves passage only. Take and load this job separately.</p></Show>
              <Show when={reserved(s())} fallback={
                <>
                  <Show when={hold()}>{why => <p class="uc-lane-note">{why()}</p>}</Show>
                  <button class="uc-book" disabled={!!hold() || !selected()} onClick={() => change(s(), true)}>Join convoy · {cr(guard().fee)}</button>
                </>
              }>
                <strong>Reservation confirmed</strong>
                <p>{convoyReminder(game())}</p>
                <button class="uc-book" onClick={() => change(s(), false)}>Withdraw reservation</button>
              </Show>
            </>;
          }}</Show>
          <Show when={message()}><p role="status">{message()}</p></Show>
        </section>
      </div>
    </dialog>
  );
}

function errorOf(row?: PassageResult) {
  return row && 'error' in row ? row.error : undefined;
}
function margin(seconds: number) {
  return span(Math.abs(seconds)) + (seconds < 0 ? ' late' : ' spare');
}
function estimatedArrival(game: Game, s: Sailing) {
  return s.depart + typicalDays(s.from, s.to, game, s.depart) * DAY;
}
