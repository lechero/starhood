import { For, Show, createMemo } from 'solid-js';
import { designFor, designs, facilityKey, facilityPositions } from '~/engine/facilities';
import type { ShipSession } from '~/engine/ship-session';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Fleet } from '~/lib/flight/ship-dispatch';
import { haulFix, worldOf } from '~/lib/flight/ship-hauls';
import { holdingAt, inControl } from '~/lib/flight/ship-holdings';
import { gatherFix, materials, siteProven } from '~/lib/flight/ship-industry';
import { localSites, siteOf, type LocalSite } from '~/lib/flight/ship-sites';
import { worldMap } from './JobBoard';

type Spot = { x: number; y: number };
// The berth ring is a hundred units out, and turns with the plot. The world
// and its sites are drawn where they can be read, not to scale.
const RING = 100,
  DISC = 54;
const polar = (r: number, a: number): Spot => ({ x: r * Math.cos(a), y: -r * Math.sin(a) });
function siteSpot(site: LocalSite, index: number): Spot {
  const angle = 0.7 + index * 2.3;
  return polar(site.reach === 'surface' ? 33 : site.reach === 'orbit' ? 74 : 176, angle);
}
const between = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** Round the world, never through it. */
function arc(a: Spot, b: Spot, t: number): Spot {
  const from = Math.atan2(-a.y, a.x);
  let turn = Math.atan2(-b.y, b.x) - from;
  turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
  const r = Math.hypot(a.x, a.y);
  return polar(r + (Math.hypot(b.x, b.y) - r) * t, from + turn * t);
}
const trace = (at: (t: number) => Spot) =>
  Array.from({ length: 25 }, (_, i) => at(i / 24))
    .map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1))
    .join('');
const path = (a: Spot, b: Spot) => trace((t) => arc(a, b, t));
const move = (p: Spot) => 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')';
const enter = (event: KeyboardEvent, run: () => void) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  run();
};

export function ManagePlot(props: {
  world: string;
  status: ReturnType<ShipSession['snapshot']>;
  fleet: Fleet;
  now: number;
  station?: string;
  site?: string;
  // The two ends of the posting on the table.
  route?: { from?: string; to: string };
  pickStation: (key: string) => void;
  pickSite: (id: string) => void;
}) {
  const ring = createMemo(() => props.status.orbitFor(props.world));
  function project([x, y, z]: Vec3): Spot {
    const { slots, radius } = ring();
    const along = ([a, b, c]: Vec3) => (x * a + y * b + z * c) / (radius * radius);
    return { x: RING * along(slots[0]), y: -RING * along(slots[2]) };
  }
  const stations = createMemo(() =>
    facilityPositions(props.status, ring()).map(({ port, offset }) => {
      const key = facilityKey(port);
      return { key, port, spot: project(offset), holding: holdingAt(props.fleet.exchange.holdings, key) };
    }),
  );
  const sites = createMemo(() => localSites(props.world).map((site, i) => ({ site, spot: siteSpot(site, i) })));
  const aurora = createMemo((): Spot => {
    const p = props.status.voyage.position,
      at = ring().position;
    const spot = project([p[0] - at[0], p[1] - at[1], p[2] - at[2]]);
    // Alongside a station she would lie on its mark. Draw her just outside.
    const r = Math.hypot(spot.x, spot.y) || 1;
    const out = Math.max(70, Math.min(190, r)) + 15;
    return { x: (spot.x * out) / r, y: (spot.y * out) / r };
  });
  const station = (key?: string) => stations().find((s) => s.key === key)?.spot ?? aurora();
  const gathering = createMemo(() =>
    props.status.industry.local.runs
      .filter((run) => siteOf(run.site)?.world === props.world)
      .map((run) => {
        const { site, spot } = sites().find((row) => row.site.id === run.site)!;
        // Down to the surface is straight. Anywhere else is round the world.
        const way = site.reach === 'surface' ? between : arc;
        const from = aurora();
        return {
          craft: run.craft,
          line: trace((t) => way(from, spot, t)),
          at: way(from, spot, gatherFix(run, props.status.voyage.elapsed).u),
        };
      }),
  );
  const hauls = createMemo(() =>
    props.fleet.haulage.runs
      .filter((run) => worldOf(run.id) === props.world)
      .map((run) => {
        const from = station(run.terms.from),
          to = station(run.terms.to);
        const fix = haulFix(run, props.now);
        return { line: path(from, to), at: arc(from, to, fix.at), loaded: fix.phase === 'Carrying' };
      }),
  );
  const named = (row: ReturnType<typeof stations>[number]) =>
    [props.station, props.route?.to, props.route?.from].includes(row.key) || row.holding.share > 0;
  /** Where a name goes: on the outside, and clear of Aurora if she is there. */
  function label({ x, y }: Spot) {
    if (Math.abs(x) < 20) return { x: 0, y: y < 0 ? -12 : 19, 'text-anchor': 'middle' as const };
    const gap = Math.hypot(x - aurora().x, y - aurora().y) < 24 ? 26 : 12;
    return { x: x < 0 ? -gap : gap, y: 3.5, 'text-anchor': x < 0 ? ('end' as const) : ('start' as const) };
  }
  return (
    <figure class="ib-plot mg-plot">
      <svg class="ib-chart mg-chart" viewBox="-205 -205 410 410" role="group" aria-label="Stations and sites">
        <defs>
          <clipPath id="mg-disc">
            <circle r={DISC} />
          </clipPath>
          <radialGradient id="mg-shade" cx=".36" cy=".32" r=".78">
            <stop offset=".35" stop-color="#04101c" stop-opacity="0" />
            <stop offset="1" stop-color="#04101c" stop-opacity=".88" />
          </radialGradient>
        </defs>
        <circle class="mg-lane" r={RING} />
        <circle class="mg-lane" r={141} data-outer />
        <g clip-path="url(#mg-disc)">
          <image
            href={worldMap(props.world)}
            x={-DISC * 2}
            y={-DISC}
            width={DISC * 4}
            height={DISC * 2}
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
        <circle r={DISC} fill="url(#mg-shade)" />
        <Show when={props.route}>
          {(route) => <path class="mg-ahead" d={path(station(route().from), station(route().to))} />}
        </Show>
        <For each={hauls()} keyed={false}>
          {(run) => <path class="mg-run" d={run().line} />}
        </For>
        <For each={gathering()} keyed={false}>
          {(run) => (
            <g class="ib-run" data-craft={run().craft}>
              <path class="ib-ahead" d={run().line} />
              <circle cx={run().at.x} cy={run().at.y} r="3.6" />
            </g>
          )}
        </For>
        <For each={sites()} keyed={false}>
          {(row) => (
            <g
              class="mg-site"
              role="button"
              tabindex="0"
              aria-label={row().site.name + ' · ' + materials[row().site.material].name}
              aria-pressed={props.site === row().site.id ? 'true' : 'false'}
              data-proven={siteProven(props.status.industry, row().site)}
              style={{ '--tone': materials[row().site.material].color }}
              transform={move(row().spot)}
              onClick={() => props.pickSite(row().site.id)}
              onKeyDown={(event) => enter(event, () => props.pickSite(row().site.id))}
            >
              <circle class="ib-hit" r="13" />
              <circle class="mg-halo" r="8.5" />
              <path d="M0-5 4.4 0 0 5-4.4 0Z" />
              <Show when={props.site === row().site.id}>
                <text y="-12" text-anchor="middle">
                  {row().site.name}
                </text>
              </Show>
            </g>
          )}
        </For>
        <For each={stations()} keyed={false}>
          {(row) => (
            <g
              class="mg-station"
              role="button"
              tabindex="0"
              aria-label={
                row().port.name +
                ' · ' +
                designs[designFor(row().port)].name +
                (row().holding.share ? ' · ' + row().holding.share + '% yours' : '')
              }
              aria-pressed={props.station === row().key ? 'true' : 'false'}
              data-held={row().holding.share > 0}
              data-control={inControl(row().holding)}
              transform={move(row().spot)}
              onClick={() => props.pickStation(row().key)}
              onKeyDown={(event) => enter(event, () => props.pickStation(row().key))}
            >
              <circle class="ib-hit" r="13" />
              <circle class="mg-halo" r="8.5" />
              <rect x="-4" y="-4" width="8" height="8" rx="2" />
              <Show when={named(row())}>
                <text {...label(row().spot)}>{row().port.name}</text>
              </Show>
            </g>
          )}
        </For>
        <For each={hauls()} keyed={false}>
          {(run) => <circle class="mg-haul" data-loaded={run().loaded} r="4" transform={move(run().at)} />}
        </For>
        <g class="ib-flag" transform={move(aurora())}>
          <circle r="6" />
          <path d="M0-3.6 3 2.6 0 1.3-3 2.6Z" />
        </g>
      </svg>
      <figcaption>
        <span>
          <i class="mg-key" data-kind="aurora" /> Aurora
        </span>
        <span>
          <i class="mg-key" /> Station
        </span>
        <span>
          <i class="mg-key" data-kind="held" /> Yours
        </span>
        <span>
          <i class="ib-gem" /> Site
        </span>
        <span>Not to scale</span>
      </figcaption>
    </figure>
  );
}
