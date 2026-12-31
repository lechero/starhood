import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { DEAR_ROUND, ROUND, ROUNDS_A_CALL, fresh, round, rumourKinds } from '~/lib/uncharted/bar';
import { berthFor, dismiss, hire, looking, payOff, people, stationNames, wagesPerDay, type Person } from '~/lib/uncharted/crew';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { hoursLeft } from '~/lib/uncharted/game';
import { towns } from '~/lib/uncharted/towns';
import { cr, type Game, type Mate, type RumourKind, type TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import { CounterTabs } from './CounterTabs';
import { CourseKey } from './CourseKey';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';

const tabs = [
  { id: 'rumours', label: 'Rumours', icon: 'bar' },
  { id: 'hire', label: 'Hiring', icon: 'cabin' },
  { id: 'crew', label: 'Crew', icon: 'crew' },
] as const;
const topics = {
  price: 'Prices', job: 'Jobs', claim: 'Claims', raider: 'Raiders', crew: 'Crew', ship: 'Ship', port: 'Port',
};
const marks = {
  price: 'exchange', job: 'jobs', claim: 'claim', raider: 'raider', crew: 'crew', ship: 'hull', port: 'harbour',
} as const;

interface BarProps { deck: DeckFrame; ui: Ui; town: TownId; onLeave: () => void }

export function Bar(props: BarProps) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [view, setView] = createSignal<typeof tabs[number]['id']>('rumours');
  const bunks = () => sheet(game()).bunks;
  function changeCrew(move: typeof hire, id: string) {
    const town = props.town;
    act(g => move(g, town, id));
  }
  return (
    <div class="uc-office uc-counter">
      <CounterTabs label="Bar" tabs={tabs} active={view()} onTab={setView} ui={props.ui} />
      <Show when={view() === 'rumours'} fallback={
        <>
          <div class="uc-takings">
            <span><Icon name="cabin" /> {game().crew.length} / {bunks()} bunks</span>
            <div class="uc-level"><i style={{ width: game().crew.length / bunks() * 100 + '%' }} /></div>
            <b><Icon name="purse" /> {cr(wagesPerDay(game()))} / day</b>
          </div>
          <Show when={view() === 'hire'} fallback={
            <For each={game().crew} keyed={mate => mate.id} fallback={<p class="uc-counter-note">No crew aboard. Check Hiring for people looking for a berth.</p>}>
              {mate => <Shipmate game={game()} mate={mate()} onDismiss={() => changeCrew(dismiss, mate().id)} />}
            </For>
          }>
            <For each={looking(game(), props.town)} fallback={<p class="uc-counter-note">Nobody is looking for a berth here today.</p>}>
              {person => <Applicant game={game()} person={person} onHire={() => changeCrew(hire, person.id)} />}
            </For>
          </Show>
        </>
      }>
        <Rumours {...props} />
      </Show>
    </div>
  );
}

function Rumours(props: BarProps) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [pick, choose] = createSignal<RumourKind>();
  const left = () => ROUNDS_A_CALL - (game().call?.rounds ?? 0);
  const available = createMemo(() => new Set(fresh(game(), props.town).map(r => r.kind)));
  const topic = createMemo(() => {
    const chosen = pick();
    return chosen && available().has(chosen) ? chosen : rumourKinds.find(k => available().has(k));
  });
  const reports = createMemo(() => game().rumours.filter(r => r.until > game().at));
  const order = (kind?: RumourKind) => act(g => round(g, kind));
  return (
    <>
      <div class="uc-takings">
        <span class="uc-rounds">
          <For each={Array.from({ length: ROUNDS_A_CALL }, (_, i) => i)}>{i =>
            <i data-used={i >= left()}><Icon name="bar" size={18} /></i>
          }</For>
          {left()} {left() === 1 ? 'round' : 'rounds'} left
        </span>
        <b><Icon name="purse" /> {cr(game().purse)}</b>
      </div>
      <Show when={left() > 0 && topic()} fallback={
        <p class="uc-counter-note">{left() ? 'Nothing new to tell today.' : 'Last round served. Come back next call.'}</p>
      }>
        <button class="uc-payment uc-round" disabled={game().purse < ROUND} onClick={() => order()}>
          <Icon name="bar" size={28} />
          <span>Buy a round<small>Hear one new rumour on any topic.</small></span>
          <b>{cr(ROUND)}</b>
        </button>
        <section class="uc-supply uc-bottle">
          <header><div><h3>The good bottle</h3><small>Choose what to ask about.</small></div></header>
          <div class="uc-topics" role="group" aria-label="What to ask about">
            <For each={rumourKinds}>{kind =>
              <button aria-label={'Ask about ' + topics[kind].toLowerCase()} disabled={!available().has(kind)} aria-pressed={topic() === kind ? 'true' : 'false'}
                onClick={() => choose(kind)}>
                <Icon name={marks[kind]} size={23} /> {topics[kind]}
              </button>
            }</For>
          </div>
          <button class="uc-counter-action" disabled={game().purse < DEAR_ROUND} onClick={() => order(topic())}>
            Buy the good bottle <b>{cr(DEAR_ROUND)}</b>
          </button>
          <Show when={game().purse < DEAR_ROUND}>
            <p>{game().purse < ROUND ? 'Not enough credits for a round.' : 'Not enough credits for the good bottle.'}</p>
          </Show>
        </section>
      </Show>
      <Show when={reports().length}>
        <h3 class="uc-notes-title">What you’ve heard</h3>
        <For each={reports()} keyed={r => r.id}>{r =>
          <article class="uc-heard">
            <header>
              <Icon name={marks[r().lead ?? r().kind]} />
              <strong>{r().premium ? 'Private' : topics[r().lead ?? r().kind]}</strong>
              <span>{r().source ? 'Aboard ' + r().source : towns[r().town].name}</span>
              <small>{hoursLeft(r().until - game().at)} left</small>
            </header>
            <p>{r().text}</p>
            <CourseKey target={rumourTarget(r(), game().at)} deck={props.deck} ui={props.ui} onLeave={props.onLeave} />
          </article>
        }</For>
      </Show>
    </>
  );
}

function Identity(props: { person: Person | Mate }) {
  return (
    <header>
      <Portrait id={props.person.id} size={62} label={props.person.name} />
      <div>
        <strong>{props.person.name}</strong>
        <span>{stationNames[props.person.station]} · Skill {props.person.skill}</span>
      </div>
      <b>{cr(props.person.wage)}<small>per day</small></b>
    </header>
  );
}

function Applicant(props: { game: Game; person: Person; onHire: () => void }) {
  const berth = createMemo(() => berthFor(props.game, props.person));
  return (
    <article class="uc-shipmate">
      <Identity person={props.person} />
      <p>{props.person.was} “{props.person.says}”</p>
      <Show when={props.person.trait}><small>{props.person.trait}</small></Show>
      <footer>
        <Show when={berth().replaces}>{mate => <small>Replaces {mate().name}</small>}</Show>
        <button class="uc-counter-action" disabled={berth().full} onClick={() => props.onHire()}>
          {berth().full ? 'No free bunks' : 'Sign on'}
        </button>
      </footer>
    </article>
  );
}

function Shipmate(props: { game: Game; mate: Mate; onDismiss: () => void }) {
  const [leaving, confirm] = createSignal(false);
  const share = () => payOff(props.game, props.mate);
  return (
    <article class="uc-shipmate">
      <Identity person={props.mate} />
      <Show when={people[props.mate.id]?.trait}>{trait => <p>{trait()}</p>}</Show>
      <footer>
        <small>{cr(share())} owed</small>
        <Show when={leaving()} fallback={
          <button class="uc-counter-action" data-quiet onClick={() => confirm(true)}>Let go</button>
        }>
          <button class="uc-counter-action" data-quiet onClick={() => confirm(false)}>Keep</button>
          <button class="uc-counter-action" data-dismiss onClick={() => props.onDismiss()}>Confirm release</button>
        </Show>
      </footer>
    </article>
  );
}
