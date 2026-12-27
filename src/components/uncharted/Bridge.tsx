import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import type { PassageQuote } from '~/engine/ship-session';
import { facilityKey } from '~/lib/flight/ship-stations';
import { callers, captainOf, returnPort, type Captain } from '~/lib/uncharted/captains';
import { castOffHold, hoursLeft } from '~/lib/uncharted/game';
import { daysAboard, fuelQuote } from '~/lib/uncharted/harbour';
import { cr, type Game } from '~/lib/uncharted/types';
import { ContactArt } from './art';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';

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

/** Local traffic is a second way into the chart's ordinary Fly to order.
 * Solve only on selection. A quote never advances the ship or opens a room. */
export function LocalFleet(props: Frame) {
  const orbit = createMemo(() => {
    const status = props.deck.status();
    if (props.deck.preview() || status.freeFlight) return;
    if (status.phase !== 'parked' && status.phase !== 'arrived') return;
    const world = props.deck.session().ship.reference.id;
    if (world === 'earth' || world === 'moon') return world;
  });
  const held = () => props.deck.status().passage;
  const [expanded, setExpanded] = createSignal<boolean>();
  const open = () => expanded() ?? !!held()?.to.startsWith('fleet/');
  const hold = () => castOffHold(props.deck.played() as Game);
  const [quote, setQuote] = createSignal<PassageQuote>();
  const [error, setError] = createSignal('');
  const review = (to: string) => {
    setError('');
    setQuote(quote()?.to === to ? undefined : props.deck.session().quotePassage(to));
  };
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
              <Icon name="wren" size={21} />Ships in {world() === 'earth' ? 'Earth' : 'lunar'} orbit
            </button>
            <Show when={open()}>
              <p>Rendezvous first, then choose Hard dock to meet the captain.</p>
              <For each={[
                ...(held()?.to.startsWith('fleet/') ? [facilityKey(returnPort(world()))] : []),
                ...callers.filter((c) => c.ship.id === world() && c.to !== held()?.to).map((c) => c.to),
              ]}>
                {(to) => (
                  <div class="uc-vessel">
                    <button aria-expanded={quote()?.to === to ? 'true' : 'false'} onClick={() => review(to)}>
                      <Show when={captainOf(to)} fallback={<><Icon name="harbour" size={25} /><span>Return to port<small>{returnPort(world()).name}</small></span></>}>
                        {(who) => (
                          <>
                            <img src={who().portrait} alt="" loading="lazy" />
                            <span>{who().ship.name}<small>{who().ship.faction} · {who().ship.kind}</small></span>
                          </>
                        )}
                      </Show>
                      <i aria-hidden="true">{quote()?.to === to ? '−' : '+'}</i>
                    </button>
                    <Show when={quote()?.to === to && quote()}>
                      {(offer) => {
                        const details = () => {
                          const q = offer();
                          return q.ok ? hoursLeft(q.seconds) + ' · ' + Math.ceil(q.fuel) + ' kg fuel' : q.reason;
                        };
                        return (
                          <div class="uc-proposal">
                            <span role="status">{error() || hold() || details()}</span>
                            <Show when={offer().ok && !hold()}>
                              <button class="uc-go" onClick={() => fly(to)}>Fly to {offer().name}</button>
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

export function Bridge(props: Frame & { captain: Captain }) {
  const { game, fuel, takeFuel, last } = usePlay(() => props.deck, () => props.ui);
  const who = () => props.captain;
  const ship = () => who().ship;
  const [answer, setAnswer] = createSignal<number>();
  const port = createMemo(() => returnPort(ship().id));
  const town = () => ship().id === 'moon' ? 'shackleton' : 'highport';
  const delivery = createMemo(() => fuelQuote(game(), town(), fuel(), 1000));
  const [receipt, setReceipt] = createSignal('');
  const transfer = () => {
    const { kg } = delivery();
    if (!kg) return;
    const paid = takeFuel(town(), kg);
    setReceipt(paid ? paid.kg.toLocaleString('en-US') + ' kg transferred. We’ve logged ' + cr(paid.cost) + ' against your account.' : last());
  };
  const options = createMemo(() => [
    [who().question, who().reply],
    ['Any advice for my crew?', who().tip],
    ['Where can I get fuel?', 'I can order a transfer from ' + port().name + ' at the harbour rate. To visit in person, undock and choose Return to port on the Port board.'],
  ]);
  const words = () => {
    if (answer() === 2 && receipt()) return receipt();
    return options()[answer() ?? -1]?.[1] ?? who().greeting;
  };
  let screen!: HTMLElement;
  const leave = () => {
    props.deck.undock(who().to);
    if (history.state?.unchartedBridge) history.back();
  };
  onSettled(() => {
    // While the clamps are locked, keyboard and touch belong to the bridge.
    const previous = document.activeElement;
    screen.focus({ preventScroll: true });
    const keys = (event: KeyboardEvent) => {
      if (screen.querySelector('.uc-portrait-view[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        leave();
      } else if (event.key === 'Tab') {
        const keys = screen.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not(dialog button)');
        const edge = event.shiftKey ? 0 : keys.length - 1;
        if (document.activeElement === keys[edge] || document.activeElement === screen) {
          event.preventDefault();
          keys[keys.length - 1 - edge]?.focus();
        }
      } else if (/^[123]$/.test(event.key)) setAnswer(Number(event.key) - 1);
      event.stopPropagation();
    };
    if (!history.state?.unchartedBridge) history.pushState({ ...history.state, unchartedBridge: true }, '');
    const back = () => {
      if (!history.state?.unchartedBridge) props.deck.undock(who().to);
    };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('popstate', back);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  });

  return (
    <section ref={(el) => (screen = el)} class="uc-town uc-bridge" data-street="false" data-orbit="ship" role="dialog" aria-modal="true"
      aria-label={'Aboard ' + ship().name} tabindex={-1} style={{ '--ink': '#8ee4ff' }}>
      <header class="uc-town-head">
        <div class="uc-town-art" data-conversation="true">
          <ContactArt name={who().name} contact={who()} room={who().room + ' aboard ' + ship().name} />
        </div>
        <div class="uc-town-title">
          <small><i class="uc-emblem" />{ship().id === 'moon' ? 'Lunar' : 'Earth'} orbit · {who().room}</small>
          <h2>{ship().name}</h2>
          <p>{ship().faction} · {ship().kind} · {ship().span.toLocaleString('en-US')} m</p>
        </div>
        <div class="uc-keeper" aria-live="polite">
          <div>
            <b>Captain {who().name}</b>
            <p>“{words()}”</p>
          </div>
        </div>
        <button class="uc-back" onClick={leave} aria-keyshortcuts="Escape">Undock <kbd>Esc</kbd></button>
      </header>
      <div class="uc-town-body">
        <div class="uc-cmds">
          <For each={options()}>
            {(item, index) => (
              <button class="uc-cmd" aria-pressed={answer() === index() ? 'true' : 'false'} onClick={() => setAnswer(index())}>
                <kbd>{index() + 1}</kbd><b>{item[0]}</b><span aria-hidden="true">›</span>
              </button>
            )}
          </For>
          <Show when={answer() === 2}>
            <button class="uc-go" disabled={!delivery().kg} onClick={transfer}>
              <Icon name="fuel" size={18} />
              {delivery().kg ? 'Buy ' + delivery().kg.toLocaleString('en-US') + ' kg · ' + cr(delivery().cost) : delivery().full ? 'Tanks full' : 'Insufficient credits'}
            </button>
          </Show>
        </div>
      </div>
      <footer class="uc-state">
        <span><i class="uc-emblem" />Hard docked</span>
        <span><Icon name="purse" size={18} /> {cr(game().purse)}</span>
        <span><Icon name="fuel" size={18} /> {Math.round(fuel()).toLocaleString('en-US')} kg</span>
        <span><Icon name="provisions" size={18} /> {Math.floor(daysAboard(game()))} days</span>
      </footer>
    </section>
  );
}
