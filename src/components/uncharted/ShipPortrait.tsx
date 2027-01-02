import { Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { shipPainter } from '~/engine/ship-picture';
import { hullPicture, type OldShip } from '~/lib/uncharted/old-hulls';
import './company-fleet.css';

// A ship of ours as she looks today. As she left the works there is a picture of
// her. With something fitted to her she is drawn on the spot, from the model.

const WIDE = 800, HIGH = 576;
let painter: ReturnType<typeof shipPainter> | undefined, users = 0;

/** Her picture, with what is fitted to her, or with what would be. */
export function ShipPortrait(props: { ship: Pick<OldShip, 'hull' | 'use' | 'fit' | 'name'> }) {
  let canvas!: HTMLCanvasElement;
  const [drawn, setDrawn] = createSignal('');
  // By what is to be seen: the clock makes a new ship of her every second.
  const look = createMemo(() => (props.ship.fit && props.ship.use ? JSON.stringify([props.ship.hull, props.ship.use, props.ship.fit]) : ''));
  onSettled(() => {
    users++;
    return () => { if (!--users) { painter?.stop(); painter = undefined; } };
  });
  createEffect(look, (key) => {
    if (!key) { setDrawn(''); return; }
    let here = true;
    import('~/engine/ship-picture').then(({ shipPainter }) => {
      if (!here) return;
      const [hull, use, fit] = JSON.parse(key) as [OldShip['hull'], NonNullable<OldShip['use']>, OldShip['fit']];
      painter ??= shipPainter(WIDE, HIGH, 1.5);
      painter.paint(canvas, hull, { use, fit, seed: 2 });
      setDrawn(key);
    }).catch(() => { /* Without a graphics card the picture of her class stays. */ });
    return () => { here = false; };
  });
  return (
    <figure class="uc-co-portrait" data-drawn={!!look() && drawn() === look()}>
      <img src={hullPicture(props.ship.hull, props.ship.use)} alt={props.ship.name} />
      <canvas ref={canvas} aria-hidden="true" />
      <Show when={look() && !drawn()}><span class="uc-co-told">Drawing her</span></Show>
    </figure>
  );
}
