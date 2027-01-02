import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import {
  accepting, bookingHold, convoyReminder, departures, escort, joinConvoy, launchWindow, musterLead, sameSailing, withdrawConvoy, type Sailing,
} from '~/lib/uncharted/convoys';
import type { PassageQuote, PassageResult } from '~/lib/uncharted/convoy-route';
import { escortPoints, PATROLLED_AU } from '~/lib/uncharted/raiders';
import { towns, typicalDays } from '~/lib/uncharted/towns';
import { DAY, cr, type Game, type Job, type Offer, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { PortBanner } from './PortBanner';
import { OwnConvoys } from './TankerConvoy';
import { momentAt, span } from '~/lib/uncharted/readings';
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
  const when = (at: number) => momentAt(game(), at);
  const choice = createMemo(() => {
    const index = rows().findIndex(s => picked() ? keyOf(s) === picked() : s && sameSailing(game().convoy, s));
    return rows()[Math.max(0, index)];
  });
  const destination = () => choice()?.to ?? props.job!.to;
  const lanes = createMemo(() => [...new Set(rows().flatMap(s => s ? [s.to] : []))]);
  const options = createMemo(() => rows().filter(s => !s || s.to === destination()));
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
  createEffect(() => selected()?.course, course => props.deck.previewRoute(chart, course, 'inset'));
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
  function selectLane(to: string) {
    const lane = rows().filter(s => s?.to === to);
    choose(lane.find(s => s && reserved(s)) ?? lane[0]);
  }
  function change(s: Sailing, join: boolean) {
    act(g => join ? joinConvoy(g, s) : withdrawConvoy(g, s), true);
    pick(keyOf(s));
    say(last());
  }
  useDeckWord('port-desk');
  return (
    <dialog ref={dialog} class="uc-port-desk uc-convoys" aria-label={title()} onClose={() => props.close()}
      onClick={e => { if (e.target === dialog) dialog.close(); }}>
      <PortBanner title={title()} town={props.town} when={when(game().at)} credits={game().purse}
        closeLabel="Close convoy office" onClose={() => dialog.close()} />
      <div class="uc-sailings uc-desk-scroll">
        <div class="uc-departures">
          <Show when={!props.job}><OwnConvoys game={game()} town={props.town} run={(move) => { act(move, true); say(last()); }} /></Show>
          <Show when={props.job} fallback={
            <label class="uc-lane-picker">
              <i class="sd-planet" data-id={towns[destination()].world} aria-hidden="true" />
              Destination
              <select aria-label="Destination" value={destination()} onChange={e => selectLane(e.currentTarget.value)}>
                <For each={lanes()}>{to =>
                  <option value={to}>{towns[to].name}{game().convoy?.to === to ? ' · Reserved' : ''}</option>
                }</For>
              </select>
            </label>
          }>{job =>
            <strong class="uc-lane-job">{job().title} <Glyph name="right" size={16} /> {towns[job().to].name}</strong>
          }</Show>
          <nav aria-label="Departures">
            <For each={options()} keyed={false}>{s => {
              const q = () => quote(results()[keyOf(s())]);
              return (
                <button aria-pressed={keyOf(choice()) === keyOf(s()) ? 'true' : 'false'} onClick={() => choose(s())}>
                  <Show when={s()} fallback={<strong>Fly solo <small>When ready</small></strong>}>{sailing =>
                    <strong>
                      {escort(sailing()).name}
                      <small data-state={status(sailing())}>{status(sailing())}</small>
                      <b>{cr(escort(sailing()).fee)}</b>
                    </strong>
                  }</Show>
                  <span><span>Leave {s() ? when(s()!.depart) : q() ? when(q()!.course.departure) : 'when ready'}</span>
                    <span>Arrive {q() ? when(q()!.course.arrival) : s() ? '≈ ' + when(estimatedArrival(game(), s()!)) : '…'}</span>
                  </span>
                  <Show when={q()?.job}>{job =>
                    <span class="uc-lane-net" data-loss={job().net < 0 || job().margin < 0}>
                      <b>{cr(job().net)} net</b> {margin(job().margin)}
                    </span>
                  }</Show>
                </button>
              );
            }}</For>
          </nav>
        </div>
        <section ref={detail} class="uc-passage" aria-label="Passage details">
          <Show when={props.job && rows().length === 1}>
            <p class="uc-lane-note">No matching convoy to {towns[props.job!.to].name}. You can still fly solo.</p>
          </Show>
          <div class="uc-lane-heading">
            <strong>{towns[props.town].name} <Glyph name="right" size={16} /> {towns[destination()].name}</strong>
            <Show when={selected()}>{q => <span>{risk(q())}</span>}</Show>
          </div>
          <div class="uc-lane-map">
            <canvas ref={chart} aria-label="Route preview" />
            <Show when={!selected()}>
              <p>{failed() ? 'Route preview unavailable.' : errorOf(result()) ?? 'Plotting route…'}</p>
            </Show>
          </div>
          <Show when={selected()}>{q => <>
            <p>Wait {span(q().course.departure - props.deck.status().voyage.elapsed)} · Fly {span(q().course.arrival - q().course.departure)} at 1 g · Arrive {when(q().course.arrival)}</p>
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
                <Show when={(!choice() || reserved(choice()!)) && job().blocked}>{reason => <p class="uc-lane-note">{reason()}</p>}</Show>
              </>
            }</Show>
          </>}</Show>
          <Show when={choice()} fallback={
            <p>These figures use the plotted burn and include loading time. The job board shows a rough estimate.</p>
          }>{s => {
            const guard = () => escort(s());
            return <>
              <Show when={reserved(s())}><p>{convoyReminder(game())}</p></Show>
              <p>Book before muster at {when(s().depart - musterLead)}. Clear harbour dues, load and fuel up. Execute at 1 g from {when(s().depart)} until {when(s().depart + launchWindow)}.</p>
              <p>{cr(guard().fee)} at departure. Withdraw or miss the rendezvous and your place lapses free of charge.</p>
              <Show when={props.job && !('taken' in props.job)}><p>Joining reserves passage only. Take and load this job separately.</p></Show>
              <div class="uc-cover">
                <strong><Icon name="convoy" /> {guard().faction} · Capt. {guard().captain}</strong>
                <p>Cutters {guard().lead} and {guard().wing} screen the crossing. Beyond {PATROLLED_AU} AU they cut exposure by two thirds and add {escortPoints} points to Run and Fight, up to 95%.</p>
                <p>Raiders can still break through. Cover ends on arrival at {towns[s().to].name} or if you leave the course. Claims and local flights are uncovered.</p>
              </div>
            </>;
          }}</Show>
        </section>
      </div>
      <footer>
        <Show when={message()}><p role="status">{message()}</p></Show>
        <Show when={choice()} fallback={
          <button class="uc-book" onClick={() => dialog.close()}>Back to job details</button>
        }>{s => {
          const hold = () => bookingHold(game(), s()) ?? selected()?.job?.blocked;
          return <>
            <Show when={!reserved(s()) && hold()}>{why => <p class="uc-lane-note">{why()}</p>}</Show>
            <div class="uc-booking">
              <div><strong>{escort(s()).name}</strong><p>{when(s().depart)}</p></div>
              <Show when={reserved(s())} fallback={
                <button class="uc-book" disabled={!!hold() || !selected()} onClick={() => change(s(), true)}>
                  Join convoy · {cr(escort(s()).fee)}
                </button>
              }>
                <button class="uc-book" data-withdraw onClick={() => change(s(), false)}>Withdraw reservation</button>
              </Show>
            </div>
          </>;
        }}</Show>
      </footer>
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
