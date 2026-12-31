import { For, Show, createMemo } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { formatJd, formatNumber, formatRate } from '~/lib/astro/format';
import { CAREER_PAGE, CAREER_RATES, type Career, formatDays } from '~/lib/world/career';
import {
  FACTIONS,
  FACTION_IDS,
  type FactionId,
  INCIDENT_TENSION,
  type Relations,
  canFlare,
  pairKey,
  relation,
  standingTier,
} from '~/lib/world/factions';
import type { ContractCommand } from '~/lib/world/desk';
import type { LentCommand } from '~/lib/world/lent-ship';
import type { NearbyShip } from '~/lib/world/bridge';
import { LentSection } from './LentShipCard';
import { CHOICES, CHOICE_HINT, CHOICE_LABEL } from '~/lib/world/encounters';
import type { Incident, IncidentLog } from '~/lib/world/incidents';
import type { Deed, WarLog } from '~/lib/world/claims-war';
import { WarSection } from './WarSection';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import {
  NAVIES,
  NAVY,
  OUTLAW_STEPS,
  RANKS,
  RETAINER_DAYS,
  cannotEnlist,
  cannotResign,
  outlawStep,
  rankOf,
} from '~/lib/world/service';
import { INCIDENT_WORD, dateOf, incidentLine } from './news';
import { type PortSecurity, type SecurityLevel, HIGH_DAYS, MEDIUM_DAYS } from '~/lib/world/security';
import { marketsFor, terminalIndex, type TradeSave } from '~/lib/world/trading';
import { price } from '~/lib/economy/traffic';
import { EntryLink } from '~/components/ui/EntryLink';
import { forcePages, portPage, powerPage } from '~/engine/encyclopedia-links';
import { type SessionInfo, signInFrom } from '~/lib/session';
import type { SaveState } from './career-sync';

const LEVEL: Record<SecurityLevel, { label: string; bars: number }> = {
  high: { label: 'High', bars: 3 },
  medium: { label: 'Medium', bars: 2 },
  low: { label: 'Low', bars: 1 },
  none: { label: 'Lawless', bars: 0 },
};

const ownerName = (owner: FactionId | null) => (owner ? FACTIONS[owner].name : 'Nobody');
const NEWS_DAYS = 45;

/** Security level as bars and a word, never colour alone. */
export function SecurityChip(props: { level: SecurityLevel }) {
  return (
    <span class="lv-security" data-level={props.level} title={`${LEVEL[props.level].label} security`}>
      <span class="lv-bars" aria-hidden="true">
        <For each={[1, 2, 3]}>{(n) => <i class={{ on: LEVEL[props.level].bars >= n }} />}</For>
      </span>
      {LEVEL[props.level].label}
    </span>
  );
}

const helpText = (s: PortSecurity) =>
  !s.responder
    ? 'No navy will come'
    : s.responder.days === 0
      ? FACTIONS[s.responder.faction].home === s.port
        ? `${s.responder.force} home port`
        : `${s.responder.force} in port`
      : `${s.responder.force} in ${formatDays(s.responder.days)}`;

export function PortList(props: {
  security: PortSecurity[];
  selected: PortId | null;
  docked: PortId | null;
  onSelect: (id: PortId) => void;
  onCollapse: () => void;
}) {
  const byPort = createMemo(() => new Map(props.security.map((s) => [s.port, s])));
  return (
    <nav class="sh-bodies lv-ports panel" aria-label="Ports">
      <button type="button" class="sh-bodies-title" title="Collapse port list" onClick={() => props.onCollapse()}>
        <span class="truncate">Ports of Sol</span>
        <Glyph name="panel" size={17} />
      </button>
      <div class="sh-body-scroll">
        <For each={PORT_IDS}>
          {(id) => {
            const port = PORTS[id];
            const security = () => byPort().get(id);
            return (
              <button
                type="button"
                class="lv-port-row"
                aria-current={props.selected === id ? 'true' : undefined}
                onClick={() => props.onSelect(id)}
              >
                <span class="lv-port-main">
                  <span class="lv-port-name">
                    {port.name}
                    <Show when={props.docked === id}>
                      <span class="lv-here" title="Your ship is docked here">
                        <Glyph name="rocket" size={12} />
                      </span>
                    </Show>
                  </span>
                  <span class="lv-port-sub">{ownerName(port.owner)}</span>
                </span>
                <Show when={security()}>{(s) => <SecurityChip level={s().level} />}</Show>
              </button>
            );
          }}
        </For>
      </div>
      <p class="lv-list-note">Security is how fast a navy can get there, so it drifts as the planets move.</p>
    </nav>
  );
}

export function PortCard(props: {
  trade?: TradeSave;
  docked: PortId | null;
  onTrade: () => void;
  onYard: () => void;
  port: PortId;
  security: PortSecurity | undefined;
  standing: number;
  bodyName: string;
  /** A blockade of this port in force now. */
  blockade?: Incident | null;
  onClose: () => void;
}) {
  const port = () => PORTS[props.port];
  return (
    <section class="panel lv-card" aria-label={`${port().name} port`}>
      <header class="lv-card-head">
        <div>
          <h2>{port().name}</h2>
          <p class="lv-kicker">Orbiting {props.bodyName}</p>
        </div>
        <button type="button" class="sh-icon" aria-label="Close" title="Close" onClick={() => props.onClose()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <Show when={props.trade}>
        {(save) => (
          <>
            <div class="lv-prices">
              <div>
                <strong>Market</strong>
                <span>Stock</span>
                <span>Inbound</span>
                <span>cr/t</span>
              </div>
              <For each={marketsFor(save())[terminalIndex(props.port)]} keyed={(b) => b.good}>
                {(b) => (
                  <div>
                    <span>{b().good}</span>
                    <span>{Math.floor(b().stock)} t</span>
                    <span>{b().inbound || '–'}</span>
                    <span>{price(b())}</span>
                  </div>
                )}
              </For>
            </div>
            <button type="button" class="lv-button lv-primary" onClick={() => props.onTrade()}>
              {!props.docked ? 'View flight' : props.docked === props.port ? 'Trade here' : 'Set destination'}
            </button>
          </>
        )}
      </Show>
      <Show when={port().services.includes('shipyard')}>
        <button type="button" class="lv-button" onClick={() => props.onYard()}>
          <Glyph name="rocket" size={16} /> Shipyard
        </button>
      </Show>
      <Show when={props.blockade}>
        {(b) => (
          <p class="lv-job-risk lv-blockade" role="status">
            <Glyph name="shield" size={14} />
            <span>
              Blockaded by {b().squadron ? b().squadron!.name : FACTIONS[b().by].name} since {dateOf(b().jd)}, until about{' '}
              {dateOf(b().until!)}. {FACTIONS[b().against].short} ships and their friends are turned back.
            </span>
          </p>
        )}
      </Show>
      <p class="lv-role">
        {port().role}{' '}
        <EntryLink id={portPage(props.port)} about={port().name} class="lv-link">
          Read about the port
        </EntryLink>
      </p>
      <dl class="lv-facts">
        <dt>Run by</dt>
        <dd>
          <Show when={port().owner} fallback="Nobody">
            {(owner) => (
              <EntryLink id={powerPage(owner())} about={FACTIONS[owner()].name}>
                {FACTIONS[owner()].name}
              </EntryLink>
            )}
          </Show>
        </dd>
        <Show when={port().licensedBy}>
          {(by) => (
            <>
              <dt>Licensed by</dt>
              <dd>
                <EntryLink id={powerPage(by())} about={FACTIONS[by()].name}>
                  {FACTIONS[by()].name}
                </EntryLink>
              </dd>
            </>
          )}
        </Show>
        <dt>Services</dt>
        <dd>{port().services.join(', ')}</dd>
        <Show when={port().owner}>
          {(owner) => (
            <>
              <dt>Your standing</dt>
              <dd>
                {standingTier(props.standing)} ({props.standing > 0 ? '+' : ''}
                {props.standing}) with {FACTIONS[owner()].short}
              </dd>
            </>
          )}
        </Show>
      </dl>
      <Show when={props.security}>
        {(s) => (
          <div class="lv-security-box">
            <div class="lv-security-line">
              <SecurityChip level={s().level} />
              <span>{helpText(s())}</span>
            </div>
            <p>
              <Show
                when={s().responder}
                fallback={'No government defends a port the raider crews hold. Expect trouble on the way in.'}
              >
                High when a navy is less than {HIGH_DAYS} day out; medium within {MEDIUM_DAYS} days.
                <Show when={s().guards > 0}> {s().guards} guard ships are here now.</Show>
              </Show>
            </p>
          </div>
        )}
      </Show>
    </section>
  );
}

export function saveText(where: 'account' | 'browser', state: SaveState) {
  switch (state.status) {
    case 'saving':
      return 'Saving…';
    case 'saved':
      return where === 'account' ? 'Saved to your account' : 'Saved in this browser';
    case 'error':
      return state.message;
    case 'conflict':
      return 'This career was saved from another tab or device since this page opened.';
    default:
      return where === 'account' ? 'Kept in your account' : 'Kept in this browser';
  }
}

export function CaptainCard(props: {
  onBridge: () => void;
  career: Career;
  session: SessionInfo | null;
  where: 'account' | 'browser';
  save: SaveState;
  bodyName: (portId: PortId) => string;
  fuel: number;
  onFocusShip: () => void;
  shipIndex: number;
  onTestSignIn: () => void;
  onSignOut: () => void;
  onStartOver: () => void;
  /** Whether the captain's guide is put away, and how to bring it back. */
  guideClosed: boolean;
  onGuide: () => void;
  /** The captain's service, their choice when trouble comes, and her orders. */
  onCommand: (command: ContractCommand | LentCommand) => void;
  message: string;
  busy: string;
  /** Sol's date, Julian days. */
  jd: number;
  /** The ships near the lent ship while she is lent, nearest first. */
  nearLent: NearbyShip[];
  onPickContact: (id: string) => void;
  /** A port a job asked the lent ship to be plotted for. */
  lentTo?: PortId | null;
}) {
  const ship = () => props.career.ships[props.shipIndex];
  const recent = createMemo(() => props.career.log.slice(-4).reverse());
  return (
    <section class="panel lv-card" aria-label="Your career">
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">{props.where === 'account' ? 'Your career' : 'Your career, as a guest'}</p>
          <h2>{props.session?.user?.name ?? props.career.captain.name}</h2>
        </div>
        <span class="lv-credits tabular" title="Credits">
          ¢ {formatNumber(props.career.credits, 6)}
        </span>
      </header>

      <button type="button" class="lv-ship" onClick={() => props.onFocusShip()}>
        <Glyph name="rocket" size={18} />
        <span>
          <strong>{ship().name}</strong>
          <small>
            {ship().class} · {ship().drive} g torch · {formatNumber(props.fuel / 1000)} t fuel
          </small>
          <small>
            {ship().dockedAt
              ? `Docked at ${PORTS[ship().dockedAt!].name}, ${props.bodyName(ship().dockedAt!)}`
              : 'In flight'}
            {' · '}
            {ship().allegiance.transponder ? 'transponder on' : 'running dark'}
          </small>
        </span>
      </button>
      <p class="lv-note">Select your ship to trade cargo and plan a voyage.</p>

      <div class="lv-save" data-status={props.save.status}>
        <Glyph name={props.where === 'account' ? 'shield' : 'info'} size={15} />
        <span>{saveText(props.where, props.save)}</span>
      </div>
      <Show when={props.save.status === 'conflict'}>
        <button type="button" class="lv-button" onClick={() => location.reload()}>
          Load the newer save
        </button>
      </Show>
      <Show
        when={props.session?.user}
        fallback={
          <div class="lv-signin">
            <Show
              when={props.session?.google}
              fallback={
                <p class="lv-note">
                  Sign-in with Google is not set up on this server yet, so this career stays in this browser.
                </p>
              }
            >
              <a class="lv-button lv-primary" href={signInFrom(CAREER_PAGE)} rel="external">
                Sign in with Google to keep it
              </a>
            </Show>
            <Show when={props.session?.dev}>
              <button type="button" class="lv-button" onClick={() => props.onTestSignIn()}>
                Sign in as a test captain
              </button>
            </Show>
          </div>
        }
      >
        {(user) => (
          <div class="lv-account">
            <span class="truncate">{user().email ?? user().name ?? 'Signed in'}</span>
            <button type="button" class="lv-link" onClick={() => props.onSignOut()}>
              Sign out
            </button>
          </div>
        )}
      </Show>

      <ServiceSection
        career={props.career}
        onCommand={props.onCommand}
        message={props.message}
        busy={props.busy}
        jd={props.jd}
        nearLent={props.nearLent}
        onBridge={props.onBridge}
        lentTo={props.lentTo}
        onPickContact={props.onPickContact}
      />

      <h3>Log</h3>
      <ol class="lv-log">
        <For each={recent()} keyed={false}>
          {(entry) => (
            <li>
              <time class="tabular">{formatJd(entry().jd).slice(0, 10)}</time> {entry().text}
            </li>
          )}
        </For>
      </ol>
      <div class="lv-career-links">
        <Show when={props.guideClosed}>
          <button type="button" class="lv-link" onClick={() => props.onGuide()}>
            Show the captain’s guide
          </button>
        </Show>
        <button type="button" class="lv-link lv-start-over" onClick={() => props.onStartOver()}>
          Start a new career
        </button>
      </div>
    </section>
  );
}

/** The two paths away from free trading, and what the captain does when trouble comes. */
function ServiceSection(props: {
  onBridge: () => void;
  career: Career;
  onCommand: (command: ContractCommand | LentCommand) => void;
  message: string;
  busy: string;
  jd: number;
  nearLent: NearbyShip[];
  lentTo?: PortId | null;
  onPickContact: (id: string) => void;
}) {
  const commission = () => props.career.commission;
  const raiders = () => props.career.standing.raiders;
  const step = () => outlawStep(raiders());
  const choice = () => props.career.choice ?? 'fight';
  return (
    <>
      <h3>Service</h3>
      <Show when={props.message}>
        <p class="lv-job-message" role="status">
          {props.message}
        </p>
      </Show>
      <Show
        when={commission()}
        fallback={
          <>
            <p class="lv-note">
              A navy commissions captains it trusts. It pays a retainer, posts orders, and promotes those who carry them out.
              Each closes doors with the other side.
            </p>
            <ul class="lv-service">
              <For each={NAVIES}>
                {(navy) => {
                  const why = () => cannotEnlist(props.career, navy);
                  return (
                    <li>
                      <button
                        type="button"
                        class="lv-button"
                        disabled={!!why() || !!props.busy}
                        onClick={() => {
                          if (
                            confirm(
                              `Take a reserve commission in the ${NAVY[navy].force}? ${FACTIONS[NAVY[navy].rival].name} and Pallas will think less of you.`,
                            )
                          )
                            props.onCommand({ kind: 'contract', action: 'enlist', id: navy });
                        }}
                      >
                        Enlist in the {NAVY[navy].force}
                      </button>
                      <span class="lv-note">{why() || `At ${PORTS[NAVY[navy].port].name}, now.`}</span>
                    </li>
                  );
                }}
              </For>
            </ul>
          </>
        }
      >
        {(c) => {
          const rank = () => rankOf(c());
          const next = () => RANKS[rank() + 1];
          const why = () => cannotResign(props.career);
          return (
            <div class="lv-commission">
              <p class="lv-fit-ship">
                <strong>{RANKS[rank()].name}</strong>
                <span>{NAVY[c().navy].force}</span>
              </p>
              <p class="lv-note">
                Retainer {RANKS[rank()].pay.toLocaleString('en-US')} cr every {RETAINER_DAYS} days.{' '}
                {next()
                  ? `${next().points - c().points} more orders carried out to ${next().name}.`
                  : `The frigate ${NAVY[c().navy].frigate} sails with you.`}
              </p>
              <button
                type="button"
                class="lv-link"
                disabled={!!why() || !!props.busy}
                title={why() || undefined}
                onClick={() => {
                  if (confirm(`Resign your commission in the ${NAVY[c().navy].force}?`))
                    props.onCommand({ kind: 'contract', action: 'resign', id: '' });
                }}
              >
                Resign
              </button>
              <Show when={why()}>
                <span class="lv-note"> {why()}</span>
              </Show>
              <Show when={props.career.loan}>
                {(loan) => (
                  <LentSection
                    onBridge={props.onBridge}
                    career={props.career}
                    loan={loan()}
                    jd={props.jd}
                    busy={props.busy}
                    onCommand={props.onCommand}
                    near={props.nearLent}
                    onPick={props.onPickContact}
                    plotted={props.lentTo}
                  />
                )}
              </Show>
            </div>
          );
        }}
      </Show>
      <Show when={!commission()}>
        <ol class="lv-outlaw" aria-label="The outlaw path">
          <For each={OUTLAW_STEPS}>
            {(label, i) => (
              <li data-state={i() < step() ? 'done' : i() === step() ? 'now' : undefined}>
                {label}
                <Show when={i() === 2}>
                  <span class="lv-note"> (later)</span>
                </Show>
              </li>
            )}
          </For>
        </ol>
        <p class="lv-note">
          {step() === 0
            ? 'Pallas Freehold posts hot cargo for anyone who is not a navy officer. Run it, and a crew will take you along.'
            : 'The crews trust you. Ride with one from the Pallas board; the navies will not commission you now.'}
        </p>
      </Show>

      <h3>If trouble comes</h3>
      <div class="lv-choice" role="radiogroup" aria-label="If trouble comes">
        <For each={CHOICES}>
          {(id) => (
            <button
              type="button"
              role="radio"
              aria-checked={choice() === id ? 'true' : 'false'}
              disabled={!!props.busy}
              onClick={() => props.onCommand({ kind: 'contract', action: 'choose', id })}
            >
              {CHOICE_LABEL[id]}
            </button>
          )}
        </For>
      </div>
      <p class="lv-note">{CHOICE_HINT[choice()]}</p>
    </>
  );
}

export function PowersCard(props: {
  standing: Record<FactionId, number>;
  relations: Relations;
  jd: number;
  incidents: IncidentLog;
  war: WarLog;
  deeds: Deed[] | undefined;
  onFocusPort: (id: PortId) => void;
}) {
  /** The rivalries as they stand now: tension moves with the incidents. */
  const live = createMemo(() => props.incidents.relationsAt(props.relations, props.jd));
  const news = createMemo(() => props.incidents.recent(props.jd, NEWS_DAYS));
  const tensions = createMemo(() =>
    FACTION_IDS.flatMap((a, i) =>
      FACTION_IDS.slice(i + 1)
        .filter((b) => {
          const r = relation(live(), a, b);
          return r.stance === 'rival';
        })
        .map((b) => ({
          key: pairKey(a, b),
          a,
          b,
          ...relation(live(), a, b),
          flare: canFlare(live(), a, b),
          latest: news().find((x) => x.pair === pairKey(a, b)),
        })),
    ).sort((x, y) => y.tension - x.tension),
  );
  return (
    <section class="panel lv-card" aria-label="Powers of Sol">
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">Who runs Sol</p>
          <h2>Powers</h2>
        </div>
      </header>
      <h3>Rivalries</h3>
      <ul class="lv-tensions">
        <For each={tensions()}>
          {(t) => (
            <li>
              <span>
                {FACTIONS[t.a].short} – {FACTIONS[t.b].short}
              </span>
              <span
                class="lv-meter"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={t.tension}
                aria-label="Tension"
              >
                <i style={{ width: `${t.tension}%` }} data-flare={t.flare ? '' : undefined} />
                <b style={{ left: `${INCIDENT_TENSION}%` }} />
              </span>
              <span class="tabular">{t.tension}</span>
              <Show when={t.latest}>
                {(x) => (
                  <span class="lv-tension-latest">
                    {INCIDENT_WORD[x().kind]} at {PORTS[x().port].name}, {dateOf(x().jd)}
                  </span>
                )}
              </Show>
            </li>
          )}
        </For>
      </ul>
      <p class="lv-note">
        Past the mark, rivals flare into incidents: a boarding, a blockade, a shot across the bow. A shot brings
        envoys to the table. Work follows: runs past a blockade, escorts and patrols with danger money.
      </p>
      <h3>In the news, last {NEWS_DAYS} days</h3>
      <Show when={news().length} fallback={<p class="lv-note">Quiet between the powers.</p>}>
        <ul class="lv-news">
          <For each={news()}>
            {(x) => (
              <li>
                <button type="button" class="lv-news-date tabular lv-link" onClick={() => props.onFocusPort(x.port)}>
                  {dateOf(x.jd)}
                </button>
                <span>
                  {incidentLine(x)}{' '}
                  <Show when={x.squadron}>
                    {(s) => (
                      <EntryLink id={forcePages[s().force] ?? powerPage(s().faction)} about={'the ' + s().force} class="lv-link">
                        {s().force}
                      </EntryLink>
                    )}
                  </Show>
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <WarSection war={props.war} deeds={props.deeds} jd={props.jd} onFocusPort={props.onFocusPort} />
      <h3>Your standing</h3>
      <ul class="lv-standing">
        <For each={FACTION_IDS.filter((id) => id !== 'independents')}>
          {(id) => (
            <li>
              <span title={FACTIONS[id].wants}>
                <EntryLink id={powerPage(id)} about={FACTIONS[id].name}>
                  {FACTIONS[id].name}
                </EntryLink>
              </span>
              <span>{standingTier(props.standing[id])}</span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export function SolClock(props: { jd: number | null; rateIndex: number; onRateIndex: (index: number) => void }) {
  return (
    <div class="panel sh-time lv-clock">
      <span class="sh-date tabular">
        <Glyph name="calendar" size={16} />
        {props.jd === null ? '—' : formatJd(props.jd)}
      </span>
      <span class="sh-divider" />
      <span class="lv-clock-note" title="Sol keeps real time while you are away, and you can only hurry it.">
        <Glyph name="forward" size={15} /> Sol runs on
      </span>
      <label class="sh-select">
        <span>{formatRate(CAREER_RATES[props.rateIndex])}</span>
        <Glyph name="down" size={15} />
        <select
          aria-label="How fast Sol runs while you watch"
          value={props.rateIndex}
          onChange={(e) => props.onRateIndex(Number(e.currentTarget.value))}
        >
          <For each={CAREER_RATES}>{(rate, i) => <option value={i()}>{formatRate(rate)}</option>}</For>
        </select>
      </label>
    </div>
  );
}
