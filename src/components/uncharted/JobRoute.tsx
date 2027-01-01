import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { unixMsFromJd } from '~/lib/astro/time';
import { destination } from '~/lib/uncharted/destinations';
import { bestWindows, SAFETY, shoreTime, type Departure, type LocalWork, type Trip, type WindowChoice, type WindowQuote } from '~/lib/uncharted/job-route';
import type { RouteUpdate } from '~/lib/uncharted/job-route.worker';
import { towns } from '~/lib/uncharted/towns';
import { cr } from '~/lib/uncharted/types';
import { Destination } from './CourseReview';
import { Icon } from './icons';
import './job-route.css';

const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});
const dated = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const span = (seconds: number) => duration(seconds).replace(/ 0[smh]$/, '');
const fuel = (kg: number) => Math.ceil(kg).toLocaleString('en-US') + ' kg';

function compare(first: WindowQuote, cheap: WindowQuote) {
  if (first === cheap) return 'The earliest arrival also costs least, including the wait.';
  const saved = first.cost - cheap.cost;
  const reason = [
    { cost: first.fuel - cheap.fuel, label: 'fuel' },
    { cost: first.wages - cheap.wages + first.provisions - cheap.provisions, label: 'flight wages and provisions' },
    { cost: first.waiting - cheap.waiting, label: 'waiting' },
  ].sort((a, b) => b.cost - a.cost)[0];
  return 'Arrive ' + span(cheap.course.arrival - first.course.arrival) + ' earlier for ' + cr(saved) +
    ' more. The cheaper trip saves most on ' + reason.label + '.';
}

export function JobRoute(props: { trip: Trip; deck: DeckFrame; remember: (choice?: WindowChoice) => void; onClose: () => void }) {
  let dialog!: HTMLDialogElement;
  let chart!: HTMLCanvasElement;
  let details!: HTMLElement;
  const [rows, setRows] = createSignal<Departure[]>([]);
  const [work, setWork] = createSignal<LocalWork[]>();
  const [failed, setFailed] = createSignal(false);
  const [pick, setPick] = createSignal<Departure>();
  const trip = () => props.trip;
  const job = () => trip().job;
  const here = () => trip().from === job().to;
  const date = (seconds: number) => new Date(unixMsFromJd(trip().epoch) + seconds * 1000);
  const when = (seconds: number) => calendar.format(date(seconds)).replace(',', '');
  const stamp = (seconds: number) => dated.format(date(seconds)).replace(',', '');
  const selected = createMemo(() => {
    const saved = trip().preferred;
    const previous = saved && rows().find(row => row.at === saved.at && row.drive === saved.drive);
    return pick() ?? previous ?? rows().find(row => 'quote' in row) ?? rows()[0];
  });
  const quote = createMemo(() => {
    const row = selected();
    return row && 'quote' in row ? row.quote : undefined;
  });
  const error = createMemo(() => {
    const row = selected();
    return row && 'error' in row ? row.error : undefined;
  });
  const best = createMemo(() => bestWindows(rows()));
  const done = () => rows().length === trip().checks.length;
  const time = createMemo(() => shoreTime(trip(), selected(), work() ?? []));
  const dismiss = () => dialog.close();
  createEffect(() => quote()?.course, course => props.deck.previewRoute(chart, course));
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, dismiss);
    let worker: Worker | undefined;
    if (!here()) {
      try {
        worker = new Worker(new URL('../../lib/uncharted/job-route.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }: MessageEvent<RouteUpdate>) => {
          if ('row' in data) setRows(prev => [...prev, data.row]);
          else {
            setWork(data.work);
            worker?.terminate();
          }
        };
        worker.onerror = () => setFailed(true);
        worker.postMessage(trip());
      } catch {
        setFailed(true);
      }
    }
    return () => {
      worker?.terminate();
      dialog.close();
      release();
    };
  });

  function select(row: Departure) {
    props.remember(row.at === trip().ready ? undefined : { id: job().id, at: row.at, drive: row.drive });
    setPick(row);
    details.scrollTop = 0;
    details.focus({ preventScroll: true });
  }
  return (
    <dialog ref={dialog} class="uc-trip-preview" aria-label="Navigation · Route preview" onClose={() => props.onClose()}>
      <div class="uc-route-bar">
        <button onClick={dismiss}><Glyph name="left" size={18} /> Back</button>
        <div><small>Navigation · Preview only</small><strong>{job().title}</strong></div>
        <Destination mark={destination(job().to)!} />
      </div>
      <div class="uc-route-map">
        <div class="uc-route-ends">
          <span>{towns[trip().from].name}</span><Glyph name="right" /><span>{towns[job().to].name}</span>
        </div>
        <canvas ref={chart} role="img" aria-label={towns[trip().from].name + ' to ' + towns[job().to].name + ' at ' + towns[job().to].worldName} />
        <Show when={!quote()}>
          <p role="status">{here() ? 'Already in destination orbit' : failed() ? 'Planner unavailable' :
            selected() ? 'No course for this departure' : 'Plotting the transfer…'}</p>
        </Show>
        <Show when={quote()}>{q =>
          <div class="uc-route-totals" aria-live="polite">
            <span>Flight<b>{span(q().flight)}</b></span>
            <span>Fuel<b>{fuel(q().course.fuelUsed)}</b></span>
            <span>Costs<b>{cr(q().cost)}</b></span>
            <span>Est. net<b data-warn={q().net < 0}>{cr(q().net)}</b></span>
          </div>
        }</Show>
      </div>
      <section ref={details} class="uc-route-panel" tabindex="-1" aria-label="Selected departure">
        <div class="uc-route-heading">
          <h3>{here() ? 'At destination' : trip().local ? 'Direct transfer' : 'Selected departure'}</h3>
          <small>Now · {when(trip().game.at)} UTC</small>
        </div>
        <Show when={quote()}>{q => <>
          <div class="uc-route-times">
            <span>Depart · {q().course.drive} g<b>{stamp(q().course.departure)}</b></span>
            <span>Arrive<b data-warn={!!q().late}>{stamp(q().course.arrival)}</b></span>
          </div>
          <Show when={q().blocked}>{reason => <p data-warn>Infeasible · {reason()}</p>}</Show>
          <For each={q().risks}>{title => <p data-warn>{title} will run late unless delivered before this trip.</p>}</For>
          <Show when={q().late}><p data-warn>{trip().signed ? 'Job in hand' : 'If signed now'} · {span(q().course.arrival - trip().deadline)} late. Pay falls to {cr(q().pay)}.</p></Show>
        </>}</Show>
        <div class="uc-route-due">Deadline {trip().signed ? '' : 'if signed now'}<b>{stamp(trip().deadline)}</b></div>
        <Show when={trip().missed && !pick()}><p data-warn>The previous window is no longer reachable after loading. Choose a new departure.</p></Show>
        <Show when={job().recipient}><p data-warn>Station arrival only. Allow extra time to reach and dock with the receiving ship.</p></Show>
        <Show when={trip().rotation && (quote()?.course.departure ?? trip().ready) >= trip().rotation!}>
          <p data-warn>Unsigned posting · This job may rotate away on {when(trip().rotation!)}.</p>
        </Show>
        <Show when={quote()}>{q => <>
          <div class="uc-route-bill">
            <span><Icon name="fuel" /> Fuel<b>{cr(q().fuel)}</b></span>
            <span><Icon name="crew" /> Wages<b>{cr(q().wages)}</b></span>
            <span><Icon name="provisions" /> Provisions<b>{cr(q().provisions)}</b></span>
            <span><Icon name="clock" /> Waiting<b>{cr(q().waiting)}</b></span>
          </div>
          <p>Pay {cr(q().pay)} before tips{job().advance ? ' including advance' : ''}. {q().topUp > 0 ? 'Add ' + fuel(q().topUp) + ' before launch.' : 'Enough fuel aboard.'}</p>
          <p>
            {trip().loading ? span(trip().loading) + ' to load' : 'Aboard'}
            {trip().occupied > trip().game.at && ' · Current work ' + span(trip().occupied - trip().game.at)}
            {q().course.departure > selected().at && ' · ' + span(q().course.departure - selected().at) + ' in orbit'}
            {q().wait > trip().loading && ' · Total wait ' + span(q().wait)}
          </p>
          <Show when={!q().late && !q().blocked}>
            <p>{span(trip().deadline - q().course.arrival)} before deadline{!trip().local && !time().usable ? ' · No time for local work' : ''}</p>
          </Show>
        </>}</Show>
        <Show when={error()}>{reason => <p data-warn>{reason()}</p>}</Show>
        <Show when={failed()}><p data-warn>Search interrupted. Reopen the preview to try again.</p></Show>
        <Show when={!here() && !trip().local}>
          <Show when={quote() && !quote()!.late && !quote()!.blocked && time().usable > 0}>
            <div class="uc-route-work">
              <h3>{span(time().usable)} for local work</h3>
              <p>Back by {when(selected().at - trip().loading - SAFETY)} · {span(SAFETY)} safety margin. Loading and current work are reserved.</p>
              <p>Free after reservations · {trip().free.pods} pods · {trip().free.cabins} cabins · {trip().free.slots} job slots</p>
              <For each={time().work} fallback={<p>{work() ? 'No local runs fit.' : 'Checking local runs…'}</p>}>{item =>
                <div>
                  <span>{item.title}<b>{cr(item.pay)} {item.shuttle ? 'net' : 'pay'}</b></span>
                  <small>{item.shuttle ? item.shuttle + ' · ' + item.route + ' · ' + span(item.out) + ' round trip'
                    : item.route + ' · ' + span(item.out) + ' out + ' + span(item.back) + ' back · ' +
                      span(time().usable - item.back) + ' before return'}</small>
                </div>
              }</For>
            </div>
          </Show>
          <div class="uc-route-heading"><h3>Departure windows</h3><small>{rows().length} / {trip().checks.length}</small></div>
          <p role="status">{failed() ? 'Only completed checks are shown.' : !done() ? 'Comparing dates and drive settings…' : best().earliest
            ? compare(best().earliest, best().cheapest) : 'No feasible on-time window among these departures.'}</p>
          <div class="uc-route-list">
            <For each={rows()}>{row =>
              <button aria-pressed={selected() === row ? 'true' : 'false'} onClick={() => select(row)}>
                <span>
                  <b>{row.at === trip().ready ? 'Leave now' : when('quote' in row ? row.quote.course.departure : row.at)} · {row.drive} g</b>
                  <Show when={'quote' in row && row.quote}>{q => <>
                    <Show when={done() && q() === best().earliest}><em>Earliest</em></Show>
                    <Show when={done() && q() === best().cheapest}><em>Cheapest</em></Show>
                    <Show when={q().late}><em data-warn>{q().late}d late</em></Show>
                    <Show when={q().blocked}><em data-warn>Infeasible</em></Show>
                  </>}</Show>
                </span>
                <Show when={'quote' in row && row.quote} fallback={<small data-warn>No course</small>}>{q => <>
                  <span>Arrive {when(q().course.arrival)} · {span(q().flight)}<b data-warn={q().net < 0}>{cr(q().net)} net</b></span>
                  <small>{fuel(q().course.fuelUsed)} · Wages {q().wages} · Provisions {q().provisions} · Wait {cr(q().waiting)}</small>
                </>}</Show>
              </button>
            }</For>
          </div>
        </Show>
      </section>
    </dialog>
  );
}
