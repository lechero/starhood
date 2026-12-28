import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { callers, captainOf } from '~/lib/uncharted/captains';
import { wagesPerDay } from '~/lib/uncharted/crew';
import { hoursLeft } from '~/lib/uncharted/game';
import { freePods, goodsNames, ownPods, quoteBuy, quoteSell } from '~/lib/uncharted/goods';
import { board, jobHold, settlement, suggestedJob } from '~/lib/uncharted/jobs';
import { freightOf } from '~/lib/uncharted/port-kit';
import { wren } from '~/lib/uncharted/ship';
import { tradeQuote } from '~/lib/uncharted/shipboard';
import { launchShuttle, shuttleHold, shuttleOffers } from '~/lib/uncharted/shuttle';
import { pilotName, roster, runsOf } from '~/lib/uncharted/shuttle-roster';
import { shuttleFlight } from '~/lib/uncharted/shuttle-flight';
import { towns } from '~/lib/uncharted/towns';
import { cr, DAY, dayOf, daysOf, type Game, type PlaceId, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { day, usePlay, type Ui } from './play';

interface Frame {
  deck: DeckFrame;
  ui: Ui;
}

function localShip(deck: DeckFrame) {
  const passage = deck.status().passage;
  if (passage?.state === 'keeping' && passage.to === deck.session().company?.to) return captainOf(passage.to);
}

function canLaunch(deck: DeckFrame) {
  const status = deck.status();
  return !deck.preview() && !status.freeFlight && (status.phase === 'parked' || status.phase === 'arrived');
}

export function ShuttleReceipts(props: Frame) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  return (
    <Show when={game().shuttle?.day === dayOf(now())}>
      <For each={game().shuttle?.receipts}>{(line) => <div class="uc-receipt" role="status">{line}</div>}</For>
    </Show>
  );
}

export function ShuttleReturn(props: Frame) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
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
          <span>{trip.load} · {cr(trip.gross)} pay − {cr(trip.fuel)} fuel</span>
          <progress aria-label="Round trip" value={now() - trip.since} max={trip.until - trip.since} />
          <div class="uc-flight-stage">
            <span>{shuttleFlight(trip, now()).label}</span>
            <b>+{cr(trip.gross - trip.fuel)}</b>
          </div>
          <div class="uc-flight-actions">
            <button class="uc-go" onClick={() => props.ui.watch(trip.cradle)}>
              Focus {game().craft[trip.cradle].name}
            </button>
            <button class="uc-go" data-quiet onClick={() => props.deck.wait(trip.until - now())}>
              Wait · {hoursLeft(trip.until - now())}
            </button>
          </div>
        </article>
      )}
    </For>
  );
}

export function ShuttleWork(props: Frame) {
  const { game, act, last, now } = usePlay(() => props.deck, () => props.ui);
  const captain = createMemo(() => localShip(props.deck));
  const runs = createMemo(() => shuttleOffers(game(), captain()));
  const ready = createMemo(() => roster(game()));
  const [error, setError] = createSignal('');
  const launch = (id: string) => {
    if (!canLaunch(props.deck)) return;
    const ship = localShip(props.deck);
    const at = now();
    const cradle = ready().cradle;
    const made = act((g) => launchShuttle(g, id, at, ship), true);
    if (made) props.ui.watch(cradle);
    setError(made ? '' : last());
  };
  const hold = () => shuttleHold(game());
  const tomorrow = () => DAY - (now() % DAY) + 1;
  return (
    <section class="uc-work" aria-label="Orbital shuttle">
      <div class="uc-work-title">
        <Icon name="wren" size={23} />
        <b>Shuttle fleet</b>
        <span>{runsOf(game()).length} / {ready().capacity} in flight</span>
      </div>
      <p>{ready().wrens} {ready().wrens === 1 ? 'Wren' : 'Wrens'} · Ship’s watch + {ready().pilots} {ready().pilots === 1 ? 'pilot' : 'pilots'}
        {ready().miners ? ' · ' + ready().miners + ' mining' : ''}</p>
      <Show when={!runsOf(game()).length && ready().pilots < 2}>
        <p>Each pilot can fly one more Wren. Hire at the bar in Shackleton or Occator.</p>
      </Show>
      <ShuttleReturn deck={props.deck} ui={props.ui} />
      <Show when={canLaunch(props.deck) && (game().call || captain())} fallback={
        <p>Berth at a port or fly alongside a local ship to pick up passengers and freight.</p>
      }>
        <Show when={hold()} fallback={
          <>
            <Show when={runs().length}>
              <p class="uc-dispatch">Ready · {game().craft[ready().cradle]?.name} · {pilotName(game(), ready().pilot?.id)}</p>
              <p>{wren.seats} seats · {wren.pods} pods · {cr(wagesPerDay(game()))} wages per day. Clients supply the load.</p>
            </Show>
            <For each={runs()} keyed={(run) => run.id} fallback={
              <>
                <p>No runs left here today. Check again on {day(now() + DAY)}.</p>
                <Show when={game().call}>
                  <p>Waiting adds about {cr(wagesPerDay(game()) * tomorrow() / DAY)} in wages. Job deadlines keep running.</p>
                  <button class="uc-go" data-quiet onClick={() => props.deck.wait(tomorrow())}>
                    Wait for new runs · {hoursLeft(tomorrow())}
                  </button>
                </Show>
              </>
            }>
              {(run) => (
                <article class="uc-run" data-run={run().kind}>
                  <div class="uc-manifest-line">
                    <img alt="" src={run().cargo ? freightOf(run().cargo!.goods).small : run().captain.portrait} />
                    <div>
                      <small>{run().heads ? 'Passengers · ' + run().heads + ' aboard' : 'Freight · ' + run().cargo!.pods + (run().cargo!.pods === 1 ? ' pod' : ' pods')}</small>
                      <b>{run().load}</b>
                    </div>
                  </div>
                  <strong>{run().route}</strong>
                  <p>{cr(run().gross)} pay − {cr(run().fuel)} shuttle fuel · {hoursLeft(run().seconds)}</p>
                  <button class="uc-go" onClick={() => launch(run().id)}>Send {game().craft[ready().cradle]?.name} <b>+{cr(run().net)}</b></button>
                </article>
              )}
            </For>
            <Show when={error()}><p role="alert">{error()}</p></Show>
          </>
        }>{(why) => <p>{why()}</p>}</Show>
      </Show>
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
                    ? 'About ' + cr(best().quote.leaves) + ' after fuel, wages and stores, before berth fees.'
                    : 'Carried alone, this leaves a shortfall of ' + cr(-best().quote.leaves) + ' before berth fees. Share the crossing with another job.'}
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
