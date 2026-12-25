import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { assign, sectionReport, sections, sites, teamReport, triage, whereabouts } from '~/engine/aurora/damage';
import { section } from '~/engine/aurora/profile';
import { event, integrity, teamNames, type Distribution, type Grid, type Job } from '~/lib/flight/aurora/grid';
import { manifest, type SystemId } from '~/lib/flight/aurora/manifest';
import './damage-control.css';

// The damage control plot: the hull from above with what is burning, what is
// open to space and where the three parties are, and the orders for them.
// It stands beside the view, so a fight can be watched while it is fought.

const waterline = Array.from({ length: 119 }, (_, i) => section(2 * i - 118));
const beam = Math.max(...waterline.map((s) => s.w));
const points = waterline.map((s) => [s.x, s.w]);
const hull =
  'M' +
  [...points, ...[...points].reverse().map(([x, y]) => [x, -y])].map(([x, y]) => x + ',' + y.toFixed(2)).join('L') +
  'Z';
const parties = [...teamNames];
// Port is up on the plot, and each party keeps its own lane along the keel.
const lane = (index: number) => (index - 1) * 9.5;
const same = (a: Job | null, b: Job) =>
  !!a && ('system' in a ? 'system' in b && a.system === b.system : 'casualty' in b && a.casualty === b.casualty);
const percent = (n: number) => Math.round(n) + '%';
const sameList = <T,>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((item, i) => item === b[i]);

export function DamageControl(props: {
  state: Grid;
  grid: Distribution;
  update: (next: Grid) => void;
  close: () => void;
  // Open the Systems console at one circuit.
  inspect?: (id: SystemId) => void;
}) {
  const hullLeft = () => integrity(props.state, 'armor');
  const fires = () => props.state.casualties.filter((c) => c.kind === 'fire').length;
  const breaches = () => props.state.casualties.length - fires();
  // Rows are keyed by what they are about. The grid itself is new each step.
  const casualtyIds = createMemo(() => props.state.casualties.map((c) => c.id), { equals: sameList });
  const casualty = (id: number) => props.state.casualties.find((c) => c.id === id);
  // Every circuit below full health, most urgent first. The plot lists the worst.
  const damaged = createMemo(
    () => triage(props.state, props.grid).flatMap((w) => ('system' in w.job ? [w.job.system] : [])),
    { equals: sameList },
  );
  const hurt = createMemo(() => damaged().slice(0, 7), { equals: sameList });
  const down = () => damaged().filter((id) => !props.grid.rows[id].online).length;
  const scarIds = createMemo(() => props.state.scars.map((s) => s.id), { equals: sameList });
  const bands = createMemo(() => sectionReport(props.state));
  const report = (index: number) => teamReport(props.state, props.grid, index);
  const target = (index: number) => {
    const job = props.state.teams[index].job;
    if (!job) return;
    if ('system' in job) return sites[job.system];
    const c = casualty(job.casualty);
    return c && [c.x, c.y, c.z];
  };

  // A party sent by hand stays on manual orders only when it is stood down:
  // the officer would send it straight back.
  function send(index: number, job: Job) {
    if (!same(props.state.teams[index].job, job)) return props.update(assign(props.state, index, job));
    standDown(index);
  }
  function standDown(index: number) {
    const held = assign(props.state, index, null);
    props.update(held.auto ? event({ ...held, auto: false }, 'Parties on manual orders.') : held);
  }
  function Send(row: { job: Job }) {
    return (
      <span class="dc-send" role="group" aria-label="Send a party">
        <For each={parties}>
          {(name, i) => (
            <button
              aria-pressed={same(props.state.teams[i()].job, row.job) ? 'true' : 'false'}
              aria-label={(same(props.state.teams[i()].job, row.job) ? 'Stand down ' : 'Send ') + name}
              title={(same(props.state.teams[i()].job, row.job) ? 'Stand down ' : 'Send ') + name}
              onClick={() => send(i(), row.job)}
            >
              {name[0]}
            </button>
          )}
        </For>
      </span>
    );
  }

  return (
    <section class="dc" aria-label="Damage control">
      <header>
        <div>
          <small>UES Aurora · CV-01</small>
          <h2>Damage control</h2>
        </div>
        <button
          class="dc-auto"
          aria-pressed={props.state.auto ? 'true' : 'false'}
          title="The damage control officer sends idle parties to the worst casualty"
          onClick={() =>
            props.update(
              event(
                { ...props.state, auto: !props.state.auto },
                props.state.auto ? 'Parties on manual orders.' : 'Damage control officer has the parties.',
              ),
            )
          }
        >
          Auto {props.state.auto ? 'on' : 'off'}
        </button>
        <button class="dc-close" aria-label="Close damage control" onClick={() => props.close()}>
          <Glyph name="close" size={16} />
        </button>
      </header>

      <div class="dc-vitals">
        <span data-low={hullLeft() < 40}>
          <small>Hull</small>
          <b>{percent(hullLeft())}</b>
          <i>
            <em style={{ width: hullLeft() + '%' }} />
          </i>
        </span>
        <span data-low={props.grid.shield < 15}>
          <small>Field</small>
          <b>{percent(props.grid.shield)}</b>
          <i>
            <em style={{ width: props.grid.shield + '%' }} />
          </i>
        </span>
        <span data-low={props.state.oxygen < 40}>
          <small>Air</small>
          <b>{percent(props.state.oxygen)}</b>
          <i>
            <em style={{ width: props.state.oxygen + '%' }} />
          </i>
        </span>
      </div>

      <svg
        class="dc-plan"
        viewBox={`-123 ${-beam - 9} 246 ${2 * beam + 14}`}
        role="img"
        aria-label={
          fires() + breaches()
            ? fires() + ' fire' + (fires() === 1 ? '' : 's') + ', ' + breaches() + ' open to space'
            : 'No casualties'
        }
      >
        <defs>
          <clipPath id="dc-hull">
            <path d={hull} />
          </clipPath>
        </defs>
        <g clip-path="url(#dc-hull)">
          <For each={bands()} keyed={false}>
            {(band) => (
              <rect
                class="dc-band"
                x={band().from}
                y={-beam}
                width={band().to - band().from}
                height={2 * beam}
                data-state={band().fire ? 'fire' : band().breach ? 'breach' : band().weakest < 100 ? 'hurt' : 'sound'}
              />
            )}
          </For>
        </g>
        <path class="dc-hull" d={hull} />
        <For each={sections}>
          {(band, i) => (
            <>
              <Show when={i()}>
                <line
                  class="dc-frame"
                  x1={band.from}
                  x2={band.from}
                  y1={-section(band.from).w}
                  y2={section(band.from).w}
                />
              </Show>
              <text class="dc-name" x={(band.from + band.to) / 2} y={-beam - 3}>
                {band.name}
              </text>
            </>
          )}
        </For>
        <For each={scarIds()}>
          {(id) => (
            <Show when={props.state.scars.find((s) => s.id === id)}>
              {(scar) => <circle class="dc-scar" cx={scar().x} cy={-scar().y} r={scar().size * 0.4} />}
            </Show>
          )}
        </For>
        <For each={hurt()}>
          {(id) => (
            <circle
              class="dc-circuit"
              cx={sites[id][0]}
              cy={-sites[id][1]}
              r="1.5"
              data-off={!props.grid.rows[id].online}
            >
              <title>{manifest[id].name + ' ' + percent(integrity(props.state, id))}</title>
            </circle>
          )}
        </For>
        <For each={parties}>
          {(_, i) => (
            <Show when={target(i())}>
              {(to) => <line class="dc-path" x1={props.state.teams[i()].x} y1={lane(i())} x2={to()[0]} y2={-to()[1]} />}
            </Show>
          )}
        </For>
        <For each={casualtyIds()}>
          {(id) => (
            <Show when={casualty(id)}>
              {(c) => (
                <g class="dc-casualty" data-kind={c().kind} transform={`translate(${c().x} ${-c().y})`}>
                  <circle class="dc-reach" r={4 + c().level * 0.09} />
                  <circle r={2 + c().level * 0.025} />
                  <title>{(c().kind === 'fire' ? 'Fire' : 'Hull breach') + ' ' + percent(c().level)}</title>
                </g>
              )}
            </Show>
          )}
        </For>
        <For each={parties}>
          {(name, i) => (
            <g
              class="dc-party"
              data-busy={!!props.state.teams[i()].job}
              transform={`translate(${props.state.teams[i()].x} ${lane(i())})`}
            >
              <circle r="4.3" />
              <text y="1.8">{name[0]}</text>
            </g>
          )}
        </For>
      </svg>

      <div class="dc-lists">
        <h3>
          Casualties
          <small>{fires() + breaches() ? fires() + ' burning · ' + breaches() + ' open' : 'None'}</small>
        </h3>
        <For each={casualtyIds()} fallback={<p class="dc-clear">No fires. Hull tight.</p>}>
          {(id) => (
            <Show when={casualty(id)}>
              {(c) => (
                <div class="dc-row" data-kind={c().kind}>
                  <span>
                    <strong>{c().kind === 'fire' ? 'Fire' : 'Hull breach'}</strong>
                    <small>{whereabouts(c().x, c().y)}</small>
                  </span>
                  <i>
                    <em style={{ width: c().level + '%' }} />
                  </i>
                  <b>{percent(c().level)}</b>
                  <Send job={{ casualty: id }} />
                </div>
              )}
            </Show>
          )}
        </For>

        <Show when={hurt().length}>
          <h3>
            Damaged circuits <small>{damaged().length + ' hurt' + (down() ? ' · ' + down() + ' offline' : '')}</small>
          </h3>
          <For each={hurt()}>
            {(id) => (
              <div class="dc-row" data-kind={props.grid.rows[id].online ? 'hurt' : 'down'}>
                <button class="dc-circuit-name" title="Open in Ship systems" onClick={() => props.inspect?.(id)}>
                  <strong>{manifest[id].name}</strong>
                  <small>{props.grid.rows[id].online ? manifest[id].room : props.grid.rows[id].status}</small>
                </button>
                <i>
                  <em style={{ width: integrity(props.state, id) + '%' }} />
                </i>
                <b>{percent(integrity(props.state, id))}</b>
                <Send job={{ system: id }} />
              </div>
            )}
          </For>
        </Show>

        <h3>
          Parties <small>{props.state.auto ? 'Officer has them' : 'Manual orders'}</small>
        </h3>
        <For each={parties}>
          {(name, i) => (
            <div class="dc-team" data-state={report(i()).state}>
              <b>{name}</b>
              <span>
                {report(i()).state}
                <small>{report(i()).target ?? whereabouts(report(i()).x, 0)}</small>
              </span>
              <em>{report(i()).eta === undefined ? '' : Math.ceil(report(i()).eta!) + ' s'}</em>
              <button disabled={!props.state.teams[i()].job} onClick={() => standDown(i())}>
                Stand by
              </button>
            </div>
          )}
        </For>

        <Show when={props.state.log.length}>
          <h3>Log</h3>
          <ol class="dc-log">
            <For each={props.state.log.slice(0, 4)} keyed={false}>
              {(line) => <li>{line()}</li>}
            </For>
          </ol>
        </Show>
      </div>
    </section>
  );
}
