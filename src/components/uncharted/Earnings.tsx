import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { callers, captainOf } from '~/lib/uncharted/captains';
import { freePods, goodsNames, ownPods, quoteBuy, quoteSell } from '~/lib/uncharted/goods';
import { board, jobHold, settlement, suggestedJob } from '~/lib/uncharted/jobs';
import { portStop } from '~/lib/uncharted/port-clock';
import { shuttleTrust } from '~/lib/uncharted/reputation';
import { tradeQuote } from '~/lib/uncharted/shipboard';
import { launchShuttle, localRuns, runHold, shuttleHold, type ShuttleAssignment } from '~/lib/uncharted/shuttle';
import { clientOf } from '~/lib/uncharted/orbit-work';
import { pilotName, roster, runsOf } from '~/lib/uncharted/shuttle-roster';
import { manifestOf, shuttleFlight } from '~/lib/uncharted/shuttle-flight';
import { towns } from '~/lib/uncharted/towns';
import { cr, dayOf, daysOf, type Game, type PlaceId, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { left } from '~/lib/uncharted/readings';

interface Frame {
  deck: DeckFrame;
  ui: Ui;
}

export function localShip(deck: DeckFrame) {
  const passage = deck.status().passage;
  if (passage?.state === 'keeping' && passage.to === deck.session().company?.to) return captainOf(passage.to);
}

/** At a berth or beside a ship, and while she waits there for her burn. */
export function canLaunch(deck: DeckFrame) {
  const status = deck.status();
  return !deck.preview() && !status.freeFlight && (status.phase === 'parked' || status.phase === 'arrived' || status.phase === 'waiting');
}

export function ShuttleReceipts(props: Frame) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  return (
    <Show when={game().shuttle?.day === dayOf(now())}>
      <For each={game().shuttle?.receipts}>{(line) => <div class="uc-receipt" role="status">{line}</div>}</For>
    </Show>
  );
}

export function ShuttleReturn(props: Frame & { local?: boolean }) {
  const { game, now, passTime } = usePlay(() => props.deck, () => props.ui);
  const next = createMemo(() => game().inPort ? portStop(game()) : undefined);
  const waitLabel = (until: number) => {
    const stop = next();
    return stop?.label === 'Convoy leaves' ? 'Miss convoy' : 'Skip ahead · ' + left((stop?.until ?? until) - now());
  };
  return (
    <For each={runsOf(game())}>
      {(trip) => (
        <article class="uc-return" data-cradle={trip.cradle}>
          <div class="uc-work-title">
            <Icon name="wren" size={22} />
            <b>{game().craft[trip.cradle].name}</b>
            <span>{pilotName(game(), trip.pilot)}</span>
          </div>
          <strong>{trip.route}</strong>
          <Show when={clientOf(manifestOf(trip).captain)}>
            {(client) => <span class="uc-flight-client">{client().name} · {trip.manifest?.parts && trip.manifest.part! < trip.manifest.parts
              ? 'flight ' + trip.manifest.part + ' of ' + trip.manifest.parts : '+' + shuttleTrust + ' trust on return'}</span>}
          </Show>
          <span>{trip.load} · {cr(trip.gross)} pay − {cr(trip.fuel)} fuel</span>
          <progress aria-label="Round trip" value={now() - trip.since} max={trip.until - trip.since} />
          <div class="uc-flight-stage">
            <span>{shuttleFlight(trip, now()).label}</span>
            <b>+{cr(trip.gross - trip.fuel)}</b>
          </div>
          <div class="uc-flight-actions">
            <button class="uc-go" onClick={() => props.ui.watch(trip.cradle)}>
              <Icon name="wren" size={18} />{props.local ? 'Watch' : 'Focus'} {game().craft[trip.cradle].name}
            </button>
            <button class="uc-go" data-quiet onClick={() => passTime(trip.until - now())}>
              <Icon name="clock" size={17} />{waitLabel(trip.until)}
            </button>
          </div>
        </article>
      )}
    </For>
  );
}

/** The station board and Earn use the same live quote and launch check.
 * The caller chooses where to show the flight after a successful launch. */
export function useShuttleDesk(props: Frame) {
  const { game, act, last, now, skipAhead, passTime } = usePlay(() => props.deck, () => props.ui);
  const captain = createMemo(() => localShip(props.deck));
  const ready = createMemo(() => roster(game()));
  const [picked, setPicked] = createSignal<ShuttleAssignment>();
  // Pin both choices as soon as the player makes a selection. A faster
  // pilot coming home while the player reads a quote mustn't replace it.
  const choice = createMemo<ShuttleAssignment>(() => {
    const pool = ready();
    const pick = picked();
    return {
      cradle: pick?.cradle !== undefined && pool.freeCradles.includes(pick.cradle) ? pick.cradle : undefined,
      pilot: pick && pool.freePilots.some((p) => p?.id === pick.pilot) ? pick.pilot : pool.pilot?.id,
      ashore: props.ui.ashore(),
    };
  });
  /** The shuttle a run goes out in: the one the captain chose, or whichever suits it. */
  const craft = (run: { cradle: number }) => game().craft[run.cradle]?.name ?? 'shuttle';
  const blocked = (run: Parameters<typeof runHold>[1]) => runHold(game(), run, choice());
  const runs = createMemo(() => localRuns(game(), captain(), choice()));
  const [error, setError] = createSignal('');
  const launch = (id: string) => {
    if (!canLaunch(props.deck)) return;
    const ship = localShip(props.deck);
    const at = now();
    const assignment = choice();
    const cradle = runs().find((run) => run.id === id)?.cradle;
    let next: Game | undefined;
    act((g) => {
      const result = launchShuttle(g, id, at, ship, assignment);
      if ('game' in result) next = result.game;
      return result;
    }, true);
    if (!next) { setError(last()); return; }
    setError('');
    setPicked(undefined);
    return { ashore: assignment.ashore, cradle, next };
  };
  const hold = () => shuttleHold(game(), choice());
  const available = () => canLaunch(props.deck) && !!(game().call || captain());
  return { game, now, ready, choice, setPicked, craft, blocked, runs, launch, hold, available, error, skipAhead, passTime };
}

export function ShuttleAssignmentFields(props: { desk: ReturnType<typeof useShuttleDesk> }) {
  return (
    <div class="uc-assign">
      <label>Shuttle
        <select aria-label="Shuttle" value={String(props.desk.choice().cradle ?? '')}
          onChange={(e) => props.desk.setPicked({ ...props.desk.choice(), cradle: e.currentTarget.value ? Number(e.currentTarget.value) : undefined })}>
          <option value="">Best fit</option>
          <For each={props.desk.ready().freeCradles}>{(index) => (
            <option value={String(index)}>{props.desk.game().craft[index].name}</option>
          )}</For>
        </select>
      </label>
      <label>Pilot
        <select aria-label="Pilot" value={props.desk.choice().pilot ?? ''}
          onChange={(e) => props.desk.setPicked({ ...props.desk.choice(), pilot: e.currentTarget.value || undefined })}>
          <For each={props.desk.ready().freePilots}>{(pilot) => (
            <option value={pilot?.id ?? ''}>{pilotName(props.desk.game(), pilot?.id)}</option>
          )}</For>
        </select>
      </label>
    </div>
  );
}

/** What is in the air and what came home today, at the shore desk. */
export function ShuttleActivity(props: Frame) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const active = () => runsOf(game());
  return (
    <section class="uc-work" aria-label="Orbital shuttle">
      <div class="uc-work-title">
        <Icon name="wren" size={23} /><b>Shuttle fleet</b>
        <span>{active().length ? '+' + cr(active().reduce((sum, trip) => sum + trip.gross - trip.fuel, 0)) + ' after fuel' : 'Today’s returns'}</span>
      </div>
      <Show when={!active().length && !(game().shuttle?.day === dayOf(now()) && game().shuttle?.receipts.length)}>
        <div class="uc-no-flights">
          <Icon name="wren" size={34} />
          <strong>No shuttles in flight</strong>
          <p>Send a shuttle from Dispatch to follow the flight and see its payment here.</p>
        </div>
      </Show>
      <ShuttleReturn deck={props.deck} ui={props.ui} />
      <ShuttleReceipts deck={props.deck} ui={props.ui} />
    </section>
  );
}

/** Only quote our own pods. When the hold is empty, compare the exchange
 * with open ship orders in this orbit using today's one-pod prices. */
function marketTip(game: Game, town: TownId) {
  const port = towns[town];
  const sales = port.wants.flatMap((goods) => {
    const pods = ownPods(game, goods);
    return pods ? [{ goods, pods, price: quoteSell(game, town, goods, pods)! }] : [];
  });
  const sale = sales.sort((a, b) => b.price - a.price)[0];
  if (sale) return 'Sell ' + sale.pods + (sale.pods === 1 ? ' pod' : ' pods') + ' of ' + goodsNames[sale.goods].toLowerCase() + ' here for ' + cr(sale.price) + '.';
  if (!freePods(game)) return 'Your hold is full. Deliver a job or sell your own cargo to make space.';
  const deals = port.sells.flatMap((goods) => {
    const cost = quoteBuy(game, town, goods, 1)!;
    return callers.filter((c) => c.ship.id === port.world).flatMap((c) => {
      const q = tradeQuote(game, c, goods);
      return q && !q.buy && q.left && q.price > cost && game.purse >= cost
        ? [{ goods, cost, bid: q.price, ship: c.ship.name }] : [];
    });
  });
  const deal = deals.sort((a, b) => b.bid - b.cost - (a.bid - a.cost))[0];
  if (!deal) return 'Buy local goods and sell where they’re scarce. Check bids under Ships in orbit before buying.';
  return 'Buy ' + goodsNames[deal.goods].toLowerCase() + ' here at ' + cr(deal.cost) + '. Hard dock with ' + deal.ship +
    ' to sell at ' + cr(deal.bid) + '. That’s ' + cr(deal.bid - deal.cost) + ' per pod before flight costs.';
}

export function PortWork(props: Frame & { town: TownId; ashore: (place: PlaceId) => void }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  const due = createMemo(() => game().jobs.find((j) => j.loaded && j.to === props.town));
  const postings = createMemo(() => board(game(), props.town, fuel()));
  const offer = createMemo(() => suggestedJob(game(), postings()));
  const trade = createMemo(() => marketTip(game(), props.town));
  return (
    <>
      <h3>At {towns[props.town].name}</h3>
      <button class="uc-next" onClick={() => {
        props.ui.setPosting(due() ? undefined : offer()?.job.id);
        props.ashore('jobs');
      }}>
        <small>Job board ›</small>
        <Show when={due()} fallback={
          <Show when={offer()} fallback={
            <>
              <b>No suitable posting right now</b>
              <span>{postings().length ? jobHold(game(), postings()[0]) : 'Check again after the next supply run.'} Try a local shuttle run or ask a captain for work.</span>
            </>
          }>
            {(best) => (
              <>
                <b>{best().job.title} · {cr(best().quote.pay)}</b>
                <span>Load here and deliver to {towns[best().job.to].name} in {daysOf(best().job.days)}.</span>
                <span>{best().job.advance ? cr(best().job.advance!) + ' paid up front. ' : ''}
                  {best().quote.leaves > 0
                    ? 'About ' + cr(best().quote.leaves) + ' after fuel, wages and stores, before docking fees.'
                    : 'Carried alone, this leaves a shortfall of ' + cr(-best().quote.leaves) + ' before docking fees. Share the crossing with another job.'}
                </span>
              </>
            )}
          </Show>
        }>
          {(job) => <b>Hand over {job().title} for {cr(settlement(game(), job()).total)}</b>}
        </Show>
      </button>
      <button class="uc-next" onClick={() => props.ashore('exchange')}>
        <small>Exchange ›</small>
        <b>Trade your own cargo</b>
        <span>{trade()}</span>
      </button>
    </>
  );
}
