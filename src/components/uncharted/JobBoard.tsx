import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import { openingCall } from '~/lib/uncharted/highport';
import { MAX_JOBS, WINDOW_DAYS, accept, cancel, dockHours, forHere, handOverAll, jobSpace, load, loadAll, loadHours, nextStep, onDock, together } from '~/lib/uncharted/jobs';
import { jobTrip, type Trip } from '~/lib/uncharted/job-route';
import { shuttleOffers } from '~/lib/uncharted/shuttle';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { freightOf } from '~/lib/uncharted/port-kit';
import { towns } from '~/lib/uncharted/towns';
import { cr, daysOf, type Did, type Game, type Job, type Offer, type TownId } from '~/lib/uncharted/types';
import { visitorOf } from '~/lib/uncharted/visitors';
import { sheet } from '~/lib/uncharted/upgrades';
import { ConvoyOffice } from './ConvoyOffice';
import { CourseKey } from './CourseKey';
import { LocalJobs } from './LocalJobs';
import { JobRoute } from './JobRoute';
import { Icon } from './icons';
import { contractInfo, jobTab, type JobTab } from './job-board';
import type { Ui } from './play';
import './job-board.css';

interface Counter {
  game: Game;
  town: TownId;
  deck: DeckFrame;
  ui: Ui;
  pick?: string;
  onMove: (move: (g: Game) => Did, view?: JobTab) => void;
  /** One job, or everything that is for this port. */
  onDeliver: (id?: string) => void;
  onLeave: () => void;
}

export function JobBoard(props: Counter & { offers: Offer[]; tab?: JobTab; onTab: (tab: JobTab) => void }) {
  const view = createMemo(() => {
    if (props.tab) return props.tab;
    if (!props.pick && props.offers.some(o => o.id === props.ui.posting())) return 'postings';
    return jobTab(props.game.jobs, props.town, props.pick);
  });
  const local = createMemo(() => shuttleOffers(props.game).filter((run) => run.cradle >= 0).length);
  const postings = () => view() === 'postings';
  const space = createMemo(() => jobSpace(props.game));
  const hull = createMemo(() => sheet(props.game));
  /** What all of it brings in. One job can teach Operations enough to be paid better for the next. */
  const pay = createMemo(() => {
    const all = handOverAll(props.game);
    return 'no' in all ? 0 : all.game.purse - props.game.purse;
  });
  const list = createMemo(() => {
    const rows: (Job | Offer)[] = postings() ? props.offers : props.game.jobs;
    const pick = props.pick ?? props.ui.posting() ?? (openingCall(props.game) ? 'first-machinery' : undefined);
    return pick ? [...rows].sort((a, b) => Number(b.id === pick) - Number(a.id === pick)) : rows;
  });

  return (
    <div class="uc-office uc-job-board">
      <nav aria-label="Job board">
        <button aria-pressed={postings() ? 'true' : 'false'} onClick={() => props.onTab('postings')}>
          <Icon name="jobs" size={20} /> Postings <b>{props.offers.length}</b>
        </button>
        <button aria-pressed={view() === 'hand' ? 'true' : 'false'} onClick={() => props.onTab('hand')}>
          <Icon name="pod" size={20} /> In hand <b>{props.game.jobs.length}/{MAX_JOBS}</b>
        </button>
        <button class="uc-local-tab" aria-pressed={view() === 'local' ? 'true' : 'false'}
          data-flying={runsOf(props.game).length > 0} onClick={() => props.onTab('local')}>
          <Icon name="wren" size={20} /> Local <b>{local()}</b>
        </button>
      </nav>
      <Show when={view() !== 'local'} fallback={<LocalJobs deck={props.deck} ui={props.ui} pick={props.pick} />}>
        <Show when={postings()}>
          <div class="uc-job-space">
            <div>
              <Icon name="pod" /> {Math.max(0, space().pods)} pods free
              <div class="uc-level"><i style={{ width: Math.max(0, space().pods) / hull().pods * 100 + '%' }} /></div>
            </div>
            <div>
              <Icon name="cabin" /> {Math.max(0, space().cabins)} cabins free
              <div class="uc-level"><i style={{ width: Math.max(0, space().cabins) / hull().cabins * 100 + '%' }} /></div>
            </div>
          </div>
        </Show>
        <Show when={view() === 'hand' && forHere(props.game).length > 1}>
          <button class="uc-load-all uc-paid-all" data-pick={forHere(props.game).some(j => j.id === props.pick)} onClick={() => props.onDeliver()}>
            <Icon name="purse" /> Hand over {together(forHere(props.game).length)} <b>{cr(pay())}</b>
          </button>
        </Show>
        <Show when={view() === 'hand' && onDock(props.game).length > 1}>
          <button class="uc-load-all" data-pick={onDock(props.game).some(j => j.id === props.pick)} onClick={() => props.onMove(loadAll, 'hand')}>
            <Icon name="pod" /> Load {together(onDock(props.game).length)} <b>{dockHours(props.game)} h</b>
          </button>
        </Show>
        <div class="uc-office-grid">
          <For each={list()} keyed={row => row.id} fallback={
            <div class="uc-job-empty">
              <Icon name="jobs" size={32} />
              <Show when={postings()} fallback={
                <>No jobs in hand.<button onClick={() => props.onTab('postings')}>Browse postings <Glyph name="right" /></button></>
              }>
                The board is empty. Postings change every {WINDOW_DAYS} days.
              </Show>
            </div>
          }>
            {row => <Contract row={row()} counter={props} />}
          </For>
        </div>
      </Show>
    </div>
  );
}

type ContractInfo = ReturnType<typeof contractInfo>;

function JobFacts(props: { row: Offer; compact?: boolean }) {
  return (
    <div class="uc-job-facts">
      <Show when={props.row.pods}>
        <span title="Cargo pods"><Icon name="pod" size={17} />{props.row.pods}{!props.compact && ' pods'}</span>
      </Show>
      <Show when={props.row.heads}>
        <span title="Cabins"><Icon name="cabin" size={17} />{props.row.heads}{!props.compact && (props.row.heads === 1 ? ' cabin' : ' cabins')}</span>
      </Show>
      <span title="Time allowed"><Icon name="clock" size={16} />{props.row.days}d{!props.compact && ' limit'}</span>
    </div>
  );
}

function Contract(props: { row: Job | Offer; counter: Counter }) {
  const [open, setOpen] = createSignal(false);
  const info = createMemo(() => contractInfo(props.counter.game, props.counter.town, props.row));
  const port = () => towns[props.row.to];
  /** What can be done at this counter at once, with no paper left to read. Pip has read out the terms of the one he picks. */
  const doing = () => {
    const { action, blocked } = info();
    return action !== 'accept' || (props.counter.pick === props.row.id && !blocked && !props.row.bond) ? action : undefined;
  };
  const act = () => {
    const row = props.row, { id } = row;
    if (doing() === 'accept') props.counter.onMove(g => accept(g, row));
    else if (doing() === 'load') props.counter.onMove(g => load(g, id), 'hand');
    else props.counter.onDeliver(id);
  };
  const status = () => {
    if (info().action === 'deliver') return 'Ready to deliver';
    if (info().action === 'load') return 'Ready to load';
    return info().job?.loaded ? 'Aboard' : 'Awaiting pickup';
  };
  return (
    <article class="uc-office-card uc-contract" data-pick={props.counter.pick === props.row.id}
      data-due={!!info().due} data-blocked={!!info().blocked}>
      <div class="uc-job-preview">
        <img src={freightOf(props.row.goods ?? 'luggage').small} alt="" />
        <div class="uc-job-pay">
          <b>{cr(info().pay)}</b>
          <Show when={info().quote} fallback={<small>{status()}</small>}>{sums =>
            <small data-loss={sums().leaves < 0} title="Estimated net earnings if flown alone">
              {sums().leaves >= 0 ? '+' : '−'}{cr(Math.abs(sums().leaves))} net
            </small>
          }</Show>
        </div>
      </div>
      <div class="uc-job-name">
        <strong>{props.row.title}</strong>
        <span><i class="sd-planet" data-id={port().world} aria-hidden="true" />{port().name}</span>
      </div>
      <div class="uc-job-meta">
        <JobFacts row={props.row} compact />
        <Show when={props.row.advance} fallback={
          <Show when={info().fare?.tip && !info().due}>
            <span title="Potential tip"><Icon name="reputation" size={15} />{Math.round(info().fare!.tip * 100)}%</span>
          </Show>
        }>
          <span title="Cash advance"><Icon name="purse" size={15} />Advance</span>
        </Show>
      </div>
      <div class="uc-job-keys">
        <button class="uc-job-more" data-small={!!doing()} aria-haspopup="dialog" aria-label={'Details for ' + props.row.title} onClick={() => setOpen(true)}>
          <Show when={!doing()} fallback={<Glyph name="info" size={18} />}>
            {info().blocked ? 'Unavailable · Details' : 'Details'} <Glyph name="right" size={16} />
          </Show>
        </button>
        <Show when={doing()}>{action =>
          <button class="uc-job-do" data-action={action()} onClick={act}>
            {action() === 'accept' ? 'Take job' : action() === 'load' ? 'Load it' : 'Hand over'}
            <Show when={action() === 'load'}><small>{loadHours(props.counter.game, props.row)} h</small></Show>
          </button>
        }</Show>
      </div>
      <Show when={open()}>
        <JobDetails info={info()} counter={props.counter} onClose={() => setOpen(false)} />
      </Show>
    </article>
  );
}

/** What giving a job back costs. */
function returnTerms(job: Job) {
  if (job.joint) return 'Break the contract? You lose the ' + cr(job.bond ?? 0) + ' bond and some of your partners’ trust.';
  if (job.advance) return 'Return the ' + cr(job.advance) + ' advance?';
  const passed = job.passedOn && visitorOf(job.passedOn);
  return 'Return this job without pay?' + (passed ? ' Capt. ' + passed.name + ' will trust you less.' : '');
}

function JobDetails(props: { info: ContractInfo; counter: Counter; onClose: () => void }) {
  let dialog!: HTMLDialogElement;
  const [comparing, compare] = createSignal(false);
  const [returning, setReturning] = createSignal(false);
  const [trip, setTrip] = createSignal<Trip>();
  const row = () => props.info.row;
  const game = () => props.counter.game;
  function preview() {
    const { voyage, liveFuel, berth, drive } = props.counter.deck.status();
    const now = { ...game(), at: voyage.elapsed, epoch: voyage.epoch, fuel: liveFuel };
    setTrip(jobTrip(now, row(), berth?.slot, drive, props.counter.ui.routeChoice()));
  }
  const dismiss = () => dialog.close();
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, dismiss);
    return () => { dialog.close(); release(); };
  });
  function run() {
    const chosen = row();
    props.onClose();
    switch (props.info.action) {
      case 'accept': return props.counter.onMove(g => accept(g, chosen));
      case 'load': return props.counter.onMove(g => load(g, chosen.id), 'hand');
      case 'deliver': return props.counter.onDeliver(chosen.id);
    }
  }
  function giveBack() {
    const id = row().id;
    props.onClose();
    props.counter.onMove(g => cancel(g, id));
  }

  return (
    <>
    <dialog ref={dialog} class="uc-job-dialog" aria-label={'Job details for ' + row().title}
      onClose={() => props.onClose()} onClick={e => { if (e.target === dialog) dismiss(); }}>
      <header>
        <img src={freightOf(row().goods ?? 'luggage').small} alt="" />
        <div><small>{row().client}</small><h3>{row().title}</h3></div>
        <button aria-label="Close details" onClick={dismiss}><Glyph name="close" size={20} /></button>
      </header>
      <div class="uc-job-body">
        <div class="uc-job-route">
          <i class="sd-planet" data-id={towns[row().from].world} aria-hidden="true" />{towns[row().from].name}
          <Glyph name="right" size={18} />
          <i class="sd-planet" data-id={towns[row().to].world} aria-hidden="true" />{towns[row().to].name}
        </div>
        <button class="uc-preview-route" aria-haspopup="dialog" onClick={preview}>
          <Glyph name="orbit" size={19} /> Preview route <Glyph name="right" />
        </button>
        <JobFacts row={row()} />
        <Show when={props.info.quote}>{sums =>
          <div class="uc-job-costs">
            <strong>Estimated costs · {daysOf(Math.round(sums().days))}</strong>
            <span><Icon name="fuel" /> Fuel <b>{cr(sums().fuel)}</b></span>
            <span><Icon name="crew" /> Wages <b>{cr(sums().wages)}</b></span>
            <span><Icon name="provisions" /> Provisions <b>{cr(sums().provisions)}</b></span>
            <span data-loss={sums().leaves < 0}>Net if flown alone <b>{cr(sums().leaves)}</b></span>
          </div>
        }</Show>
        <Show when={row().to !== props.counter.town && (row().from === props.counter.town || props.info.job?.loaded)}>
          <button class="uc-compare" aria-haspopup="dialog" onClick={() => compare(true)}>
            <Icon name="convoy" /> Compare convoys <Glyph name="right" />
          </button>
        </Show>
        <Show when={row().advance}>{advance =>
          <div class="uc-job-note"><Icon name="purse" />{cr(advance())} {props.info.job ? 'already paid' : 'paid upfront'}</div>
        }</Show>
        <Show when={row().joint}>{joint =>
          <div class="uc-job-note"><Icon name="convoy" />In company with {joint().partners.map(p => p.ship).join(' and ')}. Their shares are already off your pay.</div>
        }</Show>
        <Show when={row().bond}>{bond =>
          <div class="uc-job-note"><Icon name="purse" />{cr(bond())} bond {props.info.job ? 'paid' : 'now'} · Comes back on delivery</div>
        }</Show>
        <Show when={props.info.fare?.tip && !props.info.due}>
          <div class="uc-job-note"><Icon name="reputation" /><span><b>{Math.round(props.info.fare!.tip * 100)}% tip</b> · {props.info.fare!.asks}</span></div>
        </Show>
        <Show when={props.info.due}>{paid =>
          <div class="uc-job-note">
            <Icon name="paid" /> {paid().late ? daysOf(paid().late) + ' late' : 'On time'}
            {paid().tip ? ' · ' + cr(paid().tip) + ' tip included' : row().party ? ' · No tip' : ''}
          </div>
        }</Show>
        <Show when={props.info.blocked}>{reason => <div class="uc-job-blocked">{reason()}</div>}</Show>
        <Show when={props.info.job}>{job => <>
          <Show when={!props.info.action}><strong>{nextStep(game(), job())}</strong></Show>
          <Show when={job().recipient}>
            <CourseKey target={job().recipient} deck={props.counter.deck} ui={props.counter.ui} onLeave={props.counter.onLeave} />
          </Show>
          <Show when={returning()} fallback={<button class="uc-return-job" onClick={() => setReturning(true)}>Give it back</button>}>
            <div class="uc-confirm-return">
              {returnTerms(job())}
              <button onClick={() => setReturning(false)}>Keep job</button>
              <button onClick={giveBack}>Return job</button>
            </div>
          </Show>
        </>}</Show>
      </div>
      <footer>
        <div><small>{props.info.due ? 'Collect' : 'Job pay'}</small><b>{cr(props.info.pay)}</b></div>
        <Show when={props.info.action && !returning()}>
          <button data-action={props.info.action} disabled={!!props.info.blocked} onClick={run}>
            <Show when={props.info.action === 'accept'}><Glyph name="plus" size={16} /> Take job</Show>
            <Show when={props.info.action === 'load'}><Icon name="pod" /> Load it · {loadHours(game(), row())} h</Show>
            <Show when={props.info.action === 'deliver'}><Icon name="paid" /> Hand over</Show>
          </button>
        </Show>
      </footer>
    </dialog>
    <Show when={comparing()}>
      <ConvoyOffice deck={props.counter.deck} ui={props.counter.ui} town={props.counter.town} job={row()} close={() => compare(false)} />
    </Show>
    <Show when={trip()} keyed>{plan =>
      <JobRoute trip={plan} deck={props.counter.deck} remember={props.counter.ui.rememberWindow} onClose={() => setTrip(undefined)} />
    }</Show>
    </>
  );
}
