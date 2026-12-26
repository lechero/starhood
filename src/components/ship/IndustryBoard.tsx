import { modalBack } from './voyage-history';
import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { AU_KM, SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { orbitPosition, type Vec3 } from '~/lib/astro/kepler';
import { podKg, suppliers, type Source } from '~/lib/flight/ship-freight';
import {
  awaiting,
  battleKit,
  beltFields,
  capacity,
  craftKinds,
  craftSpecs,
  driveOf,
  fieldKinds,
  fieldPosition,
  fieldStatus,
  haul,
  holdOre,
  inbound,
  launchIssue,
  left,
  lift,
  magazineSize,
  materialIds,
  materials,
  maxTier,
  orderIssue,
  pace,
  quote,
  quoteRun,
  ready,
  recipeGroups,
  recipeIds,
  recipes,
  refits,
  sortieFix,
  stored,
  type Field,
  type FieldStatus,
  type Industry,
  type LaunchOrder,
  type Material,
  type RecipeGroup,
  type RecipeId,
  type WorkId,
} from '~/lib/flight/ship-industry';
import type { Wing } from '~/lib/flight/aurora/grid';
import { componentIds } from '~/lib/flight/ship-assembly';
import { livingSol } from '~/lib/world/system';
import { EconomyView, standing } from './EconomyView';
import { RateSelect } from './FlightTime';
import { PartRecipes, PartStore, VoyageBench, type YardDesk } from './PartsWorks';
import './industry.css';

export const industryTabs = ['Economy', 'Prospecting', 'Fabrication', 'Stores', 'Fitting'] as const;
export type IndustryTab = (typeof industryTabs)[number];
export type IndustryDesk = {
  industry: Industry;
  epoch: number;
  // The voyage clock, and where Aurora lies on it, heliocentric km.
  elapsed: number;
  aurora: Vec3;
  // The fighters she carries.
  wing: Wing;
  // Her own rigs' ore in the cargo hold, free to strike below.
  hold: { source: Source; pods: number }[];
  // Why no craft can launch, and why the bays stand idle, from the power grid.
  launchHold?: string;
  bayHold?: string;
  // The clock can be held or run only while she is moored.
  clock: { held: boolean; rate: number; moored: boolean };
  start?: { tab?: IndustryTab; field?: number };
  // Parts for hardpoints, and the yard that fits them.
  yard: YardDesk;
  launch: (order: LaunchOrder) => boolean;
  order: (id: RecipeId, times?: number) => boolean;
  cancel: (queued: number) => boolean;
  repeat: (sortie: number, on: boolean) => boolean;
  bunker: (source: Source, pods: number) => boolean;
  setRate: (rate: number) => void;
  toggleClock: () => void;
  close: () => void;
};

const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';
const au = (km: number) => (km / AU_KM).toFixed(2) + ' AU';
const lower = (id: Material) => materials[id].name.toLowerCase();
/** A stretch of the voyage clock, as a watch officer would say it. */
export function stretch(seconds: number) {
  const s = Math.max(0, seconds);
  if (s < 90) return Math.round(s) + ' s';
  if (s < 5400) return Math.round(s / 60) + ' min';
  if (s < 2 * DAY) return Number((s / 3600).toFixed(s < 36000 ? 1 : 0)) + ' h';
  return Number((s / DAY).toFixed(s < 20 * DAY ? 1 : 0)) + ' d';
}
export const statusNames: Record<FieldStatus, string> = {
  unknown: 'Not surveyed',
  scouting: 'Scout on its way',
  barren: 'Barren',
  found: 'Deposit found',
  working: 'Being worked',
  spent: 'Worked out',
};
const range = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// A hundred units to the AU, north up.
const plot = (p: Vec3) => ({ x: (100 * p[0]) / AU_KM, y: (-100 * p[1]) / AU_KM });
const worlds = ['earth', 'mars', 'ceres', 'vesta', 'pallas', 'psyche']
  .map((id) => livingSol.bodies.find((body) => body.id === id))
  .filter((body) => !!body?.orbit);

export function Swatch(props: { material: Material }) {
  return <i class="ib-dot" aria-hidden="true" style={{ background: materials[props.material].color }} />;
}
export function Meter(props: { value: number; of: number; tone?: string; booked?: number }) {
  const share = (n: number) => Math.max(0, Math.min(100, (100 * n) / Math.max(1, props.of))) + '%';
  return (
    <div class="ib-meter" aria-hidden="true">
      <i style={{ width: share(props.value + (props.booked ?? 0)), opacity: 0.35, background: props.tone }} />
      <i style={{ width: share(props.value), background: props.tone }} />
    </div>
  );
}

type Row = { field: Field; status: FieldStatus; position: Vec3; km: number };

function BeltPlot(props: {
  rows: Row[];
  picked: number;
  pick: (field: number) => void;
  aurora: Vec3;
  jd: number;
  runs: { craft: string; phase: string; position: Vec3; from: Vec3; to: Vec3 }[];
}) {
  const bodies = createMemo(() =>
    worlds.map((body) => {
      const p = orbitPosition(body!.orbit!, props.jd);
      return {
        name: body!.name,
        x: 100 * p[0],
        y: -100 * p[1],
        r: 100 * Math.hypot(p[0], p[1]),
        belt: body!.id !== 'earth' && body!.id !== 'mars',
      };
    }),
  );
  const ship = () => plot(props.aurora);
  const chosen = () => props.rows.find((row) => row.field.index === props.picked);
  return (
    <svg class="ib-chart" viewBox="-375 -375 750 750" role="group" aria-label="Belt survey plot">
      <circle class="ib-zone" r="266.5" />
      <circle class="ib-edge" r="206" />
      <circle class="ib-edge" r="327" />
      <For each={bodies()} keyed={false}>
        {(body) => (
          <Show when={!body().belt}>
            <circle class="ib-orbit" r={body().r} />
          </Show>
        )}
      </For>
      <circle class="ib-sun" r="5" />
      <Show when={chosen()}>
        {(row) => (
          <line class="ib-reach" x1={ship().x} y1={ship().y} x2={plot(row().position).x} y2={plot(row().position).y} />
        )}
      </Show>
      <For each={props.runs} keyed={false}>
        {(run) => (
          <g class="ib-run" data-craft={run().craft}>
            <Show when={run().phase !== 'working'}>
              <line
                class="ib-wake"
                x1={plot(run().from).x}
                y1={plot(run().from).y}
                x2={plot(run().position).x}
                y2={plot(run().position).y}
              />
              <line
                class="ib-ahead"
                x1={plot(run().position).x}
                y1={plot(run().position).y}
                x2={plot(run().to).x}
                y2={plot(run().to).y}
              />
            </Show>
            <circle cx={plot(run().position).x} cy={plot(run().position).y} r="4.5" />
          </g>
        )}
      </For>
      <For each={bodies()} keyed={false}>
        {(body) => (
          <g class="ib-world" data-belt={body().belt} transform={'translate(' + body().x + ' ' + body().y + ')'}>
            <circle r={body().belt ? 3.5 : 4.5} />
            <text x="8" y="4">
              {body().name}
            </text>
          </g>
        )}
      </For>
      <For each={props.rows} keyed={false}>
        {(row) => (
          <g
            class="ib-field"
            role="button"
            tabindex="0"
            aria-label={row().field.name + ' field · ' + statusNames[row().status]}
            aria-pressed={props.picked === row().field.index ? 'true' : 'false'}
            data-status={row().status}
            style={{ '--tone': fieldKinds[row().field.kind].color }}
            transform={'translate(' + plot(row().position).x + ' ' + plot(row().position).y + ')'}
            onClick={() => props.pick(row().field.index)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              props.pick(row().field.index);
            }}
          >
            <circle class="ib-hit" r="16" />
            <circle class="ib-ring" r="13" />
            <path d="M0-8 7 0 0 8-7 0Z" />
            <Show when={props.picked === row().field.index || !['unknown', 'barren', 'spent'].includes(row().status)}>
              <text x="12" y="4">
                {row().field.name}
              </text>
            </Show>
          </g>
        )}
      </For>
      <g class="ib-flag" transform={'translate(' + ship().x + ' ' + ship().y + ')'}>
        <circle r="7" />
        <path d="M0-4 3.5 3 0 1.5-3.5 3Z" />
        <text x="-11" y="-6" text-anchor="end">
          Aurora
        </text>
      </g>
    </svg>
  );
}

function Prospecting(props: {
  desk: IndustryDesk;
  picked: number;
  pick: (field: number) => void;
  say: (text: string) => void;
}) {
  const [keep, setKeep] = createSignal(true);
  const desk = () => props.desk;
  const fields = createMemo(() => beltFields(desk().epoch));
  const rows = createMemo(() =>
    fields().map((field): Row => {
      const position = fieldPosition(field, desk().epoch, desk().elapsed);
      return { field, position, status: fieldStatus(desk().industry, field), km: range(position, desk().aurora) };
    }),
  );
  const nearest = createMemo(() => [...rows()].sort((a, b) => a.km - b.km));
  const runs = createMemo(() =>
    desk().industry.sorties.map((x) => {
      const field = fields()[x.field];
      return { x, field, ...sortieFix(x, field, desk().epoch, desk().elapsed, desk().aurora) };
    }),
  );
  const row = () => rows()[props.picked] ?? rows()[0];
  const quote = (craft: 'scout' | 'harvester') =>
    quoteRun(desk().industry, row().field, craft, desk().epoch, desk().elapsed, desk().aurora);
  const issue = (craft: 'scout' | 'harvester', deposit?: number) =>
    desk().launchHold ?? launchIssue(desk().industry, row().field, craft, deposit);
  function send(order: LaunchOrder) {
    const name = row().field.name;
    const ok = desk().launch(order);
    props.say(
      ok
        ? craftSpecs[order.craft].name + ' away to ' + name + ' field.'
        : 'Unable to launch. ' + (issue(order.craft, order.deposit) ?? 'Check the flight deck.'),
    );
  }
  return (
    <div class="ib-prospect">
      <figure class="ib-plot">
        <BeltPlot
          rows={rows()}
          picked={props.picked}
          pick={props.pick}
          aurora={desk().aurora}
          jd={desk().epoch + desk().elapsed / DAY}
          runs={runs().map((run) => ({
            craft: run.x.craft,
            phase: run.phase,
            position: run.position,
            from: run.from,
            to: run.to,
          }))}
        />
        <figcaption>
          <For each={['C', 'S', 'M'] as const}>
            {(kind) => (
              <span>
                <i class="ib-gem" style={{ '--tone': fieldKinds[kind].color }} /> {fieldKinds[kind].name}
              </span>
            )}
          </For>
          <span>
            <i class="ib-gem" data-found /> Deposit found
          </span>
        </figcaption>
      </figure>
      <div class="ib-side">
        <section class="ib-detail">
          <small>
            {fieldKinds[row().field.kind].name} field · {au(row().km)} from Aurora
          </small>
          <h3>
            {row().field.name} <span>{statusNames[row().status]}</span>
          </h3>
          <Show when={row().status === 'unknown'}>
            <p>{fieldKinds[row().field.kind].hint}. Only a scout on station can tell what is really there.</p>
            <div class="ib-pair">
              <span>
                Out {stretch(quote('scout').leg)} · survey {stretch(quote('scout').work)}
              </span>
              <strong>Home in {stretch(quote('scout').total)}</strong>
            </div>
            <button
              class="ib-primary"
              disabled={!!issue('scout')}
              onClick={() => send({ craft: 'scout', field: row().field.index })}
            >
              <Glyph name="radar" size={15} /> Send scout
            </button>
            <Show when={issue('scout')}>
              <em class="ib-why">{issue('scout')}</em>
            </Show>
          </Show>
          <Show when={row().status === 'scouting'}>
            <p>A scout is on its way. Its report comes in by data link as soon as the survey is done.</p>
          </Show>
          <Show when={row().status === 'barren'}>
            <p>Surveyed. Nothing here is worth a harvester’s run.</p>
          </Show>
          <Show when={['found', 'working', 'spent'].includes(row().status)}>
            <For each={row().field.deposits}>
              {(deposit, index) => (
                <div class="ib-lode" data-spent={!left(desk().industry, row().field, index())}>
                  <div class="ib-pair">
                    <strong>
                      <Swatch material={deposit.material} /> {materials[deposit.material].name}
                    </strong>
                    <span>
                      {kg(left(desk().industry, row().field, index()))} of {kg(deposit.kg)}
                    </span>
                  </div>
                  <Meter
                    value={left(desk().industry, row().field, index())}
                    of={deposit.kg}
                    tone={materials[deposit.material].color}
                  />
                  <div class="ib-pair">
                    <span>
                      Grade {Math.round(100 * deposit.grade)}% · {kg(haul(desk().industry, row().field, index()))} a run
                    </span>
                    <button
                      class="ib-primary"
                      disabled={!!issue('harvester', index())}
                      title={issue('harvester', index())}
                      onClick={() =>
                        send({ craft: 'harvester', field: row().field.index, deposit: index(), repeat: keep() })
                      }
                    >
                      Send harvester
                    </button>
                  </div>
                  <Show when={left(desk().industry, row().field, index()) && issue('harvester', index())}>
                    <em class="ib-why">{issue('harvester', index())}</em>
                  </Show>
                </div>
              )}
            </For>
            <div class="ib-pair">
              <label class="ib-check">
                <input type="checkbox" checked={keep()} onChange={(event) => setKeep(event.currentTarget.checked)} />
                Keep running until worked out
              </label>
              <span>Round trip {stretch(quote('harvester').total)}</span>
            </div>
          </Show>
        </section>
        <Show when={runs().length}>
          <section class="ib-away">
            <h4>Craft away</h4>
            <For each={runs()} keyed={false}>
              {(run, index) => (
                <div class="ib-sortie" data-craft={run().x.craft}>
                  <div class="ib-pair">
                    <strong>
                      {craftSpecs[run().x.craft].name} · {run().field.name}
                    </strong>
                    <span>
                      {run().phase === 'working'
                        ? (run().x.craft === 'scout' ? 'Surveying' : 'Loading') + ' · ' + stretch(run().next) + ' left'
                        : run().phase === 'outbound'
                          ? 'On station in ' + stretch(run().next)
                          : 'Homing'}
                    </span>
                  </div>
                  <Meter value={desk().elapsed - run().x.depart} of={2 * run().x.leg + run().x.work} />
                  <div class="ib-pair">
                    <span>
                      Home in {stretch(run().home)}
                      <Show when={run().x.kg}>
                        {' '}
                        · {kg(run().x.kg!)} {lower(run().field.deposits[run().x.deposit!].material)}
                      </Show>
                    </span>
                    <Show when={run().x.craft === 'harvester'}>
                      <button
                        aria-pressed={run().x.repeat ? 'true' : 'false'}
                        title="Go out again on the same run until the deposit is worked out"
                        onClick={() => desk().repeat(index, !run().x.repeat)}
                      >
                        <Glyph name="clockwise" size={13} /> Standing order
                      </button>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </section>
        </Show>
        <section class="ib-fields">
          <h4>Fields by distance</h4>
          <For each={nearest()} keyed={false}>
            {(item) => (
              <button
                aria-pressed={props.picked === item().field.index ? 'true' : 'false'}
                data-status={item().status}
                onClick={() => props.pick(item().field.index)}
              >
                <i class="ib-gem" style={{ '--tone': fieldKinds[item().field.kind].color }} />
                <strong>{item().field.name}</strong>
                <span>{statusNames[item().status]}</span>
                <em>{au(item().km)}</em>
              </button>
            )}
          </For>
        </section>
      </div>
    </div>
  );
}

const groupNames: Record<RecipeGroup, string> = {
  Fighters: 'Fighters',
  'Fighter components': 'Components',
  Munitions: 'Munitions',
  Craft: 'Craft',
  Refit: 'Refits',
  'Hardpoint parts': 'Hardpoint parts',
};
const shelves: RecipeGroup[] = [...recipeGroups, 'Hardpoint parts'];
// Built a few at a time, so a card offers more than one.
const lots: Partial<Record<RecipeGroup, number[]>> = { Fighters: [4, 12], 'Fighter components': [4] };

function RecipeCard(props: { desk: IndustryDesk; id: WorkId; say: (text: string) => void }) {
  const state = () => props.desk.industry;
  const recipe = () => recipes[props.id];
  const price = createMemo(() => quote(state(), props.id));
  const rule = createMemo(() => orderIssue(state(), props.id));
  const issue = () => props.desk.bayHold ?? rule();
  const cost = () => Object.entries(price().cost) as [Material, number][];
  const needs = () => componentIds.filter((part) => recipe().needs?.[part]);
  const more = () => (lots[recipe().group] ?? []).filter((n) => !orderIssue(state(), props.id, 'none', n));
  const build = (n: number) => {
    const why = issue();
    props.say(
      props.desk.order(props.id, n)
        ? recipe().name + (n > 1 ? ' ×' + n : '') + ' ordered.'
        : ['Unable to order.', why].filter(Boolean).join(' '),
    );
  };
  return (
    <article class="ib-recipe" data-done={rule() === 'Fully fitted'}>
      <div class="ib-pair">
        <strong>{recipe().name}</strong>
        <span>{standing(state(), props.id)}</span>
      </div>
      <p>{recipe().text}</p>
      <div class="ib-cost">
        <For each={needs()} keyed={false}>
          {(part) => (
            <span data-make={!!price().make[part()]}>
              {recipes[part()].name}
              {recipe().needs![part()]! > 1 ? ' ×' + recipe().needs![part()] : ''}
              {price().make[part()] ? ' · to make' : ' · in hand'}
            </span>
          )}
        </For>
        <For each={cost()} keyed={false}>
          {(line) => (
            <span data-short={state().stores[line()[0]] < line()[1]}>
              <Swatch material={line()[0]} /> {line()[1]} kg {lower(line()[0])}
            </span>
          )}
        </For>
      </div>
      <div class="ib-pair">
        <span>
          {stretch(price().seconds / pace(state()))} {price().jobs > 1 ? 'in all' : 'in a bay'}
        </span>
        <div class="ib-lots">
          <Show when={!props.desk.bayHold}>
            <For each={more()} keyed={false}>
              {(n) => (
                <button aria-label={'Build ' + n() + ' of ' + recipe().name} onClick={() => build(n())}>
                  ×{n()}
                </button>
              )}
            </For>
          </Show>
          <button class="ib-primary" disabled={!!issue()} onClick={() => build(1)}>
            <Glyph name="plus" size={14} /> Build
          </button>
        </div>
      </div>
      <Show when={issue()}>
        <em class="ib-why">{issue()}</em>
      </Show>
    </article>
  );
}

function Fabrication(props: { desk: IndustryDesk; say: (text: string) => void }) {
  const state = () => props.desk.industry;
  const [shelf, setShelf] = createSignal<RecipeGroup>();
  const shown = (group: RecipeGroup) => !shelf() || shelf() === group;
  // A squadron is sixty jobs. The queue lists each kind once, in the order it comes up.
  const queue = createMemo(() => {
    const kinds = new Map<RecipeId, { id: RecipeId; count: number; last: number }>();
    state().queue.forEach((id, index) => {
      kinds.set(id, { id, count: (kinds.get(id)?.count ?? 0) + 1, last: index });
    });
    return [...kinds.values()];
  });
  // Why a queued job is not in a free bay: it waits for components.
  const waits = (id: RecipeId) => awaiting(state(), id).map((part) => recipes[part].name.toLowerCase());
  return (
    <div class="ib-works">
      <Show when={props.desk.bayHold}>
        <p class="ib-alert" role="alert">
          Bays standing idle · {props.desk.bayHold}
        </p>
      </Show>
      <div class="ib-bays">
        <For each={state().bays} keyed={false}>
          {(bay, index) => (
            <article class="ib-bay" data-busy={!!bay()}>
              <small>Fabricator bay {index + 1}</small>
              <strong>{bay() ? recipes[bay()!.recipe].name : 'Idle'}</strong>
              <Meter value={bay() ? bay()!.total - bay()!.left : 0} of={bay()?.total ?? 1} />
              <span>{bay() ? stretch(bay()!.left / pace(state())) + ' left' : 'Waiting for a job'}</span>
            </article>
          )}
        </For>
      </div>
      <Show when={queue().length}>
        <div class="ib-queue">
          <small>Queue</small>
          <For each={queue()} keyed={false}>
            {(kind) => (
              <span>
                {recipes[kind().id].name}
                <Show when={kind().count > 1}>
                  <b>×{kind().count}</b>
                </Show>
                <Show when={waits(kind().id).length}>
                  <em>waits for {waits(kind().id).join(', ')}</em>
                </Show>
                <button
                  aria-label={'Strike one ' + recipes[kind().id].name + ' from the queue'}
                  title={
                    recipes[kind().id].needs
                      ? 'Strike one. The components made for it stay in the racks'
                      : 'Strike one and have its material back'
                  }
                  onClick={() => {
                    const { id, last } = kind();
                    if (props.desk.cancel(last))
                      props.say(
                        recipes[id].name +
                          (recipes[id].needs
                            ? ' struck. Its components stay on order.'
                            : ' struck. Material returned to the bunkers.'),
                      );
                  }}
                >
                  <Glyph name="close" size={12} />
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
      <div class="ib-kinds" role="group" aria-label="What to build">
        <button aria-pressed={shelf() ? 'false' : 'true'} onClick={() => setShelf(undefined)}>
          Everything
        </button>
        <For each={shelves}>
          {(group) => (
            <button aria-pressed={shelf() === group ? 'true' : 'false'} onClick={() => setShelf(group)}>
              {groupNames[group]}
            </button>
          )}
        </For>
      </div>
      <For each={recipeGroups}>
        {(group) => (
          <Show when={shown(group)}>
            <section>
              <h4>{groupNames[group]}</h4>
              <div class="ib-recipes">
                <For each={recipeIds.filter((id) => recipes[id].group === group)}>
                  {(id) => <RecipeCard desk={props.desk} id={id} say={props.say} />}
                </For>
              </div>
            </section>
          </Show>
        )}
      </For>
      <Show when={shown('Hardpoint parts')}>
        <PartRecipes works={props.desk} say={props.say} />
      </Show>
    </div>
  );
}

function Stores(props: { desk: IndustryDesk; say: (text: string) => void }) {
  const state = () => props.desk.industry;
  const kit = () => battleKit(state());
  return (
    <div class="ib-stores">
      <section>
        <h4>
          Bunkers{' '}
          <span>
            {kg(stored(state()))} of {kg(capacity(state()))}
            <Show when={inbound(state())}> · {kg(inbound(state()))} inbound</Show>
          </span>
        </h4>
        <For each={materialIds}>
          {(id) => (
            <div class="ib-stock">
              <div class="ib-pair">
                <strong>
                  <Swatch material={id} /> {materials[id].name}
                </strong>
                <span>{kg(state().stores[id])}</span>
              </div>
              <Meter value={state().stores[id]} of={capacity(state())} tone={materials[id].color} />
            </div>
          )}
        </For>
      </section>
      <section>
        <h4>Magazines</h4>
        <For each={['missiles', 'torpedoes'] as const}>
          {(round) => (
            <div class="ib-stock">
              <div class="ib-pair">
                <strong>{round === 'missiles' ? 'Missiles' : 'Torpedoes'}</strong>
                <span>
                  {state().magazine[round]} of {magazineSize[round]}
                </span>
              </div>
              <Meter value={state().magazine[round]} of={magazineSize[round]} tone="#ff9e92" />
            </div>
          )}
        </For>
        <p>
          Ready in battle: {kit().Missiles} missiles and {kit().Torpedoes} torpedoes. Every round fired leaves the
          magazines until a bay builds another.
        </p>
      </section>
      <section>
        <h4>Craft and plant</h4>
        <For each={craftKinds}>
          {(craft) => (
            <div class="ib-pair">
              <strong>{craftSpecs[craft].plural}</strong>
              <span>
                {ready(state(), craft)} of {state().craft[craft]} aboard · {driveOf(state(), craft)} G
                <Show when={craft === 'harvester'}> · lifts {kg(lift(state()))}</Show>
              </span>
            </div>
          )}
        </For>
        <div class="ib-pair">
          <strong>Fabricator bays</strong>
          <span>
            {state().bays.filter(Boolean).length} of {state().bays.length} working · {pace(state()).toFixed(2)}× pace
          </span>
        </div>
        <div class="ib-tiers">
          <For each={refits}>
            {(id) => (
              <span data-fitted={state().tiers[id] > 0}>
                {recipes[id].name} <b>{state().tiers[id]}</b>/{maxTier}
              </span>
            )}
          </For>
        </div>
      </section>
      <PartStore works={props.desk} say={props.say} />
      <section>
        <h4>From the cargo hold</h4>
        <Show
          when={props.desk.hold.length}
          fallback={
            <p>
              Ore from your own rigs, brought aboard by a Petrel, can be struck down from the cargo hold into the
              bunkers here. Platinum group comes only from the fields.
            </p>
          }
        >
          <For each={props.desk.hold} keyed={false}>
            {(lot) => (
              <div class="ib-pair">
                <strong>
                  <Swatch material={holdOre[lot().source]!} /> {suppliers[lot().source].goods}
                </strong>
                <span>
                  {lot().pods} pods · {kg(lot().pods * podKg)}
                </span>
                <button
                  onClick={() => {
                    const { source, pods } = lot();
                    props.say(
                      props.desk.bunker(source, pods)
                        ? kg(pods * podKg) + ' struck below.'
                        : 'No room in the bunkers for the whole lot.',
                    );
                  }}
                >
                  Strike below
                </button>
              </div>
            )}
          </For>
        </Show>
      </section>
      <section class="ib-log">
        <h4>Log</h4>
        <Show when={state().log.length} fallback={<p>Nothing to report yet.</p>}>
          <For each={state().log} keyed={false}>
            {(entry) => (
              <div class="ib-pair">
                <span>{entry().text}</span>
                <em>{stretch(props.desk.elapsed - entry().at)} ago</em>
              </div>
            )}
          </For>
        </Show>
      </section>
    </div>
  );
}

export function IndustryBoard(props: IndustryDesk) {
  let dialog!: HTMLDialogElement;
  let content!: HTMLDivElement;
  const [tab, go] = createSignal<IndustryTab>(() => props.start?.tab ?? (props.start?.field === undefined ? 'Economy' : 'Prospecting'));
  const [picked, pick] = createSignal(() => props.start?.field ?? -1);
  // What the last order answered. It holds the line for a few seconds, then
  // gives it back to the log, which an order of her own has often just written to.
  const [notice, setNotice] = createSignal('');
  let fade: ReturnType<typeof setTimeout> | undefined;
  const state = () => props.industry;
  const say = (text: string) => {
    clearTimeout(fade);
    setNotice(text);
    if (text) fade = setTimeout(() => setNotice(''), 8000);
  };
  const turn = (name: IndustryTab) => {
    go(name);
    say('');
    content.scrollTop = 0;
  };
  onSettled(() => () => clearTimeout(fade));
  const busy = () => state().sorties.length > 0 || state().bays.some(Boolean);
  onSettled(() => {
    dialog.showModal();
    const cleanup = modalBack(dialog, () => dialog.close());
    // Opened from the menu, start on the nearest field still to be surveyed.
    if (picked() >= 0) return cleanup;
    const fields = beltFields(props.epoch);
    const near = (field: Field) => range(fieldPosition(field, props.epoch, props.elapsed), props.aurora);
    const unknown = fields.filter((field) => fieldStatus(props.industry, field) === 'unknown');
    pick((unknown.length ? unknown : fields).reduce((a, b) => (near(b) < near(a) ? b : a)).index);
    return cleanup;
  });
  return (
    <dialog ref={(el) => (dialog = el)} aria-labelledby="ib-title" class="ib-board" onClose={() => props.close()}>
      <header>
        <div>
          <small>UES Aurora · CV-01</small>
          <h2 id="ib-title">Industry</h2>
        </div>
        <div class="ib-gauges">
          <div>
            <small>Bunkers</small>
            {kg(stored(state()))} <span>/ {kg(capacity(state()))}</span>
          </div>
          <div>
            <small>Bays</small>
            {state().bays.filter(Boolean).length} <span>/ {state().bays.length} working</span>
          </div>
          <div>
            <small>Craft</small>
            {ready(state(), 'scout') + ready(state(), 'harvester')}{' '}
            <span>/ {state().craft.scout + state().craft.harvester} aboard</span>
          </div>
        </div>
        <button aria-label="Close industry" onClick={() => dialog.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <nav aria-label="Industry">
        <For each={industryTabs}>
          {(name) => (
            <button aria-pressed={tab() === name ? 'true' : 'false'} onClick={() => turn(name)}>
              {name}
              <Show when={name === 'Prospecting' && state().sorties.length > 0}> · {state().sorties.length}</Show>
              <Show when={name === 'Fabrication' && state().queue.length + state().bays.filter(Boolean).length > 0}>
                {' '}
                · {state().queue.length + state().bays.filter(Boolean).length}
              </Show>
            </button>
          )}
        </For>
        <div class="ib-clock" data-held={props.clock.held}>
          <span>{props.clock.held ? 'Clock held' : 'Clock running'}</span>
          <RateSelect value={props.clock.rate} change={props.setRate} />
          <Show when={props.clock.moored}>
            <button onClick={() => props.toggleClock()}>{props.clock.held ? 'Run' : 'Hold'}</button>
          </Show>
        </div>
      </nav>
      <div class="ib-content" ref={(el) => (content = el)}>
        <Show when={tab() === 'Economy'}>
          <EconomyView desk={props} say={say} open={turn} />
        </Show>
        <Show when={tab() === 'Prospecting' && picked() >= 0}>
          <Prospecting desk={props} picked={picked()} pick={pick} say={say} />
        </Show>
        <Show when={tab() === 'Fabrication'}>
          <Fabrication desk={props} say={say} />
        </Show>
        <Show when={tab() === 'Stores'}>
          <Stores desk={props} say={say} />
        </Show>
        <Show when={tab() === 'Fitting'}>
          <VoyageBench works={props} say={say} />
        </Show>
      </div>
      <footer>
        <span role="status">
          {notice() ||
            (props.clock.held && busy()
              ? 'Clock held. Craft and bays wait until it runs.'
              : (state().log[0]?.text ?? 'Scout a field, bring home what it holds, and put the bays to work.'))}
        </span>
      </footer>
    </dialog>
  );
}
