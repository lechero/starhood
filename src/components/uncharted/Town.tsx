import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { CourseKey } from './CourseKey';
import { fresh, round, DEAR_ROUND, ROUND, ROUNDS_A_CALL, rumourKinds } from '~/lib/uncharted/bar';
import { assay, assayFee, buyClaim, claimBudget, knownRange, listing, look, priceOf, sellBack, sellBackValue, siteOf, leftIn, type Site } from '~/lib/uncharted/claims';
import { dismiss, hire, looking, people, stationNames } from '~/lib/uncharted/crew';
import { fares } from '~/lib/uncharted/fares';
import { highportAdvice, openingCall } from '~/lib/uncharted/highport';
import { ShorePip } from './Pip';
import { cameAboard, castOffHold, courseWarning, hoursLeft } from '~/lib/uncharted/game';
import { buy, freePods, goodsNames, ownPods, prices, quoteBuy, quoteSell, sell, sellsHere, usedPods, wantsHere } from '~/lib/uncharted/goods';
import { berthFee, buyProvisions, daysAboard, fuelQuote, payBerth, payCrew, provisionsQuote, rename, RENAME_FEE } from '~/lib/uncharted/harbour';
import { accept, board, cancel, estimate, freeCabins, handOver, jobHold, load, loadHours, nextStep, payOf, settlement } from '~/lib/uncharted/jobs';
import {
  GUARD_DAYS, GUARD_FEE, OUTPOST_HOURS, OUTPOST_RATE,
  addWork, buildOutpost, bunker, collect, collectHold, guardHold, hireGuard, outpostHold, outpostPrice, takeLoss, warnings, workHold, works,
} from '~/lib/uncharted/outposts';
import { keepers, placeName, towns, typicalBurn, typicalDays, type Town as TownData } from '~/lib/uncharted/towns';
import { cr, daysOf, goodsIds, townIds, DAY, type Game, type GoodsId, type PlaceId, type RumourKind, type TownId } from '~/lib/uncharted/types';
import { figure, lines, offerOf, sheet, tierOf } from '~/lib/uncharted/upgrades';
import { apart, clock, greeting, placeLines, say } from '~/lib/uncharted/words';
import { buyCraft, craftOn, fitDrill, repair, repairQuote, sellCraft, upgrade, DRILL_PACK } from '~/lib/uncharted/yard';
import type { HandedBack } from '~/lib/uncharted/deed-paper';
import { dayOf, outpostWorks, refused, type Deed as DeedOfClaim } from '~/lib/uncharted/types';
import { conversation, type StationScene } from '~/lib/uncharted/stations';
import { exchangeNotice } from '~/lib/uncharted/street';
import { shuttleHold } from '~/lib/uncharted/shuttle';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { freightOf, painted } from '~/lib/uncharted/port-kit';
import { Street } from './Street';
import { StationMap } from './StationMap';
import { Arrival, CounterArt, Portrait, Room } from './art';
import { BeltMap } from './BeltMap';
import { DeckPlan, ShipPapers } from './DeckPlan';
import { Deed } from './Deed';
import { Icon } from './icons';
import { stepInside, tonnes, usePlay, type Ui } from './play';

// A town, the way a harbour town is in an old trading game: a picture of the
// port, a handful of doors, and behind each door one person and a few
// things to do. Every command shows its price before it is pressed.

/** The port of the call: a move is made where the game says she lies. */
const port = (g: Game): TownId => g.call?.town ?? 'highport';
const riskWords = { quiet: 'Quiet lane', watched: 'Watched lane', raided: 'Raided lane' } as const;
const ringWords = { ground: 'Ground on Ceres', drift: 'Drift round Ceres', deep: 'Deep belt' } as const;

function DigBudget(props: { game: Game; site: Site }) {
  const budget = createMemo(() => claimBudget(props.game, props.site));
  return (
    <p class="uc-sums">
      Deed {cr(budget().price)}
      <Show when={budget().pack}> + drill {cr(budget().pack)}</Show>
      <Show when={budget().dues}> + port and crew {cr(budget().dues)}</Show>
      {' · '}<b data-loss={budget().left < 0}>
        {cr(Math.abs(budget().left))} {budget().left < 0 ? 'short' : 'left'}
      </b>
    </p>
  );
}

function Cmd(props: { label: string; price?: string; note?: string; off?: string; onRun: () => void; strong?: boolean }) {
  return (
    <button class="uc-cmd" data-strong={props.strong} disabled={!!props.off} title={props.off} onClick={() => props.onRun()}>
      <span>
        <b>{props.label}</b>
        <Show when={props.off ?? props.note}>
          <small>{props.off ?? props.note}</small>
        </Show>
      </span>
      <Show when={props.price}>
        <em>{props.price}</em>
      </Show>
    </button>
  );
}

export function Town(props: { deck: DeckFrame; ui: Ui; town: TownId; station?: StationScene }) {
  const { game, act, change, now, fuel, takeFuel } = usePlay(() => props.deck, () => props.ui);
  const town = (): TownData => towns[props.town];
  const place = () => (props.ui.place() && town().places.includes(props.ui.place()!) ? props.ui.place() : undefined);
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
  const street = () => !place() && !plan() && painted.includes(props.town) && unavailable() !== props.town;
  let dialog!: HTMLElement;
  let lastDoor: PlaceId | undefined;
  createEffect(() => [place(), street(), plan(), floor()] as const, ([inside, , decks, level]) => {
    if (inside) {
      lastDoor = inside;
      // Shortcuts can cross floors. Return to the new room's deck if the
      // player used the lift, or to the whole plan if they started there.
      const row = level && decks?.floors.find((f) => f.rooms.includes(inside));
      if (row && decks && row.number !== level) props.ui.setDecks({ key: decks.key, floor: row.number });
    }
    const buttons = decks ? '.uc-tier:not([hidden]) .uc-module' : '.uc-post, .uc-door';
    const target = inside ? '.uc-back' : decks ? '.uc-tier:not([hidden]) [data-room="' + lastDoor + '"]' : '[data-place="' + lastDoor + '"]';
    (dialog.querySelector<HTMLElement>(target) ?? dialog.querySelector<HTMLElement>(buttons))?.focus({ preventScroll: true });
    dialog.scrollTo(0, 0);
    dialog.querySelector('.uc-town-head')?.scrollTo(0, 0);
    dialog.querySelector('.uc-town-body')?.scrollTo(0, 0);
  });
  const keeper = () => keepers[town().keepers[place() ?? 'harbour'] ?? 'agent'];
  const [amount, setAmount] = createSignal(5);
  const [name, setName] = createSignal('');
  const [kind, setKind] = createSignal<RumourKind>('price');
  // Deeds handed back on this visit: the save drops them, the counter keeps the cancelled paper until she leaves.
  const [handed, setHanded] = createSignal<HandedBack[]>([]);
  function handBack(deed: DeedOfClaim) {
    const g = game();
    if (!refused(sellBack(g, deed.site))) setHanded((list) => [...list, { deed, paid: sellBackValue(g, deed), day: dayOf(g.at) }]);
    act((now) => sellBack(now, deed.site));
  }
  const s = () => sheet(game());

  function open(next?: PlaceId) {
    props.ui.setSaid('');
    props.ui.setPlace(next);
    if (!next) return;
    change((g) => stepInside(g, next));
  }
  function aboard() {
    if (!props.ui.board()) props.ui.setBoard('port');
    props.ui.setPlace(undefined);
    props.ui.setAshore(false);
    props.ui.setSaid('');
    change(cameAboard);
  }
  /** What waits behind a door: a small mark on its button. */
  const waits = (p: PlaceId) => {
    const g = game();
    if (p === 'harbour') return !g.call?.berthPaid || Math.round(g.owed) > g.purse;
    if (p === 'jobs') return g.jobs.some((j) => (j.loaded && !j.recipient && j.to === props.town) || (!j.loaded && j.from === props.town));
    if (p === 'bar') return (g.call?.rounds ?? 0) === 0 && fresh(g, props.town).length > 0;
    if (p === 'yard') return g.hull < s().hullPoints * 0.6;
    return false;
  };
  /** The one thing the harbour master says that matters now. */
  const matters = () => {
    const g = game();
    const bound = g.jobs.find((j) => j.loaded && j.to !== props.town);
    if (bound) {
      const warn = courseWarning(g, { from: town().world, to: towns[bound.to].world, seconds: typicalDays(props.town, bound.to, game()) * DAY, fuelKg: 0 });
      if (warn && /provisions/.test(warn)) return warn;
      const need = typicalBurn(props.town, bound.to, game()) * s().tankKg;
      if (fuel() < need) return 'You are short about ' + tonnes(need - fuel()) + ' of fuel for ' + towns[bound.to].name + '.';
    }
    return castOffHold(g) ?? 'She is clear to cast off.';
  };
  const fill = (want?: number) => {
    const status = props.deck.status();
    if (status.phase !== 'arrived' && status.phase !== 'parked') return props.ui.setSaid('A course is laid in. Take on fuel before you lay it, or clear it first.');
    const q = fuelQuote(game(), props.town, fuel(), want);
    if (!q.kg)
      return props.ui.setSaid(
        (say.keeper(keeper().id, 'harbour', q.full ? 'full' : 'short', { time: clock(now()) }, game().seed) ?? '') +
          '\n' +
          (q.full ? 'The tanks are full.' : 'A tonne is ' + cr(q.perTonne) + ' here, and the purse does not reach.'),
      );
    takeFuel(props.town, q.kg);
  };
  const offers = createMemo(() => {
    const postings = board(game(), props.town, fuel());
    const id = props.ui.posting() ?? (openingCall(game()) ? 'first-machinery' : undefined);
    return id ? postings.sort((a, b) => Number(b.id === id) - Number(a.id === id)) : postings;
  });
  const advice = createMemo(() => highportAdvice(game(), place(), offers));
  function guide() {
    const door = advice()?.door;
    if (door) return open(door);
    const card = dialog.querySelector<HTMLElement>('.uc-jobs article[data-pick]');
    card?.querySelector<HTMLButtonElement>('.uc-cmd[data-strong]')?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'center' });
  }
  function jobAction(move: Parameters<typeof act>[0]) {
    if (act(move) && openingCall(game())) dialog.querySelector('.uc-town-body')?.scrollTo(0, 0);
  }
  function Berth() {
    return (
      <>
        <h3>The berth and the crew</h3>
        <div class="uc-cmds">
          <Cmd label="Pay the berth" strong={openingCall(game()) && !game().call?.berthPaid} price={game().call?.berthPaid ? undefined : cr(berthFee(game(), props.town))} off={game().call?.berthPaid ? 'Paid for this call' : undefined} onRun={() => act(payBerth)} />
          <Cmd label="Pay the crew" note={cr(game().owed) + ' owed'} price={Math.round(game().owed) >= 1 ? cr(Math.min(Math.round(game().owed), game().purse)) : undefined} off={Math.round(game().owed) < 1 ? 'Nobody is owed anything' : undefined} onRun={() => act(payCrew)} />
        </div>
      </>
    );
  }
  /** One live detail per counter when the captain zooms in on a deck. */
  const notice = (p: PlaceId) => {
    const g = game();
    switch (p) {
      case 'exchange': return exchangeNotice(props.town, g, props.station?.key ?? town().world);
      case 'harbour': return g.call?.berthPaid ? 'Fuel · ' + cr(town().fuelPerTonne) + ' a tonne' : 'Berth due · ' + cr(berthFee(g, props.town));
      case 'jobs': {
        const job = g.jobs.find((j) => j.loaded ? j.to === props.town : j.from === props.town);
        if (job) return job.loaded ? 'Delivery due · ' + cr(settlement(g, job).total) : 'Ready to load · ' + loadHours(g, job) + ' h';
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
  const lotsHere = () => goodsIds.filter((g) => prices[props.town][g]);
  const pods = (goods: GoodsId, selling: boolean) =>
    Math.max(1, Math.min(amount(), selling ? ownPods(game(), goods) : freePods(game())));

  return (
    <section ref={dialog} class="uc-town" data-street={street() || map() ? "true" : "false"} data-map={map() ? 'true' : undefined}
      role="dialog" aria-modal="true" aria-label={town().name} style={{ '--ink': town().ink }}>
      <header class="uc-town-head">
        <Show when={!street() && !map()}>
          <div class="uc-town-art" data-conversation={contact() ? 'true' : undefined}>
            <Show when={contact()} fallback={
              <Show when={place()} fallback={<Arrival town={props.town} />}>
                {(p) => <Room place={p()} ink={town().ink} town={props.town} />}
              </Show>
            }>
              {(actor) => <CounterArt contact={actor()} town={props.town} place={place()!} />}
            </Show>
          </div>
        </Show>
        <div class="uc-town-title">
          <small>
            <i class="uc-emblem" /> {map() ? town().name : props.station?.name ?? town().owner} · {town().worldName}
          </small>
          <h2>{place() ? placeName(town(), place()!) : map() ? props.station?.name : town().name}</h2>
          <p>{place() ? placeLines[place()!] : map() ? props.station?.role : town().line}</p>
        </div>
        <Show when={place()}>
          <div class="uc-keeper" aria-live="polite">
            <Portrait id={keeper().id} size={72} label={keeper().name} />
            <div>
              <b>{keeper().name}</b>
              <small>{keeper().role}</small>
              <Show when={props.ui.said()} fallback={<p>“{greeting(keeper().id, props.town, game().call?.since ?? 0, game().seed)}”</p>}>
                <p>“{apart(props.ui.said()).words || apart(props.ui.said()).figure}”</p>
                <Show when={apart(props.ui.said()).words && apart(props.ui.said()).figure}>
                  <p class="uc-figure">{apart(props.ui.said()).figure}</p>
                </Show>
              </Show>
            </div>
          </div>
        </Show>
        <div class="uc-town-tools">
          <Show when={!place() && props.station}>
            <button class="uc-change-view" onClick={() => plan() ? props.ui.setDecks() : select(0)}>
              <Icon name={plan() ? 'street' : 'decks'} size={18} />
              {plan() ? 'Street' : 'Decks'}
            </button>
          </Show>
          <button class="uc-back" onClick={() => (place() ? open() : aboard())} aria-keyshortcuts="Escape">
            {place() ? plan() ? 'Back to decks' : 'Back to ' + town().name : 'Back aboard'}
            <kbd>Esc</kbd>
          </button>
        </div>
      </header>

      <div class="uc-town-body">
        <Show when={advice()}>{(tip) => <ShorePip advice={tip()} onGuide={guide} />}</Show>
        {/* Work that holds her at the berth, and the way to let it pass. */}
        <Show when={game().busy}>
          {(busy) => (
            <p class="uc-busy uc-town-busy">
              <Icon name="clock" size={16} /> {busy().what}: {hoursLeft(busy().until - now())} more.
              <button onClick={() => props.deck.wait(busy().until - now() + 1)}>Wait it out</button>
            </p>
          )}
        </Show>
        <Show when={game().shuttle?.runs[0]}>
          {(trip) => (
            <p class="uc-busy uc-town-busy uc-flight-bar">
              <span><b>{game().shuttle!.runs.length} in flight</b> · {hoursLeft(trip().until - now())}</span>
              <button onClick={() => props.ui.watch(trip().cradle)}>Watch</button>
              <button onClick={() => props.deck.wait(trip().until - now())}>Wait for return</button>
            </p>
          )}
        </Show>
        <Show when={map()}>
          {(station) => <StationMap station={station()} town={town()} floor={floor()} select={select}
            waits={waits} visit={open} aboard={aboard} notice={notice} />}
        </Show>
        <Show when={street()}>
          <Street town={props.town} game={game()} berth={props.station?.key ?? town().world}
            waits={waits} enter={open} failed={() => setUnavailable(props.town)} />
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
                    <small>{placeLines[p]}</small>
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
            <Icon name="wren" size={18} /> {game().call?.portLaunch ? 'The port launch' : game().craft[0]?.name ?? 'The shuttle'} is at the lock. {game().name} lies off {town().worldName}.
          </p>
        </Show>

        <Show when={place() === 'harbour'}>
          <div class="uc-room">
            <Show when={openingCall(game())}><Berth /></Show>
            <Show when={!advice() || game().jobs.some(j => j.loaded)}><p class="uc-matters">{matters()}</p></Show>
            <h3>Fuel · {cr(town().fuelPerTonne)} a tonne</h3>
            <div class="uc-cmds">
              <Cmd
                strong
                label="Fill the tanks"
                note={tonnes(fuel()) + ' of ' + tonnes(s().tankKg) + ' aboard' + (fuelQuote(game(), props.town, fuel()).partial ? ' · the purse fills part of it' : '')}
                price={fuelQuote(game(), props.town, fuel()).kg ? tonnes(fuelQuote(game(), props.town, fuel()).kg) + ' · ' + cr(fuelQuote(game(), props.town, fuel()).cost) : undefined}
                off={fuelQuote(game(), props.town, fuel()).full ? 'The tanks are full' : undefined}
                onRun={() => fill()}
              />
              <Cmd label="Take one tonne" price={cr(fuelQuote(game(), props.town, fuel(), 1000).cost)} off={fuelQuote(game(), props.town, fuel()).room < 1000 ? 'No room for a tonne' : undefined} onRun={() => fill(1000)} />
            </div>
            <h3>Provisions · {cr(town().provisionsPerHeadDay)} a head and day</h3>
            <div class="uc-cmds">
              <Cmd
                strong
                label={'Full stores: ' + s().provisionsDays + ' days'}
                note={daysOf(Math.floor(daysAboard(game()))) + ' aboard for ' + provisionsQuote(game(), props.town).heads}
                price={provisionsQuote(game(), props.town).units ? cr(provisionsQuote(game(), props.town).cost) : undefined}
                off={provisionsQuote(game(), props.town).full ? 'The stores are full' : undefined}
                onRun={() => act((g) => buyProvisions(g, port(g)))}
              />
              <Show when={game().jobs.find((j) => j.to !== props.town)}>
                {(bound) => (
                  <Cmd
                    label={'Stores for ' + towns[bound().to].name}
                    note={'About ' + daysOf(Math.ceil(typicalDays(props.town, bound().to, game()))) + ' out, and three to spare'}
                    price={cr(provisionsQuote(game(), props.town, Math.ceil(typicalDays(props.town, bound().to, game())) + 3).cost)}
                    off={daysAboard(game()) >= Math.ceil(typicalDays(props.town, bound().to, game())) + 3 ? 'She carries enough' : undefined}
                    onRun={() => {
                      const days = Math.ceil(typicalDays(props.town, bound().to, game())) + 3;
                      act((g) => buyProvisions(g, port(g), days));
                    }}
                  />
                )}
              </Show>
              <Cmd
                label="Ten days more"
                price={cr(provisionsQuote(game(), props.town, Math.floor(daysAboard(game())) + 10).cost)}
                off={daysAboard(game()) + 1 > s().provisionsDays ? 'The stores are full' : undefined}
                onRun={() => act((g) => buyProvisions(g, port(g), Math.floor(daysAboard(g)) + 10))}
              />
            </div>
            <Show when={!openingCall(game())}><Berth /></Show>
            <h3>Her papers</h3>
            <form
              class="uc-rename"
              onSubmit={(event) => {
                event.preventDefault();
                if (act((g) => rename(g, name()))) setName('');
              }}
            >
              <label>
                <span>Rename {game().name}</span>
                <input value={name()} maxlength="24" placeholder={game().name} onInput={(event) => setName(event.currentTarget.value)} />
              </label>
              <button class="uc-cmd" disabled={name().trim().length < 2}>
                <span><b>Rename</b></span>
                <em>{game().renamed ? cr(RENAME_FEE) : 'Free once'}</em>
              </button>
            </form>
            <h3>Ship’s papers</h3>
            <ShipPapers game={game()} />
            <h3>Plot a course</h3>
            <div class="uc-cmds">
              <For each={townIds.filter((t) => t !== props.town)}>
                {(to) => (
                  <Cmd
                    label={towns[to].name + ' · ' + towns[to].worldName}
                    note={'About ' + daysOf(Math.round(typicalDays(props.town, to, game()))) + ' · fuel about ' + tonnes(typicalBurn(props.town, to, game()) * s().tankKg)}
                    off={typicalDays(props.town, to, game()) > s().provisionsDays ? daysOf(Math.round(typicalDays(props.town, to, game()))) + '. She carries provisions for ' + s().provisionsDays : undefined}
                    onRun={() => {
                      aboard();
                      props.ui.setBoard(undefined);
                      props.deck.course(towns[to].world);
                    }}
                  />
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={place() === 'exchange'}>
          <div class="uc-room">
            <div class="uc-amount" role="group" aria-label="Pods a deal">
              <span>Pods a deal</span>
              <For each={[1, 5, 10, 20]}>
                {(n) => (
                  <button aria-pressed={amount() === n ? 'true' : 'false'} onClick={() => setAmount(n)}>
                    {n}
                  </button>
                )}
              </For>
              <small>
                Hold {usedPods(game())} of {s().pods} pods
              </small>
            </div>
            <table class="uc-table uc-market">
              <thead>
                <tr><th>Goods</th><th>Why</th><th>Yours</th><th>Buy</th><th>Sell</th></tr>
              </thead>
              <tbody>
                <For each={lotsHere()}>
                  {(goods) => (
                    <tr>
                      <th><img class="uc-freight" alt="" src={freightOf(goods).small} />{goodsNames[goods]}</th>
                      <td>{prices[props.town][goods]![1]}</td>
                      <td>{ownPods(game(), goods) || '·'}</td>
                      <td>
                        <Show when={sellsHere(props.town, goods)} fallback={<span class="uc-none">Not sold here</span>}>
                          <button class="uc-deal" disabled={freePods(game()) < 1} onClick={() => act((g) => buy(g, port(g), goods, pods(goods, false)))}>
                            {pods(goods, false)} for {cr(quoteBuy(game(), props.town, goods, pods(goods, false))!)}
                          </button>
                        </Show>
                      </td>
                      <td>
                        <Show when={wantsHere(props.town, goods)} fallback={<span class="uc-none">Not wanted</span>}>
                          <button class="uc-deal" disabled={!ownPods(game(), goods)} onClick={() => act((g) => sell(g, port(g), goods, pods(goods, true)))}>
                            {ownPods(game(), goods) ? pods(goods, true) + ' for ' + cr(quoteSell(game(), props.town, goods, pods(goods, true))!) : cr(quoteSell(game(), props.town, goods, 1)!) + ' a pod'}
                          </button>
                        </Show>
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <h3>Prices at ports you have seen</h3>
            <div class="uc-prices"><table class="uc-table uc-seen">
              <thead>
                <tr>
                  <th>Goods</th>
                  <For each={townIds}>{(t) => <th>{towns[t].name}</th>}</For>
                </tr>
              </thead>
              <tbody>
                <For each={goodsIds}>
                  {(goods) => (
                    <tr>
                      <th>{goodsNames[goods]}</th>
                      <For each={townIds}>
                        {(t) => <td data-here={t === props.town}>{game().seen[t]?.prices[goods] ?? (game().seen[t] ? '·' : '?')}</td>}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table></div>
          </div>
        </Show>

        <Show when={place() === 'yard'}>
          <div class="uc-room">
            <h3>Repairs · {cr(repairQuote(game(), props.town).rate)} a hull point</h3>
            <div class="uc-cmds">
              <Cmd
                strong
                label="Mend her hull"
                note={'Hull ' + game().hull + ' of ' + s().hullPoints + (repairQuote(game(), props.town).points ? ' · ' + repairQuote(game(), props.town).hours + ' h on the slip' : '')}
                price={repairQuote(game(), props.town).points ? repairQuote(game(), props.town).points + ' points · ' + cr(repairQuote(game(), props.town).cost) : undefined}
                off={repairQuote(game(), props.town).worn ? undefined : 'Her hull is sound'}
                onRun={() => act((g) => repair(g, port(g)))}
              />
            </div>
            <h3>Her plan · a dashed room is one a yard can add</h3>
            <DeckPlan game={game()} />
            <h3>Upgrades</h3>
            <Show when={town().yard > 0} fallback={<p class="uc-hint">A dock mends a hull and fits a drill pack. A new tier or a new craft is a job for a yard.</p>}>
            <div class="uc-cmds">
              <For each={Object.values(lines)}>
                {(line) => {
                  const offer = () => offerOf(game(), props.town, line.id);
                  return (
                    <Cmd
                      label={line.name + ' · tier ' + tierOf(game(), line.id) + (offer().next ? ' to ' + offer().next : '')}
                      note={offer().next ? offer().from + ' to ' + figure(line, offer().to!) + ' · ' + offer().hours + ' h on the slip' + (offer().addsKg ? ' · ' + offer().addsKg + ' kg heavier' : '') + ' · ' + line.word : line.word}
                      price={offer().next && !offer().hold ? cr(offer().price!) : undefined}
                      off={offer().hold}
                      onRun={() => act((g) => upgrade(g, port(g), line.id))}
                    />
                  );
                }}
              </For>
            </div>
            </Show>
            <h3>Small craft · {game().craft.length} of {s().cradles} cradles taken</h3>
            <div class="uc-cmds">
              <For each={craftOn(props.town, game())}>
                {(craft) => (
                  <Cmd label={'Buy a ' + craft.name} note={craft.word} price={cr(craft.price)} off={game().craft.length >= s().cradles ? 'Both cradles are taken' : undefined} onRun={() => act((g) => buyCraft(g, port(g), craft.kind))} />
                )}
              </For>
              <For each={game().craft}>
                {(craft, i) => (
                  <>
                    <Show when={craft.kind === 'wren' && !craft.pack}>
                      <Cmd label={'Drill pack for ' + craft.name} note="A cutting head, an arm and a hopper: 2 pods a trip from a claim" price={cr(DRILL_PACK)} onRun={() => {
                        const index = i();
                        act((g) => fitDrill(g, port(g), index));
                      }} />
                    </Show>
                    <Show when={town().yard >= 2 && game().craft.length > 1}>
                      <Cmd label={'Sell ' + craft.name} note="Half her price back" onRun={() => {
                        const index = i();
                        act((g) => sellCraft(g, port(g), index));
                      }} />
                    </Show>
                  </>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={place() === 'bar'}>
          <div class="uc-room">
            <h3>Rumours · {ROUNDS_A_CALL - (game().call?.rounds ?? 0)} rounds left this call</h3>
            <div class="uc-cmds">
              <Cmd strong label="Buy a round" note="One true thing, whatever comes up" price={cr(ROUND)} off={(game().call?.rounds ?? 0) >= ROUNDS_A_CALL ? 'Three things told this call' : undefined} onRun={() => act((g) => round(g))} />
              <div class="uc-pick">
                <select aria-label="What to ask about" value={kind()} onChange={(event) => setKind(event.currentTarget.value as RumourKind)}>
                  <For each={rumourKinds}>{(k) => <option value={k}>{{ price: 'Prices', job: 'Jobs', claim: 'Claims', raider: 'Raiders', crew: 'Crew' }[k]}</option>}</For>
                </select>
                <Cmd label="Buy the good bottle" note="You choose what it is about" price={cr(DEAR_ROUND)} off={(game().call?.rounds ?? 0) >= ROUNDS_A_CALL ? 'Three things told this call' : undefined} onRun={() => {
                    const about = kind();
                    act((g) => round(g, about));
                  }} />
              </div>
            </div>
            <Show when={game().rumours.some((r) => r.until > game().at)}>
              <ul class="uc-list">
                <For each={game().rumours.filter((r) => r.until > game().at).slice(0, 8)}>
                  {(r) => (
                    <li>
                      <small>{r.premium ? 'Private' : { price: 'Prices', job: 'Jobs', claim: 'Claims', raider: 'Raiders', crew: 'Crew', ship: 'Ship', port: 'Port' }[r.lead ?? r.kind]} · heard {r.source ? 'aboard ' + r.source : 'at ' + towns[r.town].name}</small>
                      {r.text}
                      <CourseKey target={rumourTarget(r, game().at)} deck={props.deck} ui={props.ui} onLeave={aboard} />
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <h3>Looking for a berth · {game().crew.length} of {s().bunks} bunks taken</h3>
            <div class="uc-people">
              <For each={looking(game(), props.town)} fallback={<p class="uc-none">Nobody is looking for a berth here today.</p>}>
                {(p) => (
                  <article>
                    <Portrait id={p.id} size={56} label={p.name} />
                    <div>
                      <b>{p.name}</b>
                      <small>{stationNames[p.station]} · skill {p.skill} · {cr(p.wage)} a day</small>
                      <p>{p.was} “{p.says}”</p>
                      <Show when={p.trait}><small>{p.trait}</small></Show>
                    </div>
                    <button class="uc-deal" onClick={() => act((g) => hire(g, port(g), p.id))}>Sign on</button>
                  </article>
                )}
              </For>
            </div>
            <h3>Your crew</h3>
            <div class="uc-people">
              <For each={game().crew}>
                {(m) => (
                  <article>
                    <Portrait id={m.id} size={44} label={m.name} />
                    <div>
                      <b>{m.name}</b>
                      <small>{stationNames[m.station]} · skill {m.skill} · {cr(m.wage)} a day</small>
                    </div>
                    <button class="uc-deal" data-quiet onClick={() => act((g) => dismiss(g, port(g), m.id))}>Let go</button>
                  </article>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={place() === 'jobs'}>
          <div class="uc-room">
            <Show when={game().jobs.length}>
              <h3>In hand · {game().jobs.length} of 3</h3>
              <div class="uc-jobs">
                <For each={game().jobs}>
                  {(job) => (
                    <article data-pick={advice()?.pick === job.id} data-due={job.loaded && !job.recipient && job.to === props.town}>
                      <header>
                        <b>{job.title}</b>
                        <em>{cr(payOf(game(), job))}</em>
                      </header>
                      <small>{job.client} · {nextStep(game(), job)}</small>
                      <Show when={job.recipient}>
                        <CourseKey target={job.recipient} deck={props.deck} ui={props.ui} onLeave={aboard} />
                      </Show>
                      <div class="uc-cmds">
                        <Show when={!job.loaded && job.from === props.town}>
                          <Cmd strong label="Load it" note={(job.pods ? job.pods + ' pods' : '') + (job.pods && job.heads ? ' and ' : '') + (job.heads ? job.heads + ' passengers' : '') + ' · ' + loadHours(game(), job) + ' h'} onRun={() => jobAction((g) => load(g, job.id))} />
                        </Show>
                        <Show when={job.loaded && !job.recipient && job.to === props.town}>
                          <Cmd
                            strong
                            label="Hand over"
                            note={(settlement(game(), job).late ? daysOf(settlement(game(), job).late) + ' late · ' : 'On time · ') + (settlement(game(), job).tip ? 'tip ' + cr(settlement(game(), job).tip) : job.party ? 'no tip' : 'freight')}
                            price={cr(settlement(game(), job).total)}
                            onRun={() => act((g) => handOver(g, job.id))}
                          />
                        </Show>
                        <Cmd label="Give it back" note={job.from === props.town ? 'Nothing owed either way' : 'It pays nothing here'} onRun={() => act((g) => cancel(g, job.id))} />
                      </div>
                    </article>
                  )}
                </For>
              </div>
            </Show>
            <h3>Postings</h3>
            <div class="uc-jobs">
              <For each={offers()} keyed={(item) => item.id} fallback={<p class="uc-none">The board is empty today. It changes every three days.</p>}>
                {(offer) => {
                  const sums = () => estimate(game(), offer());
                  return (
                    <article data-pick={advice()?.pick === offer().id}>
                      <header>
                        <b>{offer().title}</b>
                        <em>{cr(sums().pay)}</em>
                      </header>
                      <small>
                        {offer().client} · to {towns[offer().to].name} · {offer().pods ? offer().pods + ' pods' : ''}
                        {offer().pods && offer().heads ? ' and ' : ''}
                        {offer().heads ? offer().heads + ' in the cabins' : ''} · {offer().days} days allowed
                      </small>
                      <Show when={offer().party}>
                        <small>
                          They ask: {fares[offer().party!].asks.toLowerCase()}.
                          {fares[offer().party!].tip ? ' A tip of ' + Math.round(fares[offer().party!].tip * 100) + '% if you do.' : ''}
                        </small>
                      </Show>
                      <Show when={offer().advance}>
                        <small>{cr(offer().advance!)} of it is paid when you take it.</small>
                      </Show>
                      <p class="uc-sums">
                        Costs you about {cr(sums().fuel)} in fuel, {cr(sums().wages)} in wages and {cr(sums().provisions)} in provisions over {daysOf(Math.round(sums().days))}.
                        <b data-loss={sums().leaves < 0}>
                          {' '}
                          {sums().leaves < 0 ? 'Carried alone it loses you ' + cr(-sums().leaves) + '.' : 'Leaves you ' + cr(sums().leaves) + '.'}
                        </b>
                      </p>
                      <Cmd strong label="Take the job" off={jobHold(game(), offer())} note={'Hold ' + freePods(game()) + ' pods free · cabins ' + freeCabins(game()) + ' free'} onRun={() => { const chosen = offer(); jobAction((g) => accept(g, chosen)); }} />
                    </article>
                  );
                }}
              </For>
            </div>
          </div>
        </Show>

        <Show when={place() === 'claims'}>
          <div class="uc-room">
            <h3>The table map</h3>
            <BeltMap game={game()} />
            <h3>Sites for sale · the cabinet changes every six days</h3>
            <div class="uc-jobs">
              <For each={listing(game())}>
                {(site) => (
                  <article class="uc-deed" data-grade={site.grade}>
                    <header>
                      <b>{site.name}</b>
                      <em>{cr(priceOf(game(), site))}</em>
                    </header>
                    <small>
                      {ringWords[site.ring]} · {goodsNames[site.ore]} · grade {site.grade} · {riskWords[site.risk]}
                    </small>
                    <p class="uc-sums">
                      {site.paper} {game().assays[site.id] ? 'Read' : 'Listed'} at <b>{knownRange(game(), site)[0]} to {knownRange(game(), site)[1]} pods</b>.
                    </p>
                    <Show when={site.near === game().world && game().craft.some((c) => c.kind !== 'fighter')}>
                      <DigBudget game={game()} site={site} />
                    </Show>
                    <div class="uc-cmds">
                      <Cmd label="Read the paper" note="What the registrar has on file" onRun={() => act((g) => look(g, site.id))} />
                      <Cmd
                        label="Buy an assay"
                        note="Six hours. Narrows the range to a tenth either side"
                        price={cr(assayFee(site))}
                        off={town().cabinet?.unchecked ? 'Nobody at this table checks a paper. A registrar sells assays' : undefined}
                        onRun={() => act((g) => assay(g, site.id))}
                      />
                      <Cmd strong label="Buy the claim" price={cr(priceOf(game(), site))} onRun={() => act((g) => buyClaim(g, site.id))} />
                    </div>
                  </article>
                )}
              </For>
            </div>
            <Show when={warnings(game()).length}>
              <h3>Jumpers · a warning comes six days ahead</h3>
              <div class="uc-jobs">
                <For each={warnings(game())}>
                  {(jump) => (
                    <article>
                      <header>
                        <b>
                          {jump.crew} is making for {siteOf(jump.site)?.name}
                        </b>
                        <em>{jump.met ? 'here' : hoursLeft(jump.due - now())}</em>
                      </header>
                      <small>Be at the site’s world when they come, post a guard on the deed below, or let them have their share of the bunker. The deed stays yours.</small>
                      <Show when={!jump.left && !jump.met}>
                        <div class="uc-cmds">
                          <Cmd label="Let them have it" note="Marks the warning as read. They still come on the day" onRun={() => act((g) => takeLoss(g, jump.id))} />
                        </div>
                      </Show>
                    </article>
                  )}
                </For>
              </div>
            </Show>
            <h3>Your deeds · {game().deeds.length} of 8</h3>
            <div class="uc-jobs">
              <For each={game().deeds} fallback={<p class="uc-none">You hold no deed yet.</p>}>
                {(deed) => (
                  <Deed
                    game={game()}
                    deed={deed}
                    onChart={() => {
                      aboard();
                      props.ui.setBoard(undefined);
                      props.deck.course(siteOf(deed.site)!.near);
                    }}
                  >
                    <Cmd
                      label="Hand the deed back"
                      note={leftIn(game(), deed) > 0 ? 'Still being worked' : 'Worked out'}
                      price={sellBackValue(game(), deed) ? cr(sellBackValue(game(), deed)) : 'Free'}
                      onRun={() => handBack(deed)}
                    />
                    <Show
                      when={bunker(game(), deed)}
                      fallback={
                        <Cmd
                          label="Build an outpost"
                          note={'Digs ' + OUTPOST_RATE + ' pods a day while you are away. Stands in ' + OUTPOST_HOURS + ' h'}
                          price={cr(outpostPrice(siteOf(deed.site)!))}
                          off={outpostHold(game(), deed.site)}
                          onRun={() => act((g) => buildOutpost(g, deed.site))}
                        />
                      }
                    >
                      {(b) => (
                        <>
                          <Cmd
                            label={b().building ? 'Outpost: stands in ' + Math.ceil(b().hoursToStand) + ' h' : 'Bring up the bunker · ' + b().pods + ' of ' + b().size + ' pods'}
                            note={b().rate + ' pods a day · ' + riskWords[b().risk]}
                            off={collectHold(game(), deed.site)}
                            onRun={() => act((g) => collect(g, deed.site))}
                          />
                          <For each={outpostWorks.filter((work) => !deed.outpost?.works.includes(work))}>
                            {(work) => (
                              <Cmd label={works[work].name} note={works[work].does} price={cr(works[work].price)} off={workHold(game(), deed.site, work)} onRun={() => act((g) => addWork(g, deed.site, work))} />
                            )}
                          </For>
                          <Cmd
                            label="Post a guard"
                            note={b().guarded ? 'A cutter stands over it for ' + daysOf(Math.ceil(b().guardDays)) + ' more. This adds ' + GUARD_DAYS : 'A cutter from Ironvale Security, ' + GUARD_DAYS + ' days at ' + cr(GUARD_FEE) + ' a day'}
                            price={cr(GUARD_DAYS * GUARD_FEE)}
                            off={guardHold(game(), deed.site)}
                            onRun={() => act((g) => hireGuard(g, deed.site))}
                          />
                        </>
                      )}
                    </Show>
                  </Deed>
                )}
              </For>
              <For each={handed()}>{(back) => <Deed game={game()} deed={back.deed} back={back} />}</For>
            </div>
          </div>
        </Show>
      </div>

      <footer class="uc-state uc-shore-state" aria-label="The ship">
        <button class="uc-fleet-key" aria-haspopup="dialog"
          onClick={() => props.ui.setDispatch(runsOf(game()).length && shuttleHold(game()) ? 'activity' : 'dispatch')}>
          <Icon name="wren" size={20} /> Shuttles
          <Show when={runsOf(game()).length}>{(n) => <b>{n()}</b>}</Show>
        </button>
        <div class="uc-ship-status">
          <span title="Purse"><Icon name="purse" /> {cr(game().purse)}</span>
          <span title="Fuel"><Icon name="fuel" /> {tonnes(fuel())} of {tonnes(s().tankKg)}</span>
          <span title="Provisions"><Icon name="provisions" /> {Math.floor(daysAboard(game()))} days</span>
          <span title="Hold"><Icon name="hold" /> {usedPods(game())} of {s().pods} pods</span>
          <span title="Cabins"><Icon name="cabins" /> {s().cabins - freeCabins(game())} of {s().cabins}</span>
          <span title="Hull"><Icon name="hull" /> {game().hull} of {s().hullPoints}</span>
          <span title="Crew"><Icon name="crew" /> {game().crew.length} · {people[game().crew[0]?.id]?.name ? cr(game().owed) + ' owed' : ''}</span>
        </div>
      </footer>
    </section>
  );
}
