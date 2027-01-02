import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { turnRound } from '~/engine/aurora/turn-round';
import type { AirDeck, DeckFlight, DeckMark } from '~/engine/deck-board';
import type { SquadronStatus } from '~/engine/admiral-deck';
import { clock } from '~/engine/vessel-battle';
import type { CacDesk } from './desk';
import type { Sortie } from '~/engine/deck-orders';
import { sendOut, sortieOf } from './sorties';

const time = (seconds: number) => clock(Math.ceil(Math.max(0, seconds)));
const percent = (share: number) => Math.round(100 * share) + '%';
const work = {
  Waiting: 'waits for a crew',
  Stow: 'going to her stand',
  Fuel: 'fuelling',
  Arms: 'arming',
  Patch: 'being patched',
};

/** One fighter in words, for a pointer that rests on her and for a screen reader. */
function inWords(craft: DeckMark) {
  const left = craft.seconds === undefined ? '' : ', ' + time(craft.seconds);
  const state =
    craft.state === 'Turn-round'
      ? work[craft.step!] + ', ready in ' + time(craft.seconds!)
      : craft.state === 'Homeward'
        ? 'coming home' + left
        : craft.state.toLowerCase() + (craft.state === 'Landing' ? left : '');
  if (craft.state === 'Lost') return craft.number + ': lost';
  return (
    craft.number +
    ': ' +
    state +
    ' · fuel ' +
    percent(craft.fuel) +
    (craft.hull < 1 ? ' · hull ' + percent(craft.hull) : '')
  );
}
const short: Record<DeckFlight['state'], string> = {
  Ready: 'Ready',
  'On alert': 'Alert',
  'Low fuel': 'Low fuel',
  'Turn-round': 'Below',
  Launching: 'Going',
  Out: 'Out',
  Homeward: 'Home',
  Landing: 'Lands',
  Lost: 'Lost',
};

/** The flight deck: every fighter of the wing, when each flight can go, and what an order costs in time. */
export function DeckRail(props: { desk: CacDesk }) {
  const air = () => props.desk.air();
  const [picked, pick] = createSignal<string>();
  const flight = createMemo(() => air().deck?.flights.find((f) => f.id === picked()));
  const choose = (f: DeckFlight) => {
    const again = picked() === f.id;
    pick(again ? undefined : f.id);
    if (!again && f.out) props.desk.choose(f.id);
  };
  return (
    <Show when={air().deck}>
      {(deck) => (
        <section class="cac-deck" aria-label="Flight deck">
          <Show when={flight()} fallback={<Desk desk={props.desk} deck={deck()} />}>
            {(f) => <Orders desk={props.desk} flight={f()} deck={deck()} close={() => pick(undefined)} />}
          </Show>
          <For each={air().squadrons} keyed={false}>
            {(squadron) => (
              <Squadron desk={props.desk} squadron={squadron()} deck={deck()} picked={picked()} choose={choose} />
            )}
          </For>
        </section>
      )}
    </Show>
  );
}

function Squadron(props: {
  desk: CacDesk;
  squadron: SquadronStatus;
  deck: AirDeck;
  picked?: string;
  choose: (flight: DeckFlight) => void;
}) {
  const over = () => !!props.desk.air().result;
  const flights = () => props.deck.flights.filter((f) => f.squadron === props.squadron.index);
  return (
    <div class="cac-squadron" data-stage={props.squadron.stage}>
      <strong>
        {props.squadron.call} <small>{flights()[0]?.type}</small>
      </strong>
      <div class="cac-flights">
        <For each={flights()} keyed={false}>
          {(flight) => (
            <button
              class="cac-berths"
              data-state={flight().state}
              data-alert={flight().alert}
              aria-pressed={props.picked === flight().id ? 'true' : 'false'}
              aria-label={flight().name + ', ' + flight().craft.map(inWords).join(', ')}
              title={flight().name + '\n' + flight().craft.map(inWords).join('\n')}
              onClick={() => props.choose(flight())}
            >
              <span>
                <For each={flight().craft} keyed={false}>
                  {(craft) => (
                    <i
                      data-state={craft().state}
                      data-hurt={craft().state !== 'Lost' && craft().hull < 1}
                      style={{ '--fuel': craft().fuel }}
                    />
                  )}
                </For>
              </span>
              <small>
                {short[flight().state]}
                <Show when={flight().seconds}>{(seconds) => <b>{time(seconds())}</b>}</Show>
              </small>
            </button>
          )}
        </For>
      </div>
      <button
        aria-label={'Launch all of ' + props.squadron.name}
        title={'Launch all ' + props.squadron.ready + ' that are ready'}
        disabled={over() || !props.squadron.ready || props.deck.clearing !== undefined}
        onClick={() => props.desk.controls().deploy('eagles', true, props.squadron.index)}
      >
        <Glyph name="rocket" size={15} />
      </button>
      <button
        aria-label={'Recall ' + props.squadron.name}
        title={'Call all of ' + props.squadron.call + ' home'}
        disabled={!props.squadron.out || props.squadron.returning === props.squadron.out}
        onClick={() => props.desk.controls().recall({ squadron: props.squadron.index })}
      >
        <Glyph name="down" size={15} />
      </button>
    </div>
  );
}

/** The deck as a whole: the tubes, the way down, the crews below. */
function Desk(props: { desk: CacDesk; deck: AirDeck }) {
  const coming = () => props.deck.landings.length;
  const last = () => Math.max(...props.deck.landings.map((landing) => landing.seconds));
  const busy = () => Math.max(...props.deck.tubes);
  const clearing = () => props.deck.clearing !== undefined;
  return (
    <div class="cac-tower">
      <dl>
        <dt>Launch</dt>
        <dd data-held={clearing()}>
          {clearing()
            ? 'Held'
            : props.deck.launching
              ? props.deck.launching + ' going · tubes free in ' + time(busy())
              : props.deck.tubes.length +
                (props.deck.tubes.length < 12 ? ' tubes · one flight every ' : ' tubes · one squadron every ') +
                props.deck.cycle +
                ' s'}
        </dd>
        <dt>Landing</dt>
        <dd data-held={!!props.deck.hold}>
          {props.deck.hold ?? (coming() ? coming() + ' in line · last below in ' + time(last()) : 'Nobody in line')}
        </dd>
        <dt>Below</dt>
        <dd>
          {props.deck.crews.busy
            ? props.deck.crews.busy +
              ' in hand' +
              (props.deck.crews.waiting ? ' · ' + props.deck.crews.waiting + ' wait for a crew' : '')
            : 'Crews stand by'}
        </dd>
      </dl>
      <div class="cac-deeds">
        <Show when={props.deck.apron}>
          <Deed
            name={clearing() ? 'Open deck' : 'Clear deck'}
            cost={
              clearing()
                ? props.deck.clearing
                  ? 'Apron free in ' + time(props.deck.clearing)
                  : 'Apron free'
                : props.deck.saves > 5
                  ? 'Lands them ' + time(props.deck.saves) + ' sooner'
                  : 'Takes ' + time(turnRound.clear) + ', holds launches'
            }
            pressed={clearing()}
            onPress={() => props.desk.controls().onDeck((deck) => deck.clear(!deck.clearing))}
          />
        </Show>
        <Deed
          name={'Recall low' + (props.deck.low.length ? ' · ' + props.deck.low.length : '')}
          cost={props.deck.lowHome === undefined ? 'Nobody is low on fuel' : 'Below in ' + time(props.deck.lowHome)}
          urgent={props.deck.low.length > 0}
          disabled={!props.deck.low.length}
          onPress={() => {
            const { low } = props.deck;
            props.desk
              .controls()
              .onDeck((deck, game) => void deck.recall(game.units.filter((u) => low.includes(u.id))));
          }}
        />
      </div>
    </div>
  );
}

/** What can be done with one flight, each with its price in time. */
function Orders(props: { desk: CacDesk; deck: AirDeck; flight: DeckFlight; close: () => void }) {
  const sortie = createMemo(() => sortieOf(props.desk));
  const over = () => !!props.desk.air().result;
  const clearing = () => props.deck.clearing !== undefined;
  // Those who are ready go first. If none is, her crews have to stop.
  const early = () => (props.flight.ready ? undefined : props.flight.early);
  const away = () => early()?.away ?? props.flight.away;
  const held = () =>
    over()
      ? 'The fight is over'
      : clearing()
        ? 'Held, the deck is clear'
        : props.flight.ready || early()
          ? ''
          : props.flight.state === 'Turn-round'
            ? 'Not on her stand yet'
            : 'Nobody aboard';
  const price = () => {
    if (held()) return held();
    const going = early()?.craft ?? props.flight.ready;
    return (
      'Away in ' +
      time(away()!) +
      (going < props.flight.living ? ', ' + going + ' of ' + props.flight.living : '') +
      (early() ? ', ' + percent(early()!.fuel) + ' fuel' : '')
    );
  };
  function go(order?: Sortie) {
    sendOut(props.desk, props.flight, !!early(), order);
  }
  function recall() {
    const { flight } = props;
    props.desk.controls().onDeck((deck) => void deck.recall(deck.flight(flight).flatMap((s) => s.unit ?? [])));
  }
  function standTo() {
    const named = props.flight.alert ? undefined : props.flight;
    props.desk.controls().onDeck((deck) => deck.standTo(named));
  }
  const calls = () => props.flight.home !== undefined;
  return (
    <div class="cac-tower" data-flight>
      <h3>
        {props.flight.name}
        <small>
          {props.flight.living} of {props.flight.craft.length} · {short[props.flight.state]}
        </small>
        <button aria-label="Back to the whole deck" onClick={() => props.close()}>
          <Glyph name="close" size={14} />
        </button>
      </h3>
      <div class="cac-deeds">
        <Show
          when={!calls()}
          fallback={
            <Deed
              name="Recall"
              cost={'Below in ' + time(props.flight.home ?? 0) + ', ready in ' + time(props.flight.again ?? 0)}
              onPress={recall}
            />
          }
        >
          <Deed name={early() ? 'Launch early' : 'Launch'} cost={price()} disabled={!!held()} onPress={() => go()} />
        </Show>
        <Show when={!calls() && sortie()}>
          {(s) => (
            <Deed
              name={s().words}
              cost={held() || s().blocked || s().whom + ', a' + price().slice(1)}
              disabled={!!held() || !!s().blocked}
              onPress={() => go(s().order)}
            />
          )}
        </Show>
        <Deed
          name={props.flight.alert ? 'Stand down' : 'Alert'}
          cost={
            // With four tubes she stands in everybody's way.
            props.flight.alert || props.deck.tubes.length > 4
              ? 'Goes by herself at the next raid'
              : 'Goes by herself. Others +' + turnRound.swap + '\u00a0s'
          }
          pressed={props.flight.alert}
          disabled={over() || !props.flight.living}
          onPress={standTo}
        />
      </div>
    </div>
  );
}

function Deed(props: {
  name: string;
  cost: string;
  onPress: () => void;
  disabled?: boolean;
  pressed?: boolean;
  urgent?: boolean;
}) {
  return (
    <button
      data-urgent={!!props.urgent}
      aria-pressed={props.pressed === undefined ? undefined : props.pressed ? 'true' : 'false'}
      disabled={props.disabled}
      onClick={() => props.onPress()}
    >
      <strong>{props.name}</strong>
      <small>{props.cost}</small>
    </button>
  );
}
