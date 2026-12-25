import { For, Repeat, Show, createEffect, createMemo, createSignal, flush, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { BenchView } from '~/engine/fitting/bench-view';
import {
  clearIssue,
  compare,
  figuresOf,
  groupsOf,
  offers,
  onMounts,
  putOn,
  type Line,
  type MountGroup,
  type Offer,
} from '~/lib/fitting/bench';
import { drillsFor, type DrillId } from '~/lib/fitting/drills';
import { families, familyNames, upgradeIssue, upgrades, type Family } from '~/lib/fitting/components';
import type { Loadout, Mount } from '~/lib/fitting/hardpoints';
import { changesTo, differing, loadoutOf, type Changes, type Kept, type Ship } from '~/lib/fitting/locker';
import './fitting.css';

/** What a screen that hosts the bench has to know and do. Without a store,
 * parts are free and nothing is saved: that is "Try parts". */
export type BenchDesk = {
  ships: readonly { id: string; name: string }[];
  ship: Ship;
  choose: (id: string) => void;
  /** What is on her now. */
  now: Loadout;
  store?: Record<string, number>;
  /** Software and drawings that are known. Everything, when parts are free. */
  known?: readonly string[];
  /** Lines of the host's own under the before and after. */
  more?: (to: Loadout) => Line[];
  /** Hours, fee and why it cannot be done. */
  quote?: (to: Loadout) => { issue: string; hours: number; fee: number };
  fit?: (to: Loadout) => boolean;
  /** Why no work can be done on her at all. */
  hold?: string;
  /** Work in hand on a ship. */
  work?: { name: string; left: string; stop: () => void };
  /** Ways to get a part that is not in store. */
  make?: Way;
  buy?: Way;
  kept?: readonly Kept[];
  keep?: (name: string, changes: Changes) => boolean;
  forget?: (name: string) => void;
  say?: (text: string) => void;
};

/** One way to get a part: what the button says, and why it is closed now. */
export type Way = {
  verb: string;
  label: (part: string) => string;
  issue: (part: string) => string | undefined;
  order: (part: string) => boolean;
  done: string;
};

const mountNames: Record<Mount, string> = {
  turret: 'Turret',
  fixed: 'Fixed gun',
  bay: 'Bay',
  internal: 'Inside',
  external: 'Outside',
};
const credits = (n: number) => n.toLocaleString('en-US') + ' cr';
const softwareOf = (l: Loadout) => (l.upgrades ?? []).join();
const same = (a: Loadout, b: Loadout) =>
  a === b ||
  (softwareOf(a) === softwareOf(b) &&
    Object.keys(a.fit).length === Object.keys(b.fit).length &&
    Object.entries(a.fit).every(([id, part]) => b.fit[id] === part));

/** A signal that starts over whenever something else changes. */
const resetBy = <T,>(_: unknown, value: T): T => value;

export function FittingBench(props: { desk: BenchDesk }) {
  let canvas!: HTMLCanvasElement;
  let sheet!: HTMLElement;
  let bench!: HTMLDivElement;
  let stage!: HTMLElement;
  let heading!: HTMLElement;
  let view: BenchView | undefined;
  let frame = 0,
    last = 0,
    dead = false;
  const ship = createMemo(() => props.desk.ship, { equals: (a, b) => a.id === b.id && a.frame === b.frame });
  // The desk's picture is taken anew many times a second. Only a real change
  // of what is on her may throw away what the player is trying out.
  const now = createMemo(() => props.desk.now, { equals: same });
  const [draft, setDraft] = createSignal<Loadout>(() => now());
  const [steps, setSteps] = createSignal<Loadout[]>(() => resetBy(now(), []));
  const groups = createMemo(() => groupsOf(ship().frame));
  // Start on a free mount: that is what a visitor came for.
  const first = () => groups().find((g) => !g.builtIn && !now().fit[g.ids[0]] && g.mount !== 'internal') ?? groups()[0];
  const [groupId, setGroup] = createSignal<string>(() => first().id);
  const [single, setSingle] = createSignal<string | undefined>(() => resetBy(groupId(), undefined));
  const [kind, setKind] = createSignal<Family | ''>((): Family | '' => resetBy(groupId(), ''));
  const [ready, setReady] = createSignal<'loading' | 'ready' | 'no model' | 'failed'>('loading');
  const [open, setOpen] = createSignal(false);
  const [name, setName] = createSignal('');
  const drills = createMemo(() => drillsFor(draft()));
  const [asked, setDrill] = createSignal<DrillId>('all');
  // The part that a drill is about may be off her by now.
  const drill = (): DrillId => (drills().some((d) => d.id === asked()) ? asked() : 'all');

  const group = createMemo((): MountGroup => groups().find((g) => g.id === groupId()) ?? groups()[0]);
  const ids = createMemo(() => (single() ? [single()!] : group().ids));
  const store = createMemo(() => props.desk.store);
  const list = createMemo(() => offers(ship(), now(), draft(), ids(), store()));
  const kinds = createMemo(() => families.filter((f) => list().some((o) => !o.issue && o.part.family === f)));
  const shown = createMemo(() => list().filter((o) => !kind() || o.part.family === kind()));
  const good = () => shown().filter((o) => !o.issue);
  const bad = () => shown().filter((o) => o.issue);
  const lines = createMemo(() => [...compare(ship(), now(), draft()), ...(props.desk.more?.(draft()) ?? [])]);
  const changed = createMemo(
    () => differing(ship(), now(), draft()).length + +(softwareOf(now()) !== softwareOf(draft())),
  );
  const quote = createMemo(() => props.desk.quote?.(draft()));
  const issue = () => props.desk.hold || quote()?.issue || '';
  const clear = createMemo(() => clearIssue(ship().frame, draft(), ids()));
  const kept = createMemo(() => props.desk.kept?.filter((k) => k.hull === ship().hull) ?? []);
  const software = () => upgrades.filter((u) => !props.desk.known || props.desk.known.includes(u.id));

  const say = (text: string) => props.desk.say?.(text);
  // The button that was pressed is often gone or closed afterward. The Tab key
  // then goes on from the name of the mount, not from the top of the page.
  const settle = () => {
    const had = bench.contains(document.activeElement);
    flush();
    const on = document.activeElement;
    if (had && (!bench.contains(on) || on!.matches(':disabled'))) heading.focus({ preventScroll: true });
  };
  // A yard in a career answers later, and then the button goes.
  let within = false;
  createEffect(
    () => [props.desk.store, props.desk.now, props.desk.work],
    () => {
      if (within && document.activeElement === document.body) heading.focus({ preventScroll: true });
    },
  );
  const change = (to: Loadout) => {
    setSteps((s) => [...s, draft()].slice(-40));
    setDraft(to);
    settle();
  };
  const undo = () => {
    const s = steps();
    if (!s.length) return;
    setDraft(s[s.length - 1]);
    setSteps(s.slice(0, -1));
    say('Change undone.');
    settle();
  };
  const place = ({ part, most, have }: Offer) => {
    const count = Math.min(most, have, ids().length);
    change(putOn(draft(), ids(), part.id, count));
    say(count > 1 ? count + ' × ' + part.name + ' on trial.' : part.name + ' on trial.');
  };
  // On a phone the parts lie in a sheet that starts where the picture ends.
  const show = () => {
    stage.scrollIntoView({ block: 'nearest' });
    bench.style.setProperty('--stage-top', Math.max(0, stage.getBoundingClientRect().top) + 'px');
    setOpen(true);
  };
  const choose = (id: string, one?: string) => {
    setGroup(id);
    setSingle(one);
    show();
    view?.face(one ? [one] : (groups().find((g) => g.id === id)?.ids ?? []));
    if (sheet) sheet.scrollTop = 0;
  };
  const pick = (mount: string) => {
    const found = groups().find((g) => g.ids.includes(mount));
    if (found) choose(found.id, found.ids.length > 1 && found.id === groupId() ? mount : undefined);
  };
  // The mounts are one stop for the Tab key. The arrows go through them, so the
  // parts are never a hundred stops away.
  const walk = (e: KeyboardEvent & { currentTarget: HTMLUListElement }) => {
    const rows = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('li > button')];
    const at = rows.indexOf(e.target as HTMLButtonElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    rows[to]?.focus();
    rows[to]?.click();
  };
  const toggle = (id: string) => {
    const has = draft().upgrades?.includes(id);
    const next = has ? draft().upgrades!.filter((u) => u !== id) : [...(draft().upgrades ?? []), id];
    change(next.length ? { fit: draft().fit, upgrades: next } : { fit: draft().fit });
  };

  async function fire() {
    const id = drill();
    say('Range clear. Firing.');
    if (!(await view?.fire(id, say))) say('Nothing on her mounts fires.');
  }
  function wake() {
    if (!frame && view && !dead) frame = requestAnimationFrame(draw);
  }
  function draw(at: number) {
    frame = 0;
    const dt = Math.min(0.1, (at - last) / 1000);
    last = at;
    if (view?.render(dt)) wake();
  }
  createEffect(ship, (next) => {
    void launch(next);
  });
  async function launch(next: Ship) {
    if (!view) return;
    setReady('loading');
    try {
      const drawn = await view.load(next, draft(), ids());
      if (!dead) setReady(drawn ? 'ready' : 'no model');
    } catch {
      if (!dead) setReady('failed');
    }
  }
  createEffect(
    () => ({ loadout: draft(), chosen: ids() }),
    ({ loadout, chosen }) => {
      view?.dress(loadout, chosen);
    },
  );
  onSettled(() => {
    import('~/engine/fitting/bench-view')
      .then(({ benchView }) => {
        if (dead) return;
        view = benchView(canvas, pick, wake);
        return launch(ship());
      })
      .catch(() => {
        if (!dead) setReady('failed');
      });
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      view?.dispose();
    };
  });

  return (
    <div
      id="fb"
      ref={(el) => (bench = el)}
      data-open={open()}
      onFocusIn={() => (within = true)}
      onFocusOut={(e) => {
        if (e.relatedTarget && !bench.contains(e.relatedTarget as Node)) within = false;
      }}
    >
      <section class="fb-mounts" aria-label="Mounts. The arrow keys choose one.">
        <Show when={props.desk.ships.length > 1}>
          <label class="fb-ship">
            <span>Ship</span>
            <select value={ship().id} onChange={(e) => props.desk.choose(e.currentTarget.value)}>
              <For each={props.desk.ships}>{(s) => <option value={s.id}>{s.name}</option>}</For>
            </select>
          </label>
        </Show>
        <ul onKeyDown={walk}>
          <For each={groups()}>
            {(g) => (
              <li>
                <button
                  tabindex={g.id === group().id ? 0 : -1}
                  aria-pressed={g.id === group().id ? 'true' : 'false'}
                  data-free={g.ids.every((id) => !draft().fit[id])}
                  data-changed={g.ids.some((id) => draft().fit[id] !== now().fit[id])}
                  onClick={() => choose(g.id)}
                >
                  <b class="fb-size">{g.size}</b>
                  <span>
                    <strong>
                      {g.name}
                      <Show when={g.ids.length > 1}> · {g.ids.length}</Show>
                    </strong>
                    <span class="fb-note">
                      {mountNames[g.mount]} · {onMounts(draft(), g.ids)}
                      <Show when={g.builtIn}> · part of the hull</Show>
                    </span>
                  </span>
                </button>
                <Show when={g.id === group().id && g.ids.length > 1 && !g.builtIn}>
                  <label class="fb-one">
                    <span>Change</span>
                    <select value={single() ?? ''} onChange={(e) => choose(g.id, e.currentTarget.value || undefined)}>
                      <option value="">All {g.ids.length} together</option>
                      <For each={g.ids}>
                        {(id, i) => (
                          <option value={id}>
                            Number {i() + 1} · {onMounts(draft(), [id])}
                          </option>
                        )}
                      </For>
                    </select>
                  </label>
                </Show>
              </li>
            )}
          </For>
        </ul>
        <Show when={software().length}>
          <div class="fb-software">
            <For each={software()}>
              {(u) => (
                <label title={u.text}>
                  <input
                    type="checkbox"
                    checked={!!draft().upgrades?.includes(u.id)}
                    disabled={!!upgradeIssue(u, Object.values(draft().fit)) && !draft().upgrades?.includes(u.id)}
                    onChange={() => toggle(u.id)}
                  />
                  {u.name}
                </label>
              )}
            </For>
          </div>
        </Show>
      </section>

      <section class="fb-stage" ref={(el) => (stage = el)} aria-label="Ship">
        <canvas
          ref={(el) => (canvas = el)}
          tabindex={0}
          aria-label={
            ship().frame.name + ' with her mounts. Drag to turn her. Every mount is in the list beside the picture.'
          }
        />
        <Show when={ready() !== 'ready'}>
          <p role="status">
            {ready() === 'loading'
              ? 'Bringing her in…'
              : ready() === 'no model'
                ? 'Her model is still being built. The lists work without it.'
                : 'No 3D picture here. The lists work without it.'}
          </p>
        </Show>
        <div class="fb-name">
          <span class="fb-note">
            {ship().frame.length.toLocaleString('en-US')} m · {ship().frame.hardpoints.length} mounts
          </span>
          <strong>{ship().frame.name}</strong>
        </div>
        <Show when={drills().length > 1}>
          <label class="fb-drill">
            <span>On the range</span>
            <select value={drill()} onChange={(e) => setDrill(e.currentTarget.value as DrillId)}>
              <For each={drills()}>{(d) => <option value={d.id}>{d.name}</option>}</For>
            </select>
          </label>
        </Show>
        <div class="fb-camera">
          <button
            class="fb-fire"
            disabled={ready() !== 'ready'}
            title="Fire once, on the range"
            onClick={() => void fire()}
          >
            Fire
          </button>
          <button aria-label="Zoom out" onClick={() => view?.zoom(1.3)}>
            <Glyph name="minus" size={16} />
          </button>
          <button aria-label="Zoom in" onClick={() => view?.zoom(0.77)}>
            <Glyph name="plus" size={16} />
          </button>
          <button aria-label="Show the whole ship" title="Show the whole ship" onClick={() => view?.home()}>
            <Glyph name="focus" size={16} />
          </button>
        </div>
        <button class="fb-parts-open" onClick={show}>
          {group().name} <Glyph name="up" size={14} />
        </button>
      </section>

      <section class="fb-parts" aria-label="Parts" ref={(el) => (sheet = el)}>
        <div class="fb-head">
          <div>
            <span class="fb-note">
              Size {group().size} · {mountNames[group().mount].toLowerCase()}
            </span>
            <h4 tabindex={-1} ref={(el) => (heading = el)}>
              {single() ? ship().frame.hardpoints.find((p) => p.id === single())?.name : group().name}
              <Show when={!single() && group().ids.length > 1}> · {group().ids.length}</Show>
            </h4>
          </div>
          <button class="fb-close" aria-label="Back to the ship" onClick={() => setOpen(false)}>
            <Glyph name="close" size={16} />
          </button>
        </div>
        <Show
          when={!group().builtIn}
          fallback={
            <p>
              {onMounts(draft(), group().ids)}. She was laid down with it, and no yard takes it off. Pick another mount
              to change something.
            </p>
          }
        >
          <div class="fb-on">
            <span>
              On it now: <b>{onMounts(draft(), ids())}</b>
            </span>
            <Show when={ids().some((id) => draft().fit[id])}>
              <button
                disabled={!!clear()}
                onClick={() => {
                  const was = onMounts(draft(), ids());
                  change(putOn(draft(), ids()));
                  say(was + ' taken off, on trial.');
                }}
              >
                Take off
              </button>
            </Show>
          </div>
          <Show when={clear() && ids().some((id) => draft().fit[id])}>
            <em class="fb-why">{clear()}</em>
          </Show>
          <Show when={kinds().length > 1}>
            <div class="fb-kinds" role="group" aria-label="Kind of part">
              <button aria-pressed={kind() ? 'false' : 'true'} onClick={() => setKind('')}>
                All
              </button>
              <For each={kinds()}>
                {(f) => (
                  <button aria-pressed={kind() === f ? 'true' : 'false'} onClick={() => setKind(kind() === f ? '' : f)}>
                    {familyNames[f]}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <ul class="fb-list">
            <For each={good()} keyed={(o) => o.part.id}>
              {(offer) => {
                const part = () => offer().part.id;
                const none = () => !offer().fitted && offer().have < 1;
                // The way to get one that is open now, or why there is none.
                const ways = () => [props.desk.make, props.desk.buy].filter((way) => !!way);
                const open = () => ways().filter((way) => !way.issue(part()));
                return (
                  <li data-fitted={offer().fitted}>
                    <div class="fb-row">
                      <b class="fb-size">{offer().part.size}</b>
                      <strong>{offer().part.name}</strong>
                      <Show when={store() && !offer().fitted}>
                        <span class="fb-note">{offer().have ? offer().have + ' at hand' : 'none in store'}</span>
                      </Show>
                    </div>
                    <p>{offer().part.text}</p>
                    <div class="fb-row">
                      <span class="fb-note">{figuresOf(offer().part).join(' · ')}</span>
                      <Show
                        when={none()}
                        fallback={
                          <button class="fb-put" disabled={offer().fitted} onClick={() => place(offer())}>
                            {offer().fitted
                              ? 'On her'
                              : ids().length > 1
                                ? 'Put on ' + Math.min(offer().most, offer().have, ids().length)
                                : 'Put on'}
                          </button>
                        }
                      >
                        <For each={open()} keyed={false}>
                          {(way) => (
                            <button
                              onClick={() => {
                                const { name } = offer().part;
                                if (way().order(part())) say(name + ' ' + way().done);
                                settle();
                              }}
                            >
                              {way().label(part())}
                            </button>
                          )}
                        </For>
                      </Show>
                    </div>
                    <Show when={none() && !open().length && ways().length}>
                      <em class="fb-why">
                        {ways()
                          .map((way) => way.verb + ': ' + way.issue(part()))
                          .join(' · ')}
                      </em>
                    </Show>
                    <Show when={ids().length > 1 && offer().most < ids().length && !offer().fitted}>
                      <em class="fb-why">
                        She can run {offer().most} of these {ids().length}.
                      </em>
                    </Show>
                  </li>
                );
              }}
            </For>
          </ul>
          <Show when={!good().length}>
            <p>Nothing else fits here. The reasons are below.</p>
          </Show>
          <Show when={bad().length}>
            <details class="fb-not">
              <summary>
                {bad().length} {bad().length === 1 ? 'part does' : 'parts do'} not fit, and why
              </summary>
              <ul>
                <For each={bad()} keyed={(o) => o.part.id}>
                  {(offer) => (
                    <li>
                      <strong>{offer().part.name}</strong>
                      <span>{offer().issue}</span>
                    </li>
                  )}
                </For>
              </ul>
            </details>
          </Show>
        </Show>
      </section>

      <section class="fb-sum" aria-label="Before and after">
        <dl>
          <For each={lines()} keyed={(l) => l.id}>
            {(line) => (
              <div data-better={line().better === undefined ? undefined : line().better ? 'yes' : 'no'}>
                <dt>{line().label}</dt>
                <dd>
                  {line().after}
                  <Show when={line().change}>
                    <em>{line().change}</em>
                  </Show>
                </dd>
                <Show when={line().used !== undefined}>
                  <i class="fb-bar" style={{ '--used': Math.min(1, line().used!) }} />
                </Show>
                <Show when={line().layers}>
                  <span class="fb-layers">
                    <Repeat count={line().layers!}>{() => <i class="fb-bar" style={{ '--used': 1 }} />}</Repeat>
                  </span>
                </Show>
              </div>
            )}
          </For>
        </dl>
        <div class="fb-do">
          <Show when={props.desk.work}>
            {(work) => (
              <p role="status">
                The gang is at work on {work().name}. {work().left} left.{' '}
                <button onClick={() => work().stop()}>Stop the work</button>
              </p>
            )}
          </Show>
          <div class="fb-row">
            <button disabled={!steps().length} onClick={undo}>
              Undo
            </button>
            <button disabled={same(draft(), ship().standard)} onClick={() => change(ship().standard)}>
              As built
            </button>
            <Show when={props.desk.fit}>
              <button
                class="fb-fit"
                disabled={!changed() || !!issue()}
                onClick={() => {
                  const { hours } = quote() ?? { hours: 0 };
                  if (props.desk.fit!(draft())) say(ship().frame.name + ' is in hand for ' + hours + ' h.');
                  settle();
                }}
              >
                Fit
                <Show when={changed() && quote()}>
                  {' · '}
                  {quote()!.hours} h{quote()!.fee ? ' · ' + credits(quote()!.fee) : ''}
                </Show>
              </button>
            </Show>
          </div>
          <Show when={changed() && issue()}>
            <em class="fb-why" role="status">
              {issue()}
            </em>
          </Show>
          <Show when={props.desk.keep || kept().length}>
            <div class="fb-kept">
              <For each={kept()} keyed={(k) => k.name}>
                {(k) => (
                  <span>
                    <button
                      title="Put this fit on her for a look"
                      onClick={() => change(loadoutOf(ship(), k().changes))}
                    >
                      {k().name}
                    </button>
                    <Show when={props.desk.forget}>
                      <button aria-label={'Forget ' + k().name} onClick={() => props.desk.forget!(k().name)}>
                        <Glyph name="close" size={12} />
                      </button>
                    </Show>
                  </span>
                )}
              </For>
              <Show when={props.desk.keep && changesTo(ship(), draft())}>
                {(changes) => (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (name().trim() && props.desk.keep!(name(), changes())) {
                        say('Kept as ' + name().trim() + '.');
                        setName('');
                      }
                    }}
                  >
                    <input
                      aria-label="Name for this fit"
                      placeholder="Name this fit"
                      maxlength={40}
                      value={name()}
                      onInput={(e) => setName(e.currentTarget.value)}
                    />
                    <button disabled={!name().trim()}>Keep</button>
                  </form>
                )}
              </Show>
            </div>
          </Show>
        </div>
      </section>
    </div>
  );
}
