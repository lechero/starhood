import { For, Show, createMemo } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { formatJd } from '~/lib/astro/format';
import { registry } from '~/lib/flight/registry';
import { formatDays } from '~/lib/world/career';
import { FACTIONS } from '~/lib/world/factions';
import { FACTION_COLOR, type ForceRole, type LegRun, type Squadron } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { NEAR_KM, type Seen, type Track } from '~/lib/world/watch';
import type { LivingForces, Plot } from './living-forces';
import { answerLine, raidLine } from './news';

const dateOf = (jd: number) => formatJd(jd).slice(0, 10);
const inDays = (from: number, to: number) => formatDays(Math.max(0, to - from));
const portName = (id: PortId) => PORTS[id].name;

const ROLE: Record<ForceRole, string> = {
  navy: 'Navy',
  police: 'Police',
  security: 'Company security',
  escort: 'Escorts for hire',
  raiders: 'Raiders',
};

const PLOT: Record<Plot, string> = {
  plotted: 'Plotted by the flight planner',
  plotting: 'The flight planner is plotting it…',
  failed: 'The planner found no course, so this is the estimate',
  estimated: 'Estimated: a straight line between the ports',
};

const HEARD: Record<Exclude<Seen, 'Transponder'>, string> = {
  Engine: 'its engine',
  Passive: 'its hull, coasting',
  Pulse: 'its sensor pulse',
  Echo: 'a pulse echo',
};

const megaKm = (km: number) => `${(km / 1e6).toFixed(km < 1e7 ? 1 : 0)} million km`;

function Flag(props: { squadron: Squadron }) {
  return <i class="lv-flag" style={{ background: FACTION_COLOR[props.squadron.faction] }} aria-hidden="true" />;
}

/** The Traffic panel: who is under way, and what the player's own sensors hear. */
export function TrafficCard(props: {
  forces: LivingForces;
  jd: number;
  selected: string | null;
  playerPort: PortId | null;
  onSelect: (id: string | null) => void;
  onFocusPort: (id: PortId) => void;
  onClose: () => void;
}) {
  const picture = createMemo(() => props.forces.picture(props.jd));
  const underWay = createMemo(() =>
    picture()
      .tracks.filter((t) => t.status.kind === 'transit' && picture().seen.get(t.squadron.id) === 'Transponder')
      .sort((a, b) => arrival(a) - arrival(b)),
  );
  const contacts = createMemo(() =>
    picture().tracks.filter((t) => {
      const how = picture().seen.get(t.squadron.id);
      return how && how !== 'Transponder';
    }),
  );
  const chosen = createMemo(() => {
    const id = props.selected;
    const track = id ? picture().tracks.find((t) => t.squadron.id === id) : undefined;
    return track && picture().seen.has(track.squadron.id) ? track : undefined;
  });
  const distanceTo = (t: Track) => {
    const o = picture().observer;
    return o ? Math.hypot(t.position[0] - o[0], t.position[1] - o[1], t.position[2] - o[2]) : null;
  };

  return (
    <section class="panel lv-card" aria-label="Traffic">
      <Show
        when={chosen()}
        fallback={
          <>
            <header class="lv-card-head">
              <div>
                <p class="lv-kicker">Transponders and sensors</p>
                <h2>Traffic</h2>
              </div>
              <button type="button" class="sh-icon" aria-label="Close" title="Close" onClick={() => props.onClose()}>
                <Glyph name="close" size={16} />
              </button>
            </header>
            <h3>Under way</h3>
            <Show when={underWay().length} fallback={<p class="lv-note">Every navy and guard is in port.</p>}>
              <ul class="lv-rows">
                <For each={underWay()}>
                  {(t) => (
                    <li>
                      <button type="button" class="lv-row" onClick={() => props.onSelect(t.squadron.id)}>
                        <Flag squadron={t.squadron} />
                        <span class="lv-row-main">
                          <span class="lv-row-name">{t.squadron.name}</span>
                          <span class="lv-row-sub">{legText(t)}</span>
                        </span>
                        <span class="lv-row-end tabular">{inDays(props.jd, arrival(t))}</span>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <h3>Your sensors</h3>
            <div class="lv-security-box">
              <Show
                when={props.playerPort}
                fallback={<p>Your ship is in flight. Contacts from its sensors come with the flight deck.</p>}
              >
                {(port) => (
                  <Show
                    when={contacts().length}
                    fallback={<p>Listening at {portName(port())}: nothing running dark is close enough to hear.</p>}
                  >
                    <ul class="lv-rows">
                      <For each={contacts()}>
                        {(t) => (
                          <li>
                            <button type="button" class="lv-row" onClick={() => props.onSelect(t.squadron.id)}>
                              <Glyph name="radar" size={15} />
                              <span class="lv-row-main">
                                <span class="lv-row-name">Unknown contact</span>
                                <span class="lv-row-sub">Heard by {HEARD[picture().seen.get(t.squadron.id) as keyof typeof HEARD]}</span>
                              </span>
                              <span class="lv-row-end tabular">{megaKm(distanceTo(t) ?? 0)}</span>
                            </button>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                )}
              </Show>
            </div>
            <p class="lv-note">
              Lawful ships broadcast a transponder, so they are on the map by name. A ship running dark shows only
              when your own sensors hear it. Within {NEAR_KM / 1e6} million km of your ship, or when you pick one,
              a ship's course is plotted by the flight planner; the rest follow their timetables.
            </p>
          </>
        }
      >
        {(t) => (
          <SquadronDetail
            track={t()}
            jd={props.jd}
            seen={picture().seen.get(t().squadron.id)!}
            distance={distanceTo(t())}
            plot={t().status.kind === 'transit' ? props.forces.plotter.state((t().status as { leg: LegRun }).leg) : 'estimated'}
            duty={dutyOf(props.forces, t(), props.jd)}
            onBack={() => props.onSelect(null)}
            onFocusPort={props.onFocusPort}
          />
        )}
      </Show>
    </section>
  );
}

const arrival = (t: Track) => (t.status.kind === 'transit' ? t.status.leg.arrive : Infinity);
const legText = (t: Track) => {
  if (t.status.kind !== 'transit') return portName(t.status.port);
  const leg = t.status.leg;
  const why = leg.sortie ? (leg.index === 0 ? ' · answering a raid' : ' · back from a raid') : '';
  return `${portName(leg.from)} → ${portName(leg.to)}${why}`;
};

/** What a squadron is doing now: its usual duty, or the sortie it is flying. */
function dutyOf(forces: LivingForces, t: Track, jd: number) {
  const sortie = forces.schedule.sortieAt(t.squadron, jd);
  if (!sortie || t.squadron.dark) return t.squadron.duty;
  const raided = portName(sortie.legs[0].to);
  if (t.status.kind === 'transit') return t.status.leg.index === 0 ? sortie.purpose : `Coming home from ${raided}.`;
  return `Standing by at ${raided} after the raid.`;
}

function SquadronDetail(props: {
  track: Track;
  jd: number;
  seen: Seen;
  distance: number | null;
  plot: Plot;
  duty: string;
  onBack: () => void;
  onFocusPort: (id: PortId) => void;
}) {
  const s = () => props.track.squadron;
  const status = () => props.track.status;
  const destination = () => {
    const st = status();
    return st.kind === 'transit' ? st.leg.to : st.port;
  };
  return (
    <Show
      when={props.seen === 'Transponder'}
      fallback={
        <>
          <header class="lv-card-head">
            <div>
              <p class="lv-kicker">Sensor contact</p>
              <h2>Unknown contact</h2>
            </div>
            <button type="button" class="sh-icon" aria-label="Back to traffic" title="Back" onClick={() => props.onBack()}>
              <Glyph name="close" size={16} />
            </button>
          </header>
          <dl class="lv-facts">
            <dt>Heard by</dt>
            <dd>{HEARD[props.seen as keyof typeof HEARD]}</dd>
            <Show when={props.distance !== null}>
              <dt>Distance</dt>
              <dd>{megaKm(props.distance!)}</dd>
            </Show>
            <dt>Transponder</dt>
            <dd>Off</dd>
          </dl>
          <p class="lv-note">No name and no flag. Lawful ships broadcast; this one does not want to be known.</p>
        </>
      }
    >
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">
            {s().force} · {FACTIONS[s().faction].name}
          </p>
          <h2>{s().name}</h2>
        </div>
        <button type="button" class="sh-icon" aria-label="Back to traffic" title="Back" onClick={() => props.onBack()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <p class="lv-role">{props.duty}</p>
      <dl class="lv-facts">
        <Show
          when={status().kind === 'transit' && (status() as { leg: LegRun }).leg}
          fallback={
            <>
              <dt>Now</dt>
              <dd>In port at {portName(destination())}</dd>
              <NextLeg status={status()} jd={props.jd} />
            </>
          }
        >
          {(leg) => (
            <>
              <dt>Now</dt>
              <dd>Under way to {portName(leg().to)}</dd>
              <dt>Left</dt>
              <dd>
                {portName(leg().from)}, {dateOf(leg().depart)}
              </dd>
              <dt>Arrives</dt>
              <dd>
                {dateOf(leg().arrive)}, in {inDays(props.jd, leg().arrive)}
              </dd>
              <dt>Drive</dt>
              <dd>{leg().drive} g</dd>
            </>
          )}
        </Show>
        <dt>Role</dt>
        <dd>{ROLE[s().role]}</dd>
      </dl>
      <Show when={status().kind === 'transit'}>
        <p class="lv-plot" data-plot={props.plot}>
          <Glyph name="route" size={15} />
          <span>{PLOT[props.plot]}</span>
        </p>
      </Show>
      <h3>Ships</h3>
      <ul class="lv-ships">
        <For each={s().ships}>
          {(ship) => (
            <li>
              <span>{ship.name}</span>
              <span>{ship.hull}</span>
            </li>
          )}
        </For>
      </ul>
      <button type="button" class="lv-button" onClick={() => props.onFocusPort(destination())}>
        Show {portName(destination())}
      </button>
    </Show>
  );
}

function NextLeg(props: { status: Track['status']; jd: number }) {
  return (
    <Show
      when={props.status.kind === 'port' && props.status.next}
      fallback={
        <>
          <dt>Next</dt>
          <dd>Keeps station here</dd>
        </>
      }
    >
      {(next) => (
        <>
          <dt>Next</dt>
          <dd>
            Leaves for {portName(next().to)} {dateOf(next().depart)}, in {inDays(props.jd, next().depart)}
          </dd>
        </>
      )}
    </Show>
  );
}

/** Below the port card: who is in port, and who is due. Raiders never appear: they run dark. */
export function PortForces(props: {
  forces: LivingForces;
  jd: number;
  port: PortId;
  present: Squadron[];
  onSelect: (id: string) => void;
}) {
  const due = createMemo(() =>
    props.forces.schedule
      .due(props.port, props.jd, 60)
      .filter((d) => !d.leg.squadron.dark)
      .slice(0, 4),
  );
  const ships = () => props.present.reduce((n, s) => n + s.ships.length, 0);
  const raids = createMemo(() => props.forces.raids.recent(props.jd, 60, props.port).slice(0, 3));
  return (
    <section class="panel lv-card" aria-label={`Ships at ${portName(props.port)}`}>
      <h3>In port now</h3>
      <Show
        when={props.present.length}
        fallback={<p class="lv-note">No lawful ship is here. Nothing at this port broadcasts a transponder.</p>}
      >
        <ul class="lv-rows">
          <For each={props.present}>
            {(s) => (
              <li>
                <button type="button" class="lv-row" onClick={() => props.onSelect(s.id)}>
                  <Flag squadron={s} />
                  <span class="lv-row-main">
                    <span class="lv-row-name">{s.name}</span>
                    <span class="lv-row-sub">
                      {ROLE[s.role]} · {s.ships.map((ship) => registry[ship.hull].code).join(' ')}
                    </span>
                  </span>
                  <span class="lv-row-end tabular">{s.ships.length}</span>
                </button>
              </li>
            )}
          </For>
        </ul>
        <p class="lv-note">{ships()} ships in all.</p>
      </Show>
      <Show when={due().length}>
        <h3>Next 60 days</h3>
        <ul class="lv-rows">
          <For each={due()}>
            {(d) => (
              <li>
                <button type="button" class="lv-row" onClick={() => props.onSelect(d.leg.squadron.id)}>
                  <Flag squadron={d.leg.squadron} />
                  <span class="lv-row-main">
                    <span class="lv-row-name">{d.leg.squadron.name}</span>
                    <span class="lv-row-sub">
                      {d.kind === 'arrives' ? `Arrives from ${portName(d.leg.from)}` : `Leaves for ${portName(d.leg.to)}`}
                    </span>
                  </span>
                  <span class="lv-row-end tabular">{inDays(props.jd, d.at)}</span>
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={raids().length}>
        <h3>Raids here, last 60 days</h3>
        <ul class="lv-news">
          <For each={raids()}>
            {(r) => (
              <li>
                <span class="lv-news-date tabular">{dateOf(r.jd)}</span>
                <span>
                  {raidLine(r)} {answerLine(r, props.jd)}
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}
