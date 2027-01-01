import { For, Show, createMemo, createSignal } from 'solid-js';
import { StationOrbits } from '~/components/ship/FlightLeg';
import type { CourseMark, CourseReviewProps } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph, PlayIcon } from '~/components/ui/icons';
import { earthFrame, transferTimes, type Course, type Order } from '~/lib/flight/navigation';
import { duration } from '~/lib/astro/format';
import { openingCall } from '~/lib/uncharted/highport';
import { terminalTime } from '~/lib/flight/terminal';
import { feeDue } from '~/lib/uncharted/game';
import { payBerth } from '~/lib/uncharted/harbour';
import { convoyReminder, escort, launching, matchesLane } from '~/lib/uncharted/convoys';
import { cr } from '~/lib/uncharted/types';
import { BurnPlan } from './BurnPlan';
import { speedProfile } from './burn-profile';
import { FlightPaths, HopPaths } from './FlightPaths';
import { LaunchWindows } from './LaunchWindows';
import { plottedDelivery, stationPicture } from './course';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { CourseRuns } from './CourseRuns';
import { BURN_MARGIN, lastHome } from '~/lib/uncharted/shuttle-roster';
import './course.css';

/** The same pair on the chart and on Pip's shortcut. A world alone has no inset. */
export function Destination(props: { mark: CourseMark }) {
  return (
    <span class="uc-target" aria-hidden="true">
      <i class="sd-planet" data-id={props.mark.world} />
      <Show when={props.mark.stop}>
        {(stop) => (
          <i class="uc-target-stop">
            <Glyph name={stop().startsWith('fleet/') ? 'ship' : 'station'} size={18} />
            <Show when={stationPicture(stop())} keyed>
              {(src) => <img src={src} alt="" />}
            </Show>
          </i>
        )}
      </Show>
    </span>
  );
}

const legs = [['burn', 'Burn'], ['coast', 'Coast'], ['brake', 'Brake']] as const;

/** The whole flight in one strip: speed against time, and how long each part lasts. */
function FlightStrip(props: { course: Course; open: () => void }) {
  const shape = createMemo(() => {
    const { lines, peak } = speedProfile(props.course);
    return legs.map(([key]) => lines[key].map(({ fraction, speed }, i) =>
      (i ? 'L' : 'M') + (100 * fraction) + ' ' + (32 - 28 * speed / peak).toFixed(2)).join(''));
  });
  const times = createMemo(() => transferTimes(props.course));
  return (
    <button class="uc-strip" aria-label="Adjust the burns" onClick={() => props.open()}>
      <For each={legs}>{([key, label], i) =>
        <span data-leg={key}>
          <svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">
            <path d={shape()[i()] + 'L100 34H0Z'} fill="currentColor" opacity=".14" />
            <path d={shape()[i()]} fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
          </svg>
          {label}<b>{duration(times()[key])}</b>
        </span>
      }</For>
      <i><Glyph name="expand" size={14} />Adjust</i>
    </button>
  );
}

// Whether the burn planner is out, kept from one course to the next.
const [planner, setPlanner] = createSignal<boolean>();
/** Plotting a course leads to its burns. */
export const openPlanner = () => { setPlanner(true); };

export function CourseReview(props: CourseReviewProps & { ui: Ui }) {
  const { game, act, now, passTime } = usePlay(() => props.deck, () => props.ui);
  // Junia's own plan is a good one. On a phone, and on the first flight, it is shown before its controls.
  const first = () => !!openingCall(game());
  const phone = matchMedia('(max-width:700px),(max-height:600px)').matches;
  const planning = () => planner() ?? !(phone || first());
  const sailing = () => {
    const s = game().convoy, c = props.deck.status().course;
    return s && c && matchesLane(s, c.origin, c.target) ? s : undefined;
  };
  const withEscort = () => !!sailing() && launching(sailing()!, game().at);
  const [more, setMore] = createSignal(false);
  const delivery = createMemo(() => plottedDelivery(props.deck));
  const status = () => props.deck.status();
  const course = () => status().course!;
  const blocked = () => status().solvingBurns || !!status().tuning?.error;
  const adjust = () => !status().appending && !course().passage && !props.recovering;
  const hop = () => !props.recovering && !!course().passage;
  const held = () => (adjust() || hop()) && props.deck.hold();
  const caution = createMemo(() => (adjust() || hop()) && !blocked() && (props.deck.hold() ?? props.deck.warning()));
  // What keeps her at the berth is often a small fee. It is paid from here.
  const bill = createMemo(() => (held() ? feeDue(game(), course().departure) : undefined));
  /** A boat that is out longer than she waits. The clock can bring it home. */
  const back = createMemo(() => { const home = lastHome(game()); return held() && home !== undefined && home + BURN_MARGIN > course().departure ? home : undefined; });
  const [scan, setScan] = createSignal<{ leg: Course; order: Order; workers: number }>();
  const windows = () => adjust() && !sailing() && !!course().ports?.release && !status().onward &&
    !props.deck.session().ship.order(course().target, course().drive).holding;
  const compare = () => {
    const leg = course();
    const order = props.deck.session().nav.windowOrder(leg);
    if (order) setScan({ leg, order, workers: props.deck.session().nav.scanConcurrency });
  };
  const apply = (delay: number) => {
    const leg = scan()?.leg ?? course();
    setScan(undefined);
    setMore(false);
    props.deck.session().nav.schedule(leg, delay);
  };
  useDeckWord('course');
  useDeckWord('console');
  return (
    <section class="sd-console uc-course" aria-label="Course controls" data-route-editor data-expanded data-details={more()}>
      <Show when={scan()?.leg === course() && scan()} fallback={<>
      <div class="uc-course-body">
        <div class="uc-course-head">
          <button class="uc-course-info" aria-expanded={more() ? 'true' : 'false'}
            aria-label={`Flight details · ${props.origin} to ${props.target} · ${props.travel} · ${props.reserve} fuel left`}
            title="Flight details" onClick={() => setMore(!more())}>
            <Show when={props.deck.mark()}>{(mark) => <Destination mark={mark()} />}</Show>
            <span class="uc-course-readout">
              <strong><b>{props.origin}</b><Glyph name="right" /><b>{props.target}</b><Glyph name="info" size={15} /></strong>
              <span><Glyph name="clock" size={14} />{props.travel}<DeckIcon name="fuel" size={15} />{props.reserve} left</span>
            </span>
          </button>
          <button aria-label={planner() ? 'Fold the burn planner' : 'Collapse course details'} title={planner() ? 'Fold the burn planner' : 'Collapse course'}
            onClick={() => planner() ? setPlanner(false) : props.deck.change()}>
            <Glyph name="down" size={20} />
          </button>
        </div>
        <Show when={delivery()}>{trip =>
          <div class="uc-course-check" data-late={trip().late}>
            <strong>Pip</strong><span>{trip().port}</span><b>{trip().margin}</b>
          </div>
        }</Show>
        <Show when={sailing()}>{s => <p class="uc-launch-note">
          {withEscort() ? escort(s()).name + ' · ' + cr(escort(s()).fee) + ' on departure' : convoyReminder(game())}
        </p>}</Show>
        <Show when={course().schedule}>
          <div class="uc-scheduled">
            <Glyph name="calendar" size={15} />Wait {duration(course().departure - course().samples[0].elapsed)}
            <button disabled={blocked()} onClick={() => apply(0)} aria-label="Clear scheduled wait">Clear</button>
          </div>
        </Show>
        <Show when={(adjust() || hop()) && !props.deck.picking()}><CourseRuns deck={props.deck} ui={props.ui} /></Show>
        <Show when={first() && !planning()}>
          <p class="uc-first-course">Junia’s plan: a short push, a long coast, then the brakes. Execute, and we’re off.</p>
        </Show>
        {/* Under the list of places nobody sees them, and the list needs the planner for itself. */}
        <Show when={adjust() && (planning() || !first()) && !props.deck.picking()}>
          <FlightPaths deck={props.deck} course={course()} due={delivery()?.due} waits={windows()} blocked={blocked()} />
        </Show>
        <Show when={hop() && !props.deck.picking()}><HopPaths deck={props.deck} course={course()} /></Show>
        <Show when={adjust()}>
          <Show when={planning()} fallback={<FlightStrip course={course()} open={() => setPlanner(true)} />}>
            <BurnPlan deck={props.deck} origin={props.origin} target={props.target} station={props.station} />
          </Show>
        </Show>
        <Show when={more()}>
          <div class="uc-course-data">
            <strong>{props.station}</strong>
            <div>Arrival <time>{props.arrival}</time></div>
            <Show when={delivery()}>{trip => <div>Deadline <time>{trip().deadline}</time></div>}</Show>
            <Show when={props.wait}><div>Wait before departure <b>{props.wait}</b></div></Show>
            <div>Δv <b>{props.deltaV}</b></div>
            <Show when={!earthFrame(course())}>
              <button class="uc-chart-frame" aria-pressed={status().rotatingChart ? 'true' : 'false'}
                onClick={() => props.deck.session().nav.setRotatingChart(!status().rotatingChart)}>
                <Glyph name="orbit" />{status().rotatingChart ? 'Sun–Earth rotating' : 'Sun frame'}<Glyph name="clockwise" />
              </button>
              <p>{status().rotatingChart
                ? 'The chart turns with Earth. Slower outer planets appear to move backwards.'
                : 'The chart holds the Sun fixed and shows orbital motion as on the main map.'}</p>
            </Show>
            <Show when={adjust()}>
              <details>
                <summary>Burns &amp; visibility</summary>
                <p>Each curve shows speed relative to the arrival velocity on its own time scale. Use Simple to enter exact times. The drive throttles under your G limit.</p>
                <p>Choose Arrival to dock, enter orbit or swing past. Speed is set at the low point. Circular speed holds altitude. A faster orbit raises the high point. Slingshot enters before the low point so gravity can turn the ship.</p>
                <p>Green settings use less fuel per unit of Δv. Longer burns leave a longer infrared trace. Beyond 1.9 AU that raises the risk of a raider encounter. Amber settings boost above the drive rating. More heat raises infrared visibility. Coasting sheds heat. <Show when={terminalTime(course().portArcs, false)}>Cold jets handle the last {terminalTime(course().portArcs, false)} s of docking.</Show></p>
                <p>Read Profile upwards. Width shows speed relative to the berth. Short burns are enlarged. Drag the left rail to preview the journey. T+ shows elapsed time. Drag the amber point up to burn longer, or the violet point down to brake earlier. Coast adjusts flight time in 5% steps.</p>
                <p>Windows compares departure dates at your current thrust and burn settings. Tap a departure to preview it on the chart. The clock stays paused until Execute. Exit ranks eight points after any scheduled wait. Silver follows the orbit, amber shows the projected burn. A flyby resets timing and can cost more fuel than going direct.</p>
                <p>Place up to three burns between engine cutoff and final braking. Position is a fraction of that interval, after the flyby boost if any. Zero degrees follows the transfer direction relative to the departure world. Simple removes these maneuvers.</p>
              </details>
            </Show>
            <StationOrbits status={props.deck.status()} />
            <button disabled={blocked()} onClick={() => props.deck.transit()?.()}><Glyph name="orbit" />Preview transfer</button>
          </div>
        </Show>
        <Show when={props.cancel && !hop()}>
          <button class="uc-cancel-course" onClick={() => props.cancel?.()}>Cancel course</button>
        </Show>
      </div>
      <Show when={adjust() && blocked()}>
        <div class="uc-burn-error" role="status" data-error={!!status().tuning?.error}>
          <span>{status().tuning?.error ?? (status().tuning?.approach ? 'Solving approach…' : 'Matching station velocity…')}
            <Show when={status().tuning?.error}><small>Chart holds last valid route.</small></Show>
          </span>
          <button onClick={() => props.deck.session().nav.keepLastCourse()}>{status().tuning?.error ? 'Undo' : 'Stop'}</button>
        </div>
      </Show>
      <Show when={caution()}>{message => <div class="uc-course-caution" role="status">
        <span>{bill() ? 'Docking fees are due.' : message()}</span>
        <Show when={bill()}>{fee => <button onClick={() => act(payBerth)}><Icon name="purse" size={17} />Pay {cr(fee())}</button>}</Show>
        <Show when={!bill() && back()}>{home => <button onClick={() => passTime(home() - now())}><Icon name="clock" size={17} />Skip ahead</button>}</Show>
      </div>}</Show>
      <div class="uc-course-keys" data-windows={windows() || !!props.cancel && hop()}>
        <button title="Choose destination" aria-label="Choose destination" onClick={() => props.choose()}>
          <Glyph name="radar" /><span>Target</span>
        </button>
        <Show when={windows()}>
          <button title="Compare departure windows" aria-label="Departure windows" disabled={blocked()} onClick={compare}>
            <Glyph name="calendar" /><span>Windows</span>
          </button>
        </Show>
        <Show when={props.cancel && hop()}>
          <button title="Cancel course" aria-label="Cancel course" onClick={() => props.cancel?.()}>
            <Glyph name="close" /><span>Cancel</span>
          </button>
        </Show>
        <button title="Preview" aria-label="Preview" disabled={blocked()} onClick={() => props.preview()}>
          <PlayIcon /><span>Preview</span>
        </button>
        <button class="uc-launch" disabled={blocked() || !!held()} title={props.recovering ? 'Recover Petrel' : 'Execute course'} onClick={() => props.execute()}>
          <Glyph name="rocket" /><span>{props.recovering ? 'Recover' : withEscort() ? 'Depart' : 'Execute'}</span>
        </button>
      </div>
      </>}>{search =>
        <LaunchWindows game={game()} course={search().leg} order={search().order} workers={search().workers}
          origin={props.origin} target={props.target} due={delivery()?.due}
          inspect={candidate => props.deck.inspectWindow(search().leg, candidate)}
          close={() => setScan(undefined)} apply={apply} />
      }</Show>
    </section>
  );
}
