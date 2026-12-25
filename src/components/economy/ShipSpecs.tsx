import { Show, createMemo } from 'solid-js';
import { EntryLink } from '~/components/ui/EntryLink';
import { classPage } from '~/engine/encyclopedia-links';
import { availableDeltaV } from '~/lib/flight/fuel';
import { profile } from '~/lib/economy/delivery';
import { isWarship, registry, type Class } from '~/lib/flight/registry';
import { equipment, blueprint, type Design } from '~/lib/flight/shipyard';

export const num = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });

export function ShipSpecs(props: {
  hull: Class;
  fit?: Design;
  load: number;
  fuel?: number;
  onLoad?: (v: number) => void;
}) {
  const spec = () => registry[props.hull];
  const weapons = createMemo(() => {
    const name = props.hull;
    return isWarship(name) ? equipment(props.fit ?? blueprint(name)) : null;
  });
  const fuel = () => props.fuel ?? spec().tank * 1000;
  const delta = () => availableDeltaV(fuel(), profile(props.hull, props.load));
  return (
    <section class="ship-specs" aria-label="Ship information">
      <div class="ship-specs-head">
        <h3>Specifications</h3>
        <EntryLink id={classPage(props.hull)} about={'the ' + props.hull.toLowerCase()}>
          Encyclopedia
        </EntryLink>
      </div>
      <dl class="ship-figures">
        <div>
          <dt>Dry mass</dt>
          <dd>
            {spec().dry} <small>t</small>
          </dd>
        </div>
        <div>
          <dt>Fuel {props.fuel === undefined ? 'tank' : 'left'}</dt>
          <dd>
            {num(fuel() / 1000)} <small>t</small>
          </dd>
        </div>
        <div>
          <dt>Wet mass</dt>
          <dd>
            {num(spec().dry + fuel() / 1000 + props.load)} <small>t</small>
          </dd>
        </div>
        <div>
          <dt>Available Δv</dt>
          <dd>
            {num(delta())} <small>km/s</small>
          </dd>
        </div>
      </dl>
      <Show when={spec().hold > 0}>
        <div class="cargo-gauge">
          <label>
            {props.onLoad ? 'Payload preview' : 'Cargo hold'}{' '}
            <b>
              {props.load} / {spec().hold} t
            </b>
          </label>
          <Show when={props.onLoad} fallback={<progress max={spec().hold} value={props.load} />}>
            <input
              type="range"
              min="0"
              max={spec().hold}
              step="1"
              value={props.load}
              aria-label="Preview payload in tonnes"
              aria-valuetext={props.load + ' tonnes'}
              onInput={(e) => props.onLoad?.(e.currentTarget.valueAsNumber)}
            />
          </Show>
          <span>
            {spec().hold - props.load} t available <b>{Math.round((props.load * 100) / spec().hold)}% used</b>
          </span>
        </div>
      </Show>
      <dl class="ship-facts">
        <div>
          <dt>Equipment</dt>
          <dd>{spec().fitting}</dd>
        </div>
        <div>
          <dt>Assignment</dt>
          <dd>{spec().assignment}</dd>
        </div>
        <Show when={weapons()}>
          {(fit) => (
            <>
              <div>
                <dt>{fit().gun.name}</dt>
                <dd>
                  {fit().gun.damage} DMG · {num(fit().gun.range)} km
                </dd>
              </div>
              <div>
                <dt>Magazine</dt>
                <dd>{fit().magazine} missiles</dd>
              </div>
              <div>
                <dt>Point defense</dt>
                <dd>{fit().bursts} bursts</dd>
              </div>
              <div>
                <dt>Armor</dt>
                <dd>{fit().armor}%</dd>
              </div>
              <div>
                <dt>Silent detection</dt>
                <dd>{num(fit().quiet)} km</dd>
              </div>
            </>
          )}
        </Show>
        <Show when={spec().price}>
          <div>
            <dt>List price</dt>
            <dd>{num(spec().price!)} cr</dd>
          </div>
        </Show>
      </dl>
    </section>
  );
}
