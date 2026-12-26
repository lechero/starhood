import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { Wing } from '~/lib/flight/aurora/grid';
import { componentIds, isComponent, isFighter, wingStands } from '~/lib/flight/ship-assembly';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { chainOf, inflows, lacking, materialFlow, outlook, outputs } from '~/lib/flight/ship-balance';
import { podKg, type Source } from '~/lib/flight/ship-freight';
import {
  capacity,
  claimed,
  forecast,
  holding,
  holdOre,
  materialIds,
  materials,
  maxTier,
  mostOf,
  order,
  orderIssue,
  pending,
  quote,
  ready,
  recipes,
  refits,
  stored,
  type Bill,
  type Industry,
  type Material,
  type RecipeId,
  type WorkId,
} from '~/lib/flight/ship-industry';
import { Meter, stretch, Swatch, type IndustryTab } from './IndustryBoard';
import './economy.css';

// Her economy on one page, read from left to right: what comes in, what lies
// in the bunkers, the components made of it and what they are for. Picking
// anything the bays make traces it back to its ore and opens an order for it.
export type EconomyDesk = {
  industry: Industry;
  epoch: number;
  elapsed: number;
  /** The fighters she carries. */
  wing: Wing;
  /** Her own rigs' ore in the cargo hold, free to strike below. */
  hold: { source: Source; pods: number }[];
  /** Why the bays stand idle, from the power grid. */
  bayHold?: string;
  order: (id: RecipeId, times?: number) => boolean;
  bunker: (source: Source, pods: number) => boolean;
};

const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';
const lower = (id: Material) => materials[id].name.toLowerCase();
const times = (n: number) => (n > 1 ? ' ×' + n : '');

/** How many of a thing she has, as the boards put it. */
export function standing(s: Industry, id: WorkId): string {
  const { have, most } = holding(s, id);
  if (isFighter(id)) {
    const stands = wingStands[id];
    return Math.min(have, stands) + ' of ' + stands + (have > stands ? ' · ' + (have - stands) + ' spare' : '');
  }
  if (isComponent(id)) return have + ' in the racks';
  if (refits.some((refit) => refit === id)) return 'Tier ' + have + ' of ' + most;
  if (id === 'fabricator') return have + ' of ' + most + ' bays';
  if (id === 'pickets') return have + ' of ' + most + ' flights';
  return have + ' of ' + most + (id === 'drones' ? ' aboard' : '');
}

// ── The bay plan ────────────────────────────────────────────────────────
const kinds = { fighter: 'Fighters', component: 'Components', other: 'Everything else' } as const;
type Kind = keyof typeof kinds;
const kindOf = (id: RecipeId): Kind => (isFighter(id) ? 'fighter' : isComponent(id) ? 'component' : 'other');
type Stint = { bay: number; recipe: RecipeId; count: number; start: number; end: number };
const hour = (seconds: number) => (seconds < 2 * DAY ? seconds / 3600 + ' h' : seconds / DAY + ' d');
const steps = [1, 2, 3, 6, 12, 24, 48, 120, 240, 480, 1200].map((h) => h * 3600);

function BayPlan(props: { desk: EconomyDesk; pick: (id: RecipeId) => void }) {
  const state = () => props.desk.industry;
  const plan = createMemo(() => forecast(state()));
  // Jobs of a kind that follow each other in a bay are one bar.
  const bays = createMemo(() => {
    const rows: Stint[][] = state().bays.map(() => []);
    for (const slot of plan().slots) {
      const row = (rows[slot.bay] ??= []);
      const last = row.at(-1);
      if (last?.recipe === slot.recipe) {
        last.count++;
        last.end = slot.end;
      } else row.push({ ...slot, count: 1 });
    }
    return rows;
  });
  const span = () => Math.max(1, ...plan().slots.map((slot) => slot.end));
  const ticks = () => {
    const step = steps.find((x) => span() / x <= 5) ?? steps.at(-1)!;
    return Array.from({ length: Math.floor(span() / step) + 1 }, (_, i) => i * step);
  };
  const [over, setOver] = createSignal<Stint>();
  const told = (stint: Stint) =>
    recipes[stint.recipe].name +
    times(stint.count) +
    ' · bay ' +
    (stint.bay + 1) +
    (stint.start > 0 ? ' · starts in ' + stretch(stint.start) : ' · in work') +
    ' · done in ' +
    stretch(stint.end);
  const share = (seconds: number) => (100 * seconds) / span() + '%';
  return (
    <section class="ec-plan">
      <h4>
        Bay plan{' '}
        <span>{plan().slots.length ? plan().slots.length + ' on order' : state().bays.length + ' bays idle'}</span>
      </h4>
      <Show
        when={plan().slots.length}
        fallback={<p>Nothing on order. What you build shows here, bay by bay, with the hour it is done.</p>}
      >
        <div class="ec-key">
          <For each={Object.keys(kinds) as Kind[]}>
            {(kind) => (
              <span>
                <i data-kind={kind} /> {kinds[kind]}
              </span>
            )}
          </For>
        </div>
        <div class="ec-gantt" onPointerLeave={() => setOver(undefined)}>
          <For each={bays()} keyed={false}>
            {(row, bay) => (
              <div class="ec-bay">
                <small>Bay {bay + 1}</small>
                <div>
                  <For each={ticks()} keyed={false}>
                    {(tick) => <u style={{ left: share(tick()) }} />}
                  </For>
                  <For each={row()} keyed={false}>
                    {(stint) => (
                      <button
                        data-kind={kindOf(stint().recipe)}
                        style={{ left: share(stint().start), width: share(stint().end - stint().start) }}
                        aria-label={told(stint())}
                        onPointerEnter={() => setOver(stint())}
                        onFocus={() => setOver(stint())}
                        onBlur={() => setOver(undefined)}
                        onClick={() => props.pick(stint().recipe)}
                      >
                        <span>
                          {recipes[stint().recipe].name}
                          {times(stint().count)}
                        </span>
                      </button>
                    )}
                  </For>
                </div>
              </div>
            )}
          </For>
          <div class="ec-bay ec-hours" aria-hidden="true">
            <small />
            <div>
              <For each={ticks()} keyed={false}>
                {(tick) => <span style={{ left: share(tick()) }}>{tick() ? '+' + hour(tick()) : 'Now'}</span>}
              </For>
            </div>
          </div>
        </div>
        <p class="ec-told">
          {over() ? told(over()!) : 'Everything on order is done in ' + stretch(span()) + ' of the voyage clock.'}
        </p>
      </Show>
    </section>
  );
}

// ── The order ───────────────────────────────────────────────────────────
function OrderDesk(props: {
  desk: EconomyDesk;
  id: WorkId;
  say: (text: string) => void;
  open: (tab: IndustryTab) => void;
  keep: (id: WorkId) => void;
}) {
  const state = () => props.desk.industry;
  // Another product starts again at one.
  const [count, setCount] = createSignal<number>(() => (props.id ? 1 : 0));
  const price = createMemo(() => quote(state(), props.id, count()));
  const most = createMemo(() => mostOf(state(), props.id));
  const issue = () => props.desk.bayHold ?? orderIssue(state(), props.id, 'none', count());
  const lacks = createMemo(() => lacking(state(), props.desk.epoch, props.id, count()));
  const cost = () => materialIds.flatMap((id) => (price().cost[id] ? [{ id, amount: price().cost[id]! }] : []));
  const needs = () => componentIds.filter((part) => recipes[props.id].needs?.[part]);
  // When the last of them is done, behind everything already on order.
  const done = createMemo(() => {
    if (orderIssue(state(), props.id, 'none', count())) return;
    const { slots } = forecast(order(state(), props.id, undefined, count()));
    return Math.max(...slots.filter((slot) => slot.recipe === props.id).map((slot) => slot.end));
  });
  const presets = createMemo(() => {
    const { have, most: limit, adds } = holding(state(), props.id);
    const full = isFighter(props.id) ? wingStands[props.id] : limit;
    const gap = Math.ceil((full - have) / adds) - pending(state(), props.id);
    const list = isFighter(props.id)
      ? [
          { name: 'One', n: 1 },
          { name: 'Flight', n: 4 },
          { name: 'Squadron', n: 12 },
        ]
      : [{ name: 'One', n: 1 }];
    if (gap > 1 && !list.some(({ n }) => n === gap))
      list.push({ name: isFighter(props.id) ? 'Fill the wing' : 'Fill up', n: gap });
    return list;
  });
  const build = () => {
    const { id } = props;
    const n = count();
    const why = issue();
    props.keep(id);
    if (props.desk.order(id, n)) {
      props.say(recipes[id].name + times(n) + ' ordered.');
      setCount(1);
    } else props.say(['Unable to order.', why].filter(Boolean).join(' '));
  };
  return (
    <section class="ec-order" aria-label={'Order ' + recipes[props.id].name}>
      <h4>
        {recipes[props.id].name} <span>{standing(state(), props.id)}</span>
      </h4>
      <p>{recipes[props.id].text}</p>
      <div class="ec-count">
        <button aria-label="One fewer" disabled={count() <= 1} onClick={() => setCount((n) => n - 1)}>
          <Glyph name="minus" size={14} />
        </button>
        <output aria-label="How many">{count()}</output>
        <button aria-label="One more" disabled={count() >= 60} onClick={() => setCount((n) => n + 1)}>
          <Glyph name="plus" size={14} />
        </button>
        <For each={presets()} keyed={false}>
          {(preset) => (
            <button aria-pressed={count() === preset().n ? 'true' : 'false'} onClick={() => setCount(preset().n)}>
              {preset().name}
              <Show when={preset().n > 1}>
                <span>{preset().n}</span>
              </Show>
            </button>
          )}
        </For>
      </div>
      <div class="ec-go">
        <span>
          {done() !== undefined
            ? 'Done in ' + stretch(done()!)
            : most().count
              ? 'Material for ' + most().count
              : 'None can be made yet'}
        </span>
        <Show when={lacks().length}>
          <button onClick={() => props.open('Prospecting')}>Find ore</button>
        </Show>
        <button class="ib-primary" disabled={!!issue()} onClick={build}>
          <Glyph name="plus" size={14} /> Build{times(count())}
        </button>
      </div>
      <Show when={issue() && !lacks().length}>
        <em class="ib-why">{issue()}</em>
      </Show>
      <Show when={needs().length}>
        <div class="ec-lines">
          <small>Components</small>
          <div class="ib-cost">
            <For each={needs()} keyed={false}>
              {(part) => (
                <span>
                  {recipes[part()].name}
                  {times(recipes[props.id].needs![part()]! * count())}
                  <Show when={price().make[part()]} fallback={<em>in hand</em>}>
                    <b>{price().make[part()]} to make</b>
                  </Show>
                </span>
              )}
            </For>
          </div>
        </div>
      </Show>
      <div class="ec-lines">
        <small>Raw material</small>
        <div class="ib-cost">
          <For each={cost()} keyed={false} fallback={<span>None. The components are aboard</span>}>
            {(line) => (
              <span data-short={state().stores[line().id] < line().amount}>
                <Swatch material={line().id} /> {kg(line().amount)} {lower(line().id)}
                <em>{state().stores[line().id]} aboard</em>
              </span>
            )}
          </For>
        </div>
      </div>
      <For each={lacks()} keyed={false}>
        {(lack) => (
          <p class="ec-lack">
            {kg(lack().kg)} {lower(lack().material)} short.{' '}
            {lack().wait
              ? 'The standing orders bring it in ' + stretch(lack().wait!) + '.'
              : 'No standing order is bringing any.'}
          </p>
        )}
      </For>
    </section>
  );
}

// ── The chain ───────────────────────────────────────────────────────────
type Spot = { left: number; right: number; y: number };
type Link = { from: string; to: string; tone: string };

export function EconomyView(props: {
  desk: EconomyDesk;
  say: (text: string) => void;
  open: (tab: IndustryTab) => void;
}) {
  let map!: HTMLDivElement;
  const state = () => props.desk.industry;
  const word = createMemo(() => outlook(state(), props.desk.wing, props.desk.bayHold));
  const [chosen, choose] = createSignal<WorkId>();
  // Until something is picked, the view follows whatever wants attention.
  const picked = createMemo(() => chosen() ?? word().pick ?? props.desk.wing);
  const chain = createMemo(() => chainOf(picked()));
  const flows = createMemo(() => materialFlow(state(), props.desk.epoch));
  const incoming = createMemo(() => inflows(state(), props.desk.epoch));
  const daily = () => incoming().reduce((sum, run) => sum + run.daily, 0);
  const idle = () => ready(state(), 'harvester');
  const fitted = () => Object.values(state().tiers).reduce((sum, n) => sum + n, 0);
  const parts = () => Object.values(state().locker.parts).reduce((sum, n) => sum + n, 0);
  const coming = (id: WorkId) => pending(state(), id) * holding(state(), id).adds;
  function pickAny(id: RecipeId) {
    const shown = isComponent(id) || outputs.some((output) => output.ids.some((x) => x === id));
    if (shown) pick(id as WorkId);
    else props.open('Fabrication');
  }
  function pick(id: WorkId) {
    choose(id);
    // Stacked in one column, the order can be a screen away from the row picked.
    if (map.clientWidth >= 900) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() =>
      map.querySelector('.ec-order')?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' }),
    );
  }

  // The lines between the columns, from ore to product. They need to know
  // where the rows came to lie, and are left out when the columns stack.
  const links = createMemo(() => {
    const { materials: raw, components } = chain();
    const list: Link[] = [];
    incoming().forEach((run, i) => {
      if (raw.has(run.material))
        list.push({ from: 'in/' + i, to: 'raw/' + run.material, tone: materials[run.material].color });
    });
    for (const { source } of props.desk.hold) {
      const material = holdOre[source]!;
      if (raw.has(material))
        list.push({ from: 'hold/' + source, to: 'raw/' + material, tone: materials[material].color });
    }
    for (const material of raw)
      for (const id of [...components, picked()])
        if ((recipes[id].cost as Bill)[material])
          list.push({ from: 'raw/' + material, to: 'make/' + id, tone: materials[material].color });
    for (const part of components) list.push({ from: 'make/' + part, to: 'make/' + picked(), tone: '#cfe3f6' });
    return list;
  });
  const [spots, setSpots] = createSignal<Record<string, Spot>>({});
  function measure() {
    const box = map.getBoundingClientRect();
    const next: Record<string, Spot> = {};
    for (const row of map.querySelectorAll<HTMLElement>('[data-node]')) {
      const at = row.getBoundingClientRect();
      next[row.dataset.node!] = {
        left: at.left - box.left,
        right: at.right - box.left,
        y: at.top - box.top + at.height / 2,
      };
    }
    setSpots(next);
  }
  onSettled(() => {
    const watch = new ResizeObserver(measure);
    for (const column of map.querySelectorAll('.ec-col')) watch.observe(column);
    measure();
    return () => watch.disconnect();
  });
  createEffect(
    () => incoming().length + '/' + props.desk.hold.length,
    () => measure(),
  );
  const curves = createMemo(() =>
    links().flatMap(({ from, to, tone }) => {
      const a = spots()[from],
        b = spots()[to];
      if (!a || !b || b.left <= a.right) return [];
      const bend = Math.min(60, (b.left - a.right) / 2);
      return [
        {
          tone,
          d: `M${a.right} ${a.y}C${a.right + bend} ${a.y} ${b.left - bend} ${b.y} ${b.left} ${b.y}`,
        },
      ];
    }),
  );

  return (
    <div class="ec">
      <p class="ec-word" data-tone={word().tone} role="status">
        <Glyph name={word().tone === 'good' ? 'shield' : 'info'} size={16} />
        <span>{word().text}</span>
        <Show when={word().pick && word().pick !== picked()}>
          <button onClick={() => pick(word().pick!)}>Show {recipes[word().pick!].name.toLowerCase()}</button>
        </Show>
      </p>
      <div class="ec-map" ref={(el) => (map = el)}>
        <svg class="ec-links" aria-hidden="true">
          <For each={curves()} keyed={false}>
            {(curve) => <path d={curve().d} stroke={curve().tone} />}
          </For>
        </svg>
        <section class="ec-col" aria-label="Coming in">
          <h4>
            Coming in <span>{daily() ? kg(daily()) + ' a day' : ''}</span>
          </h4>
          <For each={incoming()} keyed={false}>
            {(run, index) => (
              <div class="ec-node" data-node={'in/' + index} data-on={chain().materials.has(run().material)}>
                <div class="ib-pair">
                  <strong>
                    <Swatch material={run().material} /> {run().from}
                  </strong>
                </div>
                <span>
                  {kg(run().kg)} in {stretch(run().home - props.desk.elapsed)}
                  {run().repeat ? ' · ' + kg(run().daily) + ' a day' : ' · one run'}
                </span>
              </div>
            )}
          </For>
          <For each={props.desk.hold} keyed={false}>
            {(lot) => (
              <div
                class="ec-node"
                data-node={'hold/' + lot().source}
                data-on={chain().materials.has(holdOre[lot().source]!)}
              >
                <div class="ib-pair">
                  <strong>
                    <Swatch material={holdOre[lot().source]!} /> Cargo hold
                  </strong>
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
                <span>
                  {kg(lot().pods * podKg)} {lower(holdOre[lot().source]!)}
                </span>
              </div>
            )}
          </For>
          <Show when={!incoming().length}>
            <p>Nothing is on its way. Harvesters bring ore from the belt and from the world she circles.</p>
          </Show>
          <Show when={idle()}>
            <button class="ec-link" onClick={() => props.open('Prospecting')}>
              <Glyph name="rocket" size={14} /> {idle()} {idle() === 1 ? 'harvester' : 'harvesters'} free to send
            </button>
          </Show>
        </section>
        <section class="ec-col ec-raw" aria-label="Bunkers">
          <h4>
            Bunkers{' '}
            <span>
              {kg(stored(state()))} of {kg(capacity(state()))}
            </span>
          </h4>
          <For each={materialIds}>
            {(id) => {
              const flow = () => flows()[id];
              const notes = () =>
                [
                  flow().daily && '+' + kg(flow().daily) + ' a day',
                  flow().inbound && !flow().daily && kg(flow().inbound) + ' on its way',
                  flow().working && kg(flow().working) + ' in work',
                ]
                  .filter(Boolean)
                  .join(' · ');
              return (
                <div class="ec-node" data-node={'raw/' + id} data-on={chain().materials.has(id)}>
                  <div class="ib-pair">
                    <strong>
                      <Swatch material={id} /> {materials[id].name}
                    </strong>
                    <b data-none={!flow().stock}>{kg(flow().stock)}</b>
                  </div>
                  <Meter
                    value={flow().stock}
                    booked={flow().inbound}
                    of={capacity(state())}
                    tone={materials[id].color}
                  />
                  <Show when={notes()}>
                    <span>{notes()}</span>
                  </Show>
                </div>
              );
            }}
          </For>
        </section>
        <section class="ec-col ec-parts" aria-label="Components">
          <h4>Components</h4>
          <For each={componentIds}>
            {(id) => {
              const notes = () =>
                [
                  coming(id) && coming(id) + ' being made',
                  claimed(state(), id) && claimed(state(), id) + ' spoken for',
                ]
                  .filter(Boolean)
                  .join(' · ');
              return (
                <button
                  class="ec-node"
                  data-node={'make/' + id}
                  data-on={chain().components.has(id)}
                  aria-pressed={picked() === id ? 'true' : 'false'}
                  onClick={() => pick(id)}
                >
                  <div class="ib-pair">
                    <strong>{recipes[id].name}</strong>
                    <b data-none={!state().components[id]}>{state().components[id]}</b>
                  </div>
                  <Show when={notes()}>
                    <span>{notes()}</span>
                  </Show>
                </button>
              );
            }}
          </For>
        </section>
        <section class="ec-col ec-out" aria-label="What it is for">
          <For each={outputs}>
            {(output) => (
              <>
                <h4>{output.group}</h4>
                <For each={output.ids}>
                  {(id) => (
                    <button
                      class="ec-node"
                      data-node={'make/' + id}
                      aria-pressed={picked() === id ? 'true' : 'false'}
                      onClick={() => pick(id)}
                    >
                      <div class="ib-pair">
                        <strong>
                          {recipes[id].name}
                          <Show when={id === props.desk.wing}>
                            <em>Aboard</em>
                          </Show>
                        </strong>
                        <span>
                          {standing(state(), id)}
                          <Show when={coming(id)}>
                            <b> +{coming(id)}</b>
                          </Show>
                        </span>
                      </div>
                      <Meter
                        value={holding(state(), id).have}
                        booked={coming(id)}
                        of={isFighter(id) ? wingStands[id] : holding(state(), id).most}
                      />
                    </button>
                  )}
                </For>
              </>
            )}
          </For>
          <button class="ec-link" onClick={() => props.open('Fabrication')}>
            <Glyph name="industry" size={14} /> Refits {fitted()} of {refits.length * maxTier} · {parts()} hardpoint{' '}
            {parts() === 1 ? 'part' : 'parts'} in store
          </button>
        </section>
        <div class="ec-foot">
          <OrderDesk desk={props.desk} id={picked()} say={props.say} open={props.open} keep={choose} />
          <BayPlan desk={props.desk} pick={pickAny} />
        </div>
      </div>
    </div>
  );
}
