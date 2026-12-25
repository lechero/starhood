import type { JSX } from '@solidjs/web';
import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { legWatch, musterLine, resourceReport, riskNames } from '~/engine/admiral-operations';
import { harbour } from '~/engine/harbour';
import type { ShipSession } from '~/engine/ship-session';
import { AU_KM } from '~/lib/astro/constants';
import { duration } from '~/lib/astro/format';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import { battleKit, materialIds, materials } from '~/lib/flight/ship-industry';
import { encounters, standings, zones, type Watch } from '~/lib/vessel/security';
import type { IndustryTab } from './IndustryBoard';
import './admiral-operations.css';

const pages = ['Actions', 'Resources', 'Threats'] as const;
export type OperationsPage = (typeof pages)[number];
const kg = (value: number) => Math.round(value).toLocaleString('en-US') + ' kg';
const percent = (fuel: number) => Math.round((fuel / TANK_CAPACITY) * 100) + '%';
const color = [zones.core.ink, zones.frontier.ink, zones.reaches.ink, zones.deep.ink];

export function AdmiralOperations(props: {
  page: OperationsPage;
  choose: (page: OperationsPage) => void;
  close: () => void;
  status: ReturnType<ShipSession['snapshot']>;
  watch: Watch;
  refuel?: () => void;
  manage: () => void;
  map?: (mode: 'resources' | 'threats') => void;
  // The docked boards this report leads to, and the bounties posted, in a line.
  board?: (board: 'threats' | 'contracts') => void;
  bounties?: string;
  industry: (tab: IndustryTab) => void;
  route?: () => void;
  battle: () => void;
  battleStatus?: string;
  children: JSX.Element;
}) {
  const industry = () => props.status.industry;
  const leg = () => {
    const s = props.status;
    return s.course && s.course.arrival > s.state.elapsed ? s.course : undefined;
  };
  const stock = createMemo(() => resourceReport(industry(), leg()));
  const kit = createMemo(() => battleKit(industry()));
  const ahead = createMemo(() => {
    const course = leg();
    if (!course || course.passage) return;
    const s = props.status;
    const name = s.bodies.find((b) => b.body.id === course.target)?.body.name ?? course.target;
    const muster = harbour(s).muster(course.target);
    const flight = legWatch(course, s.state.elapsed, Math.hypot(...s.state.position) / AU_KM, { name, muster });
    return (
      flight && {
        ...flight,
        name,
        muster,
        time: duration(course.arrival - Math.max(course.departure, s.state.elapsed)),
      }
    );
  });
  const host = () => props.status.orbit?.host;
  const severity = () =>
    Math.max(props.watch.threat, zones[ahead()?.peak ?? 'core'].threat, ahead()?.arrival.threat ?? 0);
  const local = (watch: Watch) => (watch.standing ? standings[watch.standing].name : zones[watch.zone].watch);
  return (
    <>
      <div class="am-pages" role="group" aria-label="Operations board">
        <For each={pages}>
          {(key) => (
            <button
              aria-label={key}
              aria-pressed={props.page === key ? 'true' : 'false'}
              onClick={() => props.choose(key)}
            >
              {key}
              <small style={{ color: key === 'Threats' ? color[severity()] : undefined }}>
                {key === 'Actions'
                  ? 'Aurora'
                  : key === 'Resources'
                    ? percent(props.status.liveFuel) + ' fuel'
                    : riskNames[severity()]}
              </small>
            </button>
          )}
        </For>
        <button class="am-dismiss" aria-label="Close Operations" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </div>
      <Show when={props.page === 'Actions'}>{props.children}</Show>
      <Show when={props.page === 'Resources'}>
        <section class="am-report" aria-label="Aurora resources">
          <div class="am-line">
            <b>Propellant</b>
            <span>{kg(props.status.liveFuel)}</span>
            <Show when={stock().arrivalFuel !== undefined}>
              <small>{percent(stock().arrivalFuel!)} on arrival</small>
            </Show>
          </div>
          <div class="am-meter">
            <i style={{ width: percent(props.status.liveFuel) }} />
          </div>
          <div class="am-line">
            <b>Bunkers</b>
            <span>{kg(stock().aboard)}</span>
            <small>{kg(stock().free)} free</small>
          </div>
          <div class="am-meter">
            <For each={materialIds}>
              {(id) => (
                <i
                  style={{
                    width: (industry().stores[id] / stock().capacity) * 100 + '%',
                    background: materials[id].color,
                  }}
                />
              )}
            </For>
            <i class="am-incoming" style={{ width: (stock().inbound / stock().capacity) * 100 + '%' }} />
          </div>
          <ul class="am-materials">
            <For each={materialIds}>
              {(id) => (
                <li>
                  <i style={{ background: materials[id].color }} />
                  {materials[id].name}
                  <span>{kg(industry().stores[id])}</span>
                </li>
              )}
            </For>
            <li>
              <i class="am-incoming" />
              Inbound<span>{kg(stock().inbound)}</span>
            </li>
          </ul>
          <div class="am-line">
            <b>Ready</b>
            <span>
              Scouts {stock().scouts}/{industry().craft.scout}
            </span>
            <span>
              Harvesters {stock().harvesters}/{industry().craft.harvester}
            </span>
          </div>
          <div class="am-links">
            <button onClick={() => props.map && props.status.here ? props.map('resources') : props.manage()}>
              {props.map && props.status.here ? 'Map sites' : 'Gather'}
            </button>
            <button onClick={() => props.industry('Stores')}>Stores</button>
            <button onClick={() => props.industry('Fabrication')}>Fabricate</button>
            <Show when={props.refuel}>
              <button onClick={() => props.refuel?.()}>Refuel</button>
            </Show>
          </div>
        </section>
      </Show>
      <Show when={props.page === 'Threats'}>
        <section class="am-report" aria-label="Threat report">
          <ol class="am-watch">
            <li style={{ '--risk': color[props.watch.threat] }}>
              <b>
                {props.status.preview ? 'Preview' : 'Here'} · {host()?.name ?? props.watch.title}
              </b>
              <span>{local(props.watch)}</span>
              <small>
                {host() ? musterLine(harbour(props.status).muster(host()!.id)) : zones[props.watch.zone].note}
              </small>
            </li>
            <Show when={ahead()}>
              {(route) => (
                <>
                  <li style={{ '--risk': zones[route().peak].ink }}>
                    <b>Peak risk en route</b>
                    <span>{zones[route().peak].watch}</span>
                    <small>
                      {zones[route().peak].name} · {route().time}{' '}
                      {props.status.planning && !props.status.preview ? 'flight' : 'left'}
                    </small>
                  </li>
                  <li style={{ '--risk': color[route().arrival.threat] }}>
                    <b>Arrival · {route().name}</b>
                    <span>{local(route().arrival)}</span>
                    <small>{musterLine(route().muster)}</small>
                  </li>
                </>
              )}
            </Show>
          </ol>
          <div class="am-line">
            <b>Ready racks</b>
            <span>{kit().Missiles} missiles</span>
            <span>{kit().Torpedoes} torpedoes</span>
          </div>
          <Show when={props.bounties}>
            <div class="am-line">
              <b>Bounties</b>
              <span>{props.bounties}</span>
            </div>
          </Show>
          <div class="am-links">
            <Show when={props.board}>
              <button onClick={() => props.board?.('threats')}>Threat board</button>
              <button onClick={() => props.board?.('contracts')}>Contracts</button>
            </Show>
            <Show when={props.map}>
              <button onClick={() => props.map?.('threats')}>Threat map</button>
            </Show>
            <Show when={props.route}>
              <button onClick={() => props.route?.()}>
                <Glyph name="route" size={15} />
                View route
              </button>
            </Show>
            <button onClick={() => props.battle()} disabled={!!props.status.state.impact}>
              <Glyph name="radar" size={15} />
              {props.battleStatus ?? encounters[props.watch.zone].title}
            </button>
          </div>
        </section>
      </Show>
    </>
  );
}
