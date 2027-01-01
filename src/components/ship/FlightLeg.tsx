import { approachNames } from '~/lib/flight/approach';
import { For, Show, createEffect, createMemo } from 'solid-js';
import { stageInk } from '~/engine/course-stages';
import { Glyph } from '~/components/ui/icons';
import { bearing } from '~/engine/ship-navigation';
import type { ShipSession } from '~/engine/ship-session';
import { flightVector } from '~/engine/ship-transfer';
import { dockingCue } from '~/engine/ship-transit';
import { earthFrame } from '~/lib/flight/navigation';
import { burnLabel } from '~/lib/flight/maneuvers';
import { playhead } from '~/lib/flight/playback';
import { useDeckWord } from './deck-words';
import type { DeckFigures } from '~/lib/flight/deck-figures';
import { duration } from './FlightTime';

type Status = ReturnType<ShipSession['snapshot']>;

// Live phase buttons aim the main camera. A preview seeks on the same
// clock as Course, without changing the zoom or the ship being watched.
export function FlightLeg(props: {
  figures?: DeckFigures;
  status: Status;
  preview: boolean;
  seek: (value: number) => void;
  exit: () => void;
  frame: (target: 'Route' | 'Ship' | 'Arrival') => void;
  smartZoom?: boolean;
  toggleZoom?: () => void;
}) {
  const course = createMemo(() => props.status.course!);
  const reference = () => earthFrame(course()) ? 'earth' : 'sun';
  const track = createMemo(() => flightVector(props.status, reference()).track);
  const progress = () => playhead(course(), props.status.state.elapsed);
  const cues = createMemo(() => {
    const c = course();
    return [
      { label: 'Depart', ink: stageInk.burn, at: playhead(c, c.departure), target: 'Ship' },
      { label: 'Coast', ink: stageInk.coast, at: playhead(c, c.cutoff), target: 'Route' },
      ...(c.flyby ? [{ label: 'Pass', ink: stageInk.pass, at: playhead(c, c.flyby.closest), target: 'Ship' } as const] : []),
      ...(c.burns ?? []).flatMap((b, i) => [
        { label: burnLabel(c, i), ink: stageInk.burn, at: playhead(c, b.start), target: 'Ship' },
        { label: 'Coast', ink: stageInk.coast, at: playhead(c, b.end), target: 'Route' },
      ] as const),
      { label: 'Flip', ink: stageInk.flip, at: playhead(c, c.flip), target: 'Ship' },
      { label: 'Brake', ink: stageInk.brake, at: playhead(c, c.brake), target: 'Ship' },
      { label: c.approach ? approachNames[c.approach.kind] : 'Dock',
        ink: stageInk.dock, at: c.approach ? 1 : dockingCue(c), target: 'Arrival' },
    ] as const;
  });
  const active = createMemo(() => {
    const at = progress();
    return cues().findLastIndex((stage) => stage.at <= at + 1e-8);
  });
  let stages!: HTMLDivElement;
  createEffect(active, index => {
    const step = stages.children[index] as HTMLElement | undefined;
    if (!step || stages.scrollWidth <= stages.clientWidth) return;
    const left = step.getBoundingClientRect().left - stages.getBoundingClientRect().left;
    if (left < 0 || left + step.offsetWidth > stages.clientWidth)
      stages.scrollLeft += left + (step.offsetWidth - stages.clientWidth) / 2;
  });
  useDeckWord('leg');
  return (
    <div class="am-leg" role="group" aria-label="Flight phases">
      <Show when={props.toggleZoom}>
        <button class="am-auto-zoom" aria-label="Smart zoom" aria-pressed={props.smartZoom ? 'true' : 'false'}
          title={props.smartZoom ? 'Show whole route' : 'Follow departure and arrival'}
          onClick={() => props.toggleZoom?.()}>
          <Glyph name="camera" size={17} />
        </button>
      </Show>
      <div class="am-bearings" title={reference() === 'earth' ? 'Earth frame' : 'Solar frame'}>
        Track {track() === null ? '—' : bearing(track()!)}
        <b>Bow {bearing(props.status.motion.heading)}</b>
      </div>
      <div class="am-stages" ref={stages}>
        <For each={cues()}>
          {(stage, i) => (
            <button
              aria-current={i() === active() ? 'step' : undefined}
              aria-label={stage.label === 'Coast' && course().burns?.length
                ? 'Coast after ' + cues()[i() - 1].label : undefined}
              data-past={i() < active()}
              style={{ '--stage-ink': stage.ink }}
              title={props.preview ? 'Preview ' + stage.label : 'Focus ' + stage.target}
              onClick={() => props.preview ? props.seek(stage.at) : props.frame(stage.target)}
            >
              {stage.label}
            </button>
          )}
        </For>
      </div>
      <Show when={props.preview} fallback={<time>{(props.figures?.left ?? duration)(Math.max(0, course().arrival - props.status.state.elapsed))} left</time>}>
        <input type="range" min="0" max="1" step="0.001" aria-label="Preview position"
          value={progress()} onInput={(event) => props.seek(event.currentTarget.valueAsNumber)} />
        <button class="am-exit" aria-label="Exit preview" onClick={() => props.exit()}>Exit</button>
      </Show>
    </div>
  );
}

export function StationOrbits(props: { status: Status }) {
  return (
    <details class="am-orbits">
      <summary>Station orbits</summary>
      <For each={['origin', 'target'] as const}>
        {(end) => {
          const orbit = createMemo(() => props.status.orbitFor(props.status.course![end]));
          return (
            <p>
              <strong>{end === 'origin' ? props.status.departure?.port.name ?? 'Open space' : props.status.destination?.port.name}</strong>
              {Math.round(orbit().radius - orbit().host.radiusKm).toLocaleString('en-US')} km altitude
              {' · '}{duration(orbit().period)} period · {orbit().speed.toFixed(2)} km/s
            </p>
          );
        }}
      </For>
    </details>
  );
}
