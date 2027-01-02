import { createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { shipPainter } from '~/engine/ship-picture';
import { hullPicture, type OldShip } from '~/lib/uncharted/old-hulls';
import './company-fleet.css';

// A ship of ours as she looks today, drawn on the spot from the model with
// whatever is fitted to her. The picture of her class stands there until then.

const WIDE = 920, HIGH = 400;
let painter: ReturnType<typeof shipPainter> | undefined, users = 0;

/** Her picture, with what is fitted to her, or with what would be. */
export function ShipPortrait(props: { ship: Pick<OldShip, 'hull' | 'use' | 'fit' | 'name'> }) {
  let canvas!: HTMLCanvasElement;
  const [drawn, setDrawn] = createSignal('');
  // By what is to be seen: the clock makes a new ship of her every second.
  const look = createMemo(() => (props.ship.use ? JSON.stringify([props.ship.hull, props.ship.use, props.ship.fit ?? {}]) : ''));
  onSettled(() => {
    users++;
    return () => { if (!--users) { painter?.stop(); painter = undefined; } };
  });
  createEffect(look, (key) => {
    if (!key) return;
    let here = true;
    import('~/engine/ship-picture').then(({ shipPainter }) => {
      if (!here) return;
      const [hull, use, fit] = JSON.parse(key) as [OldShip['hull'], NonNullable<OldShip['use']>, NonNullable<OldShip['fit']>];
      painter ??= shipPainter(WIDE, HIGH, 1.5);
      painter.paint(canvas, hull, { use, fit, seed: 2 });
      setDrawn(key);
    }).catch(() => { /* Without a graphics card the picture of her class stays. */ });
    return () => { here = false; };
  });
  return (
    <figure class="uc-co-portrait" data-drawn={!!drawn()}>
      <img src={hullPicture(props.ship.hull, props.ship.use)} alt={props.ship.name} />
      <canvas ref={canvas} aria-hidden="true" />
    </figure>
  );
}
