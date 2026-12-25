import type { JSX } from '@solidjs/web';
import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import {
  huntCall,
  huntStep,
  huntSteps,
  huntWord,
  huntsCall,
  type HuntCard,
  type HuntPicture,
} from '~/engine/hunt-picture';
import type { WorldWork } from '~/engine/raid-watch';
import { HEAD_MONEY, backersLine, hullsText, reporterLine } from '~/lib/vessel/raid-report';
import { spanText } from '~/lib/vessel/threat';
import { FACTIONS } from '~/lib/world/factions';
import { cr } from './FreightPanel';
import type { ManageStart } from './ManageBoard';
import './admiral-boards.css';

const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';
const many = (n: number, one: string, more = one + 's') => n + ' ' + (n === 1 ? one : more);

// What the raiders prey on there, from the stations' own books.
function stakeLine(card: HuntCard) {
  const { stake, shipping } = card.report;
  const trade = many(stake.stations, 'station') + ' taking ' + cr(stake.takings) + ' a shift';
  const ships = shipping.length ? ' and the ' + many(shipping.length, 'freighter') + ' that call' : '';
  const purse = backersLine(stake);
  return 'They prey on ' + trade + ships + '.' + (purse ? ' ' + purse + ' add to the purse.' : '');
}

// The other work of a world: what a ship that lies there for the hunt can turn to.
function Work(props: { card: HuntCard; work: WorldWork; manage: (start: ManageStart) => void }) {
  const sites = () => {
    const { sites } = props.work;
    const proven = sites.filter((site) => site.proven);
    const names = proven.map((site) => site.name + ' ' + kg(site.haul)).join(' · ');
    const blind = sites.length - proven.length;
    return (names || 'No proven ground') + (blind ? ' · ' + blind + ' unproven' : '');
  };
  const jobs = () => {
    const { count, best, out } = props.work.jobs;
    if (!count) return out ? many(out, 'run') + ' out' : 'Nothing posted this shift';
    return many(count, 'job') + ' posted · best ' + cr(best) + (out ? ' · ' + many(out, 'run') + ' out' : '');
  };
  const stations = () => {
    const { count, held, dividends } = props.work.stations;
    return many(count, 'station') + (held ? ' · shares in ' + held + ' pay ' + cr(dividends) + ' a shift' : ' · none of them yours');
  };
  const hold = () => (props.card.here ? undefined : 'Open to her craft once Aurora lies at ' + props.card.name);
  const rows = (): [name: string, text: string, glyph: 'industry' | 'jobs' | 'station', start: ManageStart][] => [
    ['Mine', sites(), 'industry', { tab: 'Resources' }],
    ['Cargo jobs', jobs(), 'jobs', { tab: 'Cargo jobs' }],
    ['Stations', stations(), 'station', { tab: 'Stations' }],
  ];
  return (
    <div class="cb-work">
      <h4>{props.card.here ? 'While you are here' : 'Work at ' + props.card.name}</h4>
      <For each={rows()} keyed={false}>
        {(row) => (
          <button disabled={!props.card.here} title={hold()} onClick={() => props.manage(row()[3])}>
            <Glyph name={row()[2]} size={15} />
            <b>{row()[0]}</b>
            <span>{row()[1]}</span>
          </button>
        )}
      </For>
      <Show when={hold()}>{(text) => <p>{text()}.</p>}</Show>
    </div>
  );
}

export function ContractBoard(props: {
  picture: HuntPicture;
  // What each world offers besides the hunt, by world.
  work: Record<string, WorldWork | undefined>;
  // The voyage clock a sweep keeps: whether it is held, and how to run it.
  clock: { held: boolean; toggle: () => void };
  // The switch between the boards.
  lead?: JSX.Element;
  // The world to open first.
  focus?: string;
  notice?: string;
  sign: (card: HuntCard) => void;
  drop: (world: string) => void;
  sweep: (world: string) => void;
  // Plot a course there, and why that cannot be done now.
  course: (world: string) => void;
  courseHold?: string;
  // The chart where interceptors are sent, when it can be opened.
  intercepts?: (world: string) => void;
  battle: { hold?: string; on: boolean; run: () => void };
  show: (world: string) => void;
  manage: (start: ManageStart) => void;
  close: () => void;
}) {
  const [picked, setPicked] = createSignal<string | undefined>(() => props.focus);
  const [dropping, setDropping] = createSignal<string>();
  const open = () => picked() ?? props.picture.lead?.world ?? props.picture.cards[0]?.world;
  const title = () =>
    props.picture.inHand
      ? props.picture.inHand + ' in hand'
      : props.picture.onOffer
        ? props.picture.onOffer + ' on offer'
        : 'Lanes quiet';
  const state = (card: HuntCard) =>
    card.state === 'hand'
      ? huntWord(card)
      : card.state === 'offer'
        ? 'Bounty on offer'
        : card.quietFor === undefined
          ? 'Quiet'
          : 'Quiet ' + spanText(card.quietFor);
  return (
    <section class="am-board tb cb" aria-label="Contracts" data-hand={props.picture.inHand > 0}>
      {props.lead}
      <header class="tb-head">
        <div>
          <small>Contracts</small>
          <h2>{title()}</h2>
        </div>
        <dl>
          <div>
            <dt>On offer</dt>
            <dd>{props.picture.onOffer}</dd>
          </div>
          <div>
            <dt>Paid</dt>
            <dd>{props.picture.done}</dd>
          </div>
          <div>
            <dt>Earned</dt>
            <dd>{cr(props.picture.earned)}</dd>
          </div>
        </dl>
        <button class="tb-close" aria-label="Close contracts" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <p class="tb-call" role="status">
        {props.notice || huntsCall(props.picture)}
      </p>
      <div class="tb-body">
        <Show
          when={props.picture.cards.length}
          fallback={<p class="tb-empty">No local force reports raiders. A bounty is posted where one does.</p>}
        >
          <ol class="tb-groups">
            <For each={props.picture.cards} keyed={false}>
              {(card) => (
                <li class="tb-group cb-card" data-state={card().state} data-open={open() === card().world}>
                  <button
                    class="tb-row"
                    aria-expanded={open() === card().world ? 'true' : 'false'}
                    onClick={() => {
                      setDropping(undefined);
                      setPicked(card().world);
                    }}
                  >
                    <code>{card().state === 'hand' ? 'In hand' : card().state === 'offer' ? 'Offer' : 'Quiet'}</code>
                    <span class="tb-name">
                      <strong>{card().name}</strong>
                      <small>
                        {card().report.haven ? card().report.haven + ' · ' : ''}
                        {card().hulls ? many(card().hulls, 'raider') + ' at large' : 'nobody at large'}
                      </small>
                    </span>
                    <span class="tb-reach">
                      <b>{card().state === 'quiet' ? '—' : cr(card().bounty)}</b>
                      <small>{state(card())}</small>
                    </span>
                    <Show when={card().stage === 'sweeping'}>
                      <i class="tb-bar">
                        <b style={{ width: (100 * card().fix.progress).toFixed(1) + '%' }} />
                      </i>
                    </Show>
                  </button>
                  <Show when={open() === card().world}>
                    <div class="tb-detail cb-detail">
                      <Show when={card().state === 'quiet'}>
                        <p class="cb-say">{huntCall(card())}</p>
                      </Show>
                      {/* In hand, what to do comes first. On offer, what is offered. */}
                      <Show when={card().state === 'hand' && card().stage}>
                        {(stage) => (
                          <>
                            <ol class="cb-steps" aria-label="Where the hunt stands">
                              <For each={huntSteps(card())}>
                                {(name, i) => (
                                  <li
                                    data-done={i() < huntStep(stage())}
                                    aria-current={i() === huntStep(stage()) ? 'step' : undefined}
                                  >
                                    <i>{i() + 1}</i>
                                    <span>{name}</span>
                                  </li>
                                )}
                              </For>
                            </ol>
                            <Show when={props.notice || props.picture.lead?.world !== card().world}>
                              <p class="cb-say">{huntCall(card())}</p>
                            </Show>
                            <Show when={stage() === 'arrived' || stage() === 'fixed'}>
                              <p class="cb-note">
                                {stage() === 'arrived'
                                  ? 'A sweep keeps the voyage clock and is good only where it was made. Leaving the world gives it up.'
                                  : 'The fix holds while Aurora stays. If the fight is not won, the crews go to ground and are swept for again.'}
                              </p>
                            </Show>
                            <Show when={stage() === 'sweeping'}>
                              <div
                                class="cb-sweep"
                                role="progressbar"
                                aria-label="Sweep"
                                aria-valuemin="0"
                                aria-valuemax="100"
                                aria-valuenow={Math.floor(100 * card().fix.progress)}
                              >
                                <i>
                                  <b style={{ width: (100 * card().fix.progress).toFixed(1) + '%' }} />
                                </i>
                                <span>
                                  {Math.floor(100 * card().fix.progress)}% · {spanText(card().fix.left)} left
                                </span>
                              </div>
                            </Show>
                            <div class="cb-does">
                              <Show when={stage() === 'away'}>
                                <button
                                  class="cb-go"
                                  disabled={!!props.courseHold}
                                  title={props.courseHold ?? 'Plot Aurora’s course to ' + card().name}
                                  onClick={() => props.course(card().world)}
                                >
                                  <Glyph name="route" size={15} /> Plot a course
                                </button>
                                <Show when={props.intercepts}>
                                  <button
                                    title="Send ships of the fleet after them on the threat map"
                                    onClick={() => props.intercepts!(card().world)}
                                  >
                                    <Glyph name="focus" size={15} /> Send ships
                                  </button>
                                </Show>
                              </Show>
                              <Show when={stage() === 'arrived'}>
                                <button class="cb-go" onClick={() => props.sweep(card().world)}>
                                  <Glyph name="radar" size={15} /> Begin the sweep · {spanText(card().sweep)}
                                </button>
                              </Show>
                              <Show when={stage() === 'sweeping'}>
                                <button
                                  class="cb-go"
                                  data-running={!props.clock.held}
                                  title="A sweep keeps the voyage clock"
                                  onClick={() => props.clock.toggle()}
                                >
                                  <Glyph name={props.clock.held ? 'forward' : 'clockwise'} size={15} />
                                  {props.clock.held ? 'Run the clock' : 'Hold the clock'}
                                </button>
                              </Show>
                              <Show when={stage() === 'fixed'}>
                                <button
                                  class="cb-go cb-battle"
                                  disabled={!!props.battle.hold}
                                  title={props.battle.hold ?? 'Go to quarters and bring them in'}
                                  onClick={() => props.battle.run()}
                                >
                                  <Glyph name="shield" size={15} />{' '}
                                  {props.battle.on ? 'Return to battle' : 'Battle stations'}
                                </button>
                              </Show>
                              <button onClick={() => props.show(card().world)}>
                                <Glyph name="orbit" size={15} /> Chart
                              </button>
                            </div>
                          </>
                        )}
                      </Show>
                      <Show when={card().state === 'offer'}>
                        <dl>
                          <div>
                            <dt>Reported by</dt>
                            <dd>{reporterLine(card().report.reporter)}</dd>
                          </div>
                          <div>
                            <dt>Posted by</dt>
                            <dd>{FACTIONS[card().hunt?.issuer ?? card().report.reporter.faction].name}</dd>
                          </div>
                        </dl>
                        <p class="cb-say">
                          {stakeLine(card())}
                          <Show when={card().report.stake.own > 0}>
                            {' '}
                            Your own shares there pay {cr(card().report.stake.own)} a shift.
                          </Show>
                        </p>
                      </Show>
                      <Show when={card().state !== 'quiet'}>
                        <ul class="cb-crews">
                          <For each={card().crews} keyed={false}>
                            {(crew) => (
                              <li data-in={!!crew().by}>
                                <strong>
                                  {crew().name}
                                  <Show when={crew().hulls > 1}> ×{crew().hulls}</Show>
                                </strong>
                                <small>{crew().by ? 'Brought in by ' + crew().by : crew().doing}</small>
                                <em>{crew().by ? 'Subdued' : 'At large'}</em>
                              </li>
                            )}
                          </For>
                        </ul>
                      </Show>
                      <Show when={card().state === 'offer'}>
                        <div class="cb-does">
                          <button
                            class="cb-go"
                            disabled={!!card().hold}
                            title={card().hold ?? 'Sign for ' + hullsText(card().hulls)}
                            onClick={() => props.sign(card())}
                          >
                            <Glyph name="flag" size={15} /> Take the contract · {cr(card().bounty)}
                          </button>
                          <button onClick={() => props.show(card().world)}>
                            <Glyph name="orbit" size={15} /> Chart
                          </button>
                        </div>
                        <p class="cb-note">
                          {card().hold ??
                            'Paid in full when the last crew is brought in, by Aurora or by a ship of the fleet. Nothing is owed for giving it up.'}
                        </p>
                      </Show>
                      <Show when={card().state !== 'quiet' && props.work[card().world]}>
                        {(work) => <Work card={card()} work={work()} manage={props.manage} />}
                      </Show>
                      <Show when={card().state === 'hand'}>
                        <dl>
                          <div>
                            <dt>Reported by</dt>
                            <dd>{reporterLine(card().report.reporter)}</dd>
                          </div>
                          <div>
                            <dt>Posted by</dt>
                            <dd>{FACTIONS[card().hunt?.issuer ?? card().report.reporter.faction].name}</dd>
                          </div>
                        </dl>
                        <p class="cb-say">
                          {stakeLine(card())}
                          <Show when={card().report.stake.own > 0}>
                            {' '}
                            Your own shares there pay {cr(card().report.stake.own)} a shift.
                          </Show>
                        </p>
                      </Show>
                      <Show when={card().state === 'hand'}>
                        <button
                          class="cb-drop"
                          data-sure={dropping() === card().world}
                          onClick={() => {
                            if (dropping() !== card().world) return setDropping(card().world);
                            setDropping(undefined);
                            props.drop(card().world);
                          }}
                        >
                          {dropping() === card().world
                            ? 'Give it up? Nothing is paid. Press again.'
                            : 'Give up the contract'}
                        </button>
                      </Show>
                    </div>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </Show>
      </div>
      <footer class="tb-foot">
        <p>
          <b>How it pays</b>
          <span>
            {cr(HEAD_MONEY)} a hull and a shift of the trade they prey on. The force that reports them posts the bounty.
          </span>
        </p>
      </footer>
    </section>
  );
}
