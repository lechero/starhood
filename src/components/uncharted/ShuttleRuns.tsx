import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { unixMsFromJd } from '~/lib/astro/time';
import { captainOf } from '~/lib/uncharted/captains';
import { wagesPerDay } from '~/lib/uncharted/crew';
import { pipPortrait } from '~/lib/uncharted/faces';
import { hoursLeft } from '~/lib/uncharted/game';
import { nextRush, type Client } from '~/lib/uncharted/orbit-work';
import { portStop, portTime, remaining } from '~/lib/uncharted/port-clock';
import { freightOf } from '~/lib/uncharted/port-kit';
import { homePort } from '~/lib/uncharted/shipboard';
import { localRuns, type Run } from '~/lib/uncharted/shuttle';
import { isShuttle } from '~/lib/uncharted/ship';
import { many } from '~/lib/uncharted/ship-desks';
import { bestPlan, bookBest, bookRun, fits, flightPlan, giveBack, missSay, netOf, planFor, runsIn, type Ahead } from '~/lib/uncharted/shuttle-plan';
import { BURN_MARGIN, pilotName, runsOf } from '~/lib/uncharted/shuttle-roster';
import { townOn, towns } from '~/lib/uncharted/towns';
import { cr, DAY, did, HOUR, type TownId } from '~/lib/uncharted/types';
import { townAt, visitorOf } from '~/lib/uncharted/visitors';
import { captainPicture } from './captain-art';
import { stationPicture } from './course';
import { canLaunch, localShip, ShuttleAssignmentFields, ShuttleReceipts, ShuttleReturn, useShuttleDesk } from './Earnings';
import { Icon } from './icons';
import { localWindow } from './job-board';
import { usePlay, type Ui } from './play';
import './local-jobs.css';
import './shuttle-runs.css';

interface Props { deck: DeckFrame; ui: Ui }

/** One course among others: from where to where. */
const courseKey = (course: { origin: string; target: string; passage?: { to: string } | undefined }) => course.origin + ' ' + (course.passage?.to ?? course.target);

/** Where there is shuttle work: where she is now, and where her course leads. */
export function useOutlook(props: Props & { laid?: boolean }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const captain = createMemo(() => localShip(props.deck));
  const here = createMemo((): TownId | undefined => canLaunch(props.deck) ? game().call?.town ?? (captain() && homePort(captain()!)) : undefined);
  /** A course that is laid or flown, and not over. */
  const course = createMemo(() => {
    const { course, phase } = props.deck.status();
    return course && !props.deck.preview() && phase !== 'arrived' && course.arrival > now() ? course : undefined;
  });
  /** The last course the captain had on the table. The chart always has a target of its own, and that is nobody's plan. */
  const shown = createMemo((last?: string): string | undefined =>
    props.deck.status().planning && course() && (props.deck.sheet() === 'course' || props.ui.charting()) ? courseKey(course()!) : last);
  const laid = createMemo(() => props.deck.status().planning && !!course() && (props.laid || shown() === courseKey(course()!)));
  /** The second of the burn: one she waits for, or one that is only laid. */
  const burn = createMemo(() => game().leaves ?? (laid() && course() && course()!.departure > now() ? course()!.departure : undefined));
  const ahead = createMemo((): Ahead | undefined => {
    const leg = course();
    if (!leg || (props.deck.status().planning && !laid())) return;
    const to = leg.passage?.to;
    const ship = captainOf(to);
    if (ship) return { town: homePort(ship), at: leg.arrival, alongside: ship.to };
    const town = to?.startsWith('station/') ? townAt(to) : leg.passage ? undefined : townOn(leg.target)?.id;
    return town && town !== here() ? { town, at: leg.arrival } : undefined;
  });
  /** A rush call here that nobody has answered, for as long as we have a boat to send. */
  const rush = createMemo(() => here() && game().craft.some((craft) => isShuttle(craft.kind) && !craft.away)
    ? localRuns(game(), captain()).find((run) => run.lift?.rush !== undefined) : undefined);
  return { game, now, captain, here, burn, ahead, laid, rush };
}

/** Where she will be next: beside a ship, or in port. */
export const aheadName = (ahead: Ahead) => captainOf(ahead.alongside)?.ship.name ?? towns[ahead.town].name;

/** Who asks: a captain in orbit, one at a berth, or the station itself. */
export function ClientPicture(props: { client: Client }) {
  const src = () => {
    const { key, kind } = props.client;
    return kind === 'captain' ? captainOf(key)!.portrait : kind === 'visitor' ? captainPicture(visitorOf(key)!) : stationPicture(key);
  };
  return <img alt="" data-kind={props.client.kind} src={src()} />;
}
const kinds: Record<Client['kind'], string> = { captain: 'Captain', visitor: 'Docked captain', station: 'Station' };

/** `linked`: it goes on from the one before it. `onward`: the next one goes on from it. */
interface Bar { from: number; until: number; flying: boolean; label: string; linked?: boolean; onward?: boolean }
/** One boat a row: what is in the air, what is booked behind it, and the burn. */
function Lanes(props: { rows: { name: string; bars: Bar[] }[]; from: number; burn?: number; ahead: boolean }) {
  const end = createMemo(() => Math.max(props.from + 2 * HOUR, props.burn ?? 0, ...props.rows.flatMap((row) => row.bars.map((bar) => bar.until))) + 0.03 * HOUR);
  const at = (second: number) => 100 * Math.max(0, Math.min(1, (second - props.from) / (end() - props.from))) + '%';
  const ticks = createMemo(() => {
    const hours = (end() - props.from) / HOUR;
    const step = [0.5, 1, 2, 3, 6, 12, 24, 48, 96].find((h) => hours / h <= 6) ?? 240;
    // The word at the start needs the room of a whole mark.
    return Array.from({ length: Math.floor(hours / step) + 1 }, (_, n) => n * step).filter((h) => !h || (h / hours > (props.ahead ? 0.24 : 0.16) && h / hours < 0.96 && !(props.burn && Math.abs(props.from + h * HOUR - props.burn) < 0.1 * hours * HOUR)));
  });
  return (
    <div class="uc-lanes" aria-hidden="true">
      <div class="uc-lane-marks">
        <For each={ticks()}>{(h) => <span style={{ left: at(props.from + h * HOUR) }}>{h ? '+' + (h >= 48 ? h / 24 + ' d' : h + ' h') : props.ahead ? 'Arrival' : 'Now'}</span>}</For>
      </div>
      <For each={props.rows} keyed={false}>{(row) => (
        <div class="uc-lane">
          <b>{row().name}</b>
          <div>
            <For each={row().bars} keyed={false}>{(bar) => (
              <i data-flying={bar().flying} data-linked={bar().linked} data-onward={bar().onward} style={{ left: at(bar().from), width: `calc(${at(bar().until)} - ${at(bar().from)})` }}><Show when={!bar().flying} fallback={<Icon name="wren" size={14} />}><span>{bar().label}</span></Show></i>
            )}</For>
          </div>
        </div>
      )}</For>
      <Show when={props.burn}>{(burn) => <div class="uc-lane-burn"><i style={{ left: at(burn()) }}><Glyph name="rocket" size={13} /></i></div>}</Show>
    </div>
  );
}

/** The posting of one run, the same wherever it is read. */
function RunCard(props: { run: Run; pick: boolean; note: string; link?: string; late?: boolean; off?: string; label: string; go: () => void }) {
  const load = () => props.run.heads ? props.run.heads + (props.run.heads === 1 ? ' passenger' : ' passengers')
    : 'Freight · ' + props.run.cargo!.pods + (props.run.cargo!.pods === 1 ? ' pod' : ' pods');
  const part = () => props.run.lift && props.run.lift.flights > 1
    ? 'Flight ' + (props.run.lift.flights - props.run.left + 1) + ' of ' + props.run.lift.flights : undefined;
  return (
    <article class="uc-office-card uc-local-run" data-fare={!!props.run.heads} data-pick={props.pick} data-lift={!!props.run.lift} data-rush={props.run.lift?.rush !== undefined}>
      <header>
        <ClientPicture client={props.run.client} />
        <div>
          <small>{kinds[props.run.client.kind]}</small>
          <strong>{props.run.client.name}</strong>
          <span><Icon name="reputation" size={14} />{props.run.gain ? '+' + props.run.gain + ' trust' : 'Trust on the last flight'}</span>
          <Show when={props.run.regular}>{(known) => <em title={known().name + ': pays ' + known().rate + '% more'}>{known().name} · +{known().rate}%</em>}</Show>
        </div>
        <div class="uc-local-net"><b>+{cr(props.run.net)}</b><span>after fuel</span></div>
      </header>
      <div class="uc-local-load">
        <img alt="" src={freightOf(props.run.cargo?.goods ?? 'luggage').small} />
        <div>
          <small>{load()}</small>
          <strong>{props.run.load}</strong>
        </div>
        <Show when={part()}><em>{part()}</em></Show>
      </div>
      <div class="uc-local-route"><Icon name="docking" size={16} />{props.run.route}</div>
      <Show when={props.run.lift}>{(lift) => <p class="uc-local-why"><b>{lift().lack}</b>{lift().why}</p>}</Show>
      <p class="uc-local-when" data-late={props.late}>
        <Show when={props.link} fallback={remaining(props.run.seconds) + ' round trip · '}>{(link) => <><b class="uc-link"><Glyph name="route" size={14} />{link()}</b> </>}</Show>{props.note}</p>
      <button disabled={!!props.off} onClick={() => props.go()}
        aria-label={props.off ?? props.label + ' for ' + props.run.load + ' · ' + props.run.route + ' · +' + cr(props.run.net) + ' after fuel'}>
        <Show when={!props.off} fallback={props.off}><Icon name="wren" size={19} />{props.label}</Show>
      </button>
    </article>
  );
}

/** Every run in reach, what is booked and what is in the air. The same on the ship, at the shore desk and on the job board. */
export function ShuttleRuns(props: Props & { /** The course has been on the table. Her own pages remember it. */ laid?: boolean; pick?: string; sent?: (cradle: number, ashore: boolean) => void }) {
  const desk = useShuttleDesk(props);
  const view = useOutlook(props);
  const { act } = usePlay(() => props.deck, () => props.ui);
  const { game, now, ready } = desk;
  // The board ahead is asked for by the course sheet, or is the only one there is.
  const side = createMemo(() => view.ahead() && (!view.here() || props.ui.bound()) ? view.ahead() : undefined);
  const town = createMemo(() => side()?.town ?? view.here());
  const burn = () => side() ? undefined : view.burn();
  /** She has committed to the burn and waits for it. Until then it can still be moved. */
  const firm = () => game().leaves !== undefined;
  const runs = createMemo(() => !town() ? [] : side() ? runsIn(game(), side()) : desk.runs());
  const booked = createMemo(() => planFor(game(), town()));
  const plan = createMemo(() => flightPlan(side() ? { ...game(), at: side()!.at, busy: undefined, leaves: undefined, shuttle: undefined } : game(), booked(), side()?.at ?? game().at, burn()));
  const from = () => side()?.at ?? now();
  const active = createMemo(() => runsOf(game()));
  /** The booked runs as they will be flown. */
  const queue = createMemo(() => [...plan().flights.toSorted((a, b) => a.since - b.since).map((flight) => flight.run), ...plan().misses.map((miss) => miss.run)]);
  const best = createMemo(() => bestPlan(game(), side(), view.captain(), burn()));
  const utc = () => unixMsFromJd(props.deck.status().jd) / 1000;
  const clock = (second: number) => portTime(utc() + second - now(), 'minutes').label;
  /** When something leaves: by the clock here, and from her arrival there. */
  const moment = (second: number) => side() ? (second - side()!.at < 60 ? 'on arrival' : hoursLeft(second - side()!.at) + ' after arrival') : second - now() < 60 ? 'now' : 'at ' + clock(second);
  const rows = createMemo(() => game().craft.flatMap((craft, cradle) => {
    const flights = plan().flights.filter((f) => f.cradle === cradle);
    const bars: Bar[] = [
      ...(side() ? [] : active().filter((run) => run.cradle === cradle).map((run) => {
        const next = flights.find((f) => f.linked && f.since < run.until);
        return { from: run.since, until: next?.since ?? run.until, flying: true, label: run.load, onward: !!next };
      })),
      ...flights.map((f) => ({ from: f.since, until: f.until, flying: false, label: String(queue().indexOf(f.run) + 1), linked: !!f.linked, onward: !!f.onward })),
    ];
    return (craft.kind === 'wren' || craft.kind === 'lark') && !craft.away ? [{ name: craft.name, bars }] : [];
  }));
  const drawn = () => !!booked().length || (!side() && !!active().length) || !!burn();
  const lastHome = () => Math.max(0, ...(side() ? [] : active().map((run) => run.until)), ...plan().flights.map((f) => f.until));
  /** Runs in the air here, and booked. */
  const taken = () => booked().length + (side() ? 0 : active().length);
  const sum = () => booked().reduce((n, run) => n + netOf(run), 0) + (side() ? 0 : active().reduce((n, run) => n + run.gross - run.fuel, 0));
  const title = () => side() ? aheadName(side()!) + ' in ' + hoursLeft(side()!.at - now())
    : burn() ? 'Burn in ' + hoursLeft(burn()! - now())
    : view.captain() ? 'Beside ' + view.captain()!.ship.name : 'In port at ' + towns[town()!].name;
  const note = () => side() ? 'Book ahead. The shuttles leave as soon as we are there.'
    : burn() ? (lastHome() ? 'All boats home at ' + clock(lastHome()) + ', ' + (lastHome() + BURN_MARGIN <= burn()! ? hoursLeft(burn()! - lastHome()) + ' before the burn.' : 'too late for the burn.')
      : firm() ? 'What is home a quarter of an hour before it can still fly.' : 'A run fits if its boat is home a quarter of an hour before.')
    : lastHome() ? 'All boats home at ' + clock(lastHome()) + '.' : 'Clients supply the load. We supply the boat.';

  const offer = (run: Run) => {
    const here = side(), { flight, miss, sooner } = fits(game(), run, here);
    const blocked = !here && desk.blocked(run);
    const home = flight?.until ?? 0;
    const late = !!burn() && home + BURN_MARGIN > burn()!;
    const free = !here && !desk.hold() && !blocked && run.cradle >= 0;
    const word = (at: number) => side() ? 'back ' + hoursLeft(at - here!.at) + ' after arrival' : 'back at ' + clock(at);
    const back = free ? now() + run.seconds : home;
    return {
      free,
      link: !free && !miss && sooner ? remaining(sooner) + ' saved' : undefined,
      note: !free && !miss && sooner ? (flight!.linked ? 'Loads where the boat unloads. ' : 'Ends where the next load waits. ') + word(back).replace('back', 'Back') + (late && !firm() ? ', after the burn' : '') : miss ? 'no boat is free in time' : late && !firm() ? word(back) + ', after the burn' : word(back),
      late: late || !!miss,
      off: miss === 'boat' ? blocked || missSay.boat : miss === 'burn' ? 'Too late for the burn' : miss ? missSay[miss] : !game().craft.some((c) => c.kind === 'wren' || c.kind === 'lark') ? desk.hold() : undefined,
      label: free ? 'Send ' + desk.craft(run) : 'Book · leaves ' + (flight ? moment(flight.since) : 'later'),
    };
  };
  let board!: HTMLElement;
  const top = () => board.closest('.uc-town-body, .uc-desk-scroll, .uc-scroll')?.scrollTo(0, 0);
  function go(run: Run) {
    // What the captain chose stands only for a boat that leaves now.
    if (offer(run).free) {
      const sent = desk.launch(run.id);
      if (!sent) return;
      top();
      // With a course on the table there is more to plan, and the clock stands still.
      if (sent.cradle !== undefined && !props.ui.charting()) props.sent?.(sent.cradle, !!sent.ashore);
      return;
    }
    const at = side(), beside = view.captain();
    act((g) => bookRun(g, run.id, at, beside));
  }
  const fill = () => {
    const at = side(), beside = view.captain(), before = burn();
    act((g) => bookBest(g, at, beside, before));
  };
  /** The first few say enough. The rest opens below them. */
  const [all, setAll] = createSignal(false);
  const short = () => booked().length > 4 && !all();
  const clear = () => {
    const runs = booked();
    act((g) => did(runs.reduce((left, run) => giveBack(left, left.plan!.indexOf(run)), g)), true);
    setAll(false);
  };
  const giveUp = (index: number) => {
    const run = queue()[index];
    act((g) => did(giveBack(g, g.plan!.indexOf(run))), true);
  };
  const selectable = () => !side() && !desk.hold() && (ready().freeCradles.length > 1 || ready().freePilots.length > 1);
  const convoy = createMemo(() => side() ? undefined : localWindow(game(), now(), utc(), Math.max(0, ...runs().map((run) => run.seconds))).convoy);
  /** The next work: tomorrow's board, or a call that comes in before that. */
  const refresh = () => Math.min(DAY - now() % DAY, (nextRush(game(), town()!, now()) ?? Infinity) - now());
  const canWait = () => !side() && !!game().call && (portStop(game())?.until ?? Infinity) > now() + refresh();
  const groups = createMemo(() => [
    { name: 'Rush call', list: runs().filter((run) => run.lift?.rush !== undefined) },
    { name: 'From the port', list: runs().filter((run) => !run.lift) },
    { name: 'Other ships and stations', list: runs().filter((run) => run.lift && run.lift.rush === undefined) },
  ].filter((group) => group.list.length));
  const picked = (run: Run) => props.pick === run.id || props.ui.aim() === run.slot;
  // Somebody pointed at one of the runs: it is in view when the board comes up.
  createEffect(() => runs().some(picked), (any) => {
    if (any) requestAnimationFrame(() => board.querySelector('.uc-local-run[data-pick]')?.scrollIntoView({ block: 'center' }));
  });

  return (
    <section ref={board} class="uc-local" aria-label="Local shuttle jobs">
      <Show when={props.ui.charting()}>
        <button class="uc-plan-back" onClick={() => { props.ui.setBoard(undefined); props.deck.change('course'); }}><Glyph name="left" size={17} />Back to the course</button>
      </Show>
      <Show when={view.here() && view.ahead()}>{(next) => (
        <nav class="uc-plan-sides" aria-label="Where the work is">
          <button aria-pressed={side() ? 'false' : 'true'} onClick={() => { props.ui.setBound(false); }}>
            <small>Here</small>{towns[view.here()!].name}
          </button>
          <button aria-pressed={side() ? 'true' : 'false'} onClick={() => { props.ui.setBound(true); }}>
            <small>In {hoursLeft(next().at - now())}</small>{aheadName(next())}
          </button>
        </nav>
      )}</Show>
      <Show when={town()} fallback={
        <div class="uc-local-empty"><Icon name="wren" size={24} /><strong>No local work out here</strong>
          <p>Lay a course to a port or a ship, and its shuttle runs can be booked on the way.</p></div>
      }>
        <header class="uc-plan-head" data-burn={!!burn()}>
          <div>
            <strong>{title()}</strong>
            <span data-late={!!burn() && !!lastHome() && lastHome() + BURN_MARGIN > burn()!}>{note()}</span>
          </div>
          <div>
            <Show when={taken()} fallback={<><strong>{ready().capacity}</strong><span>{ready().capacity === 1 ? 'boat with a pilot' : 'boats with a pilot'}</span></>}>
              <strong class="uc-plan-sum">+{cr(sum())}</strong><span>{[!side() && active().length ? active().length + ' flying' : '', booked().length ? booked().length + ' booked' : ''].filter(Boolean).join(' · ')}</span>
            </Show>
          </div>
          <Show when={drawn() && rows().length}><Lanes rows={rows()} from={from()} burn={burn()} ahead={!!side()} /></Show>
        </header>
        <Show when={booked().length}>
          <div class="uc-plan-booked">
            <ol aria-label="Booked runs">
              <For each={short() ? queue().slice(0, 3) : queue()}>{(run, i) => {
                const flight = createMemo(() => plan().flights.find((f) => f.run === run));
                const miss = () => plan().misses.find((m) => m.run === run)?.why;
                const crew = () => rows().length > 1 ? ' · ' + game().craft[flight()!.cradle].name + ', ' + pilotName(game(), flight()!.pilot) : '';
                return (
                  <li data-late={!!miss()}>
                    <i>{i() + 1}</i>
                    <div><b>{run.route}</b>
                      <small>{flight() ? run.load + (flight()!.linked ? ' · flies on ' : ' · leaves ') + moment(flight()!.since) + crew()
                        : miss() === 'burn' ? 'Not home before the burn. It goes back when we leave.' : missSay[miss() ?? 'late']}</small></div>
                    <span>+{cr(netOf(run))}</span>
                    <button aria-label={'Give back ' + run.route} title="Give it back" onClick={() => giveUp(i())}><Glyph name="close" size={15} /></button>
                  </li>
                );
              }}</For>
            </ol>
            <Show when={booked().length > 1}>
              <div class="uc-plan-more">
                <Show when={booked().length > 4}><button aria-expanded={all() ? 'true' : 'false'} onClick={() => setAll(!all())}>{all() ? 'Show fewer' : 'Show all ' + booked().length}</button></Show>
                <button onClick={clear}>Give all back</button>
              </div>
            </Show>
          </div>
        </Show>
        <Show when={best().length > 1 || (best().length && burn())}>
          <button class="uc-plan-fill" onClick={fill}>
            <img src={pipPortrait} alt="" width="40" height="40" />
            <span><b>{best().length > 1 ? 'Book the best ' + best().length : 'Send the best run'}</b><small>{burn() ? (best().length > 1 ? 'All of them home before the burn' : best()[0].route + ', home before the burn') : 'One after another, the best pay for the hour first'}</small></span>
            <strong>+{cr(best().reduce((n, run) => n + netOf(run), 0))}</strong>
          </button>
        </Show>
        <Show when={active().length && !side()}>
          <div class="uc-local-flights"><ShuttleReturn deck={props.deck} ui={props.ui} local /></div>
        </Show>
        <Show when={!side()}><ShuttleReceipts deck={props.deck} ui={props.ui} /></Show>
        <Show when={selectable()}><ShuttleAssignmentFields desk={desk} /></Show>
        <Show when={convoy()}>{(slot) =>
          <div class="uc-local-margin" data-late={slot().margin < 0}>
            <Icon name="convoy" size={18} />
            {slot().label} · {slot().margin === 0 ? 'Back just in time' : 'Back ' + remaining(Math.abs(slot().margin)) + (slot().margin < 0 ? ' late' : ' early')}
          </div>
        }</Show>
        <For each={groups()} keyed={(group) => group.name} fallback={
          <div class="uc-local-empty">
            <Icon name="paid" size={24} />
            <strong>{side() ? 'Every run there is ours' : 'All local runs claimed'}</strong>
            <Show when={!side()}>
              <p>New work comes in {remaining(refresh())}. Waiting costs about {cr(wagesPerDay(game()) * refresh() / DAY)} in wages. Delivery deadlines keep running.</p>
              <Show when={canWait()}><button onClick={() => desk.skipAhead(refresh())}>Skip ahead to new jobs</button></Show>
            </Show>
          </div>
        }>{(group) => (
          <>
            <h3 class="uc-local-group" data-rush={group().name === 'Rush call'}>{group().name}<small>{group().name === 'Rush call' ? 'Pays double · ' + remaining(group().list[0].by - now()) + ' left' : many(group().list.length, 'posting')}</small></h3>
            <div class="uc-local-list">
              <For each={group().list} keyed={(run) => run.slot}>{(run) => {
                const key = createMemo(() => offer(run()));
                return <RunCard run={run()} pick={picked(run())} note={key().note} link={key().link} late={key().late} off={key().off} label={key().label} go={() => go(run())} />;
              }}</For>
            </div>
          </>
        )}</For>
        <Show when={desk.error()}><p role="alert">{desk.error()}</p></Show>
        <p>Wages run at {cr(wagesPerDay(game()))} per day.{props.ui.ashore() ? ' The port launch can take you back aboard.' : ''}</p>
      </Show>
    </section>
  );
}
