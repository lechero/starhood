import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DeckIcon, PanelMark } from './deck-icons';
import { burnNames, burnNotes, helmThrottles, type BurnAxis } from '~/lib/flight/hand-helm';
import type { LegLine } from '~/engine/helm-course';
import type { SwingAsk, SwingCard } from '~/engine/helm-swing';
import { SwingPlanner } from './SwingPlanner';
import { createOrderReview } from './order-review';
import './helm-hud.css';

/** The keys of the six burns, as the deck binds them while she is in hand. */
export const burnKeys: Record<BurnAxis, { code: string; cap: string }> = {
  prograde: { code: 'KeyW', cap: 'W' },
  retrograde: { code: 'KeyS', cap: 'S' },
  radialIn: { code: 'KeyA', cap: 'A' },
  radialOut: { code: 'KeyD', cap: 'D' },
  normal: { code: 'KeyQ', cap: 'Q' },
  antinormal: { code: 'KeyE', cap: 'E' },
};
// How the chart is looked at while she is flown: the perspectives of the main view.
const eyes = [
  { key: 'top', name: 'Top down', icon: 'above', title: 'Look straight down on her orbit' },
  { key: 'angled', name: 'Angled', icon: 'tilted', title: 'Look at her orbit from an angle' },
  { key: 'side', name: 'Side', icon: 'edge', title: 'Look along the plane, where the tilt between two orbits shows' },
] as const;
export type HelmEye = (typeof eyes)[number]['key'];
// The pad reads in pairs: along the orbit, across it in its plane, and out of the plane.
const pad: BurnAxis[] = ['prograde', 'retrograde', 'radialIn', 'radialOut', 'normal', 'antinormal'];

export interface HelmReading {
  name: string;
  value: string;
  unit?: string;
}
/** The ship or station she is being flown at, and what the helm can do about it. */
export interface HelmAim {
  to: string;
  name: string;
  range: string;
  bearing?: string;
  /** How she moves past it: closing, opening or holding, and how fast. */
  drift: string;
  /** How it lies to her: the angle between the orbits, how far it stands off
   * her plane, the nearest she comes to it. The chart draws each of them. */
  lines: HelmReading[];
  /** Bring her in by hand, have the helm fly her there, or plot a course to its world. */
  action?: { kind: 'dock' | 'fly' | 'plot'; label: string; detail?: string };
  /** Why neither can be done just now, or what she is already doing about it. */
  note?: string;
}
export interface HelmView {
  /** At a berth or in company, flown by hand, on a course of the helm's own, or lost. */
  mode: 'berth' | 'hand' | 'bound' | 'down';
  place: string;
  doing: string;
  /** How the way ahead ends. */
  verdict?: { text: string; tone: 'orbit' | 'impact' | 'escape' };
  /** Where she goes after that: a line for each world she comes to. */
  onward: LegLine[];
  /** How the burn looked at or lit comes out if it is held a while more.
   * Until that is worked out, what such a burn does, and no note. */
  whatIf?: { text: string; note?: string };
  readings: HelmReading[];
  /** Why she cannot cast off, at a berth. */
  castOffHold?: string;
  /** The burn asked for, and why none can be. */
  burn?: BurnAxis;
  burnHold?: string;
  lit: boolean;
  throttle: number;
  latch: boolean;
  hint?: string;
  /** The clock is held, and the hint offers to let it run. */
  held: boolean;
  /** The view is too close to show the way ahead, and the hint offers the chart. */
  chart?: boolean;
  aim?: HelmAim;
  lost?: string;
  /** Every ship and station in reach of the helm, nearest first, under the
   * heading it is listed by: ships and stations of her world, then the worlds beyond. */
  targets: { to: string; name: string; kind: 'ship' | 'station'; range: string; group: string }[];
  /** How far the helm looks, and the perspective the chart is seen from. */
  reach: string;
  /** The same, short enough for a button. */
  reachMark: string;
  eye?: string;
  /** The slingshot she plans or flies, the burn it asks for next, and the world one can be planned of. */
  swing?: SwingCard;
  cue?: BurnAxis;
  canSwing?: string;
}

// The helm in the captain's hand, over the main view: where she is, the orbit
// she is on, the six burns, and the ship or station she is flown at. The
// chart behind it draws what each of them does.
export function HelmHud(props: {
  view: HelmView;
  castOff: () => void;
  approach?: () => void;
  burn: (axis?: BurnAxis) => void;
  /** Look at what a burn would do without lighting it. */
  consider: (axis?: BurnAxis) => void;
  /** Take the chart to a leg of the way ahead. */
  leg: (leg: number) => void;
  throttle: (index: number) => void;
  latch: (on: boolean) => void;
  resume: () => void;
  aim: (to?: string) => void;
  act: () => void;
  frame: () => void;
  chart: () => void;
  /** Look at the chart another way, or take it out to the whole of the helm's reach. */
  look: (eye: HelmEye | 'reach') => void;
  /** Plan a slingshot or change what is asked of it, take it up or go back to planning, and put it by. */
  swing: (ask: Partial<SwingAsk> & { best?: boolean }) => void;
  fly: (on: boolean) => void;
  dropSwing: () => void;
  /** The chart out to the whole of the planned course, or back to her orbit. */
  show: (what: 'course' | 'orbit') => void;
  close: () => void;
}) {
  // While a pass is being planned the card is the planner's. The burns come back with the flight of it.
  const planning = () => !!props.view.swing && ['plan', 'seek', 'none'].includes(props.view.swing.phase) && !props.view.swing.flight && !props.view.burn;
  const groups = () => [...new Set(props.view.targets.map((target) => target.group))];
  // A burn is held for as long as the button is, unless it is latched.
  const press = (axis: BurnAxis, event: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    if (event.button !== 0 || props.view.burnHold) return;
    if (props.view.latch) return props.burn(props.view.burn === axis ? undefined : axis);
    event.currentTarget.setPointerCapture(event.pointerId);
    props.burn(axis);
  };
  const lift = (axis: BurnAxis) => {
    if (!props.view.latch && props.view.burn === axis) props.burn();
  };
  // A phone keeps the chart above the helm: the readings wait behind Details.
  const [more, setMore] = createSignal(false);
  const target = createMemo(() => props.view.aim?.to);
  const review = createOrderReview(() => {
    const aim = props.view.aim;
    return aim?.action && aim.to + '/' + aim.action.kind;
  }, () => props.act());
  let panel!: HTMLElement;
  createEffect(target, () => { panel.scrollTop = 0; });
  return (
    <section ref={el => (panel = el)} class="hh" data-contact={!!props.view.aim} aria-label="Helm" data-swing={props.view.swing?.phase} data-mode={props.view.mode} data-lit={props.view.lit} data-more={more()}>
      <header>
        <PanelMark
          label={
            'Helm · ' +
            (props.view.mode === 'hand'
              ? 'In hand'
              : props.view.mode === 'bound'
                ? 'On course'
                : props.view.mode === 'down'
                  ? 'Lost'
                  : 'Standing by')
          }
        >
          <DeckIcon name="helm" size={20} />
        </PanelMark>
        <div>
          <h2>{props.view.aim?.name ?? props.view.place}
            <Show when={props.view.aim?.bearing}><em title="Ecliptic bearing">{props.view.aim?.bearing}</em></Show>
          </h2>
          <p>{props.view.doing}</p>
        </div>
        <Show when={props.view.canSwing && !props.view.swing}>
          <button
            class="hh-swing-open"
            aria-label="Plan a slingshot"
            title={'Plan a slingshot · the burn that swings her past ' + props.view.canSwing + ', for speed or a turn'}
            onClick={() => props.swing({})}
          >
            <DeckIcon name="swing" size={20} />
          </button>
        </Show>
        <button
          class="hh-more"
          aria-label="Details"
          aria-expanded={more() ? 'true' : 'false'}
          title="Her readings: altitude, speed, the low and the high point"
          onClick={() => setMore(!more())}
        >
          <Glyph name="down" size={17} />
        </button>
        <button class="hh-close" aria-label="Close the helm" title="Close the helm (H)" onClick={() => props.close()}>
          <Glyph name="close" size={15} />
        </button>
      </header>
      <Show when={props.approach && !props.view.swing && props.view.mode !== 'down'}>
        <button class="uc-approach-key" onClick={() => props.approach?.()}>
          <Glyph name="orbit" size={18} />{props.view.mode === 'bound' ? 'Change approach' : 'Orbit & approach'}
        </button>
      </Show>
      <Show when={props.view.swing}>
        {(swing) => (
          <SwingPlanner
            card={swing()}
            planning={planning()}
            set={props.swing}
            fly={props.fly}
            drop={props.dropSwing}
            show={props.show}
          />
        )}
      </Show>
      <Show when={props.view.mode !== 'down' && !props.view.swing}>
        <div class="hh-aim">
          <label>
            <span title="Target">
              <DeckIcon name="aim" size={19} />
            </span>
            <select aria-label="Target" value={props.view.aim?.to ?? ''} onChange={(event) => props.aim(event.currentTarget.value || undefined)}>
              <option value="">
                {props.view.targets.length
                  ? 'Pick her in the view, or here · ' + props.view.targets.length + ' in reach'
                  : 'Pick her in the view, or here'}
              </option>
              <For each={groups()} keyed={false}>
                {(group) => (
                  <optgroup label={group()}>
                    <For each={props.view.targets.filter((target) => target.group === group())} keyed={false}>
                      {(target) => (
                        <option value={target().to}>
                          {target().name + ' · ' + target().range}
                        </option>
                      )}
                    </For>
                  </optgroup>
                )}
              </For>
            </select>
          </label>
          <Show when={props.view.lost}><p class="hh-aim-note">{props.view.lost}</p></Show>
          <div class="hh-eyes" role="group" aria-label="Chart view">
            <For each={eyes}>
              {(eye) => (
                <button
                  aria-label={eye.name}
                  aria-pressed={props.view.eye === eye.key ? 'true' : 'false'}
                  title={eye.name + ' · ' + eye.title}
                  onClick={() => props.look(eye.key)}
                >
                  <DeckIcon name={eye.icon} size={21} />
                </button>
              )}
            </For>
            <button
              class="hh-reach"
              title={'Take the chart out to everything within ' + props.view.reach}
              onClick={() => props.look('reach')}
            >
              {props.view.reachMark}
            </button>
          </div>
          <Show when={props.view.aim}>
            {(aim) => (
              <>
                <p class="hh-aim-reads">
                  <b>{aim().range}</b>
                  <span>{aim().drift}</span>
                  <button class="hh-frame" aria-label="Frame selected contact" title="Frame selected contact" onClick={() => props.frame()}>
                    <Glyph name="focus" size={18} />
                  </button>
                </p>
                <Show when={aim().lines.length}>
                  <dl class="hh-lines">
                    <For each={aim().lines} keyed={false}>
                      {(line) => (
                        <div data-line={line().name}>
                          <dt>{line().name}</dt>
                          <dd>{line().value}</dd>
                        </div>
                      )}
                    </For>
                  </dl>
                </Show>
                <Show when={aim().action}>
                  {(action) => (
                    <Show when={action().kind !== 'plot'} fallback={
                      <button class="hh-go" data-kind="plot" onClick={() => props.act()}>
                        <Glyph name="route" size={16} />
                        <span>{action().label}<small>{action().detail}</small></span>
                      </button>
                    }>
                      <Show when={review.active()} fallback={
                        <div class="hh-review">
                          <button class="hh-go" data-kind={action().kind} onClick={review.begin}>
                            {action().kind === 'dock' ? 'Review docking' : 'Review flight'}
                          </button>
                          <span class="hh-quote">{action().label}<small>{action().detail}</small></span>
                        </div>
                      }>
                        <div class="hh-confirm">
                          <button onClick={review.cancel}>Cancel review</button>
                          <button class="hh-go" data-kind={action().kind} onClick={review.confirm}>
                            <span>{action().label}<small>{action().detail}</small></span>
                          </button>
                        </div>
                      </Show>
                    </Show>
                  )}
                </Show>
                <Show when={aim().note}>
                  <p class="hh-aim-note">{aim().note}</p>
                </Show>
              </>
            )}
          </Show>
        </div>
      </Show>
      <Show when={!props.view.swing && props.view.verdict}>
        {(verdict) => (
          <p class="hh-verdict" data-tone={verdict().tone}>
            {verdict().text}
          </p>
        )}
      </Show>
      <Show when={!props.view.swing && props.view.readings.length}>
        <dl class="hh-reads">
          <For each={props.view.readings} keyed={false}>
            {(reading) => (
              <div>
                <dt title={reading().name} aria-label={reading().name}>
                  {reading().name === 'Fuel' ? (
                    <DeckIcon name="fuel" size={14} />
                  ) : reading().name === 'Δv left' ? (
                    'Δv'
                  ) : (
                    reading().name
                  )}
                </dt>
                <dd>
                  {reading().value} <em>{reading().unit}</em>
                </dd>
              </div>
            )}
          </For>
        </dl>
      </Show>
      <Show when={props.view.mode === 'berth'}>
        <button
          class="hh-go"
          disabled={!!props.view.castOffHold}
          title={props.view.castOffHold ?? 'Let go and fly her by hand'}
          onClick={() => props.castOff()}
        >
          <Glyph name="rocket" size={16} /> Cast off
        </button>
      </Show>
      <Show when={props.view.mode === 'hand' && !planning()}>
        <div class="hh-pad" role="group" aria-label="Burns">
          <For each={pad}>
            {(axis) => (
              <button
                data-axis={axis}
                data-cue={props.view.cue === axis}
                aria-pressed={props.view.burn === axis ? 'true' : 'false'}
                aria-keyshortcuts={burnKeys[axis].cap}
                disabled={!!props.view.burnHold}
                title={burnNotes[axis] + ' · hold ' + burnKeys[axis].cap}
                onPointerEnter={(event) => {
                  // A finger has no way to look first: it lights the drive.
                  if (event.pointerType === 'mouse') props.consider(axis);
                }}
                onPointerLeave={() => props.consider()}
                onFocus={() => props.consider(axis)}
                onBlur={() => props.consider()}
                onPointerDown={(event) => press(axis, event)}
                onPointerUp={() => lift(axis)}
                onPointerCancel={() => lift(axis)}
                onLostPointerCapture={() => lift(axis)}
                onClick={(event) => {
                  // A press that came from no pointer: the keyboard or a screen reader. It latches.
                  if (event.detail === 0 && !props.view.burnHold)
                    props.burn(props.view.burn === axis ? undefined : axis);
                }}
                onContextMenu={(event) => event.preventDefault()}
              >
                <span>{burnNames[axis]}</span>
                <kbd>{burnKeys[axis].cap}</kbd>
              </button>
            )}
          </For>
        </div>
        <div class="hh-drive">
          <div class="hh-throttle" role="group" aria-label="Throttle">
            <For each={helmThrottles}>
              {(step, i) => (
                <button
                  aria-pressed={props.view.throttle === i() ? 'true' : 'false'}
                  title={step.name + ' · ' + step.g + ' g'}
                  onClick={() => props.throttle(i())}
                >
                  {step.name}
                  <small>{step.g} g</small>
                </button>
              )}
            </For>
          </div>
          <button
            class="hh-latch"
            aria-pressed={props.view.latch ? 'true' : 'false'}
            title="Latched, a burn stays lit until it is cut. Otherwise it burns while held"
            onClick={() => props.latch(!props.view.latch)}
          >
            Latch
          </button>
          <button
            class="hh-cut"
            disabled={!props.view.burn}
            aria-keyshortcuts="X"
            title="Cut the drive (X)"
            onClick={() => props.burn()}
          >
            Cut
          </button>
        </div>
      </Show>
      <Show when={props.view.mode === 'hand' && !props.view.burnHold && !props.view.swing}>
        <Show when={props.view.whatIf} fallback={<p class="hh-what-if" data-idle>Point at a burn to see where it takes her</p>}>
          {(whatIf) => (
            <p class="hh-what-if" title={[whatIf().text, whatIf().note].filter(Boolean).join(' · ')}>
              <b>{whatIf().text}</b>
              <span>{whatIf().note}</span>
            </p>
          )}
        </Show>
      </Show>
      <p class="hh-hint" role="status" data-held={props.view.held}>
        <Show when={props.view.held && props.view.mode !== 'berth'}>
          <button onClick={() => props.resume()}>
            <Glyph name="forward" size={13} /> Resume
          </button>
        </Show>
        <span>{props.view.hint ?? props.view.burnHold ?? ''}</span>
        <Show when={props.view.chart}>
          <button
            class="hh-chart"
            title="Open the orbital chart, where the way ahead is drawn"
            onClick={() => props.chart()}
          >
            <Glyph name="orbit" size={13} /> Chart
          </button>
        </Show>
      </p>
      {/* Under the pad: a leg that comes or goes while she burns must not move the burns. */}
      <Show when={props.view.onward.length && !props.view.swing}>
        <ol class="hh-onward" aria-label="The way ahead after that">
          <For each={props.view.onward} keyed={false}>
            {(line) => (
              <li>
                <button data-tone={line().tone} title="Show it on the chart" onClick={() => props.leg(line().leg)}>
                  {line().text}
                  <Show when={line().detail}>
                    <small>{line().detail}</small>
                  </Show>
                </button>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </section>
  );
}
