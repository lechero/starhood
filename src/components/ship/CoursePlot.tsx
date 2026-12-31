import { For, createEffect, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { OrbitInput } from '~/engine/camera';
import {
  courseBearing,
  courseFrame,
  courseTilt,
  courseTracks,
  flightZoom,
  settleZoom,
  type CourseFrame,
  type CourseTarget,
} from '~/engine/ship-course';
import { scopeContext } from '~/engine/ship-tactical';
import { drawCourse } from '~/engine/course-ink';
import type { DeckStatus } from '~/engine/ship-ports';
import { facilityKey } from '~/engine/facilities';
import { mapHit, type MapHit } from '~/engine/ship-rendezvous';
import type { ShipPerspective } from '~/engine/ship-view';
import { ZoomButton } from './ZoomNotice';

export type CourseOverlay = (status: DeckStatus, dt: number) => { frame: CourseFrame; moving: boolean } | undefined;

export function CoursePlot(props: {
  scope: () => HTMLCanvasElement;
  mount: (overlay?: CourseOverlay) => void;
  fallback: boolean;
  smartZoom?: boolean;
  select: (id: string) => void;
  wake: () => void;
}) {
  const [focus, setFocus] = createSignal<CourseTarget>('Route');
  const [angle, setAngle] = createSignal<ShipPerspective>('angled');
  const [orbits, setOrbits] = createSignal(true);
  const [labels, setLabels] = createSignal(true);
  const [magnification, setMagnification] = createSignal(1);
  const [contacts, setContacts] = createSignal<{ id: string; name: string }[]>([]);
  let input: OrbitInput;
  let path: ReturnType<typeof courseTracks> | undefined;
  let generation = 0;
  let autoFit = true;
  let followZoom = 1;
  let heading = 0;
  function target(value: CourseTarget) {
    setFocus(value);
    input.zoomTo(value === 'Route' ? 1 : value === 'Aurora' ? 0.55 : 0.35);
    if (value === 'Route') {
      autoFit = true;
      preset('angled');
    } else if (value === 'Arrival' && angle() === 'chase') preset('angled');
    props.wake();
  }
  function preset(value: ShipPerspective) {
    generation = input.rotationGeneration;
    setAngle(value);
    if (value === 'chase') {
      target('Aurora');
      autoFit = false;
      input.turnTo(heading - Math.PI / 2, 1.08);
    } else {
      const canvas = props.scope();
      const polar = value === 'top' ? 0 : courseTilt;
      const bearing =
        autoFit && path ? courseBearing(path, canvas.clientWidth, canvas.clientHeight, polar) : input.azimuth;
      input.turnTo(bearing, polar);
    }
  }
  function zoom(direction: 'in' | 'out') {
    input.zoomBy(direction === 'in' ? 0.75 : 1 / 0.75);
  }
  let fallback: ReturnType<typeof import('~/engine/course-fallback').courseFallback> | undefined;
  createEffect(
    () => props.fallback,
    (needed) => {
      if (!needed) return;
      let dead = false;
      import('~/engine/course-fallback').then(({ courseFallback }) => {
        if (!dead) {
          fallback = courseFallback(props.wake);
          props.wake();
        }
      });
      return () => {
        dead = true;
        fallback?.dispose();
        fallback = undefined;
      };
    },
  );
  onSettled(() => {
    const canvas = props.scope();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    input = new OrbitInput(canvas, props.wake);
    input.minPolar = 0;
    input.minDistance = 1 / 16;
    input.maxDistance = 4;
    input.zoomFrequency = 16;
    const resize = new ResizeObserver(props.wake);
    resize.observe(canvas);
    let hits: MapHit[] = [];
    const hit = (event: MouseEvent) => {
      const box = canvas.getBoundingClientRect();
      return mapHit(hits, event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
    };
    const pick = (event: MouseEvent) => {
      const item = hit(event);
      if (!item) return;
      if (item.id === 'aurora') target('Aurora');
      else props.select(item.id);
    };
    const hover = (event: PointerEvent) => {
      canvas.style.cursor = !event.buttons && hit(event) ? 'pointer' : '';
    };
    canvas.addEventListener('click', pick);
    canvas.addEventListener('pointermove', hover);
    let width = 0,
      height = 0;
    const render: CourseOverlay = (s, dt) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h || !s.course) return;
      const turning = heading !== s.heading;
      heading = s.heading;
      const rotating = !!(s.merchantFleet && s.rotatingChart);
      const changed = path?.course !== s.course || (!path.local && path.rotating !== rotating);
      if (!path || changed) {
        path = courseTracks(s.course, rotating);
        input.setDistance(1);
        setFocus('Route');
        setAngle('angled');
        generation = input.rotationGeneration;
        autoFit = true;
      }
      if (generation !== input.rotationGeneration) {
        generation = input.rotationGeneration;
        autoFit = false;
        setAngle('free');
      }
      if (changed || (autoFit && (w !== width || h !== height))) {
        const polar = !changed && angle() === 'top' ? 0 : courseTilt;
        input.setAngles(courseBearing(path, w, h, polar), polar);
      } else if (turning && angle() === 'chase') input.turnTo(heading - Math.PI / 2, 1.08);
      width = w;
      height = h;
      const moving = input.update(reduced.matches ? 10 : dt);
      const goal = props.smartZoom && (!s.planning || s.preview || s.previewPlaying) && focus() === 'Route'
        ? flightZoom(s.course, s.state.elapsed) : 1;
      followZoom = settleZoom(followZoom, goal, dt, reduced.matches);
      const power = followZoom / input.requestedDistance;
      if (power !== magnification()) setMagnification(power);
      const frame = courseFrame(s, path, w, h, input, changed ? 'Route' : focus(), !!s.merchantFleet, undefined, followZoom);
      const ctx = scopeContext(canvas, Math.min(2, window.devicePixelRatio));
      canvas.style.opacity = '1';
      hits = drawCourse(ctx, frame, s, orbits(), labels(), !props.fallback);
      // Keep clickable contacts keyboard-accessible without replacing
      // focused buttons every time the ship or a label moves.
      const port = s.destination?.port;
      const available = frame.planets
        .filter((p) => hits.some((hit) => hit.id === p.site.body.id))
        .map((p) => ({ id: p.site.body.id, name: 'Select ' + p.site.body.name }));
      if (port && hits.some((hit) => hit.id === facilityKey(port)))
        available.unshift({ id: facilityKey(port), name: 'Inspect ' + port.name + ' docking' });
      const old = contacts();
      if (old.length !== available.length || available.some((p, i) => old[i].id !== p.id)) setContacts(available);
      fallback?.draw(ctx, frame, s);
      return { frame, moving: moving || followZoom !== goal };
    };
    props.mount(render);
    return () => {
      props.mount();
      resize.disconnect();
      input.dispose();
      canvas.style.cursor = '';
      canvas.removeEventListener('click', pick);
      canvas.removeEventListener('pointermove', hover);
    };
  });

  return (
    <div class="sd-zoom sd-course-controls" role="group" aria-label="Course camera">
      <div class="sd-course-links">
        <For each={contacts()}>{(c) => <button onClick={() => props.select(c.id)}>{c.name}</button>}</For>
      </div>
      <ZoomButton direction="in" zoom={zoom} />
      <ZoomButton direction="out" zoom={zoom} />
      <button title="Fit course" aria-label="Fit course" onClick={() => target('Route')}>
        <Glyph name="focus" />
      </button>
      <div class="sd-projection" role="group" aria-label="Course focus">
        <For each={['Route', 'Aurora', 'Arrival'] as const}>
          {(value) => (
            <button aria-pressed={focus() === value ? 'true' : 'false'} onClick={() => target(value)}>
              {value}
            </button>
          )}
        </For>
      </div>
      <div class="sd-projection" role="group" aria-label="Course overlays">
        <button
          aria-pressed={orbits() ? 'true' : 'false'}
          onClick={() => {
            setOrbits(!orbits());
            props.wake();
          }}
        >
          Orbits
        </button>
        <button
          aria-pressed={labels() ? 'true' : 'false'}
          onClick={() => {
            setLabels(!labels());
            props.wake();
          }}
        >
          Labels
        </button>
      </div>
      <div class="sd-perspectives" role="group" aria-label="Camera perspective">
        <label class="sd-ruler">
          <span>
            <em>Course zoom</em>
            {+magnification().toFixed(2)}×
          </span>
          <input
            type="range"
            min="-2"
            max="4"
            step="0.05"
            aria-label="View zoom"
            aria-valuetext={+magnification().toFixed(2) + '×'}
            value={Math.log2(magnification())}
            style={{ '--progress': ((Math.log2(magnification()) + 2) * 100) / 6 + '%', '--interval': '8.333%' }}
            onInput={(e) => input.zoomTo(2 ** -e.currentTarget.valueAsNumber)}
          />
        </label>
        <For
          each={
            [
              { key: 'top', name: 'Top down', icon: 'radar' },
              { key: 'angled', name: 'Angled', icon: 'layers' },
              { key: 'chase', name: 'Chase', icon: 'ship' },
            ] as const
          }
        >
          {(p) => (
            <button
              aria-label={p.name}
              title={p.name}
              aria-pressed={angle() === p.key ? 'true' : 'false'}
              onClick={() => preset(p.key)}
            >
              <Glyph name={p.icon} size={15} />
              <span>{p.name}</span>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
