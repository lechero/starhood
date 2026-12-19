import { For, Show, createMemo } from 'solid-js';

import {
  CAMPAIGN_DAYS,
  type Deed,
  FRONTS,
  FRONT_IDS,
  WAR_START_JD,
  type WarLog,
  campaignAt,
  holderOf,
  lastOpened,
  nextCampaign,
  sideIn,
} from '~/lib/world/claims-war';
import { WAR_BOARD } from '~/lib/world/contracts';
import { FACTIONS } from '~/lib/world/factions';
import { FACTION_COLOR } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { dateOf, warLine } from './news';

const NEWS_DAYS = 45;
const NEWS_LIMIT = 8;

/**
 * Halden against Occator over the belt's claims: the campaign, the three
 * fronts as they stand, the side the captain fights for, and the war news.
 */
export function WarSection(props: { war: WarLog; deeds: Deed[] | undefined; jd: number; onFocusPort: (id: PortId) => void }) {
  const on = createMemo(() => campaignAt(props.jd));
  const holds = createMemo(() => {
    void props.deeds;
    return props.war.holdsAt(props.jd);
  });
  const news = createMemo(() => {
    void props.deeds;
    return props.war.recent(props.jd, NEWS_DAYS).slice(0, NEWS_LIMIT);
  });
  const last = createMemo(() => {
    void props.deeds;
    const c = lastOpened(props.jd);
    if (!c) return null;
    const done = props.jd >= c.close ? c : c.index > 0 ? lastOpened(c.open - 1) : null;
    return done ? props.war.result(done.index) : null;
  });
  const side = createMemo(() => {
    const c = on();
    return c ? sideIn(props.deeds, c.index) : null;
  });
  const done = createMemo(() => {
    const c = on();
    return c ? (props.deeds ?? []).filter((d) => d.campaign === c.index).length : 0;
  });
  const boards = Object.entries(WAR_BOARD) as [PortId, 'halden' | 'occator'][];

  const status = () => {
    const c = on();
    if (c) return `The ${c.name} campaign: day ${Math.floor(props.jd - c.open) + 1} of ${CAMPAIGN_DAYS}, until ${dateOf(c.close)}.`;
    if (props.jd < WAR_START_JD) return `The first campaign opens ${dateOf(WAR_START_JD)}.`;
    return `A truce. The next campaign opens ${dateOf(nextCampaign(props.jd).open)}.`;
  };

  return (
    <>
      <h3>The claims war</h3>
      <p class="lv-note">{status()}</p>
      <ul class="lv-fronts">
        <For each={FRONT_IDS}>
          {(id) => {
            const hold = () => Math.round(holds()[id]);
            const holder = () => holderOf(holds()[id]);
            return (
              <li>
                <button type="button" class="lv-link" onClick={() => props.onFocusPort(FRONTS[id].port)}>
                  {FRONTS[id].name.replace(/^the /, '')}
                </button>
                <span
                  class="lv-front-bar"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={hold()}
                  aria-label={`Halden's hold of ${FRONTS[id].name}`}
                >
                  <i style={{ width: `${hold()}%`, background: FACTION_COLOR.halden }} />
                  <i style={{ width: `${100 - hold()}%`, background: FACTION_COLOR.occator }} />
                </span>
                <span class="lv-front-held">{holder() ? `${FACTIONS[holder()!].short} holds` : 'Contested'}</span>
                <span class="lv-front-split tabular">
                  Halden {hold()} · Occator {100 - hold()}
                </span>
              </li>
            );
          }}
        </For>
      </ul>
      <Show
        when={on()}
        fallback={
          <p class="lv-note">
            Between campaigns the fronts hold where the fighting left them. Win a campaign by holding more of the
            three fronts when it closes.
          </p>
        }
      >
        <p class="lv-note">
          <Show
            when={side()}
            fallback={
              <>
                War work is posted at{' '}
                <For each={boards}>
                  {([port, s], i) => (
                    <>
                      {i() > 0 ? ' and ' : ''}
                      <button type="button" class="lv-link" onClick={() => props.onFocusPort(port)}>
                        {PORTS[port].name}
                      </button>{' '}
                      ({FACTIONS[s].short})
                    </>
                  )}
                </For>
                . Once you work for one side, the other will not hire you until the campaign ends.
              </>
            }
          >
            {(s) => (
              <>
                You fight for {FACTIONS[s()].short} this campaign: {done()} {done() === 1 ? 'push' : 'pushes'} so far. If
                it wins, it pays its captains.
              </>
            )}
          </Show>
        </p>
      </Show>
      <Show when={last() && !news().includes(last()!) && last()}>{(r) => <p class="lv-note">{warLine(r())}</p>}</Show>
      <Show when={news().length}>
        <ul class="lv-news">
          <For each={news()}>
            {(e) => (
              <li>
                <span class="lv-news-date tabular">{dateOf(e.jd)}</span>
                <span>{warLine(e)}</span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </>
  );
}
