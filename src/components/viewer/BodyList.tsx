import { For, Match, Show, Switch, createMemo, createSignal } from 'solid-js';

import { ChevronIcon, Glyph } from '~/components/ui/icons';
import { formatLightDuration } from '~/lib/astro/format';
import type { Body, StarSystem } from '~/lib/astro/types';

const byDistance = (a: Body, b: Body) => (a.orbit?.a ?? 0) - (b.orbit?.a ?? 0);

export function BodyList(props: {
  system: StarSystem;
  focusId: string;
  parentAu?: Record<string, number>;
  onFocus: (id: string) => void;
  onCollapse: () => void;
  onStars?: () => void;
}) {
  const [more, setMore] = createSignal(false);
  const primary = createMemo(() => props.system.bodies.find((b) => b.parentId === null));
  const minor = (b: Body) => b.kind === 'dwarf-planet' || b.kind === 'comet';
  const bodies = createMemo(() =>
    props.system.bodies.filter((b) => b.parentId === null || b.parentId === primary()?.id).sort(byDistance),
  );
  const parent = createMemo(() => props.system.bodies.find((b) => b.id === props.focusId)?.parentId);
  const hasMinor = createMemo(() => bodies().some(minor));
  const rows = createMemo(() =>
    bodies().filter((b) => !minor(b) || more() || b.id === props.focusId || b.id === parent()),
  );

  return (
    <nav class="sh-bodies panel" aria-label="Bodies">
      <button type="button" class="sh-bodies-title" title="Collapse body list" onClick={() => props.onCollapse()}>
        <span class="truncate">{props.system.id === 'sol' ? 'Solar System' : props.system.name}</span>
        <Glyph name="panel" size={17} />
      </button>
      <Show when={props.parentAu}>
        <p class="px-4 pt-2 text-[11px] text-subtle">
          Light time from the star<span class="block">For moons, from their planet</span>
        </p>
      </Show>
      <div class="sh-body-scroll">
        <For each={rows()}>
          {(body) => {
            const moons = createMemo(() =>
              props.system.bodies.filter((b) => b.parentId === body.id && b.kind === 'moon').sort(byDistance),
            );
            const open = () => props.focusId === body.id || parent() === body.id;
            return (
              <>
                <Row body={body} active={props.focusId === body.id} moons={moons().length}
                  parentAu={props.parentAu?.[body.id]} onFocus={props.onFocus} />
                <Show when={open()}>
                  <For each={moons()}>
                    {(moon) => <Row body={moon} active={props.focusId === moon.id} nested
                      parentAu={props.parentAu?.[moon.id]} onFocus={props.onFocus} />}
                  </For>
                </Show>
              </>
            );
          }}
        </For>
        <Show when={hasMinor()}>
          <button
            type="button"
            class="sh-body-row text-muted"
            aria-expanded={more() ? 'true' : 'false'}
            onClick={() => setMore(!more())}
          >
            <Glyph name="dots" size={17} />
            <span class="flex-1">Minor bodies</span>
            <span class={{ 'rotate-90': more() }}>
              <ChevronIcon />
            </span>
          </button>
        </Show>
      </div>
      <Show when={props.onStars}>
        <button type="button" class="sh-nearby" onClick={() => props.onStars?.()}>
          <Glyph name="stars" size={17} /> Nearby stars{' '}
          <span class="ml-auto">
            <ChevronIcon />
          </span>
        </button>
      </Show>
    </nav>
  );
}

function Row(props: {
  body: Body;
  active: boolean;
  nested?: boolean;
  moons?: number;
  parentAu?: number;
  onFocus: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={props.active ? 'true' : undefined}
      class={['sh-body-row', { 'sh-moon': props.nested }]}
      onClick={() => props.onFocus(props.body.id)}
    >
      <span class="sh-sphere" data-id={props.body.id} style={{ '--planet': props.body.color }} aria-hidden="true" />
      <span class="flex-1 truncate">{props.body.name}</span>
      <Switch>
        <Match when={props.parentAu}>
          {(au) => <span class="tabular shrink-0 text-[11px] text-accent">{formatLightDuration(au())}</span>}
        </Match>
        <Match when={props.active}><Glyph name="focus" size={15} /></Match>
        <Match when={props.moons}>
          <span class="sh-moon-count" title={`${props.moons} moons listed`}>
            <i />
            {props.moons}
          </span>
        </Match>
      </Switch>
    </button>
  );
}
