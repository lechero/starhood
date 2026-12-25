import type { JSX } from '@solidjs/web';
import { createSignal, For, onSettled, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { chapterIds, chapters, storyTitle } from '~/lib/story/script';
import { SignalCard, StoryWork } from './StoryWork';
import { StoryFleet } from './StoryFleet';
import {
  goWords,
  nextGoal,
  span,
  type Go,
  type StoryAction,
  type StoryChart,
  type StoryView,
  type Tone,
} from '~/lib/story/story';
import './story-board.css';

// The story is told in four places on the Admiral deck: a board docked with
// the others, a line of orders over the chart, the notices that come in as
// things happen, and a card for each chapter's orders.
export interface StoryDoes {
  begin: () => void;
  leave: () => void;
  order: (action: StoryAction) => void;
  // Open the place in the game an order points at, and why that cannot be done now.
  go: (where: Go) => void;
  goHold: (where: Go) => string | undefined;
  // What that button says when the usual word would mislead.
  goWord?: (where: Go) => string | undefined;
  // Read the chapter's orders again.
  orders: () => void;
}
// The board has a page for the orders in hand, one for the ships and one for
// the work they are sent on.
export const storyPages = ['Orders', 'Task force', 'Assignments'] as const;
export type StoryPage = (typeof storyPages)[number];
export interface StoryNotice {
  n: number;
  text: string;
  tone: Tone;
}

const raidWords = { light: 'Raid warning', heavy: 'Heavy raid', clue: 'Raid · unknown escort' } as const;
const pct = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 100) + '%';
const names = (list: string[]) => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]);
const doneCount = (view: StoryView) => view.objectives.filter((goal) => goal.done).length;
// How long ago something was logged, on the voyage clock.
const ago = (now: number, at: number) => (now - at < 90 ? 'now' : span(now - at) + ' ago');
const kicker = (view: StoryView) =>
  view.complete ? 'Epilogue' : 'Chapter ' + (view.chapter.index + 1) + ' of ' + view.chapter.of;

/** What the story would say in a word or two, for a tab or a chip. */
export function storyWord(view?: StoryView) {
  if (!view) return 'Begin';
  // A tab has room for ten characters beside three others.
  if (view.raid) return view.raid.engaged ? 'Fighting' : 'Raid ' + span(view.raid.left);
  if (view.signals.length) return 'Signal';
  if (view.complete) return 'Contact';
  return chapters[view.chapter.id].short;
}
export const storyInk = (view?: StoryView) => (view?.raid ? '#ff8674' : view?.complete ? '#7dffcf' : '#c4b5ff');

function Meter(props: { have: number; need: number; unit?: string }) {
  return (
    <span class="sb-meter">
      <i>
        <u style={{ width: pct(props.have / Math.max(1, props.need)) }} />
      </i>
      <code>
        {Math.min(props.have, props.need).toLocaleString('en-US')} / {props.need.toLocaleString('en-US')}
        {props.unit ? ' ' + props.unit : ''}
      </code>
    </span>
  );
}

// Where the search stands, drawn round the Sun. Distance is compressed so
// the belt and the far zones fit one scope.
const SCOPE = 150;
const reach = (au: number) => 14 + (SCOPE - 30) * Math.sqrt(Math.min(au, 15) / 15);
const spot = (fix: { au: number; bearing: number }): [number, number] => [
  SCOPE + reach(fix.au) * Math.cos(fix.bearing),
  SCOPE - reach(fix.au) * Math.sin(fix.bearing),
];
function ReconChart(props: { chart: StoryChart; zones: NonNullable<StoryView['recon']>['zones'] }) {
  const from = () => spot(props.chart.aurora);
  return (
    <svg class="sb-scope" viewBox={'0 0 ' + SCOPE * 2 + ' ' + SCOPE * 2} role="img" aria-label="Search chart">
      <circle class="sb-scope-rim" cx={SCOPE} cy={SCOPE} r={SCOPE - 6} />
      <For each={props.chart.worlds} keyed={false}>
        {(world) => (
          <>
            <circle class="sb-scope-ring" cx={SCOPE} cy={SCOPE} r={reach(world().au)} />
            <circle class="sb-scope-world" cx={spot(world())[0]} cy={spot(world())[1]} r="2.6" />
            <text class="sb-scope-name" x={spot(world())[0] + 5} y={spot(world())[1] + 3}>
              {world().name}
            </text>
          </>
        )}
      </For>
      <circle class="sb-scope-sun" cx={SCOPE} cy={SCOPE} r="3.4" />
      <For each={props.zones} keyed={false}>
        {(zone) => {
          const at = () => spot(props.chart.zones[zone().id]);
          const drone = (): [number, number] => {
            const t = zone().flown ?? 0;
            return [from()[0] + (at()[0] - from()[0]) * t, from()[1] + (at()[1] - from()[1]) * t];
          };
          return (
            <g class="sb-scope-zone" data-state={zone().state}>
              <Show when={zone().state === 'outbound'}>
                <line x1={from()[0]} y1={from()[1]} x2={at()[0]} y2={at()[1]} />
                <circle class="sb-scope-drone" cx={drone()[0]} cy={drone()[1]} r="2.4" />
              </Show>
              <Show when={zone().state === 'found'}>
                <circle class="sb-scope-ping" cx={at()[0]} cy={at()[1]} r="11" />
              </Show>
              <path d={`M${at()[0]} ${at()[1] - 5.5}l5.5 5.5l-5.5 5.5l-5.5-5.5z`} />
              <text x={at()[0]} y={at()[1] - 9}>
                {zone().name}
              </text>
            </g>
          );
        }}
      </For>
      <path class="sb-scope-flag" d={`M${from()[0]} ${from()[1] - 6}l5 10h-10z`} />
      <text class="sb-scope-own" x={from()[0]} y={from()[1] + 14}>
        Aurora
      </text>
    </svg>
  );
}

const zoneWords = {
  open: 'Unsearched',
  outbound: 'Drone outbound',
  empty: 'Empty',
  ruled: 'Ruled out',
  found: 'Contact',
} as const;

/** The reckoning at the end: what the command cost and what it kept. */
function Reckoning(props: { view: StoryView }) {
  const kept = () => {
    const worked = props.view.claims.filter((claim) => claim.supplied);
    return worked.length ? Math.round(worked.reduce((sum, claim) => sum + claim.condition, 0) / worked.length) : 0;
  };
  return (
    <dl class="sb-reckon">
      <div>
        <dt>In command</dt>
        <dd>{span(props.view.now - props.view.began)}</dd>
      </div>
      <div>
        <dt>Raids beaten</dt>
        <dd>
          {props.view.raids.won}
          <em> of {props.view.raids.met}</em>
        </dd>
      </div>
      <div>
        <dt>Assignments</dt>
        <dd>
          {props.view.work.tally.made}
          <em> of {props.view.work.tally.run}</em>
        </dd>
      </div>
      <div>
        <dt>Drones flown</dt>
        <dd>{props.view.launched}</dd>
      </div>
      <div>
        <dt>Claims kept</dt>
        <dd>
          {kept()}
          <em>%</em>
        </dd>
      </div>
    </dl>
  );
}

/** The Story board, docked beside the chart with the others. */
export function StoryBoard(props: {
  view?: StoryView;
  does: StoryDoes;
  // The switch between the boards.
  lead?: JSX.Element;
  notice?: string;
  page: StoryPage;
  turn: (page: StoryPage) => void;
  close: () => void;
}) {
  const [leaving, setLeaving] = createSignal(false);
  const call = (view: StoryView) => {
    if (view.raid)
      return view.raid.engaged
        ? 'The fight for ' + view.raid.claim + ' is joined.'
        : names(view.raid.names) + ' making for ' + view.raid.claim + '. ' + span(view.raid.left) + ' to meet them.';
    if (view.signals.length) return view.signals[0].title + '. Somebody is waiting for an answer.';
    if (view.complete) return 'The incursion is found. Fleet Command has the fix.';
    return nextGoal(view)?.text ?? 'Orders carried out.';
  };
  return (
    <section
      class="am-board tb sb"
      aria-label="Story"
      data-raid={!!props.view?.raid}
      data-complete={!!props.view?.complete}
    >
      {props.lead}
      <Show
        when={props.view}
        fallback={
          <>
            <header class="tb-head">
              <div>
                <small>Story</small>
                <h2>{storyTitle}</h2>
              </div>
              <button class="tb-close" aria-label="Close the story" onClick={() => props.close()}>
                <Glyph name="close" />
              </button>
            </header>
            <p class="tb-call">Raiders are bleeding the Ceres claims, and somebody is arming them.</p>
            <div class="tb-body sb-body">
              <ol class="sb-arc">
                <For each={chapterIds.slice(0, -1)}>
                  {(id, i) => (
                    <li>
                      <i>{i() + 1}</i>
                      <b>{chapters[id].title}</b>
                      <small>{chapters[id].place}</small>
                    </li>
                  )}
                </For>
              </ol>
              <p class="sb-say">
                Take Aurora to the Moon for stores and three ships of your choosing, stand over the mining companies at
                Ceres, build an arsenal from what you dig, and hunt for whoever is behind the raids.
              </p>
              <button class="sb-do sb-begin" onClick={() => props.does.begin()}>
                <Glyph name="book" size={16} /> Begin the story
              </button>
              <p class="sb-fine">
                It is told on this flight as it stands. Nothing is reset, and you can leave it at any time.
              </p>
            </div>
          </>
        }
      >
        {(view) => (
          <>
            <header class="tb-head">
              <div>
                <small>
                  {view().complete ? storyTitle : kicker(view())} · {view().chapter.place}
                </small>
                <h2>{view().chapter.title}</h2>
              </div>
              <dl>
                <Show when={view().objectives.length}>
                  <div>
                    <dt>Orders</dt>
                    <dd>
                      {doneCount(view())}
                      <em>/{view().objectives.length}</em>
                    </dd>
                  </div>
                </Show>
                <div>
                  <dt>Raids</dt>
                  <dd>
                    {view().raids.won}
                    <em>/{view().raids.met}</em>
                  </dd>
                </div>
              </dl>
              <button class="tb-close" aria-label="Close the story" onClick={() => props.close()}>
                <Glyph name="close" />
              </button>
            </header>
            <p class="tb-call" role="status">
              {props.notice || call(view())}
            </p>
            <nav class="sb-pages" aria-label="Story pages">
              <For each={storyPages}>
                {(page) => (
                  <button aria-current={props.page === page ? 'page' : undefined} onClick={() => props.turn(page)}>
                    {page}
                    <Show when={page === 'Assignments' && view().workOpen && view().work.postings.length}>
                      <i>{view().work.postings.length}</i>
                    </Show>
                    <Show when={page === 'Task force' && !view().complete && view().fleet.room}>
                      <i>{view().fleet.room}</i>
                    </Show>
                  </button>
                )}
              </For>
            </nav>
            <div class="tb-body sb-body">
              <Show when={view().raid}>
                {(raid) => (
                  <div class="sb-raid" data-engaged={raid().engaged}>
                    <small>{raidWords[raid().strength]}</small>
                    <b>{names(raid().names)}</b>
                    <p>
                      Making for {raid().claim}.{' '}
                      {raid().engaged ? 'The fight is joined.' : span(raid().left) + ' to meet them at Ceres.'}
                    </p>
                    <i>
                      <u style={{ width: pct(raid().left / raid().window) }} />
                    </i>
                    <Show when={!raid().engaged}>
                      <div class="sb-plan" role="group" aria-label="How to meet them">
                        <button
                          aria-pressed={raid().plan === 'meet' ? 'true' : 'false'}
                          onClick={() => raid().plan !== 'meet' && props.does.order({ kind: 'plan', plan: 'meet' })}
                        >
                          <b>Meet them out</b>
                          <small>The claim is not touched</small>
                        </button>
                        <button
                          aria-pressed={raid().plan === 'wait' ? 'true' : 'false'}
                          disabled={!!raid().wait}
                          onClick={() => raid().plan !== 'wait' && props.does.order({ kind: 'plan', plan: 'wait' })}
                        >
                          <b>Lie in wait</b>
                          <small>
                            {raid().wait ?? 'Close in, raiders 25% down, half as much again in bounty, claim shot over'}
                          </small>
                        </button>
                      </div>
                    </Show>
                    <Show when={raid().hurt}>
                      <em>They come in {raid().hurt}% down.</em>
                    </Show>
                    <button
                      class="sb-do"
                      disabled={!!props.does.goHold('battle')}
                      title={props.does.goHold('battle')}
                      onClick={() => props.does.go('battle')}
                    >
                      <Glyph name="shield" size={16} /> {raid().engaged ? 'Return to the fight' : 'Battle stations'}
                    </button>
                    <Show when={props.does.goHold('battle')}>{(hold) => <em>{hold()}</em>}</Show>
                  </div>
                )}
              </Show>

              <For each={view().signals} keyed={(signal) => signal.to}>
                {(signal) => <SignalCard signal={signal()} does={props.does} />}
              </For>

              <Show when={props.page === 'Task force'}>
                <StoryFleet view={view()} does={props.does} />
              </Show>
              <Show when={props.page === 'Assignments'}>
                <StoryWork view={view()} does={props.does} />
              </Show>
              <Show when={props.page === 'Orders'}>
                <ol class="sb-steps" aria-label="Chapters">
                  <For each={chapterIds.slice(0, -1)}>
                    {(id, i) => (
                      <li
                        data-done={i() < view().chapter.index || view().complete}
                        aria-current={i() === view().chapter.index && !view().complete ? 'step' : undefined}
                      >
                        <i>{i() + 1}</i>
                        {chapters[id].title}
                      </li>
                    )}
                  </For>
                </ol>

                <Show when={view().complete && view().found}>
                  {(found) => (
                    <div class="sb-found">
                      <small>Contact report · {found().zone}</small>
                      <b>{found().name}</b>
                      <p>{found().force.join(' · ')}</p>
                      <Reckoning view={view()} />
                    </div>
                  )}
                </Show>

                <Show when={view().objectives.length}>
                  <section class="sb-part">
                    <h3>Orders</h3>
                    <ol class="sb-goals">
                      <For each={view().objectives} keyed={false}>
                        {(goal) => (
                          <li data-done={goal().done} data-next={nextGoal(view())?.id === goal().id}>
                            <i aria-hidden="true">{goal().done ? '✓' : ''}</i>
                            <div>
                              <b>{goal().text}</b>
                              <Show when={nextGoal(view())?.id === goal().id}>
                                <p>{goal().hint}</p>
                              </Show>
                              <Show when={goal().progress}>
                                {(p) => <Meter have={p().have} need={p().need} unit={p().unit} />}
                              </Show>
                            </div>
                            <Show when={!goal().done && goal().go}>
                              {(go) => (
                                <button
                                  disabled={!!props.does.goHold(go())}
                                  title={props.does.goHold(go())}
                                  onClick={() => props.does.go(go())}
                                >
                                  {props.does.goWord?.(go()) ?? goWords[go()]}
                                </button>
                              )}
                            </Show>
                            <Show when={goal().act}>
                              {(act) => (
                                <button
                                  disabled={!!act().hold}
                                  title={act().hold}
                                  onClick={() => props.does.order(act().order)}
                                >
                                  {act().word}
                                </button>
                              )}
                            </Show>
                          </li>
                        )}
                      </For>
                    </ol>
                  </section>
                </Show>

                <Show when={view().recon}>
                  {(recon) => (
                    <section class="sb-part">
                      <h3>
                        The search
                        <code>
                          {recon().drones} {recon().drones === 1 ? 'drone' : 'drones'} aboard
                        </code>
                      </h3>
                      <Show when={recon().chart}>
                        {(chart) => <ReconChart chart={chart()} zones={recon().zones} />}
                      </Show>
                      <ul class="sb-zones">
                        <For each={recon().zones} keyed={false}>
                          {(zone) => (
                            <li data-state={zone().state}>
                              <div>
                                <b>{zone().name}</b>
                                <small>{zone().note}</small>
                              </div>
                              <Show
                                when={zone().state === 'open' && !view().complete}
                                fallback={
                                  <em>
                                    {zoneWords[zone().state]}
                                    {zone().state === 'outbound' ? ' · ' + span(zone().left) : ''}
                                  </em>
                                }
                              >
                                <button
                                  disabled={!!zone().hold}
                                  title={zone().hold ?? 'The drone reports in ' + span(zone().left)}
                                  onClick={() => props.does.order({ kind: 'launch', zone: zone().id })}
                                >
                                  <Glyph name="rocket" size={13} /> {span(zone().left)}
                                </button>
                              </Show>
                            </li>
                          )}
                        </For>
                      </ul>
                      <Show when={!recon().drones && !view().complete}>
                        <p class="sb-fine">No recon drone aboard. The fabricator builds one in eight hours.</p>
                      </Show>
                    </section>
                  )}
                </Show>

                <Show when={view().claimsOpen}>
                  <section class="sb-part">
                    <h3>
                      The claims
                      <code>{view().stores.aboard} t of stores aboard</code>
                    </h3>
                    <ul class="sb-claims">
                      <For each={view().claims} keyed={false}>
                        {(claim) => (
                          <li data-raided={claim().raided} style={{ '--claim': claim().color }}>
                            <div>
                              <b>{claim().name}</b>
                              <small>
                                {claim().owner} · {claim().product}
                              </small>
                              <Show when={claim().supplied}>
                                <span class="sb-meter" data-low={claim().condition < 50}>
                                  <i>
                                    <u style={{ width: pct(claim().condition / 100) }} />
                                  </i>
                                  <code>{Math.round(claim().condition)}%</code>
                                </span>
                                <Show when={claim().works || claim().guards.length}>
                                  <small>
                                    {[
                                      claim().works ? 'Works +' + claim().works : '',
                                      claim().guards.length ? names(claim().guards) + ' on guard' : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </small>
                                </Show>
                              </Show>
                            </div>
                            <Show
                              when={!claim().supplied}
                              fallback={<em>{claim().raided ? 'Under threat' : 'Working'}</em>}
                            >
                              <button
                                disabled={!!claim().hold}
                                title={claim().hold ?? 'Put 20 t of stores ashore'}
                                onClick={() => props.does.order({ kind: 'supply', claim: claim().id })}
                              >
                                Supply
                              </button>
                            </Show>
                          </li>
                        )}
                      </For>
                    </ul>
                  </section>
                </Show>

                <Show when={view().log.length}>
                  <section class="sb-part">
                    <h3>Signals</h3>
                    <ol class="sb-log">
                      <For each={view().log.slice(0, 8)} keyed={false}>
                        {(entry) => (
                          <li data-tone={entry().tone}>
                            <time>{ago(view().now, entry().at)}</time>
                            <p>{entry().text}</p>
                          </li>
                        )}
                      </For>
                    </ol>
                  </section>
                </Show>
              </Show>
            </div>
            <footer class="tb-foot sb-foot">
              <Show
                when={leaving()}
                fallback={
                  <>
                    <button onClick={() => props.does.orders()}>
                      <Glyph name="book" size={14} /> Read the orders
                    </button>
                    <button onClick={() => setLeaving(true)}>Leave the story</button>
                  </>
                }
              >
                <span>Leave the story? The flight stays as it is. The story starts over if you begin again.</span>
                <button
                  data-warn
                  onClick={() => {
                    setLeaving(false);
                    props.does.leave();
                  }}
                >
                  Leave
                </button>
                <button onClick={() => setLeaving(false)}>Stay</button>
              </Show>
            </footer>
          </>
        )}
      </Show>
    </section>
  );
}

// The order to press on with, while nobody is calling.
const calm = (view: StoryView) => (view.raid || view.signals.length || view.complete ? undefined : nextGoal(view));
const trackHead = (view: StoryView) =>
  view.raid
    ? raidWords[view.raid.strength] + ' · ' + view.raid.claim
    : view.signals.length
      ? 'Signal · ' + view.signals[0].from
      : storyTitle + ' · ' + kicker(view);
const trackLine = (view: StoryView) =>
  view.raid
    ? view.raid.engaged
      ? 'The fight is joined'
      : names(view.raid.names) + ' · ' + span(view.raid.left)
    : view.signals.length
      ? view.signals[0].title + ' · ' + span(view.signals[0].left) + ' to answer'
      : view.complete
        ? 'Contact made'
        : (nextGoal(view)?.text ?? view.chapter.title);

/** The orders in hand, in a line over the chart, with the notices under it. */
export function StoryTrack(props: {
  view?: StoryView;
  notices: StoryNotice[];
  // The Story board is up, and says all of this itself.
  open: boolean;
  does: StoryDoes;
  show: () => void;
  dismiss: (n: number) => void;
}) {
  return (
    <div class="sb-hud" data-open={props.open}>
      <Show when={!props.open}>
        <Show
          when={props.view}
          fallback={
            <button class="sb-track sb-invite" title="Story · M to open" onClick={() => props.show()}>
              <Glyph name="book" size={15} />
              <span>
                <small>Story</small>
                <b>{storyTitle}</b>
              </span>
            </button>
          }
        >
          {(view) => (
            <div
              class="sb-track"
              data-raid={!!view().raid}
              data-signal={!view().raid && view().signals.length > 0}
              data-complete={view().complete}
            >
              <button class="sb-track-say" title="Open the story · M" onClick={() => props.show()}>
                <Show when={view().raid || view().signals.length} fallback={<Glyph name="book" size={15} />}>
                  <span class="tb-lamp" />
                </Show>
                <span>
                  <small>{trackHead(view())}</small>
                  <b>{trackLine(view())}</b>
                </span>
              </button>
              <Show when={!view().raid && view().signals.length}>
                <button class="sb-track-go" title="Open the story · M" onClick={() => props.show()}>
                  Answer
                </button>
              </Show>
              <Show when={view().raid ? ('battle' as const) : calm(view())?.go}>
                {(go) => (
                  <button
                    class="sb-track-go"
                    disabled={!!props.does.goHold(go())}
                    title={props.does.goHold(go())}
                    onClick={() => props.does.go(go())}
                  >
                    {view().raid?.engaged ? 'Return to the fight' : (props.does.goWord?.(go()) ?? goWords[go()])}
                  </button>
                )}
              </Show>
              <Show when={calm(view())?.act}>
                {(act) => (
                  <button
                    class="sb-track-go"
                    disabled={!!act().hold}
                    title={act().hold}
                    onClick={() => props.does.order(act().order)}
                  >
                    {act().word}
                  </button>
                )}
              </Show>
              <Show when={calm(view()) && !calm(view())!.go && !calm(view())!.act}>
                <button class="sb-track-go" title="Open the story · M" onClick={() => props.show()}>
                  Open
                </button>
              </Show>
            </div>
          )}
        </Show>
      </Show>
      <ol class="sb-notes" aria-live="polite">
        <For each={props.notices} keyed={false}>
          {(note) => (
            <li data-tone={note().tone}>
              <button title="Open the story" onClick={() => props.show()}>
                {note().text}
              </button>
              <button aria-label="Dismiss" onClick={() => props.dismiss(note().n)}>
                <Glyph name="close" size={12} />
              </button>
            </li>
          )}
        </For>
      </ol>
    </div>
  );
}

/** A chapter's orders, read once as it opens and again on asking. */
export function StoryBriefing(props: { view: StoryView; take: () => void }) {
  // Orders can come in while Industry or another modal board is open. They are
  // read above it, and closing them gives the board its focus back.
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => dialog.close();
  });
  return (
    <dialog
      ref={(el) => {
        dialog = el;
      }}
      class="sb-brief"
      aria-label={props.view.chapter.title}
      data-complete={props.view.complete}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        props.take();
      }}
    >
      <article>
        <small>
          {storyTitle} · {kicker(props.view)}
        </small>
        <h2>{props.view.chapter.title}</h2>
        <em>{props.view.chapter.place}</em>
        <For each={props.view.chapter.brief}>{(line) => <p>{line}</p>}</For>
        <Show when={props.view.complete && props.view.found}>
          {(found) => (
            <div class="sb-found">
              <small>Contact report · {found().zone}</small>
              <b>{found().name}</b>
              <p>{found().force.join(' · ')}</p>
              <Reckoning view={props.view} />
            </div>
          )}
        </Show>
        <Show when={props.view.objectives.length}>
          <ol class="sb-brief-goals">
            <For each={props.view.objectives} keyed={false}>
              {(goal) => <li data-done={goal().done}>{goal().text}</li>}
            </For>
          </ol>
        </Show>
        <button class="sb-do" onClick={() => props.take()}>
          {props.view.complete ? 'Fly on' : props.view.chapter.id === 'search' ? 'Find them' : 'Take the orders'}
        </button>
      </article>
    </dialog>
  );
}
