import { For, Show, createMemo } from 'solid-js';

import type { Body, StarSystem } from '~/lib/astro/types';

const byDistance = (a: Body, b: Body) => (a.orbit?.a ?? 0) - (b.orbit?.a ?? 0);

const TAG: Partial<Record<Body['kind'], string>> = {
  'dwarf-planet': 'dwarf',
  comet: 'comet',
};

/** Every body in the system, nearest first. A body's moons open when it, or one of them, is in focus. */
export function BodyList(props: { system: StarSystem; focusId: string; onFocus: (id: string) => void }) {
  const tree = createMemo(() => {
    const bodies = props.system.bodies;
    const primary = bodies.find((b) => b.parentId === null) ?? bodies[0];
    const childrenOf = (id: string) => bodies.filter((b) => b.parentId === id).sort(byDistance);
    return {
      primary,
      orbiting: primary ? childrenOf(primary.id).map((body) => ({ body, moons: childrenOf(body.id) })) : [],
    };
  });

  /** The top-level body whose moons are listed. */
  const openId = createMemo(() => {
    const focused = props.system.bodies.find((b) => b.id === props.focusId);
    if (!focused) return '';
    return focused.parentId && focused.parentId !== tree().primary?.id ? focused.parentId : focused.id;
  });

  return (
    <nav class="panel pointer-events-auto flex max-h-full w-48 flex-col overflow-hidden" aria-label="Bodies">
      <h2 class="border-b border-line px-3 py-2 text-[11px] font-medium tracking-wide text-subtle uppercase">
        {props.system.name}
      </h2>
      <div class="overflow-y-auto p-1">
        <Show when={tree().primary}>
          {(primary) => (
            <Row body={primary()} active={props.focusId === primary().id} onFocus={props.onFocus} />
          )}
        </Show>
        <For each={tree().orbiting}>
          {(entry) => (
            <>
              <Row
                body={entry.body}
                active={props.focusId === entry.body.id}
                count={entry.moons.length}
                onFocus={props.onFocus}
              />
              <Show when={openId() === entry.body.id && entry.moons.length > 0}>
                <For each={entry.moons}>
                  {(moon) => <Row body={moon} active={props.focusId === moon.id} nested onFocus={props.onFocus} />}
                </For>
              </Show>
            </>
          )}
        </For>
      </div>
    </nav>
  );
}

function Row(props: {
  body: Body;
  active: boolean;
  nested?: boolean;
  count?: number;
  onFocus: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={props.active ? 'true' : undefined}
      class={[
        'flex w-full items-center gap-2 rounded-sm py-1 pr-2 text-left text-[13px] transition-colors',
        props.nested ? 'pl-6 text-xs' : 'pl-2',
        { 'bg-hover text-fg': props.active, 'text-muted hover:bg-raised hover:text-fg': !props.active },
      ]}
      onClick={() => props.onFocus(props.body.id)}
    >
      <span class="h-2 w-2 flex-none rounded-full" style={{ background: props.body.color }} aria-hidden="true" />
      <span class="flex-1 truncate">{props.body.name}</span>
      <Show when={TAG[props.body.kind]}>
        {(tag) => <span class="text-[10px] text-subtle">{tag()}</span>}
      </Show>
      <Show when={props.count}>
        {(count) => (
          <span class="tabular text-[10px] text-subtle" title={`${count()} moons listed`}>
            {count()}
          </span>
        )}
      </Show>
    </button>
  );
}
