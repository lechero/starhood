import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { PortFooter, ShipState } from './PortFooter';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import type { PassageQuote } from '~/engine/ship-session';
import { facilityKey } from '~/lib/flight/ship-stations';
import { callers, captainOf, orbitName, returnPort, type Captain } from '~/lib/uncharted/captains';
import { castOffHold } from '~/lib/uncharted/game';
import { fuelQuote } from '~/lib/uncharted/harbour';
import { fares } from '~/lib/uncharted/fares';
import { freePods, goodsNames, ownPods } from '~/lib/uncharted/goods';
import { handOver, loadHours, nextStep, payOf, settlement } from '~/lib/uncharted/jobs';
import {
  askAround, briefing, captainOffer, dispatchBrief, duty, heardAboard, homePort, introduction, localTender, mission, missionHold, nextSupply, shipGoods, shipRepair,
  signMission, tradePods, tradeQuote, workshopQuote, type Run, type Topic,
} from '~/lib/uncharted/shipboard';
import { freightOf } from '~/lib/uncharted/port-kit';
import { townOn, towns } from '~/lib/uncharted/towns';
import { HOUR, cr, daysOf, type Did, type Game, type GoodsId, type Offer } from '~/lib/uncharted/types';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { greeting, priorityTrust, privatePremium, privateTrust, standing } from '~/lib/uncharted/reputation';
import { incomingHail } from '~/lib/uncharted/hails';
import { HailWork } from './Hails';
import { Reputation } from './Reputation';
import { CourseKey } from './CourseKey';
import { ContactArt } from './art';
import { ShuttleRuns } from './ShuttleRuns';
import { Icon, type IconName } from './icons';
import { usePlay, type Ui } from './play';
import { momentAt, span, spoken, tonnes } from '~/lib/uncharted/readings';

interface Frame {
  deck: DeckFrame;
  ui: Ui;
}

export function alongside(deck: DeckFrame, locked: boolean) {
  const status = deck.status();
  const passage = status.passage;
  if (deck.preview() || passage?.state !== 'keeping' || !!passage.hardDock !== locked) return;
  return captainOf(passage.to);
}

export function DockKey(props: Frame & { compact?: boolean }) {
  const dock = (captain: Captain) => {
    const reason = props.deck.hardDock(captain.to);
    if (reason) return props.deck.tell(reason);
    props.ui.setBoard(undefined);
    props.deck.change();
  };
  return (
    <Show when={alongside(props.deck, false)}>
      {(who) => (
        <button
          class={props.compact ? undefined : 'uc-go'}
          data-tool={props.compact ? 'couple' : undefined}
          data-live
          aria-label={'Hard dock with ' + who().ship.name}
          onClick={() => dock(who())}
        >
          <Icon name="wren" size={21} />
          <span>Hard dock{props.compact ? '' : ' · ' + who().ship.name}</span>
        </button>
      )}
    </Show>
  );
}

/** The world she circles, where other ships keep the same orbit. */
export function orbitOf(deck: DeckFrame) {
  const status = deck.status();
  if (deck.preview() || status.freeFlight) return;
  if (status.phase !== 'parked' && status.phase !== 'arrived') return;
  const world = deck.session().ship.reference.id;
  if (townOn(world)) return world;
}

/** Where she can fly in that orbit: back to port from beside another ship, and to every ship she is not beside. */
export function localStops(deck: DeckFrame, world: string) {
  const held = deck.status().passage?.to;
  return [
    ...(held?.startsWith('fleet/') ? [facilityKey(returnPort(world))] : []),
    ...callers.filter((c) => c.ship.id === world && c.to !== held).map((c) => c.to),
  ];
}

/** Local traffic is a second way into the chart's ordinary Fly to order.
 * Solve only on selection. A quote never advances the ship or opens a room. */
export function LocalFleet(props: Frame & { open?: boolean }) {
  const orbit = createMemo(() => orbitOf(props.deck));
  const held = () => props.deck.status().passage;
  const [expanded, setExpanded] = createSignal<boolean>();
  const open = () => expanded() ?? (props.open || !!held()?.to.startsWith('fleet/'));
  const game = () => props.deck.played() as Game;
  const hold = () => castOffHold(game());
  const wanted = (captain: Captain) => {
    const wants = duty(captain).wants.filter(([id]) => tradeQuote(game(), captain, id)!.left);
    return wants.length ? 'Wants ' + wants.map(([id]) => goodsNames[id].toLowerCase()).join(' & ') : 'Orders filled';
  };
  const [quote, setQuote] = createSignal<PassageQuote>();
  const [error, setError] = createSignal('');
  const review = (to: string) => {
    setError('');
    setQuote(quote()?.to === to ? undefined : props.deck.session().quotePassage(to));
  };
  // A pod of the ring, or Pip, points at one of them: her quote is open when the board comes up.
  createEffect(() => {
    const world = orbit();
    const to = props.ui.aim();
    return world && to && localStops(props.deck, world).includes(to) ? to : undefined;
  }, (to) => {
    if (!to) return;
    setExpanded(true);
    setQuote(props.deck.session().quotePassage(to));
  });
  const fly = (to: string) => {
    const reason = props.deck.flyTo(to);
    if (reason) return setError(reason);
    setQuote(undefined);
    props.ui.setBoard(undefined);
  };
  return (
    <Show when={orbit()}>
      {(world) => (
        <div class="uc-traffic">
          <DockKey deck={props.deck} ui={props.ui} />
          <div class="uc-contacts">
            <button class="uc-ships" aria-expanded={open() ? 'true' : 'false'} onClick={() => setExpanded(!open())}>
              <Icon name="wren" size={21} />Ships in {orbitName(world())} orbit
            </button>
            <Show when={open()}>
              <p>Fly alongside and choose Hard dock to trade, ask for repairs, take a mission or hear rumours.</p>
              <For each={localStops(props.deck, world())}>
                {(to) => (
                  <div class="uc-vessel">
                    <button aria-expanded={quote()?.to === to ? 'true' : 'false'} onClick={() => review(to)}>
                      <Show when={captainOf(to)} fallback={<><Icon name="harbour" size={25} /><span>Return to port<small>{returnPort(world()).name}</small></span></>}>
                        {(who) => (
                          <>
                            <img src={who().portrait} alt="" loading="lazy" />
                            <span>{who().ship.name}<small>{who().ship.kind} · {slipName(who())}</small>
                              <small>{wanted(who())}</small>
                              <Show when={game().contacts?.[to]}><small class="uc-known">{standing(game(), who()).rank.name} · {who().name}</small></Show>
                            </span>
                          </>
                        )}
                      </Show>
                      <i aria-hidden="true">{quote()?.to === to ? '−' : '+'}</i>
                    </button>
                    <Show when={quote()?.to === to && quote()}>
                      {(offer) => {
                        const details = () => {
                          const q = offer();
                          return q.ok ? span(q.seconds) + ' · ' + tonnes(q.fuel, 'up') + ' of fuel' : q.reason;
                        };
                        return (
                          <div class="uc-proposal">
                            <Show when={captainOf(to)}>
                              {(who) => <Manifest game={game()} captain={who()} />}
                            </Show>
                            <span role="status">{error() || hold() || details()}</span>
                            <Show when={captainOf(to)?.ship.merchant}>
                              <button class="uc-inspect" onClick={() => props.deck.inspectShip(captainOf(to)!.ship)}>
                                <Icon name="wren" size={20} /> View ship in 3D
                              </button>
                            </Show>
                            <Show when={offer().ok && !hold()}>
                              <button class="uc-go" onClick={() => fly(to)}><Icon name="docking" size={17} />Fly to {offer().name}</button>
                            </Show>
                          </div>
                        );
                      }}
                    </Show>
                  </div>
                )}
              </For>
            </Show>
          </div>
        </div>
      )}
    </Show>
  );
}

function slipName(captain: Captain) {
  const slip = duty(captain).workshop;
  return !slip ? 'No slip' : slip.ceiling === 1 ? 'Full repairs' : 'Field repairs';
}

/** Give the player enough to price the trip before burning fuel. */
function Manifest(props: { game: Game; captain: Captain }) {
  const job = createMemo(() => mission(props.game, props.captain));
  const shop = createMemo(() => workshopQuote(props.game, props.captain));
  return (
    <div class="uc-manifest">
      <b>{props.captain.ship.faction} · Capt. {props.captain.name}</b>
      <For each={shipGoods(props.captain)}>
        {(goods) => {
          const row = () => tradeQuote(props.game, props.captain, goods)!;
          return (
            <div>
              {row().buy ? 'Buy' : 'Sell'} {goodsNames[goods].toLowerCase()}
              <strong>{row().left ? row().left + ' × ' + cr(row().price) : row().reason}</strong>
            </div>
          );
        }}
      </For>
      <Show when={shop()}>
        {(q) => <div>Repairs to {q().ceiling} hull<strong>{cr(q().rate)} / point</strong></div>}
      </Show>
      <Show when={!props.game.taken.includes(job().id)}>
        <div>Job to {towns[job().to].name}<strong>{cr(payOf(props.game, job()))}</strong></div>
      </Show>
    </div>
  );
}

type Service = 'trade' | 'repairs' | 'mission' | 'rumours' | 'fuel' | 'talk' | 'shuttle' | 'reputation';
const services: { key: Service; label: string; icon: IconName }[] = [
  { key: 'trade', label: 'Trade goods', icon: 'exchange' },
  { key: 'repairs', label: 'Hull repairs', icon: 'yard' },
  { key: 'mission', label: 'Missions', icon: 'jobs' },
  { key: 'rumours', label: 'Rumours', icon: 'bar' },
  { key: 'fuel', label: 'Fuel transfer', icon: 'fuel' },
  { key: 'talk', label: 'Talk', icon: 'crew' },
  { key: 'shuttle', label: 'Shuttle runs', icon: 'wren' },
  { key: 'reputation', label: 'Reputation', icon: 'reputation' },
];

function Trade(props: { game: Game; captain: Captain; onDeal: (goods: GoodsId, count: number) => void }) {
  const cargo = createMemo(() => shipGoods(props.captain));
  const [picked, setPicked] = createSignal<GoodsId>();
  const [count, setCount] = createSignal(1);
  const selected = () => picked() ?? cargo()[0];
  const order = createMemo(() => tradeQuote(props.game, props.captain, selected())!);
  const amount = () => Math.min(count(), order().limit);
  return (
    <>
      <div class="uc-order-list">
        <For each={cargo()}>
          {(goods) => {
            const row = () => tradeQuote(props.game, props.captain, goods)!;
            return (
              <button
                aria-pressed={selected() === goods ? 'true' : 'false'}
                onClick={() => { setPicked(goods); setCount(1); }}
              >
                <span data-sell={!row().buy}>{row().buy ? 'Buy' : 'Sell'}</span>
                <b><img src={freightOf(goods).small} alt="" />{goodsNames[goods]}</b>
                <small class={row().premium ? 'uc-known' : ''}>{row().premium ? 'Private · ' : ''}{row().left} left</small>
                <strong>{cr(row().price)}</strong>
              </button>
            );
          }}
        </For>
      </div>
      <p class="uc-brief">Prices per pod · {ownPods(props.game, selected())} yours · {freePods(props.game)} spaces free</p>
      <div class="uc-deal-controls">
        <button aria-label="One fewer pod" disabled={amount() <= 1} onClick={() => setCount(amount() - 1)}>−</button>
        <output aria-label="Pods">{amount()}</output>
        <button aria-label="One more pod" disabled={amount() >= order().limit} onClick={() => setCount(amount() + 1)}>+</button>
        <button disabled={!order().limit} onClick={() => setCount(order().limit)}>Max</button>
        <button class="uc-go" disabled={!amount()} onClick={() => { props.onDeal(selected(), amount()); setCount(1); }}>
          {order().reason ?? (order().buy ? 'Buy ' : 'Sell ') + amount() + ' · ' + cr(amount() * order().price)}
        </button>
      </div>
      <p class="uc-brief">
        <Show when={order().normal !== order().price}>
          <span class="uc-known">{order().premium ? 'Private bid' : 'Your rate'} · {cr(order().price)} <s>{cr(order().normal)}</s></span> ·{' '}
        </Show>
        Resupply on {momentAt(props.game, nextSupply(props.game))}
      </p>
    </>
  );
}

const contracts = [
  { id: 'cargo', name: 'Cargo' }, { id: 'passengers', name: 'Passengers' }, { id: 'port', name: 'Port' },
  { id: 'priority', name: 'Priority' },
] as const;

function manifest(job: Offer) {
  const cargo = job.goods && job.pods ? job.pods + (job.pods === 1 ? ' pod' : ' pods') + ' of ' + goodsNames[job.goods].toLowerCase() : '';
  const people = job.party ? fares[job.party].name + ' · ' + job.heads + (job.heads === 1 ? ' cabin' : ' cabins') : '';
  return [cargo, people].filter(Boolean).join(' · ');
}

export function Bridge(props: Frame & { captain: Captain }) {
  const { game, fuel, act, takeFuel, last } = usePlay(() => props.deck, () => props.ui);
  const who = () => props.captain;
  const ship = () => who().ship;
  const [service, setService] = createSignal<Service>();
  const [reply, setReply] = createSignal('');
  const [answer, setAnswer] = createSignal<number>();
  const port = createMemo(() => returnPort(ship().id));
  const delivery = createMemo(() => fuelQuote(game(), homePort(who()), fuel(), 1000));
  const shop = createMemo(() => workshopQuote(game(), who()));
  const tender = createMemo(() => localTender(who()));
  const [kind, setKind] = createSignal<Run>('cargo');
  const [crossing, setCrossing] = createSignal(false);
  const [topic, setTopic] = createSignal<Topic>();
  const bond = createMemo(() => standing(game(), who()));
  const lead = createMemo(() => topic() && heardAboard(game(), who(), topic()!));
  // Finishing a load can take the clock into the next posting window.
  // Keep the signed destination on screen until another offer is selected.
  const [booked, setBooked] = createSignal<string>();
  const offer = createMemo(() => game().jobs.find((job) => job.id === booked()) ?? captainOffer(game(), who(), kind(), crossing()));
  const recipient = createMemo(() => captainOf(offer().recipient));
  const agreement = createMemo(() => {
    const call = incomingHail(game());
    return call?.accepted && call.captain === who() ? call : undefined;
  });
  const incoming = createMemo(() => game().jobs.filter((job) => job.loaded && job.recipient === who().to));
  const selectRun = (next: Run, far: boolean) => {
    setReply('');
    setBooked(undefined);
    setKind(next);
    setCrossing(far);
    history.replaceState({ ...history.state, run: next, crossing: far, booked: undefined }, '');
  };
  const held = createMemo(() => game().jobs.find((job) => job.id === offer().id));
  const hold = () => missionHold(game(), offer());
  const repairReason = () => {
    const q = shop();
    if (!q) return;
    if (!q.worn) return 'Hull sound';
    if (game().hull >= q.ceiling) return 'Slip limit reached';
    if (!q.points) return 'Insufficient credits';
  };
  const stillDocked = () => {
    const held = props.deck.session().company;
    return held?.hardDock && held.to === who().to && alongside(props.deck, true) === who();
  };
  // A loading or repair order shows its duration before confirmation.
  // Run the deck clock through the quoted work while the clamps stay locked.
  const run = (move: (g: Game) => Did) => {
    if (!stillDocked()) return;
    let until: number | undefined;
    const captain = who();
    let progress = '';
    const made = act((g) => {
      const result = move(g);
      if ('game' in result) {
        if (result.game.busy !== g.busy) until = result.game.busy?.until;
        const before = standing(g, captain);
        const after = standing(result.game, captain);
        if (after.rank !== before.rank) {
          progress = ' I’ll give you ' + after.rank.rate + '% better prices from now on.';
          if (after.privateLead) progress += ' Ask me about private leads.';
          else if (after.priority) progress += ' Priority runs are yours now.';
        }
      }
      return result;
    }, true);
    if (made && until) props.deck.wait(until - props.deck.session().ship.clock.elapsed);
    setReply(last() + progress);
    return made;
  };
  const sign = () => {
    const id = offer().id;
    const sender = who();
    if (run((g) => signMission(g, sender, id))) {
      setBooked(id);
      history.replaceState({ ...history.state, booked: id }, '');
    }
  };
  const trade = (goods: GoodsId, pods: number) => {
    const seller = who();
    run((g) => tradePods(g, seller, goods, pods));
  };
  const transfer = () => {
    const { kg } = delivery();
    if (!kg || !stillDocked()) return;
    const paid = takeFuel(homePort(who()), kg);
    setReply(paid ? tonnes(paid.kg) + ' transferred for ' + cr(paid.cost) + '.' : last());
  };

  const hints = (key: Service) => {
    switch (key) {
      case 'trade': return duty(who()).stock.map(([goods]) => goodsNames[goods]).join(' · ');
      case 'repairs': return shop() ? slipName(who()) : 'Find a slip';
      case 'mission': return bond().priority ? 'Priority runs' : 'Ship & port runs';
      case 'rumours': return bond().privateLead ? 'Private lead' : 'Ships & ports';
      case 'reputation': {
        const next = bond().next;
        return next ? (next.points - bond().points) + ' to ' + next.name : 'All perks earned';
      }
      case 'fuel': return cr(delivery().perTonne) + ' / t';
      case 'talk': return 'Story & advice';
      case 'shuttle': return game().shuttle?.runs.length ? game().shuttle!.runs.length + ' in flight' : 'Earn in orbit';
    }
  };
  const referral = createMemo(() => introduction(game(), who()));
  const words = () => {
    if (reply()) return reply();
    switch (service()) {
      case 'reputation': return bond().memory?.last ?? 'I like to know who I’m dealing with. Move a few pods for me or see a delivery through.';
      case 'trade': return referral() ?? duty(who()).pitch;
      case 'repairs': {
        const q = shop();
        if (!q) return 'We have no slip. Ask Captain ' + tender().name + ' on ' + tender().ship.name + ' for a full repair.';
        if (!q.worn) return 'We’ve scanned your hull. There’s nothing to mend.';
        if (q.ceiling < q.max) return 'We can patch your hull up to ' + q.ceiling + ' points. For a full rebuild, try ' + tender().ship.name + '.';
        return 'We can put you on the slip now. The work takes ' + spoken(q.hours * HOUR) + ' and we’ll keep the collar locked.';
      }
      case 'mission': return kind() === 'priority' && !bond().priority
        ? 'I save my priority runs for people I trust. Earn ' + priorityTrust + ' trust with me and I’ll put you on the list.'
        : held() ? nextStep(game(), held()!) + '.' : game().taken.includes(offer().id)
        ? 'That job is closed. Check back on ' + momentAt(game(), nextSupply(game())) + '.'
        : offer().recipient ? dispatchBrief(offer()) : briefing(game(), who());
      case 'rumours': return bond().privateLead
        ? 'I can put in a word with a buyer for you. Ask for a private lead and I’ll make the call.'
        : 'Which would you like to hear about? I’ll put the details in your log.';
      case 'shuttle': return 'We share a daily passenger list and freight quota with the port. Ships and stations without a boat ask from here too.';
      case 'fuel': return 'I can order a transfer from ' + port().name + ' at the harbour rate. To visit in person, undock and choose Return to port.';
      case 'talk': return answer() === 0 ? who().reply : answer() === 1 ? who().tip : greeting(game(), who());
      default: {
        const call = agreement();
        if (call?.kind === 'distress') return 'You made it, ' + game().name + '! I’ve cleared a path for your crew. Can you seal the breach?';
        if (call?.kind === 'trade') return call.need
          ? 'I’ll hold your price. We still need ' + call.need + ' more ' + (call.need === 1 ? 'pod' : 'pods') + ' of ' + goodsNames[call.goods].toLowerCase() + '.'
          : 'Good to see you, ' + game().name + '. I have ' + cr(call.pay) + ' ready for your ' + goodsNames[call.goods].toLowerCase() + '.';
        return incoming().length ? 'Welcome aboard. I have your manifest here. Let’s check the delivery and settle up.'
          : referral() ?? greeting(game(), who());
      }
    }
  };

  let screen!: HTMLElement;
  let panel!: HTMLDivElement;
  const show = (next?: Service, question?: number) => {
    setService(next);
    setReply('');
    setAnswer(question);
    setTopic(undefined);
    panel.scrollTop = 0;
    screen.scrollTop = 0;
    panel.focus({ preventScroll: true });
  };
  const open = (next: Service, question?: number) => {
    const state = { ...history.state, bridgeService: next, run: kind(), crossing: crossing() };
    if (history.state?.bridgeService) history.replaceState(state, '');
    else history.pushState(state, '');
    show(next, question);
  };
  const leave = () => {
    props.deck.undock(who().to);
    if (history.state?.unchartedBridge) history.go(history.state?.bridgeService ? -2 : -1);
  };
  onSettled(() => {
    const previous = document.activeElement;
    screen.focus({ preventScroll: true });
    const keys = (event: KeyboardEvent) => {
      if (screen.closest('[data-aboard]') || screen.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (service()) history.back();
        else leave();
      } else if (event.key === 'Tab') {
        const keys = screen.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not(dialog button)');
        const edge = event.shiftKey ? 0 : keys.length - 1;
        if (document.activeElement === keys[edge] || document.activeElement === screen) {
          event.preventDefault();
          keys[keys.length - 1 - edge]?.focus();
        }
      } else if (/^[123]$/.test(event.key)) {
        if (event.key === '3') open('fuel');
        else open('talk', Number(event.key) - 1);
      }
      event.stopPropagation();
    };
    if (!history.state?.unchartedBridge) history.pushState({ ...history.state, unchartedBridge: true }, '');
    const restore = () => {
      setKind(contracts.find((entry) => entry.id === history.state?.run)?.id ?? 'cargo');
      setCrossing(history.state?.crossing === true);
      setBooked(history.state?.booked);
      show(services.find((s) => s.key === history.state?.bridgeService)?.key);
    };
    if (history.state?.bridgeService) restore();
    const back = () => {
      if (screen.closest('[data-aboard]')) return;
      if (!history.state?.unchartedBridge) props.deck.undock(who().to);
      else restore();
    };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('popstate', back);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  });

  useDeckWord('town');
  return (
    <section ref={(el) => (screen = el)} class="uc-town uc-bridge" data-street="false" data-orbit="ship" data-service={service()}
      role="dialog" aria-modal="true" aria-label={'Aboard ' + ship().name} tabindex={-1} style={{ '--ink': '#d8d5cd' }}>
      <header class="uc-town-head">
        <div class="uc-town-art" data-conversation="true">
          <ContactArt name={who().name} contact={who()} room={who().room + ' aboard ' + ship().name} />
        </div>
        <div class="uc-town-title">
          <small><i class="uc-emblem" />{ship().id === 'moon' ? 'Lunar' : orbitName(ship().id)} orbit · {who().room}</small>
          <div class="uc-ship-name">
            <h2>{ship().name}</h2>
            <Show when={ship().merchant}>
              <button class="uc-inspect" aria-label="View ship in 3D" onClick={() => props.deck.inspectShip(ship())}>3D</button>
            </Show>
          </div>
          <p>{ship().faction} · {ship().kind} · {ship().span.toLocaleString('en-US')} m</p>
        </div>
        <div class="uc-keeper" aria-live="polite">
          <div>
            <div class="uc-captain-name">
              <b>Captain {who().name}</b>
              <span class="uc-trust" data-earned={!!bond().points || undefined}>
                <Icon name="reputation" size={15} />{bond().rank.name} · {bond().points} trust
              </span>
            </div>
            <p>“{words()}”</p>
          </div>
        </div>
        <button class="uc-back" onClick={leave}>Undock <Show when={!service()}><kbd>Esc</kbd></Show></button>
      </header>
      <div class="uc-town-body" ref={(el) => (panel = el)} tabindex={-1}>
        <Show when={service()} fallback={<>
          <Show when={agreement()}>
            {(call) => <HailWork call={call()} game={game()} deck={props.deck} run={run} />}
          </Show>
          <For each={incoming()}>
            {(job) => {
              const due = () => settlement(game(), job);
              const deliver = () => {
                const passage = props.deck.status().passage;
                run((g) => handOver(g, job.id, passage));
              };
              return (
                <section class="uc-offer uc-incoming">
                  <strong>Delivery for {ship().name}</strong>
                  <span>{manifest(job)}</span>
                  <span>{job.client} · {due().late ? daysOf(due().late) + ' late' : 'On time'}
                    {due().tip ? ' · ' + cr(due().tip) + ' bonus included' : ''}
                  </span>
                  <button class="uc-go" onClick={deliver}><Icon name="paid" size={17} />Hand over · {cr(due().total)}</button>
                </section>
              );
            }}
          </For>
          <div class="uc-services">
            <For each={services}>
              {(entry) => (
                <button data-open={entry.key} onClick={() => open(entry.key)}>
                  <Icon name={entry.icon} size={23} />
                  <span><b>{entry.label}</b><small>{hints(entry.key)}</small></span>
                </button>
              )}
            </For>
          </div>
        </>}>
          <div class="uc-service">
            <header>
              <button onClick={() => history.back()} aria-keyshortcuts="Escape">‹ Services</button>
              <h3>{services.find((s) => s.key === service())?.label}</h3>
            </header>
            <Show when={service() === 'reputation'}>
              <Reputation game={game()} captain={who()} />
            </Show>
            <Show when={service() === 'shuttle'}>
              <ShuttleRuns deck={props.deck} ui={props.ui} sent={(cradle) => props.ui.watch(cradle)} />
            </Show>
            <Show when={service() === 'trade'}>
              <Trade game={game()} captain={who()} onDeal={trade} />
            </Show>
            <Show when={service() === 'repairs'}>
              <Show when={shop()} fallback={
                <p class="uc-brief">Undock and open Nearby → {tender().ship.name}. Repairs cost {cr(duty(tender()).workshop!.rate)} per point.</p>
              }>
                {(q) => (
                  <>
                    <div class="uc-offer">
                      <strong>Hull integrity · {game().hull} / {q().max}</strong>
                      <progress value={game().hull} max={q().max} aria-label="Hull integrity" />
                      <span>{cr(q().rate)} per point · Slip limit {q().ceiling} · {span(q().hours * HOUR)}</span>
                    </div>
                    <button class="uc-go" disabled={!!repairReason()} onClick={() => run((g) => shipRepair(g, who()))}>
                      <Icon name="yard" size={18} />{repairReason() ?? 'Repair ' + q().points + ' points · ' + cr(q().cost)}
                    </button>
                  </>
                )}
              </Show>
            </Show>
            <Show when={service() === 'mission'}>
              <div class="uc-route-tabs" role="group" aria-label="Mission type">
                <For each={contracts}>
                  {(entry) => (
                    <button data-priority={entry.id === 'priority' || undefined} aria-pressed={kind() === entry.id ? 'true' : 'false'} onClick={() => selectRun(entry.id, crossing())}>
                      {entry.name}
                    </button>
                  )}
                </For>
              </div>
              <Show when={kind() !== 'priority' || bond().priority} fallback={<>
                <p class="uc-brief">Carry a crew and five pods on a shorter deadline for 50% more pay.</p>
                <button class="uc-cmd" onClick={() => open('reputation')}>
                  <Icon name="reputation" size={20} /><b>Priority runs</b><small>{bond().points} / {priorityTrust} trust</small>
                </button>
              </>}>
                <Show when={recipient() && (ship().id === 'earth' || ship().id === 'moon')}>
                  <div class="uc-route-tabs" role="group" aria-label="Receiving orbit">
                    <For each={['earth', 'moon'] as const}>
                      {(world) => (
                        <button aria-pressed={recipient()?.ship.id === world ? 'true' : 'false'}
                          onClick={() => selectRun(kind(), ship().id !== world)}>
                          {world === 'earth' ? 'Earth' : 'Moon'} · {ship().id === world ? 'Local' : 'Crossing'}
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
                <div class="uc-offer">
                  <Show when={offer().priority}><small class="uc-known">Priority · 50% extra included</small></Show>
                  <strong>{recipient() ? 'Deliver to ' + recipient()!.ship.name : offer().title}</strong>
                  <span>{manifest(offer())}</span>
                  <span>{recipient() ? 'Capt. ' + recipient()!.name : towns[offer().to].name} · {daysOf(offer().days)} · {cr(payOf(game(), offer()))}</span>
                  <Show when={offer().party && fares[offer().party!].tip}><span>Bonus · {fares[offer().party!].asks}</span></Show>
                </div>
                <Show when={held()} fallback={
                  <Show when={!hold()} fallback={<p class="uc-brief">{hold()}</p>}>
                    <button class="uc-go" onClick={sign}>
                      <Icon name="pod" size={18} />Accept &amp; load · {span(loadHours(game(), offer()) * HOUR)}
                    </button>
                  </Show>
                }>
                  <CourseKey target={offer().recipient ?? offer().to} deck={props.deck} ui={props.ui} onLeave={leave} />
                </Show>
              </Show>
            </Show>
            <Show when={service() === 'rumours'}>
              <div class="uc-cmds">
                <button class="uc-cmd uc-private" onClick={() => {
                  if (!bond().privateLead) return open('reputation');
                  const captain = who();
                  setTopic('private');
                  run((g) => askAround(g, captain, 'private'));
                }}>
                  <Icon name="reputation" size={21} />
                  <b>Private lead</b>
                  <small>{!bond().privateLead ? bond().points + ' / ' + privateTrust + ' trust' : heardAboard(game(), who(), 'private') ? 'Saved' : '+' + privatePremium + '% bid'}</small>
                </button>
                <For each={['ship', 'port'] as const}>
                  {(topic) => (
                    <button class="uc-cmd" onClick={() => { setTopic(topic); run((g) => askAround(g, who(), topic)); }}>
                      <Icon name={topic === 'ship' ? 'wren' : 'harbour'} size={21} />
                      <b>{topic === 'ship' ? 'Other ships' : 'Port markets'}</b>
                      <small>{heardAboard(game(), who(), topic) ? 'Saved' : 'Ask'}</small>
                    </button>
                  )}
                </For>
              </div>
              <Show when={lead()}>
                {(report) => <CourseKey target={rumourTarget(report(), game().at)} deck={props.deck} ui={props.ui} onLeave={leave} />}
              </Show>
              <p class="uc-brief">Your notes are in the log. Fresh reports on {momentAt(game(), nextSupply(game()))}.</p>
            </Show>
            <Show when={service() === 'fuel'}>
              <p class="uc-brief">{cr(delivery().perTonne)} per tonne · {Math.floor(delivery().room).toLocaleString('en-US')} kg space left</p>
              <button class="uc-go" disabled={!delivery().kg} onClick={transfer}>
                <Icon name="fuel" size={18} />
                {delivery().kg ? 'Buy ' + tonnes(delivery().kg) + ' · ' + cr(delivery().cost) : delivery().full ? 'Tanks full' : 'Insufficient credits'}
              </button>
            </Show>
            <Show when={service() === 'talk'}>
              <div class="uc-cmds">
                <For each={[who().question, 'Any advice for my crew?']}>
                  {(item, index) => (
                    <button class="uc-cmd" aria-pressed={answer() === index() ? 'true' : 'false'} onClick={() => setAnswer(index())}>
                      <kbd>{index() + 1}</kbd><b>{item}</b><span aria-hidden="true">›</span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </Show>
      </div>
      <PortFooter deck={props.deck} ui={props.ui} room={ship().name} fallback={'We’re hard docked with ' + ship().name + '. Check the captain’s offers before we undock.'}>
        <div class="uc-state uc-shore-state" aria-label="The ship">
          <span class="uc-clamped"><i class="uc-emblem" />Hard docked</span>
          <ShipState deck={props.deck} ui={props.ui} />
        </div>
      </PortFooter>
    </section>
  );
}
