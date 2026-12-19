import { For, Show, createMemo } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { formatJd, formatNumber, formatRate } from '~/lib/astro/format';
import { CAREER_RATES, type Career, formatDays } from '~/lib/world/career';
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
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { type PortSecurity, type SecurityLevel, HIGH_DAYS, MEDIUM_DAYS } from '~/lib/world/security';
import { marketsFor, terminalIndex, type TradeSave } from '~/lib/world/trading';
import { price } from '~/lib/economy/traffic';
import { type SaveState, type SessionInfo, signInHref } from './career-sync';

const LEVEL: Record<SecurityLevel, { label: string; bars: number }> = {
  high: { label: 'High', bars: 3 },
  medium: { label: 'Medium', bars: 2 },
  low: { label: 'Low', bars: 1 },
  none: { label: 'Lawless', bars: 0 },
};

const ownerName = (owner: FactionId | null) => (owner ? FACTIONS[owner].name : 'Nobody');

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
      <p class="lv-role">{port().role}</p>
      <dl class="lv-facts">
        <dt>Run by</dt>
        <dd>{ownerName(port().owner)}</dd>
        <Show when={port().licensedBy}>
          {(by) => (
            <>
              <dt>Licensed by</dt>
              <dd>{FACTIONS[by()].name}</dd>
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

function saveText(where: 'account' | 'browser', state: SaveState) {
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
              <a class="lv-button lv-primary" href={signInHref()}>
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

export function PowersCard(props: { standing: Record<FactionId, number>; relations: Relations }) {
  const tensions = createMemo(() =>
    FACTION_IDS.flatMap((a, i) =>
      FACTION_IDS.slice(i + 1)
        .filter((b) => {
          const r = relation(props.relations, a, b);
          return r.stance === 'rival';
        })
        .map((b) => ({
          key: pairKey(a, b),
          a,
          b,
          ...relation(props.relations, a, b),
          flare: canFlare(props.relations, a, b),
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
            </li>
          )}
        </For>
      </ul>
      <p class="lv-note">
        Past the mark, rivals can flare into incidents: a boarding, a blockade, a shot across the bow.
      </p>
      <h3>Your standing</h3>
      <ul class="lv-standing">
        <For each={FACTION_IDS.filter((id) => id !== 'independents')}>
          {(id) => (
            <li>
              <span title={FACTIONS[id].wants}>{FACTIONS[id].name}</span>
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
