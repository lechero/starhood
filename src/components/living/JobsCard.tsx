import { For, Show, createMemo } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { type Career, formatDays } from '~/lib/world/career';
import {
  INTEL_DAYS,
  type Job,
  type JobResult,
  type Offer,
  board,
  cannotTake,
  emptyBook,
  hasBoard,
  title,
} from '~/lib/world/contracts';
import type { ContractCommand } from '~/lib/world/desk';
import { FACTIONS } from '~/lib/world/factions';
import { FACTION_COLOR, SQUADRON_BY_ID, inSentence } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { guardStrength, squadronStrength, strengthOf, strikeOdds } from '~/lib/world/raids';
import type { LaunchOrder } from '~/lib/world/trading';
import type { LivingForces } from './living-forces';
import { answerLine, dateOf, momentOf, raidLine } from './news';

const money = (n: number) => n.toLocaleString('en-US') + ' cr';
const portName = (id: PortId) => PORTS[id].name;
const crewName = (id: string) => SQUADRON_BY_ID.get(id)?.name ?? 'The crew';
const NEWS_DAYS = 45;

const OUTCOME: Record<JobResult['outcome'], string> = {
  completed: 'Done',
  failed: 'Failed',
  abandoned: 'Given up',
  withdrawn: 'Withdrawn',
};

function Client(props: { id: Offer['client'] }) {
  return (
    <span class="lv-client">
      <i class="lv-flag" style={{ background: FACTION_COLOR[props.id] }} aria-hidden="true" />
      {FACTIONS[props.id].name}
    </span>
  );
}

/** The Jobs panel: the captain's jobs, the board where they are docked, and the raids behind the work. */
export function JobsCard(props: {
  career: Career;
  jd: number;
  forces: LivingForces;
  busy: string;
  message: string;
  onCommand: (command: ContractCommand) => void;
  onFly: (order: LaunchOrder) => void;
  onPlot: (port: PortId) => void;
  onFocusPort: (id: PortId) => void;
  onClose: () => void;
}) {
  const book = () => props.career.contracts ?? emptyBook();
  const docked = () => props.career.ships[0].dockedAt;
  const intel = createMemo(() => ({ reported: props.forces.raids.reported(props.jd, INTEL_DAYS) }));
  const offers = createMemo(() => {
    const port = docked();
    return port ? board(port, props.jd, intel()).filter((o) => !book().seen.includes(o.id)) : [];
  });
  const news = createMemo(() => props.forces.raids.recent(props.jd, NEWS_DAYS));
  const results = () => book().results.slice(-4).reverse();

  /** Your side against a crew at a port now: what a hunt or a strike would find. */
  const odds = (port: PortId, crewId: string, convoy: boolean) => {
    const raiders = SQUADRON_BY_ID.get(crewId);
    if (!raiders) return '';
    const ours =
      strengthOf('Courier') + guardStrength(props.forces.raids.guardsAt(port, props.jd)) + (convoy ? strengthOf('Hauler') : 0);
    const theirs = squadronStrength(raiders);
    const crew = inSentence(raiders.name);
    if (convoy) {
      if (theirs < ours) return `With the guards at ${portName(port)} now, ${crew} would let her pass.`;
      return `If ${crew} strike, about ${Math.round(100 * strikeOdds(theirs, ours))}% they take her.`;
    }
    if (ours > theirs) return `With the guards at ${portName(port)} now, ${crew} would run rather than fight.`;
    return `With the guards at ${portName(port)} now, about ${Math.round((100 * ours) / (ours + theirs))}% to win.`;
  };
  const reportedAt = (port: PortId) => [...intel().reported.values()].find((r) => r.port === port);

  const ask = (command: ContractCommand, question?: string) => {
    if (question && !confirm(question)) return;
    props.onCommand(command);
  };

  return (
    <section class="panel lv-card lv-jobs" aria-label="Jobs">
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">Contracts</p>
          <h2>Jobs</h2>
        </div>
        <span class="lv-credits">{money(props.career.credits)}</span>
        <button type="button" class="sh-icon" aria-label="Close" title="Close" onClick={() => props.onClose()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <Show when={props.busy || props.message}>
        <p class="lv-job-message" role="status">
          {props.busy || props.message}
        </p>
      </Show>

      <h3>Your jobs</h3>
      <Show when={book().jobs.length} fallback={<p class="lv-note">None yet. Sign one from a port's board.</p>}>
        <ul class="lv-jobs-list">
          <For each={book().jobs}>
            {(job) => (
              <li class="lv-job">
                <div class="lv-job-head">
                  <strong>{title(job.offer)}</strong>
                  <span class="tabular">{money(job.offer.pay)}</span>
                </div>
                <Client id={job.offer.client} />
                <p class="lv-job-terms">{progress(job, props.jd, docked())}</p>
                <div class="lv-job-actions">
                  <JobAction
                    job={job}
                    docked={docked()}
                    busy={!!props.busy}
                    onFly={props.onFly}
                    onPlot={props.onPlot}
                    onHunt={() => ask({ kind: 'contract', action: 'hunt', id: job.offer.id })}
                  />
                  <button
                    type="button"
                    class="lv-link lv-job-quit"
                    disabled={!!props.busy}
                    onClick={() =>
                      ask(
                        { kind: 'contract', action: 'abandon', id: job.offer.id },
                        job.offer.kind === 'bounty'
                          ? 'Give up this bounty?'
                          : `Give up this job? ${FACTIONS[job.offer.client].name} will think less of you.`,
                      )
                    }
                  >
                    Give up
                  </button>
                </div>
              </li>
            )}
          </For>
        </ul>
      </Show>

      <h3>{docked() ? `Board at ${portName(docked()!)}` : 'Boards'}</h3>
      <Show
        when={docked() && hasBoard(docked()!)}
        fallback={
          <p class="lv-note">
            {docked()
              ? `${portName(docked()!)} has no contracts office. Bounties and work are posted at the other ports.`
              : 'Your ship is in flight. Dock at a port to see its board.'}
          </p>
        }
      >
        <ul class="lv-jobs-list">
          <For each={offers()}>
            {(offer) => {
              const why = () => cannotTake(offer, book(), props.career.standing, docked(), props.jd);
              return (
                <li class="lv-job">
                  <div class="lv-job-head">
                    <strong>{title(offer)}</strong>
                    <span class="tabular">{money(offer.pay)}</span>
                  </div>
                  <Client id={offer.client} />
                  <p class="lv-job-terms">{terms(offer)}</p>
                  <Show when={offer.kind === 'bounty' || (offer.kind === 'escort' && offer.danger)}>
                    <p class="lv-job-risk">
                      <Glyph name="radar" size={14} />
                      <span>
                        {offer.kind === 'bounty'
                          ? odds(offer.to, offer.crew, false)
                          : `Raiders reported off ${portName(offer.to)}. ${odds(offer.to, reportedAt(offer.to)?.crew.id ?? '', true)}`}
                      </span>
                    </p>
                  </Show>
                  <Show when={offer.kind === 'patrol' && offer.danger}>
                    <p class="lv-job-risk">
                      <Glyph name="radar" size={14} />
                      <span>Raiders reported off {portName(offer.to)}: danger money.</span>
                    </p>
                  </Show>
                  <div class="lv-job-actions">
                    <button
                      type="button"
                      class="lv-button lv-primary"
                      disabled={!!why() || !!props.busy}
                      onClick={() => ask({ kind: 'contract', action: 'accept', id: offer.id })}
                    >
                      Sign
                    </button>
                    <span class="lv-note">{why() || `Sign by ${momentOf(offer.expires)}`}</span>
                  </div>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>

      <h3>Raids, last {NEWS_DAYS} days</h3>
      <Show when={news().length} fallback={<p class="lv-note">No raids reported. The crews are home, or biding their time.</p>}>
        <ul class="lv-news">
          <For each={news()}>
            {(r) => (
              <li>
                <button type="button" class="lv-news-date tabular lv-link" onClick={() => props.onFocusPort(r.port)}>
                  {dateOf(r.jd)}
                </button>
                <span>
                  {raidLine(r)} {answerLine(r, props.jd)}
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>

      <Show when={results().length}>
        <h3>Finished</h3>
        <ul class="lv-rows">
          <For each={results()}>
            {(r) => (
              <li class="lv-result">
                <span class="lv-row-main">
                  <span class="lv-row-name">{r.title}</span>
                  <span class="lv-row-sub">
                    {OUTCOME[r.outcome]} · {dateOf(r.jd)}
                  </span>
                </span>
                <span class="lv-row-end tabular">{r.credits ? (r.credits > 0 ? '+' : '') + money(r.credits) : '—'}</span>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <p class="lv-note">
        Raiders strike ships braking into a weakly guarded port. An escort or a patrol sees them coming, so the port's
        guards bring their full weight. Navies answer at full drive, as fast as physics lets them.
      </p>
    </section>
  );
}

/** The terms of an offer, in one or two sentences. */
function terms(offer: Offer) {
  const to = portName(offer.to);
  switch (offer.kind) {
    case 'courier':
      return `Deliver to ${to} by ${momentOf(offer.deadline)}. Paid on delivery.`;
    case 'escort':
      return `Fly in formation at ${offer.drive} g, leaving ${portName(offer.port)} by ${momentOf(offer.deadline)}. ${money(offer.bonus)} more if raiders strike and you beat them off.`;
    case 'patrol':
      return (
        `${offer.days} days on station` +
        (offer.to === offer.port ? ', starting when you sign' : ` at ${to}, from your arrival by ${momentOf(offer.deadline)}`) +
        `. ${money(offer.bonus)} for every raid beaten off on your watch.`
      );
    case 'bounty': {
      const crew = SQUADRON_BY_ID.get(offer.crew);
      return `${crew?.name} (${crew?.ships.length} ships) last struck off ${to} on ${dateOf(offer.posted)}. Find them there and drive them off. Stands until ${dateOf(offer.deadline)}.`;
    }
  }
}

/** Where a job stands now. */
function progress(job: Job, jd: number, docked: PortId | null) {
  const { offer } = job;
  const to = portName(offer.to);
  const left = (until: number) => `${formatDays(Math.max(0, until - jd))} left`;
  switch (offer.kind) {
    case 'courier':
      return `Deliver to ${to} by ${momentOf(offer.deadline)}: ${left(offer.deadline)}.`;
    case 'escort':
      return job.started === null
        ? `Leave ${portName(offer.port)} with the ${offer.lead} by ${momentOf(offer.deadline)}, at ${offer.drive} g: ${left(offer.deadline)}.`
        : `In formation with the ${offer.lead}, bound for ${to}.`;
    case 'patrol': {
      if (job.started === null) return `Be on station at ${to} by ${momentOf(offer.deadline)}: ${left(offer.deadline)}.`;
      const day = Math.min(offer.days, Math.floor(jd - job.started) + 1);
      const repelled = job.repelled ? ` ${job.repelled} raid${job.repelled > 1 ? 's' : ''} beaten off so far.` : '';
      return `On station at ${to}: day ${day} of ${offer.days}.${repelled}`;
    }
    case 'bounty':
      return (
        `${crewName(offer.crew)} last struck off ${to}. ` +
        (docked === offer.to ? 'You are there: hunt them from here.' : `Dock at ${to} to hunt them.`) +
        ` ${left(offer.deadline)}.`
      );
  }
}

function JobAction(props: {
  job: Job;
  docked: PortId | null;
  busy: boolean;
  onFly: (order: LaunchOrder) => void;
  onPlot: (port: PortId) => void;
  onHunt: () => void;
}) {
  const offer = () => props.job.offer;
  const goal = () => (offer().kind === 'escort' && props.job.started === null ? null : offer().to);
  return (
    <>
      <Show when={offer().kind === 'escort' && props.job.started === null}>
        <button
          type="button"
          class="lv-button lv-primary"
          disabled={props.busy || props.docked !== offer().port}
          onClick={() =>
            props.onFly({ kind: 'fly', from: offer().port, to: offer().to, drive: offer().drive, longCoast: false })
          }
        >
          Leave with the {offer().lead}
        </button>
      </Show>
      <Show when={offer().kind === 'bounty'}>
        <button type="button" class="lv-button lv-primary" disabled={props.busy || !props.docked} onClick={() => props.onHunt()}>
          Hunt {inSentence(crewName(offer().crew))}
        </button>
      </Show>
      <Show
        when={
          offer().kind !== 'bounty' &&
          goal() &&
          props.docked &&
          props.docked !== goal() &&
          !(offer().kind === 'patrol' && props.job.started !== null)
        }
      >
        <button type="button" class="lv-button" disabled={props.busy} onClick={() => props.onPlot(goal()!)}>
          Plot a course to {portName(goal()!)}
        </button>
      </Show>
      <Show when={offer().kind === 'bounty' && props.docked !== offer().to && props.docked}>
        <button type="button" class="lv-button" disabled={props.busy} onClick={() => props.onPlot(offer().to)}>
          Plot a course to {portName(offer().to)}
        </button>
      </Show>
    </>
  );
}
