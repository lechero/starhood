import { For, Show } from 'solid-js';
import type { GridReading } from '~/engine/admiral-local';
import { admiralRange } from '~/engine/admiral-zoom';
import { Says } from './deck-words';
import type { LocalOrders } from './local-orders';
import { gridShapes, type GridShape } from '~/engine/grid-formation';
import { heightLimit } from '~/engine/local-command';
import { blockSize } from '~/engine/admiral-local';
import { Glyph } from '~/components/ui/icons';

export function AdmiralLocal(props: {
  grid: GridReading;
  orders: LocalOrders;
  wide: boolean;
  toggleSize: () => void;
  openBattle: () => void;
  center: (key: string) => void;
  range: (limit: 'near' | 'far') => void;
}) {
  const ops = () => props.orders;
  const battle = () => ops().battle;
  const selected = () => ops().selected();
  const cell = () => ops().draft()!;
  const limit = () => heightLimit(cell());
  const change = (by: number) => ops().height(cell().z + by * cell().block);
  const sizeToggle = () => (
    <button
      title={props.wide ? 'Use framed grid' : 'Use full-screen grid'}
      aria-label={props.wide ? 'Use framed grid' : 'Use full-screen grid'}
      onClick={() => props.toggleSize()}
    >
      <Glyph name={props.wide ? 'collapse' : 'expand'} size={15} />
    </button>
  );
  const boxButton = () => (
    <button
      class="am-box"
      aria-label="Box select vessels"
      title="Drag to select vessels · Shift-drag to add"
      aria-pressed={ops().boxing() ? 'true' : 'false'}
      onClick={() => ops().box()}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
      >
        <rect x="1.5" y="1.5" width="12" height="12" rx="1" stroke-dasharray="3 2" />
        <path d="M7 7l8 3-3.5 1.5L10 15Z" fill="currentColor" />
      </svg>
      {ops().boxing() ? 'Cancel' : 'Box'}
    </button>
  );
  const groups = [
    ['Bodies', 'bodies'],
    ['Vessels', 'vessels'],
    ['Stations', 'stations'],
  ] as const;
  return (
    <>
      <Show
        when={!ops().detail()}
        fallback={
          <div class="am-battle-range">
            <button onClick={() => ops().toggle()} title="Show the planetary grid">
              Local
            </button>
            <label title="Center on a combatant">
              <Glyph name="focus" size={14} />
              {battle()
                .hud()
                .contacts.find((u) => u.id === ops().focus())?.name ?? 'Auto · Fleet'}
              <Glyph name="down" size={12} />
              <select
                aria-label="Battle grid center"
                value={String(ops().focus() ?? 0)}
                onChange={(event) => ops().center(Number(event.currentTarget.value))}
              >
                <option value="0">Auto · Fleet</option>
                <For
                  each={battle()
                    .hud()
                    .contacts.filter((u) => u.hp)}
                  keyed={false}
                >
                  {(u) => <option value={String(u().id)}>{u().name}</option>}
                </For>
              </select>
            </label>
            <button aria-label="Zoom in on battle grid" onClick={() => ops().zoom(0.8)}>
              +
            </button>
            <button aria-label="Fit battle grid" title="Fit the local engagement" onClick={() => ops().fit()}>
              {admiralRange(ops().range(), battle().units())} <Glyph name="focus" size={13} />
            </button>
            <button aria-label="Zoom out on battle grid" onClick={() => ops().zoom(1.25)}>
              −
            </button>
            {sizeToggle()}
          </div>
        }
      >
        <div class="so-frame am-local">
          <label title="Choose the center of the grid">
            <Glyph name="focus" size={16} />
            <span>
              {props.grid.center.key ? '' : 'Auto · '}
              {props.grid.center.name}
            </span>
            <Glyph name="down" size={12} />
            <select
              aria-label="Local grid center"
              value={props.grid.center.key}
              onChange={(event) => props.center(event.currentTarget.value)}
            >
              <option value="">Auto · Heaviest body</option>
              <For each={groups}>
                {([title, key]) => (
                  <optgroup label={title}>
                    <For each={props.grid[key]} keyed={false}>
                      {(option) => <option value={option().key}>{option().name}</option>}
                    </For>
                  </optgroup>
                )}
              </For>
            </select>
          </label>
          <div class="so-tools" role="group" aria-label="Local radius">
            <button title="Near orbit" onClick={() => props.range('near')}>
              Near orbit
            </button>
            <button title="Maximum radius · 2,000,000 km" onClick={() => props.range('far')}>
              2M km
            </button>
            {sizeToggle()}
          </div>
        </div>
      </Show>
      <Show when={ops().enabled() && !(ops().active() && battle().hud().result)}>
        <Says word="command" />
        <Says word="command-aim" when={!!ops().draft() && !ops().boxing()} />
        <Says word="command-group" when={(ops().grouped() || ops().editing()) && !ops().boxing()} />
        <div
          class="am-command"
          data-detail={ops().detail()}
          data-aiming={!!ops().draft() && !ops().boxing()}
          data-group={(ops().grouped() || ops().editing()) && !ops().boxing()}
          role="group"
          aria-label="Local movement orders"
        >
          <Show
            when={!ops().boxing()}
            fallback={
              <div class="am-command-row">
                {boxButton()}
                <span class="am-message" role="status">
                  Drag a box around friendly ships
                </span>
              </div>
            }
          >
            <Show when={ops().editing()}>
              <div class="am-roster" role="group" aria-label="Formation members">
                <For each={ops().options()} keyed={false}>
                  {(item) => (
                    <label>
                      <input
                        type="checkbox"
                        checked={ops().keys().includes(item().key)}
                        onChange={() => ops().toggleMember(item().key)}
                      />
                      {item().name}
                    </label>
                  )}
                </For>
              </div>
              <div class="am-command-row">
                <button onClick={() => ops().selectAll()}>Select all</button>
                <span class="am-message" role="status">
                  {ops().keys().length} selected
                </span>
                <button class="am-send" onClick={() => ops().editGroup()}>
                  Done
                </button>
              </div>
            </Show>
            <Show when={!ops().editing()}>
              <Show when={ops().grouped() && battle().armed() !== 'Attack'}>
                <Show when={!ops().draft()}>
                  <div class="am-group-list" aria-label="Selected vessels" role="group">
                    <For each={ops().members()} keyed={false}>
                      {(u) => (
                        <button
                          aria-label={'Remove ' + u().name + ' from selection'}
                          title={'Remove ' + u().name}
                          onClick={() => ops().remove(u().key)}
                        >
                          {u().name} <Glyph name="close" size={11} />
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
                <div class="am-formation">
                  <label title="Choose the arrangement around the destination">
                    <Glyph name="fleet" size={14} />
                    {ops().shape() ?? 'Fleet · ' + battle().hud().fleet!.formation}
                    <Glyph name="down" size={12} />
                    <select
                      aria-label="Move formation"
                      value={ops().shape() ?? ''}
                      onChange={(e) => {
                        const value = e.currentTarget.value as GridShape | '';
                        ops().configure(value || undefined, value ? ops().spacing() : undefined);
                      }}
                    >
                      <Show when={ops().detail()}>
                        <option value="">Fleet · {battle().hud().fleet!.formation}</option>
                      </Show>
                      <For each={gridShapes}>{(shape) => <option value={shape}>{shape}</option>}</For>
                    </select>
                  </label>
                  <label title="Center-to-center distance between adjacent ships">
                    Spacing
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      placeholder="Auto"
                      aria-label="Formation spacing in kilometers"
                      value={ops().shape() && Number.isFinite(ops().spacing()) ? ops().spacing() : ''}
                      onInput={(e) => ops().configure(ops().shape() ?? 'Line', e.currentTarget.valueAsNumber)}
                    />
                    km
                  </label>
                  <button
                    aria-label="Reset formation spacing"
                    title="Use default spacing"
                    onClick={() => ops().configure(ops().shape())}
                  >
                    <Glyph name="reset" size={14} />
                  </button>
                </div>
              </Show>
              <Show when={ops().draft() && ops().ready()}>
                <div class="am-height">
                  <strong>
                    X {cell().x} · Y {cell().y}
                  </strong>
                  <button aria-label="Lower one block" onClick={() => change(-1)}>
                    −
                  </button>
                  <label>
                    Z{' '}
                    <input
                      type="number"
                      step="any"
                      min={-limit()}
                      max={limit()}
                      aria-label="Z height in kilometers"
                      value={Number(cell().z.toFixed(3))}
                      onInput={(e) => ops().height(e.currentTarget.valueAsNumber)}
                    />{' '}
                    km
                  </label>
                  <button aria-label="Raise one block" onClick={() => change(1)}>
                    +
                  </button>
                  <button aria-label="Reset height" onClick={() => ops().height(0)}>
                    <Glyph name="reset" size={14} />
                  </button>
                  <input
                    aria-label="Adjust Z height"
                    type="range"
                    min={-limit()}
                    max={limit()}
                    step="any"
                    value={cell().z}
                    onInput={(e) => ops().height(e.currentTarget.valueAsNumber)}
                  />
                </div>
              </Show>
              <div class="am-command-row">
                <Show when={!ops().draft()}>{boxButton()}</Show>
                <Show when={!ops().detail() && !ops().draft()}>
                  <button
                    class="am-group"
                    aria-label="Choose formation members"
                    title="Choose formation members"
                    onClick={() => ops().editGroup()}
                  >
                    <Glyph name="fleet" size={16} />
                    <span>Group</span>
                  </button>
                </Show>
                <Show
                  when={ops().detail()}
                  fallback={
                    <label class="am-unit">
                      <Glyph name="ship" size={15} />
                      {ops().grouped() ? ops().members().length + ' ships' : (ops().name() ?? 'Move')}{' '}
                      <Glyph name="down" size={12} />
                      <select
                        aria-label="Vessel to move"
                        value={ops().grouped() ? '' : ops().key()}
                        onChange={(event) => ops().choose(event.currentTarget.value)}
                      >
                        <option value="">Select a vessel</option>
                        <For each={ops().options()} keyed={false}>
                          {(p) => <option value={p().key}>{p().name}</option>}
                        </For>
                      </select>
                    </label>
                  }
                >
                  <label class="am-unit">
                    <Glyph name="ship" size={15} />
                    {selected().length > 1 ? selected().length + ' units' : (selected()[0]?.name ?? 'Move')}{' '}
                    <Glyph name="down" size={12} />
                    <select
                      aria-label="Battle unit to move"
                      value={selected().length === 1 ? String(selected()[0].id) : ''}
                      onChange={(event) => ops().choose(event.currentTarget.value)}
                    >
                      <option value="" disabled>
                        Choose a unit
                      </option>
                      <For each={ops().roster()} keyed={false}>
                        {(u) => <option value={String(u().id)} disabled={u().returning}>{u().name}</option>}
                      </For>
                    </select>
                  </label>
                </Show>
                <span class="am-message" role="status" data-error={!!ops().quote()?.error}>
                  {ops().message()}
                </span>
                <Show
                  when={ops().draft() && ops().ready()}
                  fallback={
                    <>
                      <Show when={!ops().detail() && !ops().key()}>
                        <button
                          title="Open the tactical grid"
                          onClick={() => (ops().active() ? ops().toggle() : props.openBattle())}
                        >
                          <Glyph name="cube" size={14} /> Battle grid
                        </button>
                      </Show>
                      <Show when={ops().detail() && battle().patrol()}>
                        <button title="Begin fleet exercise on the grid" onClick={() => props.openBattle()}>
                          Battle grid
                        </button>
                      </Show>
                      <Show when={ops().detail() && !battle().patrol()}>
                        <button
                          aria-pressed={battle().armed() === 'Attack' ? 'true' : 'false'}
                          onClick={() => battle().arm(battle().armed() === 'Attack' ? undefined : 'Attack')}
                        >
                          Attack
                        </button>
                      </Show>
                      <Show when={ops().key()}>
                        <Show when={ops().canRecall()}>
                          <button onClick={() => ops().recall()}>Recall</button>
                        </Show>
                        <Show when={!ops().grouped() && ops().key() !== 'aurora'}>
                          <button aria-label="Ship details" onClick={() => ops().info()}>
                            <Glyph name="ship" size={16} />
                          </button>
                        </Show>
                      </Show>
                    </>
                  }
                >
                  <button class="am-send" disabled={!ops().quote()?.text} onClick={() => ops().send()}>
                    Send
                  </button>
                </Show>
                <Show when={ops().key() || ops().draft()}>
                  <button aria-label="Cancel move" onClick={() => (ops().draft() ? ops().clear() : ops().cancel())}>
                    <Glyph name="close" size={14} />
                  </button>
                </Show>
              </div>
            </Show>
          </Show>
        </div>
      </Show>
      <div class="am-grid-scale" title="Length of each side of a grid block">
        <Glyph name="cube" size={19} />
        <span>
          {admiralRange(ops().detail() ? blockSize(ops().range()) : props.grid.block, battle().units())} <small>/ block</small>
        </span>
      </div>
    </>
  );
}
