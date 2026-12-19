import { createMemo, createEffect, createSignal, onCleanup } from 'solid-js';
import { renderHull, hullSprite } from '~/engine/hull-view';
import { hullKey, shipModel, type VisibleDesign } from '~/lib/flight/ship-model';

export function HullIcon(props: { design: VisibleDesign; accent?: string; class?: string }) {
  let canvas!: HTMLCanvasElement;
  let painted = '';
  createEffect(
    () => [props.design, props.accent ?? '#74e8ff'] as const,
    ([design, accent]) => {
      const key = hullKey(design, accent);
      if (painted === key) return;
      const sprite = hullSprite(design, accent);
      painted = key;
      const c = canvas.getContext('2d')!;
      c.clearRect(0, 0, 240, 120);
      c.drawImage(sprite, 0, 0);
    },
  );
  return (
    <canvas
      aria-hidden="true"
      ref={(el) => (canvas = el)}
      class={props.class ?? 'hull-icon'}
      width={240}
      height={120}
    />
  );
}

export function HullDrawing(props: { design: VisibleDesign; accent?: string; interactive?: boolean }) {
  let canvas!: HTMLCanvasElement;
  const [pose, setPose] = createSignal([0.47, 0.62]);
  let start: { x: number; y: number; yaw: number; tilt: number } | undefined;
  let frame = 0;
  const geometry = createMemo(() => shipModel(props.design, props.accent, props.interactive ? 'display' : 'flight'));
  createEffect(
    () => [geometry(), pose()] as const,
    ([mesh, [yaw, tilt]]) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => renderHull(canvas, mesh, yaw, tilt));
    },
  );
  onCleanup(() => cancelAnimationFrame(frame));
  const rotate = (a: number, b: number) => setPose([a, Math.max(-1.57, Math.min(Math.PI / 2, b))]);
  return (
    <>
      <canvas
        class="ship-profile"
        width={760}
        height={414}
        ref={(el) => (canvas = el)}
        aria-label={[props.design.hull, props.design.module, props.design.battery].filter(Boolean).join(' · ')}
        tabindex={props.interactive ? 0 : undefined}
        onPointerDown={(e) => {
          if (!props.interactive) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start = { x: e.clientX, y: e.clientY, yaw: pose()[0], tilt: pose()[1] };
        }}
        onPointerMove={(e) => {
          if (start && e.currentTarget.hasPointerCapture(e.pointerId))
            rotate(start.yaw + (e.clientX - start.x) * 0.014, start.tilt - (e.clientY - start.y) * 0.012);
        }}
        onKeyDown={(e) => {
          if (!props.interactive || !e.key.startsWith('Arrow')) return;
          e.preventDefault();
          const [a, b] = pose();
          rotate(
            a + (e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0),
            b + (e.key === 'ArrowUp' ? 0.15 : e.key === 'ArrowDown' ? -0.15 : 0),
          );
        }}
      />
      {props.interactive && (
        <div class="model-angles">
          <button type="button" onClick={() => rotate(0.47, 0.62)}>
            Perspective
          </button>
          <button type="button" onClick={() => rotate(0, Math.PI / 2)}>
            Top
          </button>
          <button type="button" onClick={() => rotate(0, 0.01)}>
            Side
          </button>
        </div>
      )}
    </>
  );
}
