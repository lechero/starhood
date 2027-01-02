import { For, Show, createEffect, createMemo, createSignal, flush } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { ROUND, ROUNDS_A_CALL } from '~/lib/uncharted/bar';
import { listing, priceOf, sellBack, sellBackValue } from '~/lib/uncharted/claims';
import { highportAdvice, type ShoreAdvice } from '~/lib/uncharted/highport';
import { debtAdvice, marsOffer, moonArrival, officeAdvice, phobosAdvice, phobosFreight, shackletonAdvice } from '~/lib/uncharted/shakedown';
import { ceresStep, occatorAdvice, phobosYardAdvice } from '~/lib/uncharted/belt-advice';
import { portStep } from '~/lib/uncharted/port-step';
import { PortFooter, ShipState } from './PortFooter';
import { castOffHold } from '~/lib/uncharted/game';
import { berthFee, crossingSupplies } from '~/lib/uncharted/harbour';
import { board, handOver, handOverAll, loadHours, settlement } from '~/lib/uncharted/jobs';
import { captainPays } from '~/lib/uncharted/fuel-market';
import { keepers, placeName, towns, type Town as TownData } from '~/lib/uncharted/towns';
import { HOUR, cr, type Deed as DeedOfClaim, type PlaceId, type TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { apart, greeting, placeLines } from '~/lib/uncharted/words';
import { repairQuote } from '~/lib/uncharted/yard';
import type { HandedBack } from '~/lib/uncharted/deed-paper';
import { LOUNGE, conversation, isStationDoor, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { guestsAt, relayHold, relayOf } from '~/lib/uncharted/lounge';
import { postings } from '~/lib/uncharted/joint';
import { officeName, ownerAt } from '~/lib/uncharted/owners';
import { procurement } from '~/lib/uncharted/procurement';
import { OfficeDoor, OwnerOffice } from './OwnerOffice';
import { exchangeNotice } from '~/lib/uncharted/street';
import { localRuns, shuttleHold } from '~/lib/uncharted/shuttle';
import { runsOf, shoreBoat } from '~/lib/uncharted/shuttle-roster';
import { painted } from '~/lib/uncharted/port-kit';
import { Street } from './Street';
import { Lounge, LoungeArt, LoungeDoor } from './Lounge';
import { StationHub, inPort } from './StationPods';
import { workWaiting } from './station-pods';
import { StationMap } from './StationMap';
import { StationRing } from './StationRing';
import { showPart } from './RingMenu';
import { openAt } from './company-open';
import { atPart, isDesk } from './ring-options';
import { Arrival, CounterArt, Portrait, Room } from './art';
import { ClaimsOffice } from './ClaimsOffice';
import { isMoonTown, letsGround, townFor } from '~/lib/uncharted/moon-office';
import { groundGreetings } from '~/lib/uncharted/moon-words';
import { GroundDoor } from './MoonParts';
import { Bar } from './Bar';
import { Exchange } from './Exchange';
import { Harbour } from './Harbour';
import { ConvoyOffice } from './ConvoyOffice';
import { JobBoard } from './JobBoard';
import { counterAction, type JobTab } from './job-board';
import { ShoreDispatch } from './ShoreDispatch';
import { Shipyard } from './Shipyard';
import { Icon } from './icons';
import { stepInside, usePlay, type Ui } from './play';
import { useBack } from './step-back';
import { left, span } from '~/lib/uncharted/readings';
import './port-panel.css';

// A town, the way a harbour town is in an old trading game: a picture of the
// port, a handful of doors, and behind each door one person and a few
// things to do. Every command shows its price before it is pressed.

export function Town(props: { deck: DeckFrame; ui: Ui; town: TownId; station?: StationScene }) {
  const { game, act, change, now, fuel, plot, passTime, watchLoad } = usePlay(() => props.deck, () => props.ui);
  const stepBack = useBack(() => props.deck, () => props.ui);
  const town = (): TownData => townFor(game(), props.town);
  const place = () => {
    const door = props.ui.place();
    if (door === 'lounge') return props.station && door;
    return door && (door === 'office' || town().places.includes(door)) ? door : undefined;
  };
  const owner = () => props.station?.owner ?? ownerAt(props.town);
  const office = () => place() === 'office';
  const lounge = () => place() === 'lounge' && props.station;
  const guests = createMemo(() => props.station ? guestsAt(game(), props.station.key) : []);
  const captains = createMemo(() => guests().map(g => g.visitor));
  const counter = () => {
    const door = place();
    return door === 'office' ? representative(owner()) : door === 'lounge' ? undefined : door;
  };
  const requests = createMemo(() => procurement(game(), props.town, owner()));
  const [unavailable, setUnavailable] = createSignal<TownId>();
  const plan = () => props.station && props.ui.decks()?.key === props.station.key ? props.station : undefined;
  const floor = () => plan()?.floors.find((row) => row.number === props.ui.decks()?.floor)?.number ?? 0;
  const select = (level: number) => {
    if (props.station) props.ui.setDecks({ key: props.station.key, floor: level });
  };
  const contact = createMemo(() => {
    const door = place();
    return props.station && door ? conversation(props.station, door, !!props.ui.said()) : undefined;
  });
  const map = () => !place() && plan();
  const hub = () => !place() && !plan() && !props.ui.street();
  // From a ring aboard the way leads straight to a counter. The station's own fan is built when she first stands in it.
  const landed = createMemo<boolean>((was) => !!was || hub());
  const street = () => props.ui.street() && !place() && painted.includes(props.town) && unavailable() !== props.town;
  const dispatch = () => props.ui.setDispatch(runsOf(game()).length && shuttleHold(game()) ? 'activity' : 'dispatch');
  const title = () => lounge() ? LOUNGE : office() ? officeName(owner()) : counter() ? placeName(town(), counter()!) : plan()?.name ?? town().name;
  /** A captain across the table: the way back leads to the others first. */
  const talking = () => !!lounge() && guests().some(g => g.visitor.id === props.ui.guest());
  const backLabel = () => talking() ? 'Back to all captains' : place() && props.ui.from() ? 'Back to the ring' : place() ? 'Back to ' + (plan() ? 'decks' : props.ui.street() ? 'street' : town().name) : 'Back to pods';
  const label = () => place() ? title() + ' · ' + town().name : town().name;
  let dialog!: HTMLElement;
  let lastDoor: Door | undefined;
  createEffect(() => [place(), hub(), plan(), floor(), hub() && props.ui.ring(), street(), talking() && props.ui.guest()] as const, ([inside, landing, decks, level, ring]) => {
    // The ring takes the keyboard itself, and gives it back to the pod it came from.
    if (ring) return void (lastDoor = isDesk(ring) ? undefined : ring);
    if (inside) {
      lastDoor = inside;
      // Shortcuts can cross floors. Return to the new room's deck if the
      // player used the lift, or to the whole plan if they started there.
      const row = level && decks?.floors.find((f) => f.rooms.includes(inside));
      if (row && decks && row.number !== level) props.ui.setDecks({ key: decks.key, floor: row.number });
    }
    // All of this measures the page, so it waits until the room is there: a tap answers with the room first.
    const later = requestAnimationFrame(() => {
      const scope = landing ? '#uc-keepers' : decks ? '.uc-tier:not([hidden])' : '.uc-port-panel';
      const buttons = landing ? '#uc-keepers button' : decks ? '.uc-tier:not([hidden]) .uc-module' : '.uc-post, .uc-door';
      // In a room Pip's key comes first, where he has one and it is on the screen: on a phone his advice is words alone. Escape is the way back.
      const target = inside ? (dialog.querySelector('.uc-pip-action')?.checkVisibility() ? '.uc-pip-action' : '.uc-back') : scope + ' [data-' + (decks ? 'room' : 'place') + '="' + lastDoor + '"]';
      (dialog.querySelector<HTMLElement>(target) ?? dialog.querySelector<HTMLElement>(buttons))?.focus({ preventScroll: true });
      for (const part of [dialog, dialog.querySelector('.uc-town-head'), dialog.querySelector('.uc-town-body')]) part?.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(later);
  });
  const keeper = () => keepers[town().keepers[counter() ?? 'harbour'] ?? 'agent'];
  /** Under the name of the room. The two clerks are called by what they do, so an office of theirs names its owner instead. */
  const clerk = () => keeper().id === 'agent' || keeper().id === 'broker';
  const host = () => office() && clerk() ? owner().name : keeper().name;
  const role = () => clerk() ? undefined : office() ? owner().name : keeper().role;
  const [convoys, showConvoys] = createSignal(false);
  const [receipt, setReceipt] = createSignal<{ jobs: number; total: number }>();
  // Deeds handed back on this visit: the save drops them, the counter keeps the cancelled paper until she leaves.
  const [handed, setHanded] = createSignal<HandedBack[]>([]);
  function handBack(deed: DeedOfClaim) {
    const g = game();
    if (act(now => sellBack(now, deed.site))) {
      setHanded(list => [...list, { deed, paid: sellBackValue(g, deed), at: g.at }]);
    }
  }
  const s = () => sheet(game());

  function open(next?: Door) {
    setReceipt(undefined);
    props.ui.setSaid('');
    props.ui.setPlace(next);
    if (!next || isStationDoor(next)) return;
    change((g) => stepInside(g, next));
  }
  /** A pod of the ring: the counter, at what the pod stood for. */
  function visit(door: Door, part?: string) {
    props.ui.through(door, () => {
      open(door);
      atPart(props.ui, door, part);
    });
  }
  createEffect(() => (place() ? props.ui.part() : undefined), (part) => { if (part) showPart(() => dialog, part); });
  function toggleHub() {
    if (props.ui.ring()) return void props.ui.setRing(undefined);
    if (hub()) return props.ui.goAboard();
    props.ui.setDecks();
    open();
  }
  /** What waits behind a door: a small mark on its button. */
  const waits = (p: Door) => workWaiting(game(), props.town, p, requests().orders.some(order => !order.hold), props.station?.key);
  const tripTo = (port: TownId) => ({ to: towns[port].name, port, ...crossingSupplies(game(), props.town, port) });
  const crossing = createMemo(() => {
    if (place() !== 'harbour') return;
    const job = phobosFreight(game()) ?? game().jobs.find(j => j.loaded && j.to !== props.town) ?? game().jobs.find(j => j.to !== props.town);
    if (job) return tripTo(job.to);
  });
  const matters = () => castOffHold(game()) ?? 'We’re cleared to leave. Check fuel and provisions before we go.';
  const offers = createMemo(() => board(game(), props.town, fuel()));
  const localJobs = () => place() === 'jobs' && props.ui.jobView() === 'local';
  /** The counter the captain stands at, when it is one of the town's own and not the owner's or the Lounge. */
  const room = (): PlaceId | undefined => {
    const door = place();
    return !door || isStationDoor(door) || localJobs() ? undefined : door;
  };
  /** What the story and the purse ask for at a counter, or in the port as a whole. */
  const asked = (at?: PlaceId) => highportAdvice(game(), at, offers) ?? shackletonAdvice(game(), at) ?? phobosAdvice(game(), at, fuel())
    ?? phobosYardAdvice(game(), at, fuel(), offers) ?? occatorAdvice(game(), at) ?? debtAdvice(game(), at);
  /** The word for a room with something for us in it. A room without says what is next in the port. */
  const here = (): ShoreAdvice | undefined => {
    if (office()) return waits('office') ? { text: 'We have cargo they’re buying, Captain. The offer includes their premium.', pick: 'supply' } : undefined;
    if (lounge()) {
      const caller = guests().find(guest => { const run = relayOf(game(), guest); return run && !relayHold(game(), run); });
      return caller && caller.visitor.id !== props.ui.guest()
        ? { text: 'Captain ' + caller.visitor.name + ' has a run to pass on, and we have the room for it.', pick: caller.visitor.id } : undefined;
    }
    if (!localJobs()) return asked(counter());
    if (runsOf(game()).length) return { text: 'We get paid when the shuttle docks. Until then it’s the pilot’s problem.', skip: true };
    const runs = shuttleHold(game()) ? [] : localRuns(game()).filter((run) => run.cradle >= 0);
    if (runs.length) return { text: 'Local runs go by shuttle. They leave our hold and freight contracts untouched.', pick: runs.reduce((a, b) => b.net > a.net ? b : a).id };
  };
  const advice = createMemo((): ShoreAdvice | undefined => {
    const tip = here();
    if (tip) return tip;
    const next = marsOffer(game(), counter(), offers);
    const paid = place() === 'jobs' ? receipt() : undefined;
    if (paid) {
      const sum = `${paid.jobs === 2 ? 'Both jobs paid' : 'Delivery paid'}, Captain: ${cr(paid.total)}. `;
      return next ? { ...next, text: sum + next.text } : { text: sum + `We have ${cr(game().purse)} aboard.` };
    }
    if (next) return next;
    const trip = crossing();
    const bill = trip && officeAdvice(game(), fuel(), trip.port);
    if (bill) return bill;
    // Nothing for us in this room: the next step in the port, the same as aboard.
    const away = asked();
    return away && away.door !== place() ? away : game().call && portStep(game(), room(), fuel(), offers);
  });
  /** With no job for the road the office stocks her for the port Pip means: a run with our own cargo. */
  const voyage = createMemo(() => {
    const port = advice()?.bound;
    return crossing() ?? (place() === 'harbour' && port ? tripTo(port) : undefined);
  });
  function showJobs(view?: JobTab) {
    props.ui.setJobView(view);
    dialog.querySelector('.uc-town-body')?.scrollTo(0, 0);
  }
  function deliver(id?: string) {
    let paid: { jobs: number; total: number } | undefined;
    const made = act((g) => {
      const result = id ? handOver(g, id) : handOverAll(g);
      if ('game' in result && moonArrival(g)?.jobs.some(j => !id || j.id === id))
        paid = { jobs: g.jobs.length - result.game.jobs.length, total: result.game.purse - g.purse };
      return result;
    });
    if (!made) return;
    showJobs();
    if (!paid) return;
    const last = receipt();
    setReceipt({ jobs: (last?.jobs ?? 0) + paid.jobs, total: (last?.total ?? 0) + paid.total });
  }
  /** The key Pip put the keyboard on. */
  let onKey: Element | null = null;
  const hand = (key?: HTMLElement | null) => {
    key?.focus({ preventScroll: true });
    onKey = document.activeElement;
  };
  // Once it is pressed it may offer something else, at another price. The keyboard is back with Pip before that.
  createEffect(
    () => advice()?.text,
    () => {
      if (onKey && (document.activeElement === onKey || document.activeElement === document.body))
        dialog.querySelector<HTMLElement>('.uc-pip-action')?.focus({ preventScroll: true });
      onKey = null;
    },
  );
  /** The thing Pip means at this counter, once its tab is open, and the key that does it. */
  function reveal(focus: boolean, still = false) {
    requestAnimationFrame(() => {
      const row = dialog.querySelector<HTMLElement>('.uc-town-body [data-pick]');
      if (!still) row?.scrollIntoView({ block: 'center' });
      // On a low screen a card is taller than the counter.
      row?.querySelector('.uc-job-do,.uc-counter-action,.uc-order')?.scrollIntoView({ block: 'nearest' });
      if (focus) hand(row?.matches('button') ? row : row?.querySelector<HTMLElement>('button:enabled'));
    });
  }
  /** Bring what Pip means into view at this counter: its tab, then the thing itself. */
  function show(pick: string) {
    props.ui.setAim(undefined);
    flush();
    props.ui.setAim(pick);
    reveal(true);
  }
  let meant: string | undefined;
  // The counter Pip sent her to opens at what Pip means, whichever way she came in.
  createEffect(
    () => {
      const here = place();
      return { here, asked: !!props.ui.part(), view: props.ui.jobView(), pick: here && !localJobs() && !advice()?.door ? advice()?.pick : undefined };
    },
    (now, before) => {
      // Turning to another tab is the captain's own doing.
      if (before && now.here === before.here && now.pick === before.pick) return;
      // Through a pod of the ring she asked for that very thing, whatever Pip thinks of.
      if (now.here !== before?.here && now.asked) return void (meant = now.pick);
      if (now.here !== 'jobs') meant = undefined;
      // The job board moves on by itself, from one job to the next, and to the tab it is on.
      if (now.pick && now.here === 'jobs') {
        if (now.pick !== meant && now.view) showJobs();
        meant = now.pick;
        // The key that was pressed may now be another job's. Who plays from the keyboard goes along to the next.
        return reveal(!!document.activeElement?.closest('.uc-town-body'), true);
      }
      if (!now.pick || now.here === before?.here) return;
      props.ui.setAim(now.pick);
      reveal(false);
    },
  );
  function guide() {
    const tip = advice();
    const door = tip?.door;
    const course = tip?.course;
    if (tip?.local) {
      if (place() !== 'jobs') open('jobs');
      return showJobs('local');
    }
    if (course) {
      props.ui.goAboard();
      return props.ui.boardThen(() => plot(course));
    }
    if (door === 'aboard') {
      props.ui.goAboard();
      if (tip?.board === 'navigation') return props.ui.boardThen(props.deck.destinations);
      // What is left to do from the ship is on the Belt board, except the course itself.
      const step = ceresStep(game());
      if (!tip?.board && step?.company) return openAt(props.ui, step.company.page, step.company.about);
      props.ui.setBoard(tip?.board ?? (step ? 'belt' : undefined));
      return;
    }
    if (door) {
      open(door);
      flush();
    }
    const pick = advice()?.pick;
    // The board is seen first, with the key lit. A second press goes to it.
    if (!pick || (door && door === 'jobs')) return;
    if (lounge()) return props.ui.setGuest(pick);
    if (place() !== 'jobs' || localJobs()) return show(pick);
    // Reveal Pip's tab before looking for the suggested contract.
    showJobs();
    flush();
    // What Pip means has its own key on the card. One with a bond to pay is read first.
    const ready = dialog.querySelector<HTMLButtonElement>('.uc-load-all, .uc-contract[data-pick] .uc-job-do');
    if (ready) {
      ready.scrollIntoView({ block: 'center' });
      return hand(ready);
    }
    const details = dialog.querySelector<HTMLButtonElement>('.uc-contract[data-pick] button[aria-haspopup="dialog"]');
    details?.focus({ preventScroll: true });
    details?.click();
  }
  function jobAction(move: Parameters<typeof act>[0], view?: JobTab) {
    setReceipt(undefined);
    if (!act(move)) return;
    showJobs(view);
    if (view === 'hand') watchLoad();
  }
  /** One live detail per counter when the captain zooms in on a deck. */
  const notice = (p: Door) => {
    const g = game();
    switch (p) {
      case 'office': return requests().trust + ' trust · Supply orders';
      case 'lounge': return inPort(guests().length) + (props.station ? ' · ' + postings(g, props.station.key).length + ' joint contracts' : '');
      case 'exchange': return exchangeNotice(props.town, g, props.station?.key ?? town().world);
      case 'harbour': return g.call?.berthPaid ? 'Fuel · ' + cr(captainPays(g, props.town)) + ' a tonne' : 'Docking fees · ' + cr(berthFee(g, props.town));
      case 'jobs': {
        const job = g.jobs.find(j => counterAction(j, props.town));
        if (job) return job.loaded ? 'Delivery due · ' + cr(settlement(g, job).total) : 'Ready to load · ' + span(loadHours(g, job) * HOUR);
        return offers().length + (offers().length === 1 ? ' job posted' : ' jobs posted');
      }
      case 'yard': return 'Repairs · ' + cr(repairQuote(g, props.town).rate) + ' per point';
      case 'bar': return (g.call?.rounds ?? 0) < ROUNDS_A_CALL ? 'Buy a round · ' + cr(ROUND) : 'No rounds left this call';
      case 'claims': {
        const prices = listing(g).map((site) => priceOf(g, site));
        return prices.length ? 'Claims from ' + cr(Math.min(...prices)) : 'No claims for sale';
      }
    }
  };

  useDeckWord('town');
  useDeckWord('panel');
  useDeckWord('hub', hub);
  return (
    <section ref={dialog} class="uc-town" data-office={!!place()} data-street={street() || map() ? "true" : "false"} data-map={map() ? 'true' : undefined}
      data-panel data-hub={hub()} style={{ '--ink': town().ink }} aria-label={label()}>
      <Show when={landed()}>
        <StationHub town={town()} station={props.station} owner={owner()} open={hub()} waits={waits} guests={captains()} enter={props.ui.setRing} turned={!!props.ui.ring()}
          hull={100 * game().hull / s().hullPoints} fuel={100 * fuel() / s().tankKg} toggle={toggleHub}
          street={() => props.ui.showStreet()} decks={() => select(0)} reserved={!!game().convoy} convoy={() => showConvoys(true)} dispatch={dispatch}>
          <StationRing ready={hub()} station={hub() ? props.ui.ring() : undefined} game={game()} port={{ town: town(), station: props.station, owner: owner(), guests: guests() }}
            aboard={{ fuel: fuel(), stick: false, work: true, belt: false, ships: [] }} offers={offers().length} turn={props.ui.setRing} enter={visit} board={() => {}} />
        </StationHub>
      </Show>
      <Show when={!hub()}>
        <div class="uc-port-panel" role="dialog" aria-label={label()}>
          <header class="uc-town-head">
            <Show when={!street() && !map()}>
              <div class="uc-town-art" data-conversation={contact() || lounge() ? 'true' : undefined}>
                <Show when={contact()} fallback={
                  <Show when={!lounge()} fallback={
                    <LoungeArt guests={guests()} guest={props.ui.guest()}
                      pick={id => { props.ui.setSaid(''); props.ui.setGuest(id); }} />
                  }><Show when={counter()} fallback={<Arrival town={props.town} />}>
                    {(p) => <Room place={p()} ink={town().ink} town={props.town} />}
                  </Show></Show>
                }>
                  {(actor) => <CounterArt contact={actor()} town={props.town} place={counter()!} room={title()} />}
                </Show>
              </div>
            </Show>
            <div class="uc-town-title">
              <Show when={!lounge()}>
                <small>
                  <Show when={place()} fallback={
                    <><i class="uc-emblem" /> {map() ? town().name : props.station?.name ?? town().owner} · {town().worldName}</>
                  }>
                    {host()}<Show when={role()}><span> · {role()}</span></Show>
                  </Show>
                </small>
              </Show>
              <h2>{title()}</h2>
              <Show when={!place()}><p>{map() ? props.station?.role : town().line}</p></Show>
            </div>
            <div class="uc-town-tools">
              <Show when={!place() && props.station}>
                <button class="uc-change-view" onClick={() => plan() ? props.ui.showStreet() : select(0)}>
                  <Icon name={plan() ? 'street' : 'decks'} size={18} />
                  {plan() ? 'Street' : 'Decks'}
                </button>
              </Show>
              <button class="uc-back" aria-label={backLabel()} title={backLabel()} aria-keyshortcuts="Escape"
                onClick={() => {
                  setReceipt(undefined);
                  stepBack();
                }}>
                <Glyph name="left" size={18} />
              </button>
              <button class="uc-port-close" aria-label="Back aboard" title="Back aboard"
                onClick={() => { props.ui.goAboard(); props.ui.setBoard(undefined); }}>
                <Glyph name="close" size={19} />
              </button>
            </div>
          </header>

          <div class="uc-town-body">
            <Show when={place() && !lounge()}>
              <div class="uc-keeper" aria-live="polite" data-said={!localJobs() && !!props.ui.said()}>
                <Show when={!contact()}><Portrait id={keeper().id} size={72} label={keeper().name} /></Show>
                <div>
                  <Show when={!localJobs() && props.ui.said()} fallback={
                    <p>“{office() ? owner().greeting : localJobs() ? 'A quick run around the orbit? I’ll take fuel out of the pay when your shuttle gets back.'
                      : place() === 'claims' && isMoonTown(props.town) ? groundGreetings[props.town] : greeting(keeper().id, props.town, game().call?.since ?? 0, game())}”</p>
                  }>
                    <p>“{apart(props.ui.said()).words || apart(props.ui.said()).figure}”</p>
                    <Show when={apart(props.ui.said()).words && apart(props.ui.said()).figure}>
                      <p class="uc-figure">{apart(props.ui.said()).figure}</p>
                    </Show>
                  </Show>
                </div>
              </div>
            </Show>
            <Show when={!localJobs() && game().shuttle?.runs[0]}>
              {(trip) => (
                <p class="uc-busy uc-town-busy uc-flight-bar">
                  <span><b>{game().shuttle!.runs.length} in flight</b> · {left(trip().until - now())}</span>
                  <button onClick={() => props.ui.watch(trip().cradle)}>Watch</button>
                  <button onClick={() => passTime(trip().until - now())}>Skip ahead</button>
                </p>
              )}
            </Show>
            <Show when={map()}>
              {(station) => <StationMap station={station()} town={town()} floor={floor()} select={select}
                waits={waits} visit={open} aboard={props.ui.goAboard} notice={notice} />}
            </Show>
            <Show when={street()}>
              <Street town={props.town} game={game()} berth={props.station?.key ?? town().world}
                waits={waits} enter={open} failed={() => setUnavailable(props.town)} />
            </Show>
            <Show when={!place() && !map()}>
              <div class="uc-station-doors">
                <Show when={street() && letsGround(game(), props.town)}><GroundDoor town={props.town} enter={() => open('claims')} /></Show>
                <OfficeDoor owner={owner()} ready={waits('office')} enter={() => open('office')} />
                <Show when={props.station}><LoungeDoor count={guests().length} ready={waits('lounge')} enter={() => open('lounge')} /></Show>
              </div>
            </Show>
            <Show when={!place() && !street() && !map()}>
              <nav class="uc-doors" aria-label="Places">
                <For each={town().places}>
                  {(p, i) => (
                    <button class="uc-door" data-place={p} data-waits={waits(p)} onClick={() => open(p)} aria-keyshortcuts={String(i() + 1)}>
                      <Icon name={p} size={30} />
                      <span>
                        <b>{placeName(town(), p)}</b>
                        <small>{keepers[town().keepers[p] ?? 'agent'].name}</small>
                        <small>{p === 'claims' && isMoonTown(props.town) ? 'Ground on the moons here, for a company' : placeLines[p]}</small>
                      </span>
                      <kbd>{i() + 1}</kbd>
                      <Show when={waits(p)}>
                        <i class="uc-mark" title="Something waits here" />
                      </Show>
                    </button>
                  )}
                </For>
              </nav>
              <p class="uc-shuttle">
                <Icon name="wren" size={18} /> {game().call?.portLaunch ? 'The port launch' : game().craft[shoreBoat(game())]?.name ?? 'The shuttle'} is at the lock. {game().name} lies off {town().worldName}.
              </p>
            </Show>

            <Show when={office()}>
              <OwnerOffice deck={props.deck} ui={props.ui} town={props.town} owner={owner()} requests={requests()} pick={advice()?.pick} />
            </Show>
            <Show when={lounge()}>
              {(station) => <Lounge deck={props.deck} ui={props.ui} station={station()} />}
            </Show>
            <Show when={place() === 'harbour'}>
              <Harbour deck={props.deck} ui={props.ui} town={props.town} trip={voyage()} pick={advice()?.pick} />
            </Show>

            <Show when={place() === 'exchange'}>
              <Exchange deck={props.deck} ui={props.ui} town={props.town} pick={advice()?.pick} />
            </Show>

            <Show when={place() === 'yard'}>
              <Shipyard deck={props.deck} ui={props.ui} town={props.town} pick={advice()?.pick} />
            </Show>

            <Show when={place() === 'bar'}>
              <Bar deck={props.deck} ui={props.ui} town={props.town} onLeave={props.ui.goAboard} />
            </Show>

            <Show when={place() === 'jobs'}>
              <JobBoard game={game()} town={props.town} offers={offers()} pick={advice()?.pick}
                tab={props.ui.jobView()} onTab={showJobs} onMove={jobAction} onDeliver={deliver}
                deck={props.deck} ui={props.ui} onLeave={props.ui.goAboard} />
            </Show>

            <Show when={place() === 'claims'}>
              <ClaimsOffice deck={props.deck} ui={props.ui} town={props.town} handed={handed()} pick={advice()?.pick}
                onHandBack={handBack} onLeave={props.ui.goAboard} />
            </Show>
          </div>
        </div>
      </Show>
      <Show when={convoys()}>
        <ConvoyOffice deck={props.deck} ui={props.ui} town={props.town} close={() => showConvoys(false)} />
      </Show>
      <Show when={props.ui.dispatch()}>
        <ShoreDispatch deck={props.deck} ui={props.ui} />
      </Show>
      <PortFooter deck={props.deck} ui={props.ui} room={localJobs() ? 'Local jobs' : title()} advice={advice()} onGuide={guide}
        fallback={place() === 'harbour' ? matters() : office() ? owner().greeting : lounge() ? 'Where the captains at the berths meet.' : counter() ? placeLines[counter()!] : town().line}>
        <div class="uc-state uc-shore-state" aria-label="The ship">
          <button class="uc-fleet-key" data-out={runsOf(game()).length > 0} aria-haspopup="dialog" aria-label="Shuttles" title="Shuttles"
            onClick={dispatch}>
            <Icon name="wren" size={20} /> <span>Shuttles</span>
            <Show when={runsOf(game()).length}>{(n) => <b>{n()}</b>}</Show>
          </button>
          <ShipState deck={props.deck} ui={props.ui} room={place()} />
        </div>
      </PortFooter>
    </section>
  );
}
